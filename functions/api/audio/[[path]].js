/* Audio bayans (MP3) kept in Cloudflare R2, bound to this Pages project as AUDIO.
   GET  /api/audio                       -> list of all audio bayans (newest first)
   GET  /api/audio/file/<name>           -> the MP3 (supports seeking); add ?dl=1 to download with its file name
   PUT  /api/audio/file/<name>?code=...  -> owner only: upload (headers x-date, x-day, x-title, x-secs, x-vid)
   DELETE /api/audio/file/<name>?code=.. -> owner only */
const ADMIN_HASH = '80f7d8a5b7779ac9f2ced015278600fcf4fa2c7cfee556f168837ceb8a81d3f4';   // sha256 of the owner's private code (kept off GitHub)
const json = (o, s = 200, cache = 'no-store') => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });
async function isOwner(url) {
  const code = url.searchParams.get('code') || '';
  const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))].map((x) => x.toString(16).padStart(2, '0')).join('');
  return hex === ADMIN_HASH;
}
const okName = (n) => /^[\w .,()\[\]-]{5,160}\.mp3$/.test(n) && n.indexOf('..') < 0;

export async function onRequest(ctx) {
  const bucket = ctx.env.AUDIO, req = ctx.request, url = new URL(req.url);
  if (!bucket) return json({ error: 'Audio storage is not set up yet.' }, 503);
  const parts = [].concat(ctx.params.path || []);
  if (!parts.length) {                                   // list
    if (req.method !== 'GET') return json({ error: 'GET only' }, 405);
    const items = []; let cursor;
    do {
      const page = await bucket.list({ cursor, include: ['customMetadata'], limit: 1000 });
      page.objects.forEach((o) => {
        const m = o.customMetadata || {};
        items.push({ file: o.key, url: '/api/audio/file/' + encodeURIComponent(o.key), mb: Math.round(o.size / 1e5) / 10,
                     date: m.date || o.key.slice(0, 10), day: m.day || '', title: m.title || o.key.replace(/\.mp3$/, ''), secs: +m.secs || 0, vid: m.vid || '' });
      });
      cursor = page.truncated ? page.cursor : null;
    } while (cursor);
    items.sort((a, b) => b.date.localeCompare(a.date) || b.file.localeCompare(a.file));
    return json({ count: items.length, items }, 200, 'public, max-age=300');
  }
  if (parts[0] !== 'file' || parts.length < 2) return json({ error: 'not found' }, 404);
  const name = decodeURIComponent(parts.slice(1).join('/'));
  if (!okName(name)) return json({ error: 'bad name' }, 400);
  if (req.method === 'PUT' || req.method === 'DELETE') {
    if (!(await isOwner(url))) return json({ error: 'no' }, 403);
    if (req.method === 'DELETE') { await bucket.delete(name); return json({ ok: true }); }
    const h = req.headers;
    await bucket.put(name, req.body, { httpMetadata: { contentType: 'audio/mpeg' },
      customMetadata: { date: h.get('x-date') || '', day: h.get('x-day') || '', title: decodeURIComponent(h.get('x-title') || ''), secs: h.get('x-secs') || '', vid: h.get('x-vid') || '' } });
    return json({ ok: true });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'method' }, 405);
  const obj = await bucket.get(name, { range: req.headers, onlyIf: req.headers });
  if (!obj) return json({ error: 'not found' }, 404);
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag); headers.set('accept-ranges', 'bytes'); headers.set('cache-control', 'public, max-age=86400');
  if (url.searchParams.has('dl')) headers.set('content-disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(name));
  if (!('body' in obj)) return new Response(null, { status: 304, headers });
  let status = 200;
  if (obj.range) {
    const off = obj.range.offset || 0, len = obj.range.length != null ? obj.range.length : obj.size - off;
    headers.set('content-range', 'bytes ' + off + '-' + (off + len - 1) + '/' + obj.size); headers.set('content-length', String(len)); status = 206;
  } else headers.set('content-length', String(obj.size));
  return new Response(req.method === 'HEAD' ? null : obj.body, { status, headers });
}
