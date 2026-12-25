/* Cloudflare Pages Function: /api/bayans
   Reads the madrasa YouTube channel's public "latest videos" feed (newest 15)
   and returns it as small JSON for the app. Cached at Cloudflare for 15 minutes.
   YouTube sometimes refuses this feed for hours at a time (503), so it is asked several times, and the
   last good list is kept in the store (key 'bayans') and sent when YouTube does not answer. */
const CHANNEL = 'UCbBs6iPrkkGAyxF1opkvJfQ';
const FEED = 'https://www.youtube.com/feeds/videos.xml?channel_id=' + CHANNEL;

function decode(s) {
  return s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
function tag(block, name) {
  const m = new RegExp('<' + name + '[^>]*>([\\s\\S]*?)</' + name + '>').exec(block);
  return m ? decode(m[1].trim()) : '';
}

/* YouTube orders the feed by when each entry was CREATED; live majlis entries are often created in advance,
   so they come out in the wrong order with the wrong date. Titles usually carry the broadcast date
   ("30 Nov 2026", "November 17, 2026", "Nov 21st 2026"); use it when present. */
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
function titleDate(t) {
  let m = /(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(\d{4})/i.exec(t);
  let d, mo, y;
  if (m) { d = +m[1]; mo = MONTHS[m[2].toLowerCase()]; y = +m[3]; }
  else {
    m = /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(\d{4})/i.exec(t);
    if (!m) return null;
    mo = MONTHS[m[1].toLowerCase()]; d = +m[2]; y = +m[3];
  }
  if (d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  return new Date(Date.UTC(y, mo, d, 12)).toISOString();
}

async function readFeed() {
  let last;
  for (const wait of [0, 250, 500, 900, 1400]) {
    if (wait) await new Promise((ok) => setTimeout(ok, wait));
    try {
      const r = await fetch(FEED, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; duabook-feed)' } });
      const xml = await r.text();
      if (r.ok && xml.includes('<entry>')) return xml;
      last = new Error('feed ' + r.status);
    } catch (e) { last = e; }
  }
  throw last;
}

export async function onRequestGet(context) {
  const cache = caches.default;
  const key = new Request(new URL('/api/bayans?v=3', context.request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;

  const store = context.env && context.env.PUSH;
  let res;
  try {
    const xml = await readFeed();
    const videos = xml.split('<entry>').slice(1).map(function (e) {
      const id = tag(e, 'yt:videoId');
      const title = tag(e, 'title'), created = tag(e, 'published'), updated = tag(e, 'updated');
      let when = titleDate(title) || created;
      // A recording cannot be dated in the future: a title like "9 Dec" typed on 7 Dec is a typo.
      // Then use YouTube's "updated" time (when the broadcast finished), or the entry date.
      if (Date.parse(when) > Date.now() + 12 * 3600e3) when = (updated && Date.parse(updated) <= Date.now() ? updated : created);
      return { id: id, title: title, published: when, created: created, thumb: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' };
    }).filter(function (v) { return /^[\w-]{11}$/.test(v.id); })
      .sort(function (a, b) { return (b.published.localeCompare(a.published)) || b.created.localeCompare(a.created); });
    if (!videos.length) throw new Error('no videos');
    const body = JSON.stringify({ channel: 'https://www.youtube.com/channel/' + CHANNEL, updated: new Date().toISOString(), videos: videos });
    res = new Response(body, {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=900' }
    });
    context.waitUntil(cache.put(key, res.clone()));
    if (store) context.waitUntil((async function () {      // written only when the list changed (a few times a week)
      const old = await store.get('bayans', 'json');
      if (!old || JSON.stringify(old.videos) !== JSON.stringify(videos)) await store.put('bayans', body);
    })().catch(function () {}));
  } catch (err) {
    const saved = store && await store.get('bayans').catch(function () { return null; });
    if (saved) {
      res = new Response(saved, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=120' } });
      context.waitUntil(cache.put(key, res.clone()));      // asks YouTube again after 2 minutes
      return res;
    }
    res = new Response(JSON.stringify({ error: 'Could not load the latest bayans right now.' }), {
      status: 502, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
    });
  }
  return res;
}
