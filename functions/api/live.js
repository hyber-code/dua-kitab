/* Cloudflare Pages Function: /api/live
   Is the madrasa YouTube channel live right now? Tries several public YouTube pages, because
   YouTube sometimes serves Cloudflare a consent or robot-check page instead of the normal one.
   Cached at Cloudflare for 60 seconds. ?debug=1 shows what each method saw (not cached). */
const CHANNEL = 'UCbBs6iPrkkGAyxF1opkvJfQ';
const HDRS = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
               'accept-language': 'en-GB,en;q=0.8', 'cookie': 'SOCS=CAI; CONSENT=YES+1' };
const ADMIN_HASH = '80f7d8a5b7779ac9f2ced015278600fcf4fa2c7cfee556f168837ceb8a81d3f4';   // sha256 of the owner's private code (same as in push)
async function isOwner(url) {
  const code = url.searchParams.get('code') || '';
  const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))].map((x) => x.toString(16).padStart(2, '0')).join('');
  return hex === ADMIN_HASH;
}
const dec = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

async function get(url) {
  const r = await fetch(url, { headers: HDRS, redirect: 'follow' });
  return { status: r.status, url: r.url, html: await r.text() };
}
/* Live only if the MAIN video's own details say so. Pages also list other channels' live videos in
   suggestions, so "isLive" elsewhere on the page must be ignored. */
function mainLive(html) {
  const i = html.indexOf('"videoDetails":{"videoId":"');
  if (i < 0) return null;
  const block = html.slice(i, i + 1500);
  const id = /"videoId":"([\w-]{11})"/.exec(block);
  return id && /"isLive"\s*:\s*true/.test(block) ? id[1] : null;
}
function liveFromPage(html) { return mainLive(html); }
function titleOf(html) {
  const t = /<meta name="title" content="([^"]*)"/.exec(html) || /<title>([^<]*)<\/title>/.exec(html);
  return t ? dec(t[1]).replace(/ - YouTube$/, '') : 'Live now';
}

export async function onRequestGet(context) {
  const u0 = new URL(context.request.url);
  const debug = u0.searchParams.has('debug') && (await isOwner(u0));   // details are for the owner only
  const cache = caches.default;
  const key = new Request(new URL('/api/live', context.request.url).toString());
  if (!debug) { const hit = await cache.match(key); if (hit) return hit; }
  const seen = [];
  let body = { live: false };
  try {
    // 1. channel /live page (YouTube hides the marker on some fetches, so try up to 3 times)
    let id = null, html = '', feedTitle = '';
    for (let n = 0; n < 3 && !id; n++) {
      const a = await get('https://www.youtube.com/channel/' + CHANNEL + '/live');
      seen.push({ m: 'live-page', status: a.status, len: a.html.length, consent: /consent\.youtube|before you continue/i.test(a.html), robot: /not a robot|unusual traffic/i.test(a.html) });
      id = liveFromPage(a.html); html = a.html;
    }
    // 2. newest video from the public feed, then its watch page
    if (!id) {
      const f = await fetch('https://www.youtube.com/feeds/videos.xml?channel_id=' + CHANNEL);
      const feed = await f.text();
      const entries = feed.split('<entry>').slice(1, 3).map((e) => ({ v: (/<yt:videoId>([\w-]{11})</.exec(e) || [])[1], t: dec((/<title>([^<]*)<\/title>/.exec(e) || [, ''])[1]) }));
      const ids = entries.map((e) => e.v).filter(Boolean);
      outer: for (const v of ids) {
        for (let n = 0; n < 2; n++) {
          const w = await get('https://www.youtube.com/watch?v=' + v);
          const isLive = mainLive(w.html) === v;
          seen.push({ m: 'watch ' + v, status: w.status, len: w.html.length, isLive });
          if (isLive) { id = v; html = w.html; feedTitle = (entries.find((e) => e.v === v) || {}).t; break outer; }
          if (/"isLiveContent"\s*:\s*false/.test(w.html)) break;   // an ordinary upload: no point retrying
        }
      }
    }
    if (id) body = { live: true, id, title: feedTitle || titleOf(html) };
    // Steady answer: YouTube sometimes hands Cloudflare a page without the live marker. Once a stream
    // has been seen live, keep saying live for 6 minutes after the last sighting.
    const kv = context.env && context.env.PUSH;
    if (kv) {
      const hint = await kv.get('livehint', 'json');
      if (body.live) {
        if (!hint || hint.id !== body.id || Date.now() - Date.parse(hint.at) > 3 * 60e3)
          await kv.put('livehint', JSON.stringify({ id: body.id, title: body.title, at: new Date().toISOString() }));
      } else if (hint && Date.now() - Date.parse(hint.at) < 6 * 60e3) {
        body = { live: true, id: hint.id, title: hint.title, held: true };
      }
    }
  } catch (e) { body = { live: false, error: true }; seen.push({ err: String(e) }); }
  if (debug) return new Response(JSON.stringify({ body, seen }, null, 1), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8',
    'cache-control': 'public, max-age=' + (body.live ? 60 : 20) } });   // a "not live" answer is kept only briefly
  if (!body.error) context.waitUntil(cache.put(key, res.clone()));
  return res;
}
