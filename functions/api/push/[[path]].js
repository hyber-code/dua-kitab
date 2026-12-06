/* Live-majlis notifications.
   /api/push/key          GET  -> the public key phones need to sign up
   /api/push/subscribe    POST -> save this phone (anonymous push address only)
   /api/push/unsubscribe  POST -> forget this phone
   /api/push/test         POST -> send one test notification to this phone only
   /api/push/tick         GET  -> called every 2 minutes by the "duabook-live-check" Worker:
                                  if a NEW live majlis has started, notify every phone (40 per call;
                                  the answer gives "next" until everyone has been sent to).
   Push messages carry no content; the phone asks /api/live what to show.
   Needs a KV namespace bound to this Pages project as PUSH (Production and Preview). */
import { onRequestGet as liveNow } from '../live.js';

const SITE = 'https://duabook.uk';
const ADMIN_HASH = '80f7d8a5b7779ac9f2ced015278600fcf4fa2c7cfee556f168837ceb8a81d3f4';   // sha256 of the owner's private reset code (kept off GitHub)
const BATCH = 40;   // stay under the free plan's 50 outgoing requests per call
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function vapid(kv) {            // created once, kept in KV, never leaves Cloudflare
  let v = await kv.get('vapid', 'json');
  if (v) return v;
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  v = { pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)), jwk: await crypto.subtle.exportKey('jwk', kp.privateKey) };
  await kv.put('vapid', JSON.stringify(v));
  return v;
}
async function jwt(v, aud) {
  const key = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const h = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const c = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(h + '.' + c));
  return h + '.' + c + '.' + b64u(sig);
}
async function send(v, endpoint) {
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { TTL: '3600', Urgency: 'high', 'Content-Length': '0',
               Authorization: 'vapid t=' + (await jwt(v, new URL(endpoint).origin)) + ', k=' + v.pub }
  });
  return r.status;
}
const idOf = async (e) => 'sub:' + b64u(await crypto.subtle.digest('SHA-256', enc.encode(e)));
/* Only the real phone notification services are accepted (Google, Apple, Mozilla, Microsoft). */
const PUSH_HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|[a-z0-9-]+\.google\.com|([a-z0-9-]+\.)?push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
function okEndpoint(e) {
  try { const u = new URL(e); return u.protocol === 'https:' && e.length < 1000 && !u.port && PUSH_HOSTS.test(u.hostname); } catch (x) { return false; }
}
async function isOwner(req) {          // owner pages need the private code
  const code = new URL(req.url).searchParams.get('code') || '';
  const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(code)))].map((x) => x.toString(16).padStart(2, '0')).join('');
  return hex === ADMIN_HASH;
}

async function sendPage(kv, cursor) {  // one batch of phones; returns the next cursor or null
  const v = await vapid(kv);
  const page = await kv.list({ prefix: 'sub:', cursor: cursor || undefined, limit: BATCH });
  let sent = 0, gone = 0; const codes = {};
  await Promise.all(page.keys.map(async (k) => {
    const e = k.metadata && k.metadata.e;
    if (!e) return;
    const st = await send(v, e).catch(() => 0);
    codes[st] = (codes[st] || 0) + 1;
    if (st === 404 || st === 410) { await kv.delete(k.name); gone++; }   // phone unsubscribed or app removed
    else if (st >= 200 && st < 300) sent++;
  }));
  const next = page.list_complete ? null : page.cursor;
  await kv.put('lastsend', JSON.stringify({ at: new Date().toISOString(), phones: page.keys.length, sent, gone, codes }));
  if (next) await kv.put('next', next); else await kv.delete('next');
  return { sent, gone, next };
}

export async function onRequest(ctx) {
  const kv = ctx.env.PUSH;
  const req = ctx.request;
  const path = [].concat(ctx.params.path || []).join('/');
  if (!kv) return json({ error: 'Notifications are not set up yet.' }, 503);

  if (path === 'key') return json({ key: (await vapid(kv)).pub });
  if (path === 'message') {             // what the phone should show for the alert it just got
    let b = null; try { b = await req.json(); } catch (x) {}
    if (b && okEndpoint(b.endpoint)) {
      const id = (await idOf(b.endpoint)).slice(4);
      if (await kv.get('test:' + id)) { await kv.delete('test:' + id); return json({ kind: 'test' }); }
    }
    const m = await kv.get('msg', 'json');
    return json(m && Date.now() - Date.parse(m.at) < 6 * 3600e3 ? m : { kind: 'test' });
  }
  if (path === 'reset') {               // owner only: allow the current live majlis to be announced again
    const code = new URL(req.url).searchParams.get('code') || '';
    const h = b64u(await crypto.subtle.digest('SHA-256', enc.encode(code)));
    const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(code)))].map((x) => x.toString(16).padStart(2, '0')).join('');
    if (hex !== ADMIN_HASH) return json({ error: 'no' }, 403);
    await kv.delete('notified'); return json({ ok: true });
  }
  if (path === 'stats') {               // owner only; counts and answer codes, no phone addresses
    if (!(await isOwner(req))) return json({ error: 'no' }, 403);
    let n = 0, cursor; const hosts = {};
    do { const p = await kv.list({ prefix: 'sub:', cursor }); p.keys.forEach((k) => { n++; const h = k.metadata && k.metadata.e ? new URL(k.metadata.e).host : '?'; hosts[h] = (hosts[h] || 0) + 1; }); cursor = p.list_complete ? null : p.cursor; } while (cursor);
    return json({ phones: n, hosts, notified: await kv.get('notified'), lastsend: await kv.get('lastsend', 'json'), lasttest: await kv.get('lasttest', 'json') });
  }

  if (path === 'subscribe' || path === 'unsubscribe' || path === 'test') {
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
    let b = null; try { b = await req.json(); } catch (x) {}
    const e = b && b.endpoint;
    if (!okEndpoint(e)) return json({ error: 'bad endpoint' }, 400);
    const id = await idOf(e);
    if (path === 'subscribe') { await kv.put(id, '1', { metadata: { e } }); return json({ ok: true }); }
    if (path === 'unsubscribe') { await kv.delete(id); return json({ ok: true }); }
    if (!(await kv.get(id))) return json({ error: 'not subscribed' }, 404);   // test: only to a known phone
    await kv.put('test:' + id.slice(4), '1', { expirationTtl: 300 });
    let st = 0, detail = '';
    try {
      const v = await vapid(kv);
      const r = await fetch(e, { method: 'POST', headers: { TTL: '3600', Urgency: 'high', 'Content-Length': '0',
        Authorization: 'vapid t=' + (await jwt(v, new URL(e).origin)) + ', k=' + v.pub } });
      st = r.status; detail = (await r.text()).slice(0, 300);
    } catch (x) { detail = String(x).slice(0, 300); }
    await kv.put('lasttest', JSON.stringify({ at: new Date().toISOString(), host: new URL(e).host, status: st, detail }));
    if (st === 404 || st === 410) await kv.delete(id);
    return json({ ok: st >= 200 && st < 300, status: st });
  }

  if (path === 'tick') {
    const cursor = new URL(req.url).searchParams.get('cursor');
    if (cursor) {                                   // continuing a send-out: only the expected next page
      if (cursor !== (await kv.get('next'))) return json({ error: 'stale' }, 409);
      return json(await sendPage(kv, cursor));
    }
    const live = await (await liveNow({ request: req, waitUntil: (p) => ctx.waitUntil(p) })).json().catch(() => ({}));
    if (!live.live) return json({ live: false });
    if ((await kv.get('notified')) === live.id) return json({ live: true, already: true });
    await kv.put('notified', live.id);              // mark first, so the next tick does not send twice
    await kv.put('msg', JSON.stringify({ kind: 'live', id: live.id, title: live.title || '', at: new Date().toISOString() }));
    return json(Object.assign({ live: true, id: live.id }, await sendPage(kv, null)));
  }
  return json({ error: 'not found' }, 404);
}
