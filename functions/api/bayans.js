/* Cloudflare Pages Function: /api/bayans
   The madrasa YouTube channel's newest 15 bayans as small JSON for the app. Cached at Cloudflare for 15 minutes.
   YouTube refuses its public feed for hours at a time (503), so there are four sources, tried in this order:
   1 feed   the public "latest videos" feed, asked twice
   2 page   the channel's ordinary Live and Videos pages
   3 saved  the last good list, kept in the store (key 'bayans')
   4 seed   the list below, so the screen is never empty
   The answer's header x-bayans says which one was used. */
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

/* Last resort only, newest first: [id, title, date, created]. Refresh it now and then. */
const SEED = [
  ["Y6B-wMp1MM4", "Bayaan & Dua | Maulana Syed Salman Ahmed | Ijtima December 2026", "2026-12-21T09:53:34+00:00", "2026-12-21T09:53:34+00:00"],
  ["_kTTqRrsNeQ", "Bayaan & Zikr | Maulana Syed Salman Ahmed | Ijtima December 2026", "2026-12-20T18:33:11+00:00", "2026-12-20T18:33:11+00:00"],
  ["uRXnrIqoDkE", "Ijtima December 2026 | Bayan & Zikr", "2026-12-19T18:49:58+00:00", "2026-12-19T18:49:58+00:00"],
  ["jamEJm6SeWM", "Bayan & Zikr | Tuesday Dec 15 2026", "2026-12-15T12:00:00.000Z", "2026-12-16T20:15:55+00:00"],
  ["IjbO-wE_PN4", "Zikr Majlis | Shaykh Maulana Hafiz Syed Salman Ahmed | Bhai Asif Fareed’s Home Karachi Pakistan", "2026-12-13T01:13:26+00:00", "2026-12-13T01:13:26+00:00"],
  ["AIaqF5aHSIc", "Bayan and Zikr | Shaykh Maulana Hafiz Syed Salman Ahmed | Bhai Asif Fareed’s Home, Karachi", "2026-12-13T00:46:32+00:00", "2026-12-13T00:46:32+00:00"],
  ["YUlqKSQYm3M", "Daily Majlis + Zikr | Shaykh Maulana Hafiz Syed Salman Ahmed | Dec 12th 2026", "2026-12-12T12:00:00.000Z", "2026-12-13T08:25:38+00:00"],
  ["mK9cBde8Ans", "Daily majlis & Zikr | Shaykh Maulana Hafiz Syed Salman Ahmed | 11 dec 2026", "2026-12-11T12:00:00.000Z", "2026-12-12T07:27:31+00:00"],
  ["-9ZRjP9ZqRA", "Bayan + Zikr | Shaykh Maulana Hafiz Syed Salman Ahmed Sahab | 12/10/2026", "2026-12-11T07:13:45+00:00", "2026-12-11T07:13:45+00:00"],
  ["V9In3pCVDy0", "Daily Majlis & zikr |Shaykh Maulana Hafiz Syed Salman Ahmed | 9 dec", "2026-12-10T07:12:35+00:00", "2026-12-10T07:12:35+00:00"],
  ["VGG6sn0KVSI", "Daily Majlis & Zikr | Shaykh Maulana Hafiz Syed Salman Ahmed | 9 Dec 2026", "2026-12-09T12:00:00.000Z", "2026-12-09T18:19:26+00:00"],
  ["rSChZPVa8CQ", "Daily Majlis & Zikr | Shaykh Maulana Hafiz Syed Salman Ahmed | 9 Dec 2026", "2026-12-09T12:00:00.000Z", "2026-12-07T21:41:20+00:00"],
  ["xG7y6Qz_ZIk", "Daily Majlis & Zikr | Shaykh Maulana Hafiz Syed Salman Ahmed | 6 Dec 2026", "2026-12-06T12:00:00.000Z", "2026-12-07T03:45:28+00:00"],
  ["yHNzr6E_zTI", "Daily Majlis & Zikr | Shaykh Maulana Hafiz Syed Salman Ahmed | 6 Dec 2026", "2026-12-06T12:00:00.000Z", "2026-12-07T00:26:47+00:00"],
  ["dnDeiYM7iRw", "Bayan & Zikr | Shaykh Maulana Hafiz Syed Salman Ahmed | 3 Dec 2026", "2026-12-03T12:00:00.000Z", "2026-12-04T00:17:52+00:00"]
].map(function (v) { return video(v[0], v[1], v[2], v[3]); });

const HDRS = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
               'accept-language': 'en-GB,en;q=0.8', 'cookie': 'SOCS=CAI; CONSENT=YES+1' };
function video(id, title, published, created) {
  return { id: id, title: title, published: published, created: created, thumb: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' };
}
function newest(list) {
  const seen = {};
  return list.filter(function (v) { return /^[\w-]{11}$/.test(v.id) && !seen[v.id] && (seen[v.id] = 1); })
    .sort(function (a, b) { return (b.published.localeCompare(a.published)) || b.created.localeCompare(a.created); }).slice(0, 15);
}
async function text(url, headers) {
  const c = new AbortController(), t = setTimeout(function () { c.abort(); }, 5000);      // never leave the phone waiting
  try {
    const r = await fetch(url, { headers: headers, signal: c.signal });
    const body = await r.text();
    if (!r.ok) throw new Error('youtube ' + r.status);
    return body;
  } finally { clearTimeout(t); }
}

async function fromFeed() {
  const ask = function () { return text(FEED, { 'user-agent': 'Mozilla/5.0 (compatible; duabook-feed)' }); };
  const xml = await ask().catch(ask);
  return newest(xml.split('<entry>').slice(1).map(function (e) {
    const title = tag(e, 'title'), created = tag(e, 'published'), updated = tag(e, 'updated');
    let when = titleDate(title) || created;
    // A recording cannot be dated in the future: a title like "9 Dec" typed on 7 Dec is a typo.
    // Then use YouTube's "updated" time (when the broadcast finished), or the entry date.
    if (Date.parse(when) > Date.now() + 12 * 3600e3) when = (updated && Date.parse(updated) <= Date.now() ? updated : created);
    return video(tag(e, 'yt:videoId'), title, when, created);
  }));
}

/* The channel pages give no exact date, only "Streamed 4 days ago". So: the date we already know for that video,
   else the date in its title, else today minus that many days. */
const HOURS = { minute: 1 / 60, hour: 1, day: 24, week: 168, month: 730, year: 8760 };
async function fromPages(known) {
  const base = 'https://www.youtube.com/channel/' + CHANNEL, list = [];
  const pages = await Promise.all(['/streams', '/videos'].map(function (p) { return text(base + p, HDRS).catch(function () { return ''; }); }));
  if (!pages[0].includes('"lockupViewModel":{')) throw new Error('no live page');      // almost every bayan is a live stream
  pages.forEach(function (html) {
    html.split('"lockupViewModel":{').slice(1).forEach(function (e) {
      const id = /"contentId":"([\w-]{11})"/.exec(e), t = /"lockupMetadataViewModel":\{"title":\{"content":"((?:[^"\\]|\\.)*)"/.exec(e);
      const ago = /(\d+) (minute|hour|day|week|month|year)s? ago"/.exec(e);
      if (!id || !t || !ago) return;                                                       // no "ago": live now or still to come
      const title = JSON.parse('"' + t[1] + '"'), k = known[id[1]];
      const rough = new Date(Date.now() - ago[1] * HOURS[ago[2]] * 3600e3).toISOString();
      let when = titleDate(title) || rough;
      if (Date.parse(when) > Date.now() + 12 * 3600e3) when = rough;
      list.push(video(id[1], title, k ? k.published : when, k ? k.created : rough));
    });
  });
  return newest(list);
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const only = url.hostname.startsWith('preview.') ? url.searchParams.get('only') : null;   // test one source, preview address only
  const cache = caches.default, key = new Request(new URL('/api/bayans?v=4', url).toString());
  if (!only) { const hit = await cache.match(key); if (hit) return hit; }

  const store = context.env && context.env.PUSH;
  const saved = store ? await store.get('bayans', 'json').catch(function () { return null; }) : null;
  const known = {};
  SEED.concat((saved && saved.videos) || []).forEach(function (v) { known[v.id] = v; });
  const sources = [['feed', fromFeed], ['page', function () { return fromPages(known); }],
                   ['saved', function () { return (saved && saved.videos) || []; }], ['seed', function () { return SEED; }]];
  let videos = [], from = '';
  for (const s of sources) {
    if (only && s[0] !== only) continue;
    try { videos = await s[1](); } catch (e) { videos = []; }
    if (videos.length) { from = s[0]; break; }
  }
  const fresh = from === 'feed' || from === 'page';
  const body = JSON.stringify({ channel: 'https://www.youtube.com/channel/' + CHANNEL, updated: new Date().toISOString(), videos: videos });
  const res = new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'x-bayans': from,
    'cache-control': 'public, max-age=' + (fresh ? 900 : 120) } });                       // an old list is kept only briefly
  if (only === 'store') {                                                                 // preview only: does the store accept the list?
    const say = { bound: !!store, had: !!saved };
    try { await store.put('bayans', JSON.stringify({ videos: SEED })); say.wrote = true; } catch (e) { say.error = String(e).slice(0, 200); }
    return new Response(JSON.stringify(say), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  if (!only) context.waitUntil(cache.put(key, res.clone()));
  const ids = function (l) { return l.map(function (v) { return v.id + v.title; }).join(); };
  if (store && fresh && (!saved || ids(saved.videos) !== ids(videos)))                    // written only when the list changed
    context.waitUntil(store.put('bayans', body).catch(function () {}));
  return res;
}
