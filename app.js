/* Dua Kitab reader. Plain JavaScript, no libraries. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'duakitab.v1';
  var D = null;            // book data (data.json)
  var newUser = false;     // true on the very first visit (no saved reading state)
  var S = null;            // saved reader state
  var reader = $('reader');
  var pages = [];          // .pg elements, index 0 = page 1
  var cur = 1;
  var backTo = null, backTimer = null;
  var deferredInstall = null;
  var openPanel = null;
  var SITE = 'https://duabook.uk/';
  /* What's new: add one entry (with a higher number) whenever an update is published.
     People who already used the app see the entries newer than the last one they saw, once.
     First-time visitors see nothing. Optional "go": a button that opens a screen. */
  var APP_VERSION = '2.1', APP_DATE = '25 Dec 2026';   // raise with every update people should know about
  /* Version history. Newest first. For every update add an entry:
       v        internal order number (must go up)      ver / date   what people see
       items    1 to 3 short highlights for the pop-up  ur           the same in Urdu
       details  the full list for the "What's new" page  detailsUr    the same in Urdu
     People who already used the app see the highlights of versions newer than the last one they saw, once,
     with a link to the full page. First-time visitors see nothing.
     quiet: true  = a silent update: listed on the "What's new" page only, never in the pop-up (needs no items). */
  var NEW20 = ['A new look: the book on top, and everything else one tap away.',
               'Larger text and buttons, easier to read and press.',
               'The counter no longer covers the dua.',
               'Your bookmarks, highlights, counter and checklist are all still here.'],
      NEW20UR = ['نیا انداز: کتاب سب سے اوپر، باقی سب ایک ٹیپ پر۔',
                 'لکھائی اور بٹن بڑے، پڑھنے اور دبانے میں آسان۔',
                 'گنتی اب دعا کو نہیں ڈھانپتی۔',
                 'آپ کے بک مارکس، نشانات، گنتی اور چیک لسٹ سب محفوظ ہیں۔'];
  var WHATS_NEW = [
    { v: 21, ver: '2.1', date: '25 Dec 2026', quiet: true,
      details: ['Index: small icons for morning, day, evening and night.',
                'Counter: the button changes colour again at 3, 7, 10, 33 and so on.',
                'Bayans: the list stays on the screen even when YouTube does not answer.',
                'Clearer help text for highlights.'],
      detailsUr: ['فہرست: صبح، دن، شام اور رات کے چھوٹے آئیکن۔',
                  'گنتی: 3، 7، 10، 33 وغیرہ پر بٹن کا رنگ پھر سے بدلتا ہے۔',
                  'بیانات: یوٹیوب سے جواب نہ ملے تب بھی فہرست نظر آتی ہے۔',
                  'نشان لگانے کی ہدایت اب زیادہ واضح ہے۔'] },
    { v: 20, ver: '2.0', date: '25 Dec 2026', items: NEW20, ur: NEW20UR, details: NEW20, detailsUr: NEW20UR },
    { v: 18, ver: '1.8', date: '20 Dec 2026',
      items: ['Backup: save your bookmarks, highlights, counter, checklist and settings to a file, and restore them on a new phone.', 'Counter alerts at 3, 7, 10, 33, 70, 313, 450 and every 100.'],
      ur: ['بیک اپ: اپنے بک مارکس، نشانات، گنتی، چیک لسٹ اور سیٹنگز ایک فائل میں محفوظ کریں اور نئے فون پر واپس لائیں۔', 'گنتی میں 3، 7، 10، 33، 70، 313، 450 اور ہر 100 پر الرٹ۔'],
      details: ['New "Backup" section on the main page: "Save backup" keeps a small file in your Downloads; "Restore backup" brings everything back, for example after a new install or on a new phone. It shows what will be restored before anything changes.',
                'The backup covers bookmarks and their names, highlights, the counter, the daily checklist and its history, audio bookmarks and listening places, and your settings.',
                'Counter alerts: the phone vibrates at 3, 7, 10, 33, 70, 313 and 450, and at every 100 (100, 200, 300 and so on). 33, 313 and every 1000 vibrate twice. On iPhone a soft beep plays instead.',
                'An "Alerts on / off" switch on the counter.'],
      detailsUr: ['مرکزی صفحے پر نیا "بیک اپ" حصہ: "بیک اپ محفوظ کریں" آپ کے ڈاؤن لوڈز میں ایک چھوٹی فائل رکھتا ہے؛ "بیک اپ واپس لائیں" سب کچھ واپس لے آتا ہے، مثلاً دوبارہ انسٹال کرنے پر یا نئے فون پر۔ کچھ بدلنے سے پہلے دکھاتا ہے کہ کیا واپس آئے گا۔',
                  'بیک اپ میں بک مارکس اور ان کے نام، نشانات، گنتی، روزانہ چیک لسٹ اور اس کا ریکارڈ، آڈیو بک مارکس اور سننے کی جگہ، اور آپ کی سیٹنگز شامل ہیں۔',
                  'گنتی کے الرٹ: فون 3، 7، 10، 33، 70، 313 اور 450 پر، اور ہر 100 پر (100، 200، 300 وغیرہ) وائبریٹ کرتا ہے۔ 33، 313 اور ہر 1000 پر دو بار۔ آئی فون پر وائبریشن کی جگہ ہلکی بیپ۔',
                  'گنتی پر "الرٹ آن / آف" کا بٹن۔'] },
    { v: 17, ver: '1.7', date: '12 Dec 2026',
      items: ['Daily checklist: tick the duas you read each day.', 'See your history: what was done and what was missed (qaza).'],
      ur: ['روزانہ چیک لسٹ: روز پڑھی جانے والی دعاؤں پر نشان لگائیں۔', 'اپنا ریکارڈ دیکھیں: کیا مکمل ہوا اور کیا قضا ہوا۔'],
      details: ['New "Daily checklist" on the main page.',
                'Choose the sections of the book you read every day, then tick them off. A new day starts at 3 am, so late-night azkaar still count for the evening before.',
                'Tap a page number to open that dua in the book.',
                'History: a week view of what was done and what was missed (qaza), and a month calendar.',
                'Friday duas appear only on Fridays, and Ramadan duas only in Ramadan.',
                'Everything stays on your phone.'],
      detailsUr: ['مرکزی صفحے پر نئی "روزانہ چیک لسٹ"۔',
                  'کتاب کے وہ حصے منتخب کریں جو آپ روز پڑھتے ہیں، پھر ان پر نشان لگائیں۔ نیا دن رات 3 بجے شروع ہوتا ہے، تاکہ رات دیر کے اذکار پچھلے دن میں شمار ہوں۔',
                  'صفحہ نمبر دبا کر وہ دعا کتاب میں کھولیں۔',
                  'ریکارڈ: ہفتے کا جائزہ کہ کیا مکمل ہوا اور کیا قضا ہوا، اور مہینے کا کیلنڈر۔',
                  'جمعہ کی دعائیں صرف جمعہ کو، اور رمضان کی دعائیں صرف رمضان میں نظر آتی ہیں۔',
                  'سب کچھ آپ کے فون پر ہی رہتا ہے۔'] },
    { v: 16, ver: '1.6', date: '9 Dec 2026',
      items: ['Share any audio bayan on WhatsApp as an MP3 file, with a short message.', 'Bookmark audio bayans. They appear under Bookmarks.', 'Continue listening: the app remembers where you stopped.'],
      ur: ['کوئی بھی آڈیو بیان MP3 فائل کی صورت میں واٹس ایپ پر شیئر کریں۔', 'آڈیو بیانات بک مارک کریں۔ وہ بک مارکس میں نظر آئیں گے۔', 'سننا جاری رکھیں: ایپ یاد رکھتی ہے کہ آپ نے بیان کہاں روکا تھا۔'],
      details: ['Share button on every audio bayan: sends the MP3 file with its title and date, for example on WhatsApp.',
                'Bookmark button on every audio bayan. Bookmarked bayans are listed under Bookmarks, in their own "Audio bayans" heading. Tap one to play it.',
                'Continue listening: the app remembers where you stopped a bayan, even after closing the app, and carries on from there.',
                'Bayans you have already listened to are marked with a tick.',
                'New light green audio player, and tidier buttons on each audio bayan.'],
      detailsUr: ['ہر آڈیو بیان پر شیئر کا بٹن: MP3 فائل اس کے عنوان اور تاریخ کے ساتھ بھیجیں، مثلاً واٹس ایپ پر۔',
                  'ہر آڈیو بیان پر بک مارک کا بٹن۔ بک مارک کیے گئے بیانات بک مارکس میں "آڈیو بیانات" کے عنوان کے نیچے نظر آئیں گے۔ چلانے کے لیے ٹیپ کریں۔',
                  'سننا جاری رکھیں: ایپ یاد رکھتی ہے کہ آپ نے بیان کہاں روکا تھا، ایپ بند کرنے کے بعد بھی، اور وہیں سے آگے چلاتی ہے۔',
                  'جو بیانات آپ سن چکے ہیں ان پر ✓ کا نشان لگ جاتا ہے۔',
                  'نیا ہلکا سبز آڈیو پلیئر، اور ہر آڈیو بیان پر صاف ستھرے بٹن۔'] },
    { v: 15, ver: '1.5', date: '9 Dec 2026',
      items: ['Audio bayans: listen to the bayans as audio, or download them as MP3 files.', 'MP3 files also play on simple phones and MP3 players, without internet.'],
      ur: ['آڈیو بیانات: بیانات آڈیو کی صورت میں سنیں، یا MP3 فائل ڈاؤن لوڈ کریں۔', 'MP3 فائلیں سادہ موبائل اور MP3 پلیئر پر بھی، انٹرنیٹ کے بغیر چلتی ہیں۔'],
      details: ['New "Audio bayans" section on the main page.',
                'Play any bayan as audio inside the app, with a player that can pause and skip back or forward 15 seconds.',
                'Download any bayan as an MP3 file, labelled with its date and day, to keep on your phone or share.',
                'MP3 files also play on simple phones and MP3 players, without internet.',
                'Bayans are listed by month, newest first, with a search by date or title.',
                'The LIVE badge is now more accurate.'],
      detailsUr: ['مرکزی صفحے پر نیا "آڈیو بیانات" کا حصہ۔',
                  'کوئی بھی بیان ایپ کے اندر آڈیو کی صورت میں سنیں۔ پلیئر میں روکنے اور 15 سیکنڈ آگے پیچھے کرنے کی سہولت ہے۔',
                  'کوئی بھی بیان MP3 فائل کی صورت میں ڈاؤن لوڈ کریں، جس پر تاریخ اور دن لکھا ہو، تاکہ فون میں رکھیں یا آگے بھیجیں۔',
                  'MP3 فائلیں سادہ موبائل اور MP3 پلیئر پر بھی، انٹرنیٹ کے بغیر چلتی ہیں۔',
                  'بیانات مہینے کے حساب سے، تازہ ترین سب سے اوپر، تاریخ یا عنوان سے تلاش کی سہولت کے ساتھ۔',
                  'LIVE کا نشان اب زیادہ درست ہے۔'] },
    { v: 14, ver: '1.4', date: '6 Dec 2026',
      items: ['Counter: tap "Count" while reading to count your recitations.', 'A "What\'s new" page listing every update.'],
      ur: ['گنتی: پڑھتے وقت "گنتی" دبائیں اور اپنی تسبیحات گنیں۔', '"نیا کیا ہے" کا صفحہ، جس میں ہر تبدیلی درج ہے۔'],
      details: ['Counter: a "Count" button on the reading screen. Tap the big number for each recitation. Reset starts again from zero. The count is kept until you reset it.',
                'What\'s new page: the full list of changes in every version, opened from the main page.',
                'After an update, the pop-up now shows only the main points, with a link to the full list.'],
      detailsUr: ['گنتی: پڑھنے کی اسکرین پر "گنتی" کا بٹن۔ ہر بار پڑھنے پر بڑے ہندسے کو ٹیپ کریں۔ "صفر" سے گنتی دوبارہ شروع ہوتی ہے۔ گنتی اس وقت تک محفوظ رہتی ہے جب تک آپ خود صفر نہ کریں۔',
                  '"نیا کیا ہے" کا صفحہ: ہر ورژن کی تمام تبدیلیوں کی فہرست، جو مرکزی صفحے سے کھلتی ہے۔',
                  'اپ ڈیٹ کے بعد اب صرف اہم نکات دکھائے جاتے ہیں، مکمل فہرست کے لنک کے ساتھ۔'] },
    { v: 13, ver: '1.3', date: '6 Dec 2026',
      items: ['Urdu menus: choose English or اردو on the main page.', 'Double-tap a page to zoom in and out.', 'Name your bookmarks and open them from the main page.'],
      ur: ['اردو مینو: مرکزی صفحے پر English یا اردو منتخب کریں۔', 'صفحہ بڑا یا چھوٹا کرنے کے لیے دو بار ٹیپ کریں۔', 'اپنے بک مارکس کو نام دیں اور انہیں مرکزی صفحے سے کھولیں۔'],
      details: ['Urdu menus: choose English or اردو under "Language" on the main page. The choice is remembered.',
                'Double-tap a page to zoom in to twice the size. Double-tap again to zoom out.',
                'Bookmarks can be given a name, for example "After Fajr".',
                'Your bookmarks now appear on the main page, one tap away.',
                'The screen stays on while the app is open.',
                'Larger buttons at the top, and "Save page" is now "Save".'],
      detailsUr: ['اردو مینو: مرکزی صفحے پر "زبان" کے نیچے English یا اردو منتخب کریں۔ آپ کا انتخاب یاد رہتا ہے۔',
                  'صفحے کو دو بار ٹیپ کرنے سے وہ دگنا بڑا ہو جاتا ہے۔ دوبارہ دو بار ٹیپ کرنے سے واپس چھوٹا ہو جاتا ہے۔',
                  'بک مارکس کو نام دیا جا سکتا ہے، مثلاً "فجر کے بعد"۔',
                  'آپ کے بک مارکس اب مرکزی صفحے پر نظر آتے ہیں۔',
                  'ایپ کھلی ہو تو اسکرین بند نہیں ہوتی۔',
                  'اوپر کے بٹن بڑے کیے گئے، اور "Save page" اب "Save" ہے۔'] },
    { v: 12, ver: '1.2', date: '28 Nov 2026',
      items: ['Get a notification when a live majlis starts: open Bayans and tap "Notify me".', 'Watch the live majlis and recorded bayans inside the app.'],
      ur: ['لائیو مجلس شروع ہونے پر اطلاع حاصل کریں: بیانات کھولیں اور "مجھے اطلاع دیں" دبائیں۔', 'لائیو مجلس اور ریکارڈ شدہ بیانات ایپ کے اندر دیکھیں۔'],
      details: ['Live majlis notifications: open Bayans and tap "Notify me when a live majlis starts".',
                'A red LIVE badge and a "Watch live now" box appear while a majlis is live. It plays inside the app.',
                'Recorded bayans are listed by the date of the bayan, newest first.',
                'A "Subscribe on YouTube" button.',
                'The Back button returns to the main page, and asks before closing the app.',
                'A "What\'s new" box after updates, and the app version shown on the main page.',
                'Security improvements behind the scenes.'],
      detailsUr: ['لائیو مجلس کی اطلاعات: بیانات کھولیں اور "لائیو مجلس شروع ہونے پر مجھے اطلاع دیں" دبائیں۔',
                  'مجلس لائیو ہونے پر سرخ LIVE نشان اور "ابھی لائیو دیکھیں" کا خانہ نظر آتا ہے۔ یہ ایپ کے اندر ہی چلتا ہے۔',
                  'ریکارڈ شدہ بیانات بیان کی تاریخ کے حساب سے ہیں، تازہ ترین سب سے اوپر۔',
                  '"یوٹیوب پر سبسکرائب کریں" کا بٹن۔',
                  'Back بٹن مرکزی صفحے پر واپس لاتا ہے، اور ایپ بند کرنے سے پہلے پوچھتا ہے۔',
                  'اپ ڈیٹ کے بعد "نیا کیا ہے" کا خانہ، اور مرکزی صفحے پر ایپ کا ورژن۔',
                  'پس منظر میں حفاظتی بہتریاں۔'] },
    { v: 11, ver: '1.1', date: '28 Nov 2026',
      items: [], ur: [],
      details: ['New address: duabook.uk.',
                'A main page with the book and Bayans.',
                'Bayans: the latest talks from Imani Majalis on YouTube, played inside the app.',
                'Share a dua as pictures of its pages, with a link to the app.',
                'Share the app with a QR code.'],
      detailsUr: ['نیا پتہ: duabook.uk',
                  'مرکزی صفحہ، جس میں کتاب اور بیانات ہیں۔',
                  'بیانات: یوٹیوب پر ایمانی مجالس کے تازہ بیانات، جو ایپ کے اندر چلتے ہیں۔',
                  'دعا کو اس کے صفحات کی تصویروں کی صورت میں، ایپ کے لنک کے ساتھ شیئر کریں۔',
                  'QR کوڈ کے ذریعے ایپ شیئر کریں۔'] },
    { v: 10, ver: '1.0', date: '24 Nov 2026',
      items: [], ur: [],
      details: ['First release: the Complete Dua Book, every page exactly as printed.',
                'Works without internet once opened.',
                'Contents list, bookmarks and highlights.',
                'Scroll or page-by-page reading, and a dark mode.'],
      detailsUr: ['پہلا ورژن: مکمل دعا کی کتاب، ہر صفحہ بالکل ویسا جیسا چھپا ہے۔',
                  'ایک بار کھولنے کے بعد انٹرنیٹ کے بغیر چلتی ہے۔',
                  'فہرست، بک مارکس اور نشانات۔',
                  'اسکرول یا صفحہ بہ صفحہ پڑھنا، اور تاریک موڈ۔'] }
  ];
  var SEEN_KEY = 'duakitab.seen';

  /* ---------- saved state ---------- */
  function loadState() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    newUser = !s;
    if (!s || typeof s !== 'object') s = {};
    return {
      edition: s.edition || D.edition,
      last: s.last || D.contentsPage,
      mode: s.mode === 'paged' ? 'paged' : 'scroll',
      theme: s.theme || 'auto',
      marks: Array.isArray(s.marks) ? s.marks : [],
      hl: s.hl && typeof s.hl === 'object' ? s.hl : {},
      names: s.names && typeof s.names === 'object' ? s.names : {},   // bookmark names by page
      lang: s.lang === 'ur' ? 'ur' : 'en',
      count: s.count > 0 ? Math.floor(s.count) : 0,
      countAlert: s.countAlert !== false,   // milestone alerts on the counter (on unless turned off)
      audioPos: s.audioPos && typeof s.audioPos === 'object' ? s.audioPos : {},   // file -> {t, d, at}
      audioDone: s.audioDone && typeof s.audioDone === 'object' ? s.audioDone : {},
      audioMarks: Array.isArray(s.audioMarks) ? s.audioMarks : [],   // bookmarked audio bayans: [{file, date, title}]
      resumeOff: s.resumeOff > 0 ? s.resumeOff : 0,
      hijriFirst: !!s.hijriFirst,   // checklist: Islamic date shown large
      chk: s.chk && typeof s.chk === 'object' && s.chk.on && s.chk.days ? s.chk : { on: {}, days: {} },   // daily checklist: on {section: since day}, days {day: {t: tracked, d: done}}   // 'Continue listening' card closed; shows again after newer listening
      hintAt: s.hintAt || 0
    };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* Move bookmarks and highlights when a revised edition changes page numbers. */
  function migrate() {
    if (S.edition === D.edition) return;
    var m = (D.migrations || {})[String(S.edition)];
    if (m) {
      var map = function (p) { return (m.map && m.map[String(p)]) || +p; };
      var changed = m.changed || [], dropped = [], nh = {}, seen = {};
      S.marks = S.marks.map(map).filter(function (p) { if (seen[p]) return false; seen[p] = 1; return true; });
      Object.keys(S.hl).forEach(function (p) {
        var np = map(p);
        if (changed.indexOf(np) >= 0) dropped.push(np); else nh[np] = S.hl[p];
      });
      S.hl = nh; S.last = map(S.last);
      var nn = {}; Object.keys(S.names).forEach(function (p) { nn[map(p)] = S.names[p]; }); S.names = nn;
      if (dropped.length) setTimeout(function () {
        toast('New edition. Highlights were cleared on changed pages: ' + dropped.sort(function (a, b) { return a - b; }).join(', '), null, null, 9000);
      }, 1200);
    }
    S.edition = D.edition;
    S.last = Math.min(Math.max(1, S.last), D.pages);
    S.marks = S.marks.filter(function (p) { return p >= 1 && p <= D.pages; });
    save();
  }

  /* ---------- helpers ---------- */
  function pad3(n) { return ('00' + n).slice(-3); }
  function pageSrc(p) { return 'pages/e' + D.edition + '/' + pad3(p) + '.webp'; }
  function sectionOf(p) {
    var name = p < D.contentsPage ? 'Introduction' : 'Contents';
    name = tr(name);
    for (var i = 0; i < D.sections.length; i++) if (D.sections[i].page <= p) name = (lang === 'ur' && D.sections[i].ur) || D.sections[i].en;
    return name;
  }
  var toastTimer = null;
  function toast(msg, actionLabel, action, ms) {
    var t = $('toast'); t.textContent = '';
    var sp = document.createElement('span'); sp.textContent = tr(msg); t.appendChild(sp);
    if (actionLabel) {
      var b = document.createElement('button'); b.textContent = tr(actionLabel);
      b.onclick = function () { t.hidden = true; action(); }; t.appendChild(b);
    }
    t.hidden = false; clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 3500);
  }

  /* ---------- build pages ---------- */
  function buildPages() {
    var frag = document.createDocumentFragment();
    for (var p = 1; p <= D.pages; p++) {
      var pg = document.createElement('div'); pg.className = 'pg'; pg.dataset.p = p;
      var sh = document.createElement('div'); sh.className = 'sheet';
      var img = document.createElement('img');
      img.alt = 'Page ' + p; img.width = D.pageW; img.height = D.pageH; img.decoding = 'async';
      img.dataset.src = pageSrc(p);
      sh.appendChild(img);
      var zs = D.zones[String(p)];
      if (zs) zs.forEach(function (z) {
        var a = document.createElement('a'); a.className = 'zone'; a.href = '#';
        a.style.top = (z.y * 100) + '%'; a.style.height = (z.h * 100) + '%';
        a.dataset.to = z.to; a.setAttribute('aria-label', 'Go to page ' + z.to);
        sh.appendChild(a);
      });
      var hl = document.createElement('div'); hl.className = 'hl'; sh.appendChild(hl);
      var fl = document.createElement('div'); fl.className = 'mark-flag'; sh.appendChild(fl);
      pg.appendChild(sh); frag.appendChild(pg); pages.push(pg);
    }
    reader.appendChild(frag);
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (!e.isIntersecting) return;
        var im = e.target.querySelector('img');
        if (im.dataset.src) { im.src = im.dataset.src; delete im.dataset.src; }
        io.unobserve(e.target);
      });
    }, { root: reader, rootMargin: '200% 150%' });
    pages.forEach(function (pg) { io.observe(pg); });
    pages.forEach(function (pg) { drawBands(+pg.dataset.p); });
    S.marks.forEach(function (p) { if (pages[p - 1]) pages[p - 1].classList.add('marked'); });
  }

  /* ---------- position ---------- */
  function computeCur() {
    var i;
    if (S.mode === 'paged') {
      i = Math.round(Math.abs(reader.scrollLeft) / reader.clientWidth);
    } else {
      var first = pages[0].offsetTop;
      var step = pages.length > 1 ? pages[1].offsetTop - first : 1;
      i = Math.floor((reader.scrollTop + reader.clientHeight * 0.4) / step);
    }
    return Math.min(D.pages, Math.max(1, i + 1));
  }
  function goTo(p, remember) {
    p = Math.min(D.pages, Math.max(1, Math.round(p)));
    if (remember && p !== cur) { backTo = cur; showBack(); }
    var el = pages[p - 1];
    if (S.mode === 'paged') el.scrollIntoView({ block: 'nearest', inline: 'center' });
    else reader.scrollTop = el.offsetTop - pages[0].offsetTop;
    setCur(p);
  }
  function setCur(p) {
    cur = p;
    $('cur').textContent = p;
    $('prev').disabled = p <= 1; $('next').disabled = p >= D.pages;
    var on = S.marks.indexOf(p) >= 0;
    $('bSave').classList.toggle('on', on);
    $('saveLbl').textContent = tr(on ? 'Saved' : 'Save');
    if (S.last !== p) { S.last = p; save(); }
  }
  var ticking = false, quiet = 0;
  reader.addEventListener('scroll', function () {
    if (ticking || !D) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      if (Date.now() < quiet || !touched) return;   // until the reader touches the screen, only the app itself moves the page
      var p = computeCur(); if (p !== cur) setCur(p);
    });
  }, { passive: true });
  function showBack() {
    var b = $('backChip');
    if (backTo == null) { b.hidden = true; return; }
    b.textContent = tr('↩ Back to ' + (D.zones[String(backTo)] ? 'Contents' : 'page ' + backTo));
    b.hidden = false;
    clearTimeout(backTimer);
    backTimer = setTimeout(function () { backTo = null; b.hidden = true; }, 20000);
  }
  $('backChip').onclick = function () { var p = backTo; backTo = null; showBack(); goTo(p); };

  function setMode(mode) {
    var p = cur;
    S.mode = mode; save();
    quiet = Date.now() + 400;
    reader.classList.toggle('paged', mode === 'paged');
    Array.prototype.forEach.call($('modeSeg').children, function (b) { b.classList.toggle('on', b.dataset.mode === mode); });
    requestAnimationFrame(function () { goTo(p); });
  }
  window.addEventListener('resize', function () {
    if (!D || !pages.length) return;
    var p = cur; quiet = Date.now() + 400;
    requestAnimationFrame(function () { goTo(p); });
  });

  /* ---------- theme ---------- */
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  function isDark() { return S.theme === 'dark' || (S.theme === 'auto' && mq.matches); }
  function applyTheme() {
    document.documentElement.classList.toggle('dark', isDark());
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = isDark() ? '#0a2f1f' : '#0b3d27';
    Array.prototype.forEach.call($('themeSeg').children, function (b) { b.classList.toggle('on', b.dataset.theme === S.theme); });
  }
  if (mq.addEventListener) mq.addEventListener('change', function () { if (S) applyTheme(); });
  $('themeBtn').onclick = function () { S.theme = isDark() ? 'light' : 'dark'; save(); applyTheme(); };
  $('themeSeg').onclick = function (e) { var t = e.target.dataset.theme; if (t) { S.theme = t; save(); applyTheme(); } };
  $('modeSeg').onclick = function (e) { var m = e.target.dataset.mode; if (m) setMode(m); };

  /* ---------- bookmarks ---------- */
  function toggleMark(p) {
    var i = S.marks.indexOf(p);
    if (i >= 0) S.marks.splice(i, 1); else S.marks.push(p);
    S.marks.sort(function (a, b) { return a - b; });
    pages[p - 1].classList.toggle('marked', i < 0);
    save(); setCur(cur);
    return i < 0;
  }
  function nameMark(p) {
    var v = window.prompt(tr('Name for this bookmark (for example: After Fajr)'), S.names[p] || '');
    if (v === null) return;
    v = v.trim().slice(0, 40);
    if (v) S.names[p] = v; else delete S.names[p];
    save();
  }
  function markLabel(p) { return S.names[p] || sectionOf(p); }
  function removeMark(p) {                   // with Undo, which also brings the name back
    var name = S.names[p];
    toggleMark(p); delete S.names[p]; save();
    toast('Bookmark removed', 'Undo', function () {
      if (S.marks.indexOf(p) < 0) toggleMark(p);
      if (name) S.names[p] = name;
      save(); if (openPanel === 'marks') renderMarks(); if (openPanel === 'home') drawHomeMarks();
    }, 6000);
  }
  $('bSave').onclick = function () {
    if (openPanel === 'more') closePanel();
    var p = cur;
    if (S.marks.indexOf(p) >= 0) removeMark(p);
    else { toggleMark(p); toast('Page ' + p + ' bookmarked', 'Name it', function () { nameMark(p); }); }
  };
  function li(num, en, ur, onGo, onDel, isCur) {
    var l = document.createElement('li'); if (isCur) l.className = 'cur';
    var b = document.createElement('button'); b.className = 'go';
    var n = document.createElement('span'); n.className = 'num'; n.textContent = num;
    var t = document.createElement('span'); t.className = 'ttl';
    var e = document.createElement('span'); e.className = 'en'; e.textContent = en; t.appendChild(e);
    if (ur) { var u = document.createElement('span'); u.className = 'ur'; u.lang = 'ur'; u.textContent = ur; t.appendChild(u); }
    b.appendChild(n); b.appendChild(t); b.onclick = onGo; l.appendChild(b);
    if (onDel) { var d = document.createElement('button'); d.className = 'del'; d.textContent = tr('Remove'); d.onclick = onDel; l.appendChild(d); }
    return l;
  }
  function emptyLi(text) { var l = document.createElement('li'); var s = document.createElement('span'); s.className = 'empty'; s.textContent = tr(text); l.appendChild(s); return l; }
  function renderMarks() {
    var ul = $('marksList'); ul.textContent = '';
    if (!S.marks.length) ul.appendChild(emptyLi('No bookmarks yet. Tap "Save" on any page.'));
    S.marks.forEach(function (p) {
      var row = li(p, markLabel(p), '', function () { toPage(p); },
        function () { removeMark(p); renderMarks(); });
      var nb = document.createElement('button'); nb.className = 'ren'; nb.textContent = tr('Name');
      nb.onclick = function () { nameMark(p); renderMarks(); };
      row.insertBefore(nb, row.lastChild);
      ul.appendChild(row);
    });
    var hu = $('hlList'); hu.textContent = '';
    var hp = Object.keys(S.hl).map(Number).filter(function (p) { return S.hl[p] && S.hl[p].length; }).sort(function (a, b) { return a - b; });
    if (!hp.length) hu.appendChild(emptyLi('No highlights yet. Tap "More", then "Highlight", then slide your finger over a dua.'));
    hp.forEach(function (p) {
      var c = S.hl[p].length;
      hu.appendChild(li(p, tr(sectionOf(p) + ' (' + c + (c === 1 ? ' highlight)' : ' highlights)')), '', function () { toPage(p); }));
    });
      var au = $('audioMarksList'); au.textContent = '';
    if (!S.audioMarks.length) au.appendChild(emptyLi('No audio bayans bookmarked yet. Tap the bookmark icon on any audio bayan.'));
    S.audioMarks.forEach(function (m) {
      var dt = new Date(m.date + 'T12:00:00Z'), loc = lang === 'ur' ? 'ur-PK' : 'en-GB';
      au.appendChild(li('\u25B6', dt.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + m.title, '',
        function () { openAudio(m.file); },
        function () {
          var was = S.audioMarks.slice();
          S.audioMarks = S.audioMarks.filter(function (x) { return x.file !== m.file; }); save(); renderMarks();
          toast('Bookmark removed', 'Undo', function () { S.audioMarks = was; save(); if (openPanel === 'marks') renderMarks(); }, 6000);
        }));
    });

  }


  /* ---------- index ---------- */
  /* Other spellings and everyday words people search for. Never shown; the titles stay as printed in the book.
     Matched to a section by the start of its English title. */
  var FIND = [
    [/^Morning Duas/, 'fajr subah subha namaz salah salat sunnat prayer dawn صبح نماز'],
    [/after Fard/, 'farz namaz salah salat prayer fajr zuhr zohar dhuhr asr asar maghrib magrib isha esha ظہر عصر مغرب عشاء نماز'],
    [/after Fajr/, 'subah subha morning namaz salah salat prayer صبح نماز'],
    [/^Morning Azkaar/, 'subah subha azkar adhkar zikr dhikr ذکر'],
    [/^Day Azkaar/, 'din daily azkar adhkar zikr dhikr دن ذکر'],
    [/^Evening Azkaar/, 'sham shaam azkar adhkar zikr dhikr ذکر'],
    [/time of Asar/, 'asr namaz salah salat prayer عصر نماز'],
    [/after Maghrib/, 'magrib namaz salah salat prayer نماز'],
    [/^Night Azkaar/, 'raat azkar adhkar zikr dhikr isha esha ذکر عشاء'],
    [/Bedtime/, 'sleep sleeping sone sona neend night raat azkar adhkar نیند سونا رات'],
    [/^Tahujjad/, 'tahajjud tahajud tahajjad night raat namaz salah salat prayer رات نماز'],
    [/^Friday/, 'jumma jummah juma jumah jumuah'],
    [/Ramadan/, 'ramzan ramazan ramadhan roza rozah fasting fast روزہ'],
    [/^Eessal/, 'isal e sawab isaal esal esaal eesal eisal savab thawab'],
    [/^Salawat/, 'durood darood durud darud sharif khizri درود شریف'],
    [/^Isteghfar/, 'istighfar astaghfar astaghfirullah istigfar tawbah tauba toba forgiveness استغفار'],
    [/^Ayat-e/, 'ayat karima ayatul kareema karimah'],
    [/^Dua Noor/, 'dua e noor nur light']
  ];
  /* Small icon above each page number in the Index, by the section's first page. Any other section gets the open book. */
  var ICON = {
    rise: 'M3 18h18M6 15a6 6 0 0 1 12 0M12 4v3M4.5 8.5 6.3 10M19.5 8.5 17.7 10',
    sun: 'M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4',
    set: 'M3 17h18M6 14a6 6 0 0 1 12 0M7 20.5h10M12 2.5v4M10 4.8l2 2 2-2',
    moon: 'M19.5 14.3A8 8 0 0 1 9.7 4.5a8 8 0 1 0 9.8 9.8z',
    cal: 'M6 5.5h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2zM4 10h16M8.5 3.5v3M15.5 3.5v3',
    book: 'M12 6.5C10 5 7 4.7 4 5v13c3-.3 6 0 8 1.5 2-1.5 5-1.8 8-1.5V5c-3-.3-6 0-8 1.5zM12 6.5v13'
  };
  var ICON_OF = { 10: 'rise', 37: 'rise', 45: 'rise', 86: 'sun', 127: 'set', 158: 'sun', 160: 'set', 163: 'moon', 174: 'moon', 179: 'moon', 181: 'cal', 186: 'cal' };
  function sectionIcon(page) {
    var ns = 'http://www.w3.org/2000/svg', g = document.createElementNS(ns, 'svg'), d = document.createElementNS(ns, 'path');
    g.setAttribute('class', 'ln sec-ic'); g.setAttribute('viewBox', '0 0 24 24'); g.setAttribute('aria-hidden', 'true');
    d.setAttribute('d', ICON[ICON_OF[page] || 'book']); g.appendChild(d); return g;
  }
  function plain(t) {                        // same word however it is typed: case, apostrophes, dashes, Arabic letters and marks
    return t.toLowerCase().replace(/['\u2018\u2019`]/g, '').replace(/[-\u2013]/g, ' ').replace(/[\u064B-\u0652\u0670]/g, '')
      .replace(/\u064A/g, '\u06CC').replace(/\u0643/g, '\u06A9').replace(/\s+/g, ' ').trim();
  }
  function renderIndex() {
    var q = plain($('indexSearch').value), words = q.split(' ');
    var ul = $('indexList'); ul.textContent = '';
    var n = 0;
    D.sections.forEach(function (s) {
      var hay = plain(s.en + ' ' + s.ur + ' ' + FIND.filter(function (f) { return f[0].test(s.en); }).map(function (f) { return f[1]; }).join(' '));
      if (q && String(s.page).indexOf(q) !== 0 && !words.every(function (w) { return hay.indexOf(w) >= 0; })) return;
      n++;
      var row = li(s.page, s.en, s.ur, function () { toPage(s.page); }), num = row.querySelector('.num');
      num.insertBefore(sectionIcon(s.page), num.firstChild); ul.appendChild(row);
    });
    if (!n) ul.appendChild(emptyLi('Nothing found. Try another word.'));
  }
  $('indexSearch').oninput = renderIndex;

  /* ---------- highlights ---------- */
  function drawBands(p) {
    var layer = pages[p - 1].querySelector('.hl');
    layer.textContent = '';
    (S.hl[p] || []).forEach(function (r, i) {
      var b = document.createElement('div'); b.className = 'band'; b.dataset.i = i;
      b.style.left = r[0] * 100 + '%'; b.style.top = r[1] * 100 + '%';
      b.style.width = r[2] * 100 + '%'; b.style.height = r[3] * 100 + '%';
      layer.appendChild(b);
    });
  }
  function setHl(on) {
    document.body.classList.toggle('hl-on', on);
    $('bMore').classList.toggle('on', on);
    $('hlBanner').hidden = !on;
    if (on) document.body.classList.remove('bars-off');
  }
  $('bHl').onclick = function () { closePanel(); setHl(!document.body.classList.contains('hl-on')); };
  $('hlDone').onclick = function () { setHl(false); };
  var drag = null;
  function frac(layer, e) {
    var r = layer.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  }
  function rectOf(a, b) {
    var x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1]);
    if (h < 0.04) { y = Math.max(0, (a[1] + b[1]) / 2 - 0.03); h = 0.06; }   // a sideways drag makes a line-high band
    return [x, y, w, h].map(function (v) { return Math.round(v * 10000) / 10000; });
  }
  reader.addEventListener('pointerdown', function (e) {
    if (!document.body.classList.contains('hl-on')) return;
    var band = e.target.closest('.band'), layer = e.target.closest('.hl');
    if (!layer) return;
    var p = +layer.closest('.pg').dataset.p;
    if (band && !band.classList.contains('temp')) {
      var i = +band.dataset.i, removed = S.hl[p].splice(i, 1)[0];
      if (!S.hl[p].length) delete S.hl[p];
      save(); drawBands(p);
      toast('Highlight removed', 'Undo', function () { (S.hl[p] = S.hl[p] || []).push(removed); save(); drawBands(p); });
      e.preventDefault(); return;
    }
    var t = document.createElement('div'); t.className = 'band temp'; layer.appendChild(t);
    drag = { layer: layer, p: p, a: frac(layer, e), el: t, id: e.pointerId };
    try { layer.setPointerCapture(e.pointerId); } catch (x) {}
    e.preventDefault();
  });
  reader.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var r = rectOf(drag.a, frac(drag.layer, e));
    drag.el.style.left = r[0] * 100 + '%'; drag.el.style.top = r[1] * 100 + '%';
    drag.el.style.width = r[2] * 100 + '%'; drag.el.style.height = r[3] * 100 + '%';
  });
  function endDrag(e, cancel) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    var b = frac(d.layer, e), r = rectOf(d.a, b);
    d.el.remove();
    if (cancel || r[2] < 0.03) return;                 // a tap, not a drag
    (S.hl[d.p] = S.hl[d.p] || []).push(r); save(); drawBands(d.p);
  }
  reader.addEventListener('pointerup', function (e) { endDrag(e, false); });
  reader.addEventListener('pointercancel', function (e) { endDrag(e, true); });

  /* ---------- taps on the page ---------- */
  reader.addEventListener('click', function (e) {
    var z = e.target.closest('.zone');
    if (z) { e.preventDefault(); goTo(+z.dataset.to, true); return; }
    if (document.body.classList.contains('hl-on')) return;
    var now = Date.now();
    if (now - lastTap < 300 && Math.abs(e.clientX - lastX) < 40 && Math.abs(e.clientY - lastY) < 40) {
      lastTap = 0; document.body.classList.toggle('bars-off');      // undo the first tap's effect
      toggleZoom(e); return;
    }
    lastTap = now; lastX = e.clientX; lastY = e.clientY;
    document.body.classList.toggle('bars-off');
  });
  /* Zoom. A two-finger pinch resizes the page smoothly, following the fingers, to any size from normal to 3x.
     Double-tap glides between normal and double size. The page is really made larger (not the phone's own zoom),
     so the bars stay put and text stays sharp. */
  var lastTap = 0, lastX = 0, lastY = 0, zoomHinted = false, Z = 1, zoomAnim = 0;
  function applyZoom(z, cx, cy, pg) {          // set the size now, keeping the spot under (cx, cy) in place
    z = Math.max(1, Math.min(3, z));
    var sheet = pg.querySelector('.sheet'), r = sheet.getBoundingClientRect();
    var fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
    Z = z; reader.style.setProperty('--z', z);
    reader.classList.toggle('zoom', z > 1);
    quiet = Date.now() + 700;
    var box = S.mode === 'paged' ? pg : reader;
    var r2 = sheet.getBoundingClientRect();     // forces the new layout
    box.scrollLeft += r2.left + fx * r2.width - cx;
    box.scrollTop += r2.top + fy * r2.height - cy;
  }
  function settleZoom(pg) {                     // after the fingers lift or the glide ends
    if (Z < 1.08) {
      Z = 1; reader.style.setProperty('--z', 1); reader.classList.remove('zoom');
      if (S.mode === 'paged') { pg.scrollLeft = 0; pg.scrollTop = 0; } else reader.scrollLeft = 0;
    }
    quiet = Date.now() + 600;
    setTimeout(function () { var p = computeCur(); if (p !== cur && S.mode !== 'paged') setCur(p); }, 650);
    if (Z > 1 && !zoomHinted) { zoomHinted = true; toast('Zoomed in. Double-tap or pinch to zoom out.'); }
  }
  function glideZoom(to, cx, cy, pg) {          // smooth change over about a fifth of a second
    cancelAnimationFrame(zoomAnim);
    var from = Z, t0 = performance.now(), ms = 220;
    (function step(now) {
      var k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      applyZoom(from + (to - from) * e, cx, cy, pg);
      if (k < 1) zoomAnim = requestAnimationFrame(step); else settleZoom(pg);
    })(t0);
  }
  function toggleZoom(e) {
    var pg = e.target.closest('.pg'); if (!pg) return;
    glideZoom(Z > 1.05 ? 1 : 2, e.clientX, e.clientY, pg);
  }
  var pinch = null, pinchFrame = 0;
  function spread(t) { var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.sqrt(dx * dx + dy * dy); }
  reader.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 2 || document.body.classList.contains('hl-on')) return;
    cancelAnimationFrame(zoomAnim);
    var el = e.touches[0].target;
    pinch = { d: spread(e.touches), z: Z, moved: false, pg: (el.closest && el.closest('.pg')) || pages[cur - 1] };
  }, { passive: true });
  reader.addEventListener('touchmove', function (e) {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();                                   // our zoom, not the phone's
    pinch.now = spread(e.touches);
    pinch.cx = (e.touches[0].clientX + e.touches[1].clientX) / 2; pinch.cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    if (pinch.d < 10 || pinchFrame) return;
    pinchFrame = requestAnimationFrame(function () {      // at most one resize per screen refresh
      pinchFrame = 0;
      if (!pinch) return;
      pinch.moved = true;
      applyZoom(pinch.z * pinch.now / pinch.d, pinch.cx, pinch.cy, pinch.pg);
    });
  }, { passive: false });
  function endPinch(e) {
    if (!pinch || e.touches.length >= 2) return;
    var p = pinch; pinch = null; lastTap = 0;
    if (p.moved) settleZoom(p.pg);
  }
  reader.addEventListener('touchend', endPinch); reader.addEventListener('touchcancel', endPinch);
  /* Counter: a plain count of recitations. It does not know which dua is being read, so there is no target. */
  function drawCount() { $('countNum').textContent = S.count; }
  function setCounting(on) {
    document.body.classList.toggle('counting', on); $('countOpen').classList.toggle('on', on);
    if (on) { document.body.classList.remove('bars-off'); drawCount(); drawCntAlert(); }
  }
  var countAt = 0;
  $('countOpen').onclick = function () {
    if (openPanel) closePanel();
    if (Date.now() - countAt < 600) return;      // an accidental double tap must not close it again
    countAt = Date.now(); setCounting(!document.body.classList.contains('counting'));
  };
  $('countClose').onclick = function () { setCounting(false); };
  $('hCount').onclick = function () { openBook(); setCounting(true); };
  /* Milestone alerts: vibrate (Android) or a soft beep (iPhone, which cannot vibrate from a web app), and the button changes colour for a moment. */
  var CNT_MARKS = { 3: 1, 7: 1, 10: 1, 33: 2, 70: 1, 313: 2, 450: 1 }, cntAudio = null, cntTimer = 0;
  function cntMark(n) { return CNT_MARKS[n] || (n % 100 === 0 ? (n % 1000 === 0 ? 2 : 1) : 0); }   // the list, plus every 100
  function cntBeep(times) {
    try {
      cntAudio = cntAudio || new (window.AudioContext || window.webkitAudioContext)();
      if (cntAudio.state === 'suspended') cntAudio.resume();
      for (var i = 0; i < times; i++) {
        var o = cntAudio.createOscillator(), g = cntAudio.createGain(), t = cntAudio.currentTime + i * 0.22;
        o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(cntAudio.destination);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.start(t); o.stop(t + 0.18);
      }
    } catch (e) {}
  }
  function drawCntAlert() { var b = $('countAlert'); b.classList.toggle('off', !S.countAlert); b.setAttribute('aria-pressed', S.countAlert); b.querySelector('span').textContent = tr(S.countAlert ? 'Alerts on' : 'Alerts off'); }
  $('countAlert').onclick = function () { S.countAlert = !S.countAlert; save(); drawCntAlert(); toast(S.countAlert ? 'Alert at 3, 7, 10, 33, 70, 313, 450 and every 100' : 'Counter alerts off'); };
  $('countTap').onclick = function () {
    S.count++; save(); drawCount();
    var m = S.countAlert ? cntMark(S.count) : 0;
    if (m) {
      var tap = $('countTap'); tap.classList.add('mark');
      clearTimeout(cntTimer); cntTimer = setTimeout(function () { tap.classList.remove('mark'); }, 700);
      if (navigator.vibrate) navigator.vibrate(m === 2 ? [160, 90, 160] : 140); else cntBeep(m);
    } else if (navigator.vibrate) navigator.vibrate(8);
  };
  $('countReset').onclick = function () {
    var was = S.count; if (!was) return;
    S.count = 0; save(); drawCount();
    toast('Count reset to zero', 'Undo', function () { S.count = was; save(); drawCount(); });
  };
  /* Keep the screen on while the app is open (released automatically when the app is hidden). */
  function keepAwake() {
    if ('wakeLock' in navigator && !document.hidden) navigator.wakeLock.request('screen').catch(function () {});
  }
  keepAwake();
  document.addEventListener('visibilitychange', keepAwake);
  $('prev').onclick = function () { goTo(cur - 1); };
  $('next').onclick = function () { goTo(cur + 1); };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!$('newDlg').hidden) closeNew();
      else if (openPanel && openPanel !== 'home') closePanel();
      else if (document.body.classList.contains('hl-on')) setHl(false);
      else if (document.body.classList.contains('counting')) setCounting(false);
      return;
    }
    if (openPanel || e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft' || e.key === 'PageDown') { goTo(cur + 1); e.preventDefault(); }
    if (e.key === 'ArrowRight' || e.key === 'PageUp') { goTo(cur - 1); e.preventDefault(); }
  });

  /* ---------- panels ---------- */
  /* Screens and the Back button.
     History: [base] = main page level, [guard] = reading the book, [panel] = a screen on top.
     The main page (home) is the root: Bayans etc. return to it; Back on it asks before closing. */
  var HOME_CHILD = { bayans: 1, appShare: 1, install: 1, changes: 1, audio: 1, check: 1, bkDlg: 1, settings: 1 };
  /* Index and Bookmarks open from the main page or from the book: viaHome says which, so Back returns to the right one.
     Screens opened from Settings go back to Settings. */
  var closing = false, leaving = false, afterClose = null, viaHome = false, viaSettings = false;
  function homeKid() { return HOME_CHILD[openPanel] || viaHome; }
  function goUp() { if (viaSettings) showPanel('settings'); else showHome(); }
  function showPanel(id, fromHome) {
    var had = !!openPanel && openPanel !== 'exitDlg';   // the close question has no history entry of its own
    var fromSet = openPanel === 'settings' && (id === 'install' || id === 'bkDlg');
    if (openPanel) hidePanel();
    leaving = false; viaHome = !!fromHome; viaSettings = fromSet;
    if (id === 'index' || id === 'marks') {
      $(id).classList.toggle('full', viaHome);
      $(id).querySelector('.close').textContent = tr(viaHome ? '‹ Home' : 'Close');
    }
    document.body.classList.toggle('more-open', id === 'more');
    openPanel = id; $(id).hidden = false; $('scrim').hidden = false;
    var st = history.state || {};
    try {
      if (had || (id === 'home' && st.guard)) history.replaceState({ panel: id }, '');
      else if (!touched) armPending = true;      // Chrome ignores Back steps added before the first touch
      else history.pushState({ panel: id }, '');
    } catch (e) {}
  }
  /* Android Chrome skips history entries made before the user has touched the page, so the first
     Back step (main page -> "Close Dua Kitab?") is added at the first touch instead of at opening. */
  var touched = false, armPending = false;
  function firstTouch() {
    if (touched) return; touched = true;
    ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (t) { document.removeEventListener(t, firstTouch, true); });
    try {
      if (armPending && openPanel) history.pushState({ panel: openPanel }, '');
      else if (deepGuard && !openPanel) history.pushState({ guard: 1 }, '');
    } catch (e) {}
    armPending = false;
  }
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (t) { document.addEventListener(t, firstTouch, true); });
  /* If the page layout settled late (slow start), put the reader back on the remembered page. */
  window.addEventListener('load', function () {
    setTimeout(function () { if (D && !touched && !reader.classList.contains('zoom')) { quiet = Date.now() + 500; goTo(cur); } }, 300);
  });
  var deepGuard = false;
  function hidePanel() { if (!openPanel) return; if (openPanel === 'bayans') stopPlayer(); if (openPanel === 'audio') stopAudio(); $(openPanel).hidden = true; $('scrim').hidden = true; openPanel = null; document.body.classList.remove('more-open'); }
  function closePanel() {
    if (!openPanel) return;
    if (openPanel === 'exitDlg' || homeKid()) { goUp(); return; }
    if (openPanel === 'home') { openBook(); return; }
    hidePanel();
    try { if (history.state && history.state.panel) { closing = true; history.back(); } } catch (e) {}
  }
  function openBook() {                       // from the main page into the book
    hidePanel();
    try { history.replaceState({ guard: 1 }, ''); } catch (e) {}
  }
  function toPage(p) {                       // from a list to a page of the book
    if (homeKid()) openBook(); else closePanel();
    goTo(p, true);
  }
  window.addEventListener('popstate', function () {
    if (!$('newDlg').hidden) closeNew();
    if (closing) { closing = false; var f = afterClose; afterClose = null; if (f) f(); return; }
    if (!D || leaving) return;
    if (openPanel === 'home') {               // Back on the main page: ask before closing (no new history entry)
      hidePanel(); openPanel = 'exitDlg'; $('exitDlg').hidden = false; $('scrim').hidden = false; return;
    }
    if (openPanel === 'exitDlg') { hidePanel(); return; }
    if (openPanel && !homeKid()) { hidePanel(); return; }   // Index, Bookmarks... opened from the book: back to the page
    var up = openPanel ? goUp : showHome;
    hidePanel(); up();                        // Bayans or the book itself: back to the main page
  });
  $('exitStay').onclick = closePanel;
  $('exitGo').onclick = function () {
    leaving = true; hidePanel();
    openPanel = 'home'; $('home').hidden = false; $('scrim').hidden = false;   // stay on the main page, no new history entry
    try { window.close(); } catch (e) {}
    setTimeout(function () { toast('Press Back once more to close.', null, null, 4000); }, 300);
  };
  $('scrim').onclick = closePanel;
  document.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closePanel(); });

  $('bHome').onclick = function () {
    if (openPanel === 'more') { afterClose = showHome; closePanel(); } else showHome();
  };
  $('bIndex').onclick = function () { $('indexSearch').value = ''; renderIndex(); showPanel('index'); };
  $('bMarks').onclick = function () { renderMarks(); showPanel('marks'); };
  $('bMore').onclick = function () { if (openPanel === 'more') closePanel(); else showPanel('more'); };
  $('hIndex').onclick = function () { $('indexSearch').value = ''; renderIndex(); showPanel('index', true); };
  $('hMarks').onclick = function () { renderMarks(); showPanel('marks', true); };
  $('hSettings').onclick = function () { bkShowInfo(); showPanel('settings'); };
  $('pageBtn').onclick = function () {
    $('gotoInput').value = ''; showPanel('goto');
    setTimeout(function () { $('gotoInput').focus(); }, 50);
  };
  $('gotoForm').onsubmit = function (e) {
    e.preventDefault();
    var v = parseInt($('gotoInput').value, 10);
    if (!v || v < 1 || v > D.pages) { toast('Enter a page from 1 to ' + D.pages); return; }
    closePanel(); goTo(v, true);
  };
  function whatsNew(isNewUser) {
    var loud = WHATS_NEW.filter(function (e) { return !e.quiet; });
    var latest = loud.reduce(function (m, e) { return Math.max(m, e.v); }, 0);
    var seen = +(localStorage.getItem(SEEN_KEY) || 0);
    try { localStorage.setItem(SEEN_KEY, String(latest)); } catch (e) {}
    if (isNewUser || seen >= latest) return;
    var list = $('newList'); list.textContent = ''; var shown = 0;
    loud.filter(function (e) { return e.v > seen; }).sort(function (a, b) { return b.v - a.v; }).forEach(function (e) {
      (lang === 'ur' && e.ur ? e.ur : e.items).forEach(function (t) {
        if (shown >= 4) return; shown++;
        var li = document.createElement('li'); li.textContent = t; list.appendChild(li);
      });
    });
    $('newTitle').textContent = tr("What's new in version " + loud.reduce(function (m, e) { return e.v > m.v ? e : m; }).ver);
    $('newDlg').hidden = false; $('scrim').hidden = false;      // over the main page, no history entry
  }
  /* The full "What's new" page: every version, newest first. */
  function showChanges() {
    var box = $('changesList'); box.textContent = '';
    WHATS_NEW.slice().sort(function (a, b) { return b.v - a.v; }).forEach(function (e) {
      var h = document.createElement('h3'); h.textContent = tr('Version') + ' ' + e.ver;
      var d = document.createElement('small'); d.textContent = e.date; d.dir = 'ltr'; h.appendChild(d);
      var ul = document.createElement('ul'); ul.className = 'new-list';
      (lang === 'ur' && e.detailsUr ? e.detailsUr : e.details).forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
      box.appendChild(h); box.appendChild(ul);
    });
    showPanel('changes');
  }
  $('hChanges').onclick = showChanges;
  function closeNew() { $('newDlg').hidden = true; if (!openPanel) $('scrim').hidden = true; }
  $('newOk').onclick = closeNew;
  $('newGo').onclick = function () { closeNew(); showChanges(); };
  function drawHomeMarks() {
    var box = $('homeMarks'), list = $('homeMarksList'); list.textContent = '';
    S.marks.slice(0, 12).forEach(function (p) {
      var b = document.createElement('button'); b.className = 'chip';
      var t = document.createElement('span'); t.textContent = markLabel(p);
      var n = document.createElement('small'); n.textContent = tr('Page ' + p);
      b.appendChild(t); b.appendChild(n);
      b.onclick = function () { openBook(); goTo(p, true); };
      list.appendChild(b);
    });
    box.hidden = !S.marks.length;
  }
  function showHome() {
    $('tBook1Sub').textContent = tr(cur > 1 && !(newUser && cur === D.contentsPage) ? 'Continue at page ' + cur : 'Open the book');
    drawHomeMarks(); ckTile();
    showPanel('home');
    checkLive();
  }
  $('tBook1').onclick = openBook;
  $('langSeg').onclick = function (e) {
    var l = e.target.dataset.lang; if (!l || l === S.lang) return;
    S.lang = l; save(); location.reload();
  };
  $('hShare').onclick = function () { showPanel('appShare'); };
  $('appShareLink').onclick = function () {
    var url = SITE;
    if (navigator.share) navigator.share({ title: D.title, text: 'Dua Kitab: the Complete Dua Book on your phone. Works offline.', url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('Link copied'); });
    else toast(url, null, null, 8000);
  };
  /* ---------- Urdu menus ---------- */
  var UR = {
    'Alerts on': 'الرٹ آن', 'Alerts off': 'الرٹ بند', 'Counter alerts off': 'الرٹ بند کر دیے گئے',
    'Alert at 3, 7, 10, 33, 70, 313, 450 and every 100': '3، 7، 10، 33، 70، 313، 450 اور ہر 100 پر الرٹ',
    'Backup': 'بیک اپ', 'Save backup': 'بیک اپ محفوظ کریں', 'Restore backup': 'بیک اپ واپس لائیں',
    'Keep a copy of your bookmarks, highlights, counter, checklist and settings.': 'اپنے بک مارکس، نشانات، گنتی، چیک لسٹ اور سیٹنگز کی کاپی محفوظ رکھیں۔',
    'Restore this backup?': 'یہ بیک اپ واپس لائیں؟', 'It replaces what is on this phone now.': 'اس سے اس فون پر موجود موجودہ معلومات بدل جائیں گی۔',
    'Cancel': 'منسوخ', 'Restore': 'واپس لائیں', 'today': 'آج', 'Saved on ': 'محفوظ کیا گیا: ',
    'Backup saved in your Downloads': 'بیک اپ آپ کے ڈاؤن لوڈز میں محفوظ ہو گیا', 'This is not a Dua Kitab backup file.': 'یہ دعا کی کتاب کی بیک اپ فائل نہیں ہے۔',
    'Could not restore. Please try again.': 'واپس نہیں آ سکا۔ دوبارہ کوشش کریں۔', 'Restored. Opening the app again...': 'واپس آ گیا۔ ایپ دوبارہ کھل رہی ہے...',
    'Language, reading style and display': 'زبان، پڑھنے کا انداز اور ڈسپلے',
    'Bookmarks and highlights are saved on this phone only. Use Backup to keep a copy.': 'بک مارکس اور نشانات صرف اسی فون پر محفوظ ہوتے ہیں۔ کاپی کے لیے بیک اپ استعمال کریں۔',
    'Daily checklist': 'روزانہ چیک لسٹ', 'Track your daily duas': 'روزانہ کی دعاؤں کا حساب رکھیں', 'Daily': 'روزانہ', 'Completed': 'مکمل', 'Switch date': 'تاریخ بدلیں', 'Optional today': 'آج اختیاری',
    'Edit list': 'منتخب کریں', 'Today': 'آج', 'History': 'ریکارڈ', 'Choose sections': 'حصے منتخب کریں', 'Nothing due today': 'آج کچھ باقی نہیں',
    'Choose the sections you read every day': 'وہ حصے منتخب کریں جو آپ روز پڑھتے ہیں',
    'Then tick them off each day. Your record stays on this phone.': 'پھر روز ان پر نشان لگائیں۔ آپ کا ریکارڈ اسی فون پر رہتا ہے۔',
    'Nothing due today. Friday and Ramadan duas appear on their days.': 'آج کچھ باقی نہیں۔ جمعہ اور رمضان کی دعائیں اپنے دنوں میں نظر آتی ہیں۔',
    'All done for today, MashaAllah': 'آج کے سب مکمل، ماشاءاللہ', 'May Allah accept it.': 'اللہ قبول فرمائے۔',
    'Pick the sections you read every day. You can change this any time.': 'وہ حصے منتخب کریں جو آپ روز پڑھتے ہیں۔ یہ کسی بھی وقت بدل سکتے ہیں۔',
    'Fridays only': 'صرف جمعہ', 'In Ramadan': 'رمضان میں', 'Last 7 days': 'پچھلے 7 دن', 'No record yet': 'ابھی کوئی ریکارڈ نہیں',
    'Missed (qaza)': 'قضا', 'Today, still open': 'آج، ابھی باقی', 'Earlier week': 'پچھلا ہفتہ', 'Later week': 'اگلا ہفتہ',
    'Home': 'ہوم', 'Index': 'فہرست', 'Bookmarks': 'بک مارکس', 'Save': 'محفوظ', 'Saved': '✓ محفوظ', 'Highlight': 'نشان', 'Share': 'شیئر',
    '‹ Prev': '‹ پچھلا', 'Next ›': 'اگلا ›', 'Done': 'ٹھیک',
    'Highlight is on. Slide your finger over a dua. Tap a highlight to remove it.': 'نشان لگانا آن ہے۔ دعا پر انگلی پھیریں۔ نشان ہٹانے کے لیے اس پر ٹیپ کریں۔',
    'Dua Kitab': 'دعا کی کتاب', 'Open the book': 'کتاب کھولیں', 'Bayans': 'بیانات', 'Latest talks on YouTube': 'یوٹیوب پر تازہ بیانات', 'Imani Majalis': 'ایمانی مجالس',
    'Reading style': 'پڑھنے کا انداز', 'Scroll': 'اسکرول', 'Page by page': 'صفحہ بہ صفحہ', 'Light or dark': 'ڈسپلے', 'Same as phone': 'خودکار', 'Light': 'روشن', 'Dark': 'تاریک',
    'Share and install': 'شیئر اور انسٹال', 'Notify me when a live majlis starts': 'لائیو مجلس شروع ہونے پر مجھے اطلاع دیں', 'Share app': 'ایپ شیئر کریں', 'Settings': 'سیٹنگز', 'More': 'مزید', 'Checklist': 'چیک لسٹ', 'Counter': 'گنتی', 'Find a dua': 'دعا تلاش کریں', 'Add to home screen': 'انسٹال کرنے کا طریقہ',
    'Bookmarks and highlights are saved on this phone only.': 'بک مارکس اور نشانات صرف اسی فون میں محفوظ ہوتے ہیں۔',
    'Contents': 'فہرست', 'Close': 'بند کریں', 'Highlighted pages': 'نشان زدہ صفحات', 'Your bookmarks': 'آپ کے بک مارکس',
    'Share Dua Kitab': 'دعا کی کتاب شیئر کریں', 'Send the link': 'لنک بھیجیں',
    'Someone next to you can point their phone camera at this code to open the app.': 'آپ کے ساتھ موجود شخص اپنے فون کا کیمرہ اس کوڈ پر کر کے ایپ کھول سکتا ہے۔',
    'Share this dua': 'یہ دعا شیئر کریں', '− Remove last page': '− آخری صفحہ ہٹائیں', '+ Next page': '+ اگلا صفحہ',
    'If the dua carries on over the page, tap "+ Next page" until all of it is included. The pages are sent as pictures, in order, with a link to the app.': 'اگر دعا اگلے صفحے تک جاتی ہے تو "+ اگلا صفحہ" دباتے رہیں یہاں تک کہ پوری دعا شامل ہو جائے۔ صفحات ترتیب سے تصویروں کی صورت میں، ایپ کے لنک کے ساتھ بھیجے جاتے ہیں۔',
    'Cancel': 'منسوخ', '‹ Home': '‹ ہوم', 'Watch live now': 'ابھی لائیو دیکھیں', 'Live Majlis': 'لائیو مجلس',
    'The live majlis will show here when it starts.': 'لائیو مجلس شروع ہونے پر یہاں نظر آئے گی۔',
    'Send me a test notification': 'مجھے آزمائشی اطلاع بھیجیں', 'Recorded bayans': 'ریکارڈ شدہ بیانات', 'Subscribe on YouTube': 'یوٹیوب پر سبسکرائب کریں',
    "Tap the bell 🔔 there to get YouTube's own alerts": 'یوٹیوب کی اپنی اطلاعات کے لیے وہاں گھنٹی 🔔 دبائیں', 'See all bayans on YouTube': 'تمام بیانات یوٹیوب پر دیکھیں',
    'OK': 'ٹھیک ہے', 'Close Dua Kitab?': 'دعا کی کتاب بند کریں؟', 'Are you sure you want to close the app?': 'کیا آپ واقعی ایپ بند کرنا چاہتے ہیں؟', 'Stay': 'رہنے دیں', 'Go': 'جائیں',
    'Add to your home screen': 'ہوم اسکرین پر شامل کریں', 'iPhone or iPad': 'آئی فون یا آئی پیڈ', 'Android': 'اینڈرائیڈ', 'Install now': 'ابھی انسٹال کریں',
    'Once added, it opens like a normal app and works without internet.': 'شامل کرنے کے بعد یہ عام ایپ کی طرح کھلتی ہے اور انٹرنیٹ کے بغیر بھی چلتی ہے۔',
    'Add this book to your home screen to read offline.': 'آف لائن پڑھنے کے لیے یہ کتاب اپنی ہوم اسکرین پر شامل کریں۔', 'Show me': 'دکھائیں',
    'Bookmark removed': 'بک مارک ہٹا دیا گیا', 'Remove': 'ہٹائیں', 'Name': 'نام', 'Name it': 'نام دیں',
    'No bookmarks yet. Tap "Save" on any page.': 'ابھی کوئی بک مارک نہیں۔ کسی بھی صفحے پر "محفوظ" دبائیں۔',
    'No highlights yet. Tap "More", then "Highlight", then slide your finger over a dua.': 'ابھی کوئی نشان نہیں۔ "مزید" دبائیں، پھر "نشان" دبائیں، پھر دعا پر انگلی پھیریں۔',
    'Nothing found. Try another word.': 'کوئی حصہ نہیں ملا۔', 'Highlight removed': 'نشان ہٹا دیا گیا', 'Undo': 'واپس',
    'Press Back once more to close.': 'بند کرنے کے لیے ایک بار پھر Back دبائیں۔', 'Link copied': 'لنک کاپی ہو گیا',
    'Preparing...': 'تیاری ہو رہی ہے...', 'Share link': 'لنک شیئر کریں', 'Share 1 page': '1 صفحہ شیئر کریں',
    'Loading the latest bayans...': 'تازہ بیانات لوڈ ہو رہے ہیں...',
    'Could not load the bayans. They need an internet connection. Please try again later.': 'بیانات لوڈ نہیں ہو سکے۔ ان کے لیے انٹرنیٹ ضروری ہے۔ بعد میں دوبارہ کوشش کریں۔',
    'Test sent. It should arrive within a few seconds.': 'آزمائشی اطلاع بھیج دی گئی۔ چند سیکنڈ میں پہنچ جائے گی۔',
    'The test could not be delivered. Turn notifications off and on again.': 'آزمائشی اطلاع نہیں پہنچ سکی۔ اطلاعات بند کر کے دوبارہ آن کریں۔',
    'The test could not be sent. Please try again later.': 'آزمائشی اطلاع نہیں بھیجی جا سکی۔ بعد میں کوشش کریں۔',
    'Offline reading is not supported in this browser.': 'اس براؤزر میں آف لائن پڑھنا ممکن نہیں۔',
    'Done. You will get a notification when a live majlis starts.': 'ہو گیا۔ لائیو مجلس شروع ہونے پر آپ کو اطلاع ملے گی۔',
    'Live notifications turned off.': 'لائیو اطلاعات بند کر دی گئیں۔',
    'Notifications are blocked for this app. Allow them in the phone settings, then tap again.': 'اس ایپ کی اطلاعات بند ہیں۔ فون کی سیٹنگز میں اجازت دیں، پھر دوبارہ ٹیپ کریں۔',
    'Could not turn on notifications right now. Please try again later.': 'اس وقت اطلاعات آن نہیں ہو سکیں۔ بعد میں کوشش کریں۔',
    'On iPhone: first add the app to your Home Screen (Share, then Add to Home Screen), open it from there, then tap this button.': 'آئی فون پر: پہلے ایپ کو ہوم اسکرین پر شامل کریں (Share، پھر Add to Home Screen)، وہاں سے کھولیں، پھر یہ بٹن دبائیں۔',
    'This phone or browser cannot show notifications.': 'یہ فون یا براؤزر اطلاعات نہیں دکھا سکتا۔',
    'Zoomed in. Double-tap or pinch to zoom out.': 'صفحہ بڑا کر دیا گیا۔ چھوٹا کرنے کے لیے دو بار ٹیپ کریں یا دو انگلیوں سے سمیٹیں۔',
    'Introduction': 'تعارف', '↩ Back to Contents': '↩ واپس فہرست', 'Open Bayans': 'بیانات کھولیں',
    'Name for this bookmark (for example: After Fajr)': 'اس بک مارک کا نام (مثلاً: فجر کے بعد)',
    "What's new": 'نیا کیا ہے', 'See all changes': 'تمام تبدیلیاں دیکھیں', "See what's new": 'دیکھیں نیا کیا ہے', 'Version': 'ورژن',
    'Audio bayans': 'آڈیو بیانات', 'Listen or download': 'سنیں یا ڈاؤن لوڈ کریں', 'Play': 'چلائیں', 'Download': 'ڈاؤن لوڈ',
    'Play here, or download the MP3 to keep on your phone. MP3 files also play on simple phones and MP3 players.': 'یہاں سنیں، یا MP3 ڈاؤن لوڈ کر کے اپنے فون میں رکھیں۔ MP3 فائلیں سادہ موبائل اور MP3 پلیئر پر بھی چلتی ہیں۔',
    'Search by date or title': 'تاریخ یا عنوان سے تلاش کریں', 'Nothing matches your search.': 'تلاش سے کچھ نہیں ملا۔', 'No audio bayans yet.': 'ابھی کوئی آڈیو بیان نہیں۔',
    'Loading...': 'لوڈ ہو رہا ہے...', 'Could not load the audio bayans. They need an internet connection.': 'آڈیو بیانات لوڈ نہیں ہو سکے۔ ان کے لیے انٹرنیٹ ضروری ہے۔',
    'Bookmark': 'بک مارک', 'This audio bayan is no longer available.': 'یہ آڈیو بیان اب دستیاب نہیں۔', 'Audio bayan bookmarked': 'آڈیو بیان محفوظ ہو گیا', 'No audio bayans bookmarked yet. Tap the bookmark icon on any audio bayan.': 'ابھی کوئی آڈیو بیان محفوظ نہیں۔ کسی بھی آڈیو بیان پر بک مارک کا نشان دبائیں۔',
    'Continue listening': 'سننا جاری رکھیں', 'Resume': 'جاری رکھیں', 'Listened': 'سن لیا', 'Ready to share': 'شیئر کے لیے تیار', 'Tap Share, then paste the copied message in the chat.': 'شیئر دبائیں، پھر کاپی شدہ پیغام چیٹ میں پیسٹ کریں۔', 'Could not prepare the file. Check your internet.': 'فائل تیار نہیں ہو سکی۔ انٹرنیٹ چیک کریں۔',
    'Count': 'گنتی', 'Tap to count': 'گننے کے لیے ٹیپ کریں', 'Reset': 'صفر', 'Count reset to zero': 'گنتی صفر کر دی گئی'
  };
  var UR_PATTERNS = [
    [/^Last backup: (.+)$/, 'آخری بیک اپ: $1'], [/^(\d+) days? ago$/, '$1 دن پہلے'], [/^(\d+) bookmarks?$/, '$1 بک مارک'],
    [/^(\d+) highlighted pages?$/, '$1 نشان زدہ صفحات'], [/^(\d+) audio bookmarks?$/, '$1 آڈیو بک مارک'], [/^(\d+) bayans? in progress$/, '$1 بیان جاری'],
    [/^Checklist: (\d+) sections?, (\d+) days? of history$/, 'چیک لسٹ: $1 حصے، $2 دن کا ریکارڈ'], [/^Counter at (\d+)$/, 'گنتی: $1'], [/^Reading at page (\d+)$/, 'صفحہ $1 پر پڑھائی'],
        [/^(\d+) of (\d+) done today$/, 'آج $2 میں سے $1 مکمل'], 
    [/^(\d+) done · (\d+) missed \(qaza\)$/, '$1 مکمل · $2 قضا'], [/^p\. (\d+)$/, 'ص $1'], [/^Open page (\d+)$/, 'صفحہ $1 کھولیں'],
        [/^Page (\d+) bookmarked$/, 'صفحہ $1 محفوظ ہو گیا'], [/^Page (\d+)$/, 'صفحہ $1'], [/^Continue at page (\d+)$/, 'صفحہ $1 سے جاری رکھیں'],
    [/^↩ Back to page (\d+)$/, '↩ واپس صفحہ $1'], [/^Enter a page from 1 to (\d+)$/, '1 سے $1 تک صفحہ نمبر لکھیں'],
    [/^Share (\d+) pages$/, '$1 صفحات شیئر کریں'], [/^Latest (\d+)\. Tap one to play\.$/, 'تازہ $1 بیانات۔ چلانے کے لیے ٹیپ کریں۔'],
    [/^Saved for offline reading: all (\d+) pages\.$/, 'آف لائن پڑھنے کے لیے محفوظ: تمام $1 صفحات۔'],
    [/^Saving for offline reading: (\d+) of (\d+) pages\.$/, 'آف لائن کے لیے محفوظ ہو رہا ہے: $2 میں سے $1 صفحات۔'],
    [/^App version (.+?) \((.+?)\)\. Book edition (\d+) \((.+?)\)\.$/, 'ایپ ورژن $1 ($2)۔ کتاب ایڈیشن $3 ($4)۔'],
    [/^What's new in version (.+)$/, 'ورژن $1 میں نیا'],
    [/^New edition\. Highlights were cleared on changed pages: (.+)$/, 'نیا ایڈیشن۔ بدلے ہوئے صفحات سے نشانات ہٹا دیے گئے: $1'],
    [/^(.+) \((\d+) highlights?\)$/, '$1 ($2 نشان)']
  ];
  var lang = 'en';
  function tr(s) {
    if (lang !== 'ur' || typeof s !== 'string') return s;
    if (UR[s]) return UR[s];
    for (var i = 0; i < UR_PATTERNS.length; i++) if (UR_PATTERNS[i][0].test(s)) return s.replace(UR_PATTERNS[i][0], UR_PATTERNS[i][1]);
    return s;
  }
  var UR_ARIA = { 'Previous page': 'پچھلا', 'Next page': 'اگلا', 'Dark mode on or off': 'تاریک', 'Stop': 'بند کریں', 'Dismiss': 'بند کریں', 'Play or pause': 'چلائیں', 'More': 'مزید', 'Find a dua': 'دعا تلاش کریں' };
  function applyLang() {                 // once at start: the page reloads when the language is changed
    lang = S.lang === 'ur' ? 'ur' : 'en';
    Array.prototype.forEach.call($('langSeg').children, function (b) { b.classList.toggle('on', b.dataset.lang === lang); });
    if (lang !== 'ur') return;
    document.documentElement.classList.add('ur');
    Array.prototype.forEach.call(document.querySelectorAll('[aria-label]'), function (el) { var a = UR_ARIA[el.getAttribute('aria-label')]; if (a) el.setAttribute('aria-label', a); });
    $('pageBtn').innerHTML = 'صفحہ <span id="cur">1</span> / <span id="tot">1</span>';
    $('gotoForm').querySelector('label').innerHTML = 'صفحہ نمبر (1 سے <span id="gotoMax"></span> تک)';
    $('installIos').querySelector('ol').innerHTML = '<li>Safari میں نیچے <b>Share</b> بٹن دبائیں (Chrome میں اوپر دائیں جانب)۔</li><li>نیچے جا کر <b>Add to Home Screen</b> دبائیں۔</li><li><b>Add</b> دبائیں۔ پھر نئے آئیکن سے کھولیں۔</li>';
    $('installAndroid').querySelector('ol').innerHTML = '<li>Chrome میں اوپر دائیں جانب <b>تین نقطوں</b> والا مینو دبائیں۔</li><li><b>Install app</b> یا <b>Add to Home screen</b> دبائیں۔</li>';
    $('indexSearch').placeholder = tr('Find a dua'); $('audioSearch').placeholder = tr('Search by date or title');
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n, todo = [];
    while ((n = w.nextNode())) { var k = n.nodeValue.trim(); if (k && UR[k] && !n.parentNode.closest('script,#langSeg')) todo.push([n, k]); }
    todo.forEach(function (x) { x[0].nodeValue = x[0].nodeValue.replace(x[1], UR[x[1]]); });
  }


  /* ---------- share a dua (pages as pictures + link) ---------- */
  var MAXSHARE = 10, shareFrom = 1, shareTo = 1, jpegs = {};
  function pageJpeg(p) {           // page picture as a JPEG file (WhatsApp treats WebP as a sticker)
    if (jpegs[p]) return jpegs[p];
    jpegs[p] = fetch(pageSrc(p)).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.blob(); })
      .then(function (blob) {
        return new Promise(function (ok, bad) {
          var u = URL.createObjectURL(blob), im = new Image();
          im.onload = function () {
            var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
            var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0);
            URL.revokeObjectURL(u);
            c.toBlob(function (b) { b ? ok(new File([b], 'dua-kitab-page-' + pad3(p) + '.jpg', { type: 'image/jpeg' })) : bad(new Error('jpeg')); }, 'image/jpeg', 0.88);
          };
          im.onerror = function () { URL.revokeObjectURL(u); bad(new Error('decode')); };
          im.src = u;
        });
      });
    jpegs[p].catch(function () { delete jpegs[p]; });
    return jpegs[p];
  }
  var ready = {};
  function shareText() {
    var pg = shareFrom === shareTo ? 'page ' + shareFrom : 'pages ' + shareFrom + ' to ' + shareTo;
    return sectionOf(shareFrom) + ' (' + pg + ')';
  }
  function shareLink() { return SITE + '#p=' + shareFrom; }
  function renderShare() {
    var n = shareTo - shareFrom + 1;
    $('shareWhat').textContent = lang === 'ur' ? sectionOf(shareFrom) + ' (' + tr('Page ' + shareFrom) + (n > 1 ? ' – ' + shareTo : '') + ')' : shareText();
    var box = $('shareThumbs'); box.textContent = '';
    for (var p = shareFrom; p <= shareTo; p++) {
      var f = document.createElement('figure'), im = document.createElement('img');
      im.src = pageSrc(p); im.alt = 'Page ' + p;
      var cap = document.createElement('figcaption'); cap.textContent = tr('Page ' + p);
      f.appendChild(im); f.appendChild(cap); box.appendChild(f);
    }
    box.scrollLeft = box.scrollWidth;
    $('shareLess').disabled = n <= 1;
    $('shareMore').disabled = shareTo >= D.pages || n >= MAXSHARE;
    prepareShare();
  }
  function prepareShare() {
    var want = [], key = shareFrom + '-' + shareTo;
    for (var p = shareFrom; p <= shareTo; p++) want.push(pageJpeg(p));
    $('shareGo').disabled = true; $('shareGo').textContent = tr('Preparing...');
    Promise.all(want).then(function (files) {
      if (key !== shareFrom + '-' + shareTo) return;
      ready = { key: key, files: files };
      $('shareGo').disabled = false; $('shareGo').textContent = tr('Share ' + files.length + (files.length === 1 ? ' page' : ' pages'));
    }, function () {
      if (key !== shareFrom + '-' + shareTo) return;
      ready = { key: key, files: null };
      $('shareGo').disabled = false; $('shareGo').textContent = tr('Share link');
    });
  }
  function shareLinkOnly() {
    var text = 'Dua Kitab: ' + shareText(), url = shareLink();
    if (navigator.share) return navigator.share({ title: 'Dua Kitab', text: text, url: url }).catch(function () {});
    if (navigator.clipboard) return navigator.clipboard.writeText(text + '\n' + url).then(function () { toast('Link copied'); });
    toast(url, null, null, 8000);
  }
  $('bShare').onclick = function () { shareFrom = cur; shareTo = cur; ready = {}; renderShare(); showPanel('shareDlg'); };
  $('shareMore').onclick = function () { if (shareTo < D.pages && shareTo - shareFrom + 1 < MAXSHARE) { shareTo++; renderShare(); } };
  $('shareLess').onclick = function () { if (shareTo > shareFrom) { shareTo--; renderShare(); } };
  $('shareGo').onclick = function () {
    var files = ready.key === shareFrom + '-' + shareTo ? ready.files : null;
    var data = files && { files: files, title: 'Dua Kitab', text: 'Dua Kitab: ' + shareText() + '\nRead it in the app: ' + shareLink() };
    if (data && navigator.canShare && navigator.canShare({ files: files })) {
      navigator.share(data).then(closePanel).catch(function (e) { if (e && e.name !== 'AbortError') shareLinkOnly(); });
    } else { shareLinkOnly(); }
  };

  /* ---------- bayans (madrasa YouTube channel, newest 15) ---------- */
  var liveNow = null;
  function playing() { return !$('player').hidden; }
  function stopPlayer() { var pl = $('player'); pl.textContent = ''; pl.hidden = true; $('liveIdle').hidden = !!liveNow; }
  function play(id, li) {
    var pl = $('player'); pl.textContent = '';
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';
    f.title = 'Bayan'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
    pl.appendChild(f); pl.hidden = false; $('liveIdle').hidden = true;   // grey note not needed while watching
    Array.prototype.forEach.call($('bayanList').children, function (x) { x.classList.toggle('playing', x === li); });
    $('bayanBody').scrollTop = 0;
  }
  var BAY_KEY = 'duakitab.bayans';               // the last list this phone saw, so the screen is never empty
  function drawBayans(vs) {
    var ul = $('bayanList');
    $('bayanMsg').textContent = tr('Latest ' + vs.length + '. Tap one to play.');
    var sig = JSON.stringify(vs); if (ul.dataset.sig === sig) return;      // same list: do not disturb a playing video
    ul.dataset.sig = sig; ul.textContent = '';
    vs.forEach(function (v) {
      var li = document.createElement('li'), b = document.createElement('button');
      var im = document.createElement('img'); im.loading = 'lazy'; im.alt = ''; im.src = v.thumb;
      var t = document.createElement('span'); t.className = 'vt'; t.dir = 'auto'; t.textContent = v.title;
      var d = document.createElement('span'); d.className = 'vd';
      var dt = new Date(v.published); d.textContent = isNaN(dt) ? '' : ltr(dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
      b.appendChild(im); b.appendChild(t); b.appendChild(d); b.onclick = function () { play(v.id, li); };
      li.appendChild(b); ul.appendChild(li);
    });
  }
  function loadBayans() {
    var ul = $('bayanList');
    if (!ul.children.length) {
      try { var old = JSON.parse(localStorage.getItem(BAY_KEY)); if (old && old.length) drawBayans(old); } catch (e) {}
    }
    if (!ul.children.length) $('bayanMsg').textContent = tr('Loading the latest bayans...');
    fetch('api/bayans').then(function (r) { return r.json(); }).then(function (j) {
      if (!j.videos || !j.videos.length) throw new Error('empty');
      drawBayans(j.videos);
      try { localStorage.setItem(BAY_KEY, JSON.stringify(j.videos)); } catch (e) {}
    }).catch(function () {
      if (!ul.children.length) $('bayanMsg').textContent = tr('Could not load the bayans. They need an internet connection. Please try again later.');
    });
  }
  function checkLive() {
    if (navigator.onLine === false) return;
    fetch('/api/live', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      liveNow = j && j.live && /^[\w-]{11}$/.test(j.id) ? j : null;
      document.querySelector('#hBayans .live-badge').hidden = !liveNow;
      var c = $('liveCard'); c.hidden = !liveNow; $('liveIdle').hidden = !!liveNow || playing();
      if (liveNow) { c.querySelector('img').src = 'https://i.ytimg.com/vi/' + liveNow.id + '/hqdefault_live.jpg'; $('liveTitle').textContent = liveNow.title || ''; }
    }).catch(function () {});
  }
  $('liveCard').onclick = function () { if (liveNow) play(liveNow.id, null); };
  setInterval(function () { if (!document.hidden) checkLive(); }, 120000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkLive(); });
  function openBayans() { showPanel('bayans'); loadBayans(); checkLive(); refreshNotify(); }
  $('hBayans').onclick = openBayans;

  /* ---------- audio bayans (MP3: play, or download to the phone) ---------- */
  var audioItems = [], audioCur = null, seeking = false;
  var I_PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var I_PAUSE = '<svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>';
  var I_MARK = '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.2-6.5 4.2v-16a1 1 0 0 1 1-1z" stroke-width="2" stroke-linejoin="round"/></svg>';
  function isAudioMarked(f) { return S.audioMarks.some(function (m) { return m.file === f; }); }
  function toggleAudioMark(it) {
    if (isAudioMarked(it.file)) { S.audioMarks = S.audioMarks.filter(function (m) { return m.file !== it.file; }); save(); toast('Bookmark removed'); return false; }
    S.audioMarks.unshift({ file: it.file, date: it.date, title: it.title }); save(); toast('Audio bayan bookmarked'); return true;
  }
  var I_DL = '<svg viewBox="0 0 24 24"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var I_SHARE = '<svg viewBox="0 0 24 24"><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/></svg>';
  /* Share an audio bayan: fetch the MP3 once (with progress on the button), then hand the file to WhatsApp etc.
     Phones only allow the share sheet straight after a tap, so a long download ends with a "Share" button to tap. */
  var audioShareFile = null, audioShareBusy = false;
  function audioShareText(it) {                 // short message in the app's language, sent with the MP3
    var dt = new Date(it.date + 'T12:00:00Z'), loc = lang === 'ur' ? 'ur-PK' : 'en-GB';
    var d = dt.toLocaleDateString(loc, { day: 'numeric' }) + ' ' + dt.toLocaleDateString(loc, { month: 'long' }) + ' ' + dt.getUTCFullYear();
    if (lang === 'ur') return '🎧 آڈیو بیان، ' + d + '\n' + it.title + '\nدعا کی کتاب ایپ: duabook.uk';
    return '🎧 Audio bayan, ' + d + '\n' + it.title + '\nDua Kitab app: duabook.uk';
  }
  function audioShareLink(it) {
    var text = audioShareText(it), url = SITE.replace(/\/$/, '') + it.url + '?dl=1';
    if (navigator.share) return navigator.share({ title: it.title, text: text, url: url }).catch(function () {});
    if (navigator.clipboard) return navigator.clipboard.writeText(text + '\n' + url).then(function () { toast('Link copied'); });
    toast(url, null, null, 8000);
  }
  function audioShareNow(it, f) {             // WhatsApp drops text sent with audio, so copy it for pasting
    var text = audioShareText(it);
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});
    navigator.share({ files: [f], title: it.title, text: text }).catch(function (e) { if (e && e.name === 'NotAllowedError') audioShareReady(it, f); });
  }
  function audioShareReady(it, f) { toast('Tap Share, then paste the copied message in the chat.', 'Share', function () { audioShareNow(it, f); }, 20000); }
  function shareAudio(it, btn) {
    var probe = typeof File === 'function' && new File([''], 'a.mp3', { type: 'audio/mpeg' });
    if (!(navigator.canShare && probe && navigator.canShare({ files: [probe] }))) return audioShareLink(it);
    if (audioShareFile && audioShareFile.key === it.file) return audioShareReady(it, audioShareFile.f);
    if (audioShareBusy) return toast('Preparing...');
    audioShareBusy = true; btn.classList.add('busy'); btn.style.setProperty('--p', '0%');
    fetch(it.url).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      var total = +r.headers.get('content-length') || it.mb * 1e6, got = 0, parts = [];
      if (!r.body || !r.body.getReader) return r.blob();
      var rd = r.body.getReader();
      return (function pump() {
        return rd.read().then(function (x) {
          if (x.done) return new Blob(parts, { type: 'audio/mpeg' });
          parts.push(x.value); got += x.value.length;
          btn.style.setProperty('--p', Math.min(100, Math.round(100 * got / total)) + '%');
          return pump();
        });
      })();
    }).then(function (blob) {
      var name = it.file.replace(/\s*\[[^\]]*\]/, '');                       // drop the [video id] from the name
      var f = new File([blob], name, { type: 'audio/mpeg' });
      audioShareFile = { key: it.file, f: f };
      audioShareBusy = false; btn.classList.remove('busy');
      audioShareReady(it, f);
    }).catch(function () {
      audioShareBusy = false; btn.classList.remove('busy');
      toast('Could not prepare the file. Check your internet.', 'Share link', function () { audioShareLink(it); }, 8000);
    });
  }
  function fmtDur(s) { s = Math.round(s || 0); var h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
    if (lang === 'ur') return h ? h + ' گھنٹے ' + m + ' منٹ' : m + ' منٹ';
    return h ? h + ' h ' + m + ' min' : m + ' min'; }
  function clock(t) { t = Math.max(0, Math.floor(t || 0)); var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function markPlaying() {
    var a = $('audioEl'), on = !a.paused;
    $('miniPlayer').classList.toggle('on', on);
    Array.prototype.forEach.call(document.querySelectorAll('.au-row'), function (r) {
      var me = audioCur && r.dataset.file === audioCur.file;
      r.classList.toggle('playing', !!me);
      r.querySelector('.au-play').innerHTML = me && on ? I_PAUSE : I_PLAY;
    });
  }
  function savePos() {
    var a = $('audioEl'); if (!audioCur || !a.currentTime) return;
    var d = a.duration || audioCur.secs || 0;
    if (d && a.currentTime > d - 30) { delete S.audioPos[audioCur.file]; S.audioDone[audioCur.file] = 1; }
    else if (a.currentTime > 10) S.audioPos[audioCur.file] = { t: Math.floor(a.currentTime), d: Math.round(d), at: Date.now() };
    save(); renderResume();
  }
  function stopAudio() { savePos(); var a = $('audioEl'); a.pause(); a.removeAttribute('src'); a.load(); audioCur = null; $('miniPlayer').hidden = true; markPlaying(); renderResume(); }
  $('miniClose').onclick = stopAudio;
  $('miniPlay').onclick = function () { var a = $('audioEl'); if (a.paused) a.play().catch(function () {}); else a.pause(); };
  $('miniBack').onclick = function () { var a = $('audioEl'); a.currentTime = Math.max(0, a.currentTime - 15); };
  $('miniFwd').onclick = function () { var a = $('audioEl'); if (a.duration) a.currentTime = Math.min(a.duration - 1, a.currentTime + 15); };
  (function () {
    var a = $('audioEl'), seek = $('miniSeek');
    function tick() {
      $('miniCur').textContent = clock(a.currentTime); $('miniDur').textContent = clock(a.duration || (audioCur && audioCur.secs));
      var d = a.duration || (audioCur && audioCur.secs) || 0;
      if (!seeking && d) { seek.value = Math.round(1000 * a.currentTime / d); }
      seek.style.setProperty('--p', (seek.value / 10) + '%');
      liveRow(a.currentTime, d);
    }
    var lastRow = 0;
    function liveRow(t, d) {                    // the playing bayan's own card shows its time and bar as it plays
      if (!audioCur || !d || t < 1 || Date.now() - lastRow < 900) return; lastRow = Date.now();
      var row = document.querySelector('.au-row[data-file="' + CSS.escape(audioCur.file) + '"]'); if (!row) return;
      var meta = row.querySelector('.au-line small'); meta.dir = 'ltr'; meta.textContent = clock(t) + ' / ' + clock(d);
      var pr = row.querySelector('.au-prog');
      if (!pr) { pr = document.createElement('div'); pr.className = 'au-prog'; pr.appendChild(document.createElement('i')); row.querySelector('.au-info').insertBefore(pr, row.querySelector('.au-acts')); }
      pr.firstChild.style.width = Math.min(100, 100 * t / d) + '%';
    }
    ['timeupdate', 'loadedmetadata', 'durationchange'].forEach(function (ev) { a.addEventListener(ev, tick); });
    ['play', 'pause', 'ended'].forEach(function (ev) { a.addEventListener(ev, markPlaying); a.addEventListener(ev, function () { renderResume(); }); });
    var lastSave = 0;
    a.addEventListener('timeupdate', function () { if (Date.now() - lastSave > 5000) { lastSave = Date.now(); savePos(); } });
    a.addEventListener('pause', savePos);
    a.addEventListener('ended', function () { if (audioCur) { delete S.audioPos[audioCur.file]; S.audioDone[audioCur.file] = 1; save(); renderAudio(); } });
    document.addEventListener('visibilitychange', function () { if (document.hidden) savePos(); });
    a.addEventListener('loadedmetadata', function () {        // carry on from where the listener stopped
      var p = audioCur && S.audioPos[audioCur.file];
      if (p && p.t > 10 && (!a.duration || p.t < a.duration - 30)) a.currentTime = p.t;
    });
    seek.addEventListener('input', function () { seeking = true; var d = a.duration || 0; $('miniCur').textContent = clock(d * seek.value / 1000); seek.style.setProperty('--p', (seek.value / 10) + '%'); });
    seek.addEventListener('change', function () { var d = a.duration || 0; if (d) a.currentTime = d * seek.value / 1000; seeking = false; });
  })();
  function playAudio(it) {
    var a = $('audioEl');
    if (audioCur && audioCur.file === it.file) { if (a.paused) a.play().catch(function () {}); else a.pause(); return; }
    audioCur = it; a.src = it.url; a.play().catch(function () {});
    var dt = new Date(it.date + 'T12:00:00Z'), loc = lang === 'ur' ? 'ur-PK' : 'en-GB';
    $('miniTitle').textContent = dt.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + it.title;
    $('miniPlayer').hidden = false; $('miniSeek').value = 0; markPlaying();
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: it.date + ' ' + it.title, artist: 'Shaykh Maulana Hafiz Syed Salman Ahmed', album: 'Imani Majalis',
      artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
  }
  function renderAudio() {
    var q = $('audioSearch').value.trim().toLowerCase(), box = $('audioList'); box.textContent = '';
    var month = '', n = 0, loc = lang === 'ur' ? 'ur-PK' : 'en-GB';
    audioItems.forEach(function (it) {
      if (q && (it.date + ' ' + it.day + ' ' + it.title).toLowerCase().indexOf(q) < 0) return;
      n++;
      var dt = new Date(it.date + 'T12:00:00Z');
      var m = dt.toLocaleDateString(loc, { month: 'long', year: 'numeric' });
      if (m !== month) { month = m; var h = document.createElement('h3'); h.className = 'au-month'; h.textContent = m; box.appendChild(h); }
      var row = document.createElement('div'); row.className = 'au-row'; row.dataset.file = it.file;
      var badge = document.createElement('div'); badge.className = 'au-date';
      var bd = document.createElement('b'); bd.textContent = dt.toLocaleDateString(loc, { day: 'numeric' });
      var bm = document.createElement('span'); bm.textContent = dt.toLocaleDateString(loc, { month: 'short' });
      var bw = document.createElement('small'); bw.textContent = dt.toLocaleDateString(loc, { weekday: 'short' });
      badge.appendChild(bd); badge.appendChild(bm); badge.appendChild(bw);
      var info = document.createElement('div'); info.className = 'au-info';
      var t = document.createElement('b'); t.dir = 'auto'; t.textContent = it.title;
      var meta = document.createElement('small'); meta.dir = lang === 'ur' ? 'rtl' : 'ltr';
      var pos = S.audioPos[it.file];
      if (pos) { meta.textContent = clock(pos.t) + ' / ' + clock(pos.d || it.secs); meta.dir = 'ltr'; }
      else if (S.audioDone[it.file]) meta.textContent = '✓ ' + tr('Listened') + ' · ' + fmtDur(it.secs);
      else meta.textContent = fmtDur(it.secs);
      var line = document.createElement('div'); line.className = 'au-line'; line.appendChild(meta);
      info.appendChild(t); info.appendChild(line);
      if (pos) { var pr = document.createElement('div'); pr.className = 'au-prog'; var pi = document.createElement('i'); pi.style.width = Math.min(100, 100 * pos.t / (pos.d || it.secs || 1)) + '%'; pr.appendChild(pi); info.appendChild(pr); }
      var btns = document.createElement('div'); btns.className = 'au-btns';
      var pb = document.createElement('button'); pb.className = 'au-play'; pb.setAttribute('aria-label', tr('Play')); pb.innerHTML = I_PLAY;
      pb.onclick = function () { playAudio(it); };
      btns.appendChild(pb);
      var acts = document.createElement('div'); acts.className = 'au-acts';      // bookmark, share, download in one line
      var mk = document.createElement('button'); mk.className = 'au-ic au-mark' + (isAudioMarked(it.file) ? ' on' : ''); mk.innerHTML = I_MARK;
      mk.setAttribute('aria-label', tr('Bookmark'));
      mk.onclick = function (e) { e.stopPropagation(); mk.classList.toggle('on', toggleAudioMark(it)); };
      var sh = document.createElement('button'); sh.className = 'au-ic au-share'; sh.innerHTML = I_SHARE;
      sh.setAttribute('aria-label', tr('Share'));
      sh.onclick = function (e) { e.stopPropagation(); shareAudio(it, sh); };
      var dl = document.createElement('a'); dl.className = 'au-ic au-dl'; dl.href = it.url + (it.url.indexOf('?') < 0 ? '?dl=1' : '&dl=1'); dl.setAttribute('download', it.file);
      dl.setAttribute('aria-label', tr('Download') + ' ' + Math.round(it.mb) + ' MB'); dl.innerHTML = I_DL;
      var sz = document.createElement('small'); sz.className = 'au-mb'; sz.dir = 'ltr'; sz.textContent = Math.round(it.mb) + ' MB';
      acts.appendChild(mk); acts.appendChild(sh); acts.appendChild(dl); acts.appendChild(sz);
      info.appendChild(acts);
      row.appendChild(badge); row.appendChild(info); row.appendChild(btns); box.appendChild(row);
    });
    markPlaying();
    $('audioMsg').textContent = n ? '' : tr(audioItems.length ? 'Nothing matches your search.' : 'No audio bayans yet.');
    renderResume(q);
  }
  var resumeSig = '';
  function renderResume(q) {                 // the 'Continue listening' card: most recent bayan, only when the player is closed
    if (q === undefined) q = $('audioSearch').value.trim();
    var loc = lang === 'ur' ? 'ur-PK' : 'en-GB';
    var rb = $('audioResume');
    var last = null;
    Object.keys(S.audioPos).forEach(function (f) { if (!last || S.audioPos[f].at > S.audioPos[last].at) last = f; });
    var li = last && audioItems.filter(function (x) { return x.file === last; })[0];
    var show = li && !q && !audioCur && S.audioPos[last].at > S.resumeOff;   // only while the player is closed
    var sig = show ? last + '|' + S.audioPos[last].t + '|' + lang : '';
    if (sig === resumeSig && rb.childNodes.length === (sig ? 1 : 0)) return;
    resumeSig = sig; rb.textContent = '';
    if (show) {
      var p = S.audioPos[last], card = document.createElement('div'); card.className = 'au-resume'; card.setAttribute('role', 'button'); card.tabIndex = 0;
      var tx = document.createElement('span'); tx.className = 'au-rt';
      var h1 = document.createElement('small'); h1.className = 'au-rh';
      var h1t = document.createElement('span'); h1t.textContent = tr('Continue listening'); h1.appendChild(h1t);
      var x = document.createElement('button'); x.className = 'au-rx'; x.textContent = '✕'; x.setAttribute('aria-label', tr('Close'));
      x.onclick = function (e) { e.stopPropagation(); S.resumeOff = Date.now(); save(); rb.textContent = ''; resumeSig = ''; };   // the saved spot stays on the bayan's own card
      h1.appendChild(x);
      var h2 = document.createElement('b'); h2.dir = 'auto';
      h2.textContent = new Date(li.date + 'T12:00:00Z').toLocaleDateString(loc, { day: 'numeric', month: 'short' }) + ' · ' + li.title;
      var h3 = document.createElement('small'); h3.dir = 'ltr'; h3.textContent = clock(p.t) + ' / ' + clock(p.d || li.secs);
      var bar = document.createElement('span'); bar.className = 'au-prog'; var bi = document.createElement('i'); bi.style.width = Math.min(100, 100 * p.t / (p.d || li.secs || 1)) + '%'; bar.appendChild(bi);
      tx.appendChild(h1); tx.appendChild(h2); tx.appendChild(h3); tx.appendChild(bar);
      var pl = document.createElement('span'); pl.className = 'au-play'; pl.innerHTML = I_PLAY;
      card.appendChild(tx); card.appendChild(pl);
      card.onclick = function () { playAudio(li); renderAudio(); };
      card.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.onclick(); } };
      rb.appendChild(card);
    }
  }
  function openAudio(playFile) {
    if (typeof playFile !== 'string') playFile = null;
    var go = function () {
      if (!playFile) return;
      var it = audioItems.filter(function (x) { return x.file === playFile; })[0];
      if (it) { playAudio(it); var row = document.querySelector('.au-row[data-file="' + CSS.escape(it.file) + '"]'); if (row) row.scrollIntoView({ block: 'center' }); }
      else toast('This audio bayan is no longer available.');
    };
    showPanel('audio');
    if (audioItems.length) { renderAudio(); return go(); }
    $('audioMsg').textContent = tr('Loading...');
    fetch('/api/audio').then(function (r) { return r.json(); }).then(function (j) {
      audioItems = (j.items || []).sort(function (a, b) { return b.date.localeCompare(a.date) || b.file.localeCompare(a.file); });
      renderAudio();
      go();
    }).catch(function () { $('audioMsg').textContent = tr('Could not load the audio bayans. They need an internet connection.'); });
  }
  $('hAudio').onclick = openAudio;
  $('audioSearch').oninput = renderAudio;


  /* ---------- daily checklist (everything stays on the phone) ---------- */
  /* A day runs from 3 am to 3 am, so late-night azkaar count for the evening before.
     S.chk.on[key] = first day it was tracked; S.chk.days[day] = { t: tracked that day, d: done }.
     Days never opened count the sections switched on at that time as missed (qaza). */
  var CK_DAY_START = 3, ckView = 'today', ckWeekEnd = 0;
  function ckKey(sec) { return sec.en; }
  function ckName(sec) { return (lang === 'ur' && sec.ur) || sec.en; }
  function ckSec(key) { return D.sections.filter(function (x) { return x.en === key; })[0]; }
  function ckDay(dt) { var x = new Date((dt || new Date()).getTime() - CK_DAY_START * 3600e3); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
  function ckDate(day) { return new Date(day + 'T12:00:00'); }
  function ckShift(day, n) { var x = ckDate(day); x.setDate(x.getDate() + n); return ckDay(new Date(x.getTime() + CK_DAY_START * 3600e3)); }
  var ckRamadanCache = {};
  function ckRamadan(day) {
    if (day in ckRamadanCache) return ckRamadanCache[day];
    var h = ckHijriParts(ckDate(day));
    return (ckRamadanCache[day] = h ? h.m === 9 : true);
  }
  function ckApplies(key, day) {             // Friday and Ramadan sections only count on their days
    if (/friday/i.test(key)) return ckDate(day).getDay() === 5;
    if (/ramadan/i.test(key)) return ckRamadan(day) || ckRamadan(ckShift(day, -1)) || ckRamadan(ckShift(day, 1));   // a day either side: moon sighting differs by country
    return true;
  }
  function ckSoft(key, day) {                 // Ramadan duas on the uncertain days (start and end): shown, never counted as missed
    return /ramadan/i.test(key) && !(ckRamadan(day) && ckRamadan(ckShift(day, -1)));
  }
  function ckCounted(day) {                  // what counts for the score: optional items only when done
    var dn = ckDone(day);
    return ckTracked(day).filter(function (k) { return !ckSoft(k, day) || dn.indexOf(k) >= 0; });
  }
  function ckTracked(day) {                  // what counted on a given day
    var rec = S.chk.days[day];
    if (rec && rec.t) return rec.t;
    return Object.keys(S.chk.on).filter(function (k) { return S.chk.on[k] <= day && ckApplies(k, day) && ckSec(k); });
  }
  function ckDone(day) { var rec = S.chk.days[day]; return rec && rec.d ? rec.d : []; }
  function ckStamp(day) {                    // remember today's list, so later changes do not rewrite the past
    var t = Object.keys(S.chk.on).filter(function (k) { return S.chk.on[k] <= day && ckApplies(k, day) && ckSec(k); });
    var d = ckDone(day).filter(function (k) { return t.indexOf(k) >= 0; });
    S.chk.days[day] = { t: t, d: d };
    var keys = Object.keys(S.chk.days).sort();
    while (keys.length > 400) delete S.chk.days[keys.shift()];
  }
  function ckStart() { var v = Object.keys(S.chk.on).map(function (k) { return S.chk.on[k]; }).concat(Object.keys(S.chk.days)).sort(); return v[0] || ckDay(); }
  function ckNum(n) { return lang === 'ur' ? String(n) : String(n); }
  function ckTile() {
    var t = ckCounted(ckDay()), dn = ckDone(ckDay()).filter(function (k) { return t.indexOf(k) >= 0; });
    $('hCheckTag').hidden = !t.length; $('hCheckTag').textContent = dn.length === t.length ? '✓' : dn.length + '/' + t.length;
    $('hCheck').setAttribute('aria-label', tr('Daily checklist') + (t.length ? ', ' + tr(dn.length + ' of ' + t.length + ' done today') : ''));
  }
  /* Hijri date: take only the numbers from the phone (some phones print Western month names and 'BC'),
     and use our own month names. Hidden if the phone gives nothing sensible. */
  var CK_HM = { en: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhul Qadah', 'Dhul Hijjah'],
                ur: ['محرم', 'صفر', 'ربیع الاول', 'ربیع الثانی', 'جمادی الاول', 'جمادی الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذوالقعدہ', 'ذوالحجہ'] };
  function ckHijriParts(dt) {
    var cals = ['islamic-umalqura', 'islamic', 'islamic-civil'];
    for (var i = 0; i < cals.length; i++) {
      try {
        var f = new Intl.DateTimeFormat('en-US-u-ca-' + cals[i] + '-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' });
        if (f.resolvedOptions().calendar.indexOf('islamic') !== 0) continue;
        var o = {}; f.formatToParts(dt).forEach(function (x) { o[x.type] = x.value; });
        var d = parseInt(o.day, 10), m = parseInt(o.month, 10), y = parseInt(String(o.year || o.relatedYear || '').replace(/\D/g, ''), 10);
        if (d >= 1 && d <= 30 && m >= 1 && m <= 12 && y > 1400 && y < 1700) return { d: d, m: m, y: y };
      } catch (e) {}
    }
    return null;
  }
  function ckHijri(dt) {
    var h = ckHijriParts(dt); if (!h) return '';
    return lang === 'ur' ? h.d + ' ' + CK_HM.ur[h.m - 1] + ' ' + h.y + ' ہجری' : h.d + ' ' + CK_HM.en[h.m - 1] + ' ' + h.y + ' AH';
  }
  function ckHero() {
    var day = ckDay(), t = ckCounted(day), dn = ckDone(day).filter(function (k) { return t.indexOf(k) >= 0; });
    var loc = lang === 'ur' ? 'ur-PK' : 'en-GB', dt = ckDate(day);
    var wd = dt.toLocaleDateString(loc, { weekday: 'long' }), g = dt.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' });
    $('ckDate').textContent = wd + (lang === 'ur' ? '، ' : ' ') + g;   // Western date only: the Islamic date differs by country (moon sighting)
    $('ckCount').textContent = t.length ? tr(dn.length + ' of ' + t.length + ' done today') : '';
    var segs = $('ckSegs'); segs.textContent = '';
    for (var i = 0; i < t.length; i++) segs.appendChild(ckEl('i', i < dn.length ? 'on' : ''));
  }
  var CK_UR_DAYS = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'];
  function ckWd(dt, loc) { return lang === 'ur' ? CK_UR_DAYS[dt.getDay()] : dt.toLocaleDateString(loc, { weekday: 'narrow' }); }
  function ckEl(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var I_TICK = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function ckRenderToday() {
    var box = $('ckToday'); box.textContent = '';
    var day = ckDay(), t = ckTracked(day), dn = ckDone(day);
    if (!Object.keys(S.chk.on).length) {
      var em = ckEl('div', 'ck-empty');
      em.innerHTML = '<svg viewBox="0 0 24 24"><rect x="4" y="3.5" width="16" height="17" rx="3" fill="none" stroke-width="1.5"/><path d="m7.5 8.5 1.6 1.6 3-3M7.5 14.5l1.6 1.6 3-3M14 9h2.5M14 15h2.5" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      em.appendChild(ckEl('b', null, tr('Choose the sections you read every day')));
      em.appendChild(ckEl('small', null, tr('Then tick them off each day. Your record stays on this phone.')));
      var go = ckEl('button', 'ck-btn', tr('Choose sections')); go.onclick = function () { ckShow('choose'); }; em.appendChild(go);
      box.appendChild(em); return;
    }
    if (!t.length) { box.appendChild(ckEl('p', 'ck-note', tr('Nothing due today. Friday and Ramadan duas appear on their days.'))); return; }
    var need = ckCounted(day);
    if (need.length && need.every(function (k) { return dn.indexOf(k) >= 0; })) {
      var al = ckEl('div', 'ck-alldone'); al.appendChild(ckEl('b', null, tr('All done for today, MashaAllah'))); al.appendChild(ckEl('small', null, tr('May Allah accept it.'))); box.appendChild(al);
    }
    D.sections.forEach(function (sec) {
      var k = ckKey(sec); if (t.indexOf(k) < 0) return;
      var on = dn.indexOf(k) >= 0;
      var row = ckEl('div', 'ck-row' + (on ? ' on' : '') + (box.querySelector('.ck-row') ? '' : ' first')); row.setAttribute('role', 'checkbox'); row.setAttribute('aria-checked', on); row.tabIndex = 0;
      var tk = ckEl('span', 'ck-tk'); tk.innerHTML = I_TICK;
      var nm = ckEl('span', 'ck-nm', ckName(sec)); nm.dir = 'auto';
      var pg = ckEl('button', 'ck-pg', lang === 'ur' ? tr('p. ' + sec.page) : 'Page ' + sec.page); pg.setAttribute('aria-label', tr('Open page ' + sec.page));
      pg.onclick = function (e) { e.stopPropagation(); openBook(); goTo(sec.page, true); };
      row.appendChild(tk); row.appendChild(nm); if (ckSoft(k, day)) row.appendChild(ckEl('span', 'ck-tag', tr('Optional today'))); row.appendChild(pg);
      var flip = function () {
        ckStamp(day); var rec = S.chk.days[day], i = rec.d.indexOf(k);
        if (i >= 0) rec.d.splice(i, 1); else { rec.d.push(k); if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) {} }
        save(); var nowOn = rec.d.indexOf(k) >= 0;
        row.classList.toggle('on', nowOn); row.setAttribute('aria-checked', nowOn);
        if (nowOn) { row.classList.remove('pop'); void row.offsetWidth; row.classList.add('pop'); }
        ckHero(); ckTile();
        var nd = ckCounted(day), all = nd.length && nd.every(function (x) { return rec.d.indexOf(x) >= 0; });
        if (all !== !!box.querySelector('.ck-alldone')) setTimeout(ckRenderToday, nowOn ? 350 : 0);
      };
      row.onclick = flip; row.onkeydown = function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } };
      box.appendChild(row);
    });
  }
  function ckRenderChoose() {
    var box = $('ckChoose'); box.textContent = '';
    box.appendChild(ckEl('p', 'ck-note', tr('Pick the sections you read every day. You can change this any time.')));
    var today = ckDay();
    D.sections.forEach(function (sec) {
      var k = ckKey(sec), on = !!S.chk.on[k];
      var row = ckEl('label', 'ck-opt' + (sec === D.sections[0] ? ' first' : sec === D.sections[D.sections.length - 1] ? ' last' : ''));
      var nm = ckEl('span', 'ck-nm', ckName(sec)); nm.dir = 'auto'; row.appendChild(nm);
      if (/friday/i.test(k)) row.appendChild(ckEl('span', 'ck-tag', tr('Fridays only')));
      if (/ramadan/i.test(k)) row.appendChild(ckEl('span', 'ck-tag', tr('In Ramadan')));
      var sw = ckEl('input', 'ck-sw'); sw.type = 'checkbox'; sw.checked = on; sw.setAttribute('aria-label', ckName(sec));
      sw.onchange = function () { if (sw.checked) S.chk.on[k] = today; else delete S.chk.on[k]; ckStamp(today); save(); ckHero(); ckTile(); };
      row.appendChild(sw); box.appendChild(row);
    });
    var dn = ckEl('button', 'ck-btn ck-done', tr('Done')); dn.onclick = function () { ckShow('today'); }; box.appendChild(dn);
  }
  function ckCell(day, k, today, start) {
    var c = ckEl('span', 'ck-c');
    if (day > today || day < start || ckTracked(day).indexOf(k) < 0) { c.classList.add('na'); return c; }
    if (ckDone(day).indexOf(k) >= 0) { c.classList.add('d'); c.innerHTML = I_TICK; return c; }
    if (day === today) { c.classList.add('open'); return c; }
    if (ckSoft(k, day)) { c.classList.add('na'); return c; }
    c.classList.add('m'); c.textContent = '✕'; return c;
  }
  function ckRenderHist() {
    var box = $('ckHist'); box.textContent = '';
    var today = ckDay(), start = ckStart(), loc = lang === 'ur' ? 'ur-PK' : 'en-GB';
    var end = ckShift(today, -7 * ckWeekEnd), days = []; for (var i = 6; i >= 0; i--) days.push(ckShift(end, -i));
    var keys = []; D.sections.forEach(function (sec) { var k = ckKey(sec); if (days.some(function (d) { return ckTracked(d).indexOf(k) >= 0; })) keys.push(k); });
    var done = 0, missed = 0;
    days.forEach(function (d) { if (d < start || d > today) return; ckCounted(d).forEach(function (k) { if (ckDone(d).indexOf(k) >= 0) done++; else if (d !== today) missed++; }); });
    var head = ckEl('div', 'ck-wk');
    var pv = ckEl('button', 'ck-nav', lang === 'ur' ? '›' : '‹'); pv.setAttribute('aria-label', tr('Earlier week')); pv.disabled = days[0] <= start;
    pv.onclick = function () { ckWeekEnd++; ckRenderHist(); };
    var nx = ckEl('button', 'ck-nav', lang === 'ur' ? '‹' : '›'); nx.setAttribute('aria-label', tr('Later week')); nx.disabled = ckWeekEnd === 0;
    nx.onclick = function () { ckWeekEnd = Math.max(0, ckWeekEnd - 1); ckRenderHist(); };
    var lbl = ckEl('div', 'ck-wl');
    lbl.appendChild(ckEl('b', null, ckWeekEnd === 0 ? tr('Last 7 days') : ckDate(days[0]).toLocaleDateString(loc, { day: 'numeric', month: 'short' }) + ' – ' + ckDate(days[6]).toLocaleDateString(loc, { day: 'numeric', month: 'short' })));
    var tot = done + missed; lbl.appendChild(ckEl('small', null, tot ? tr(done + ' done · ' + missed + ' missed (qaza)') : tr('No record yet')));
    head.appendChild(pv); head.appendChild(lbl); head.appendChild(nx); box.appendChild(head);
    if (keys.length) {
      var g = ckEl('div', 'ck-grid'); 
      g.appendChild(ckEl('span', 'ck-gh'));
      days.forEach(function (d) { var h = ckEl('span', 'ck-gh' + (d === today ? ' now' : '')); h.appendChild(ckEl('b', null, lang === 'ur' ? CK_UR_DAYS[ckDate(d).getDay()].slice(0, 2) : ckWd(ckDate(d), loc))); h.appendChild(ckEl('small', null, ckDate(d).getDate())); g.appendChild(h); });
      keys.forEach(function (k) {
        var sec = ckSec(k); var n = ckEl('span', 'ck-gn', ckName(sec)); n.dir = 'auto'; g.appendChild(n);
        days.forEach(function (d) { g.appendChild(ckCell(d, k, today, start)); });
      });
      box.appendChild(g);
      var lg = ckEl('div', 'ck-legend');
      [['d', 'Completed'], ['m', 'Missed (qaza)'], ['open', 'Today, still open']].forEach(function (x) { var s2 = ckEl('span'); s2.appendChild(ckEl('i', 'ck-c ' + x[0])); s2.appendChild(document.createTextNode(tr(x[1]))); lg.appendChild(s2); });
      box.appendChild(lg);
    }
    // month calendar: each day shaded by how much was done
    var mt = ckDate(today); var first = new Date(mt.getFullYear(), mt.getMonth(), 1, 12);
    var card = ckEl('div', 'ck-month'); card.appendChild(ckEl('h3', null, mt.toLocaleDateString(loc, { month: 'long', year: 'numeric' })));
    var cal = ckEl('div', 'ck-cal');
    for (var w = 0; w < 7; w++) { var wd = new Date(2026, 0, 5 + w, 12); cal.appendChild(ckEl('span', 'ck-cw', ckWd(wd, loc))); }
    for (var b = 0; b < (first.getDay() + 6) % 7; b++) cal.appendChild(ckEl('span', 'ck-cd blank'));
    var nd = new Date(mt.getFullYear(), mt.getMonth() + 1, 0).getDate();
    for (var dd = 1; dd <= nd; dd++) {
      var key = mt.getFullYear() + '-' + ('0' + (mt.getMonth() + 1)).slice(-2) + '-' + ('0' + dd).slice(-2);
      var cell = ckEl('span', 'ck-cd', dd);
      var tt = ckCounted(key), dn2 = ckDone(key).filter(function (k) { return tt.indexOf(k) >= 0; });
      if (key <= today && key >= start && tt.length) { var f = dn2.length / tt.length; cell.style.setProperty('--f', f); cell.classList.add(f === 1 ? 'full' : f > 0 ? 'part' : key === today ? 'open' : 'none'); }
      if (key === today) cell.classList.add('now');
      cal.appendChild(cell);
    }
    card.appendChild(cal); box.appendChild(card);
  }
  function ckShow(v) {
    ckView = v;
    $('ckToday').hidden = v !== 'today'; $('ckHist').hidden = v !== 'hist'; $('ckChoose').hidden = v !== 'choose';
    Array.prototype.forEach.call(document.querySelectorAll('.ck-tabs button'), function (b) { b.classList.toggle('on', b.dataset.v === v); });
    document.querySelector('.ck-tabs').hidden = v === 'choose';
    $('ckEdit').textContent = tr(v === 'choose' ? 'Done' : 'Edit list');
    if (v === 'today') ckRenderToday(); else if (v === 'hist') { ckRenderHist(); } else ckRenderChoose();
    ckHero(); $('ckBody').scrollTop = 0;
  }
  document.querySelector('.ck-tabs').onclick = function (e) { var b = e.target.closest('button'); if (b) { ckWeekEnd = 0; ckShow(b.dataset.v); } };
  $('ckEdit').onclick = function () { ckShow(ckView === 'choose' ? 'today' : 'choose'); };
  $('hCheck').onclick = function () { showPanel('check'); ckWeekEnd = 0; ckShow(Object.keys(S.chk.on).length ? 'today' : 'today'); };
  document.addEventListener('visibilitychange', function () { if (!document.hidden && openPanel === 'check') ckShow(ckView); });


  /* ---------- backup and restore (a small file on the phone; nothing leaves it unless the user sends it) ---------- */
  var BK_KEY = 'duakitab.backupAt';
  function bkAgo(t) {
    var d = Math.floor((Date.now() - t) / 864e5), loc = lang === 'ur' ? 'ur-PK' : 'en-GB';
    var when = new Date(t).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' });
    return tr('Last backup: ' + when) + ' (' + (d < 1 ? tr('today') : tr(d + (d === 1 ? ' day ago' : ' days ago'))) + ')';
  }
  function bkShowInfo() {
    var t = +(localStorage.getItem(BK_KEY) || 0);
    $('bkInfo').textContent = t ? bkAgo(t) : tr('Keep a copy of your bookmarks, highlights, counter, checklist and settings.');
    $('bkInfo').classList.toggle('bk-old', !!t && Date.now() - t > 30 * 864e5);
  }
  function bkSummary(d) {
    var out = [], n;
    if ((n = (d.marks || []).length)) out.push(tr(n + (n === 1 ? ' bookmark' : ' bookmarks')));
    if ((n = Object.keys(d.hl || {}).length)) out.push(tr(n + (n === 1 ? ' highlighted page' : ' highlighted pages')));
    if ((n = (d.audioMarks || []).length)) out.push(tr(n + (n === 1 ? ' audio bookmark' : ' audio bookmarks')));
    if ((n = Object.keys(d.audioPos || {}).length)) out.push(tr(n + (n === 1 ? ' bayan in progress' : ' bayans in progress')));
    if (d.chk && (n = Object.keys(d.chk.on || {}).length)) { var dd = Object.keys(d.chk.days || {}).length; out.push(tr('Checklist: ' + n + (n === 1 ? ' section, ' : ' sections, ') + dd + (dd === 1 ? ' day of history' : ' days of history'))); }
    if (d.count > 0) out.push(tr('Counter at ' + d.count));
    if (d.last > 1) out.push(tr('Reading at page ' + d.last));
    out.push(tr('Language, reading style and display'));
    return out;
  }
  $('bkSave').onclick = function () {
    save();
    var now = new Date(), day = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    var blob = new Blob([JSON.stringify({ app: 'Dua Kitab', kind: 'backup', v: 1, at: now.toISOString(), data: S })], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'dua-kitab-backup-' + day + '.json';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    try { localStorage.setItem(BK_KEY, String(Date.now())); } catch (e) {}
    bkShowInfo(); toast('Backup saved in your Downloads', null, null, 5000);
  };
  var bkPending = null;
  $('bkLoad').onclick = function () { $('bkFile').value = ''; $('bkFile').click(); };
  $('bkFile').onchange = function () {
    var f = this.files && this.files[0]; if (!f) return;
    if (f.size > 2e6) return toast('This is not a Dua Kitab backup file.');
    f.text().then(function (txt) {
      var j = JSON.parse(txt);
      if (!j || j.kind !== 'backup' || j.app !== 'Dua Kitab' || !j.data || typeof j.data !== 'object') throw new Error('not ours');
      bkPending = j.data;
      var loc = lang === 'ur' ? 'ur-PK' : 'en-GB';
      $('bkWhen').textContent = tr('Saved on ') + new Date(j.at).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' });
      var ul = $('bkList'); ul.textContent = '';
      bkSummary(j.data).forEach(function (x) { var li = document.createElement('li'); li.textContent = x; ul.appendChild(li); });
      showPanel('bkDlg');
    }).catch(function () { toast('This is not a Dua Kitab backup file.'); });
  };
  $('bkCancel').onclick = function () { bkPending = null; closePanel(); };
  $('bkGo').onclick = function () {
    if (!bkPending) return;
    try { localStorage.setItem(KEY, JSON.stringify(bkPending)); localStorage.setItem(BK_KEY, String(Date.now())); } catch (e) { return toast('Could not restore. Please try again.'); }
    toast('Restored. Opening the app again...'); setTimeout(function () { location.reload(); }, 900);
  };
  bkShowInfo();

  /* ---------- live-majlis notifications ---------- */
  function pushOK() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function keyBytes(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var r = atob(s), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a;
  }
  var I_BELL = '<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5zM10.3 20.5a1.8 1.8 0 0 0 3.4 0"/></svg>';
  function notifyUI(on, msg) {
    $('notifyBtn').innerHTML = I_BELL + '<span>' + (lang === 'ur'
      ? (on ? 'لائیو اطلاعات آن ہیں <small>(بند کرنے کے لیے ٹیپ کریں)</small>' : 'لائیو مجلس شروع ہونے پر مجھے اطلاع دیں')
      : (on ? 'Live notifications are on <small>(tap to turn off)</small>' : 'Notify me when a live majlis starts')) + '</span>';
    $('notifyBtn').classList.toggle('on', !!on);
    $('notifyTest').hidden = !on;
    $('notifyMsg').textContent = tr(msg || '');
  }
  function pushPost(what, sub) {
    return fetch('/api/push/' + what, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub.toJSON ? sub.toJSON() : sub) })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  }
  function refreshNotify() {
    if (!pushOK()) {
      $('notifyBtn').disabled = true;
      notifyUI(false, isIos && !standalone ? 'On iPhone: first add the app to your Home Screen (Share, then Add to Home Screen), open it from there, then tap this button.'
        : 'This phone or browser cannot show notifications.');
      return;
    }
    $('notifyBtn').disabled = false;
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); })
      .then(function (s) { notifyUI(!!s && Notification.permission === 'granted'); }).catch(function () {});
  }
  $('notifyBtn').onclick = function () {
    var b = this; b.disabled = true;
    navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) {
        if (s) return pushPost('unsubscribe', s).catch(function () {}).then(function () { return s.unsubscribe(); })
          .then(function () { notifyUI(false, 'Live notifications turned off.'); });
        return Notification.requestPermission().then(function (p) {
          if (p !== 'granted') { notifyUI(false, 'Notifications are blocked for this app. Allow them in the phone settings, then tap again.'); return; }
          return fetch('/api/push/key').then(function (r) { return r.json(); }).then(function (k) {
            if (!k.key) throw new Error('no key');
            return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(k.key) });
          }).then(function (s2) { return pushPost('subscribe', s2); })
            .then(function () { notifyUI(true, 'Done. You will get a notification when a live majlis starts.'); });
        });
      });
    }).catch(function () { notifyUI(false, 'Could not turn on notifications right now. Please try again later.'); })
      .then(function () { b.disabled = false; });
  };
  $('notifyTest').onclick = function () {
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) {
      if (!s) throw new Error('none');
      // tell this phone's offline helper that the next alert is our test (works even if the server copy is slow)
      return caches.open('flags').then(function (c) { return c.put('/__test-pending', new Response(String(Date.now()))); })
        .catch(function () {}).then(function () { return pushPost('test', s); });
    }).then(function (j) {
      $('notifyMsg').textContent = tr(j.ok ? 'Test sent. It should arrive within a few seconds.' : 'The test could not be delivered. Turn notifications off and on again.');
    }).catch(function () { $('notifyMsg').textContent = tr('The test could not be sent. Please try again later.'); });
  };
  /* Opening the app clears its old notifications and the number on the app icon (this phone only). */
  function clearAlerts() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then(function (r) { return r.getNotifications ? r.getNotifications() : []; })
      .then(function (ns) { ns.forEach(function (n) { n.close(); }); }).catch(function () {});
    if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {});
  }
  clearAlerts();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) clearAlerts(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
    if (e.data && e.data.live && D) openBayans();
  });

  /* ---------- install ---------- */
  var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  var isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; $('installNow').hidden = false; });
  window.addEventListener('appinstalled', function () { deferredInstall = null; $('hint').hidden = true; });
  function showInstall() {
    $('installIos').hidden = !isIos && /android/i.test(navigator.userAgent);
    $('installAndroid').hidden = isIos;
    showPanel('install');
  }
  $('hInstall').onclick = showInstall;
  $('hintHow').onclick = function () { $('hint').hidden = true; showInstall(); };
  $('hintX').onclick = function () { $('hint').hidden = true; S.hintAt = Date.now(); save(); };
  $('installNow').onclick = function () {
    if (!deferredInstall) return;
    deferredInstall.prompt(); deferredInstall = null; $('installNow').hidden = true; closePanel();
  };
  function maybeHint() {
    if (standalone) { $('hInstall').hidden = true; return; }
    if (Date.now() - S.hintAt < 7 * 864e5) return;
    $('hint').hidden = false;                  // on the main page, so it never covers the book
  }

  /* ---------- offline copy ---------- */
  function offlineText(done) {
    $('offlineInfo').textContent = tr(done >= D.pages ? 'Saved for offline reading: all ' + D.pages + ' pages.'
      : 'Saving for offline reading: ' + done + ' of ' + D.pages + ' pages.');
  }
  function saveOffline() {
    if (!('caches' in window) || !('serviceWorker' in navigator)) { $('offlineInfo').textContent = tr('Offline reading is not supported in this browser.'); return; }
    var name = 'pages-e' + D.edition, done = 0, next = 1;
    caches.open(name).then(function (cache) {
      function one() {
        if (next > D.pages) return Promise.resolve();
        var p = next++, url = pageSrc(p);
        return cache.match(url).then(function (hit) {
          if (hit) return;
          return fetch(url).then(function (r) { if (r.ok) return cache.put(url, r); throw new Error('http ' + r.status); });
        }).then(function () { done++; if (done % 5 === 0 || done === D.pages) offlineText(done); }, function () {}).then(one);
      }
      offlineText(0);
      return Promise.all([one(), one(), one(), one()]).then(function () {
        offlineText(done);
        if (done >= D.pages) return caches.keys().then(function (keys) {
          keys.forEach(function (k) { if (k.indexOf('pages-e') === 0 && k !== name) caches.delete(k); });
        });
      });
    }).catch(function () {});
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  }

  /* ---------- start ---------- */
  function ltr(t) { return lang === 'ur' ? '\u2066' + t + '\u2069' : t; }      // keeps an English date in order inside Urdu
  function start(data) {
    D = data;
    S = loadState(); migrate(); applyLang();
    cur = S.last;                              // before anything can resize: a resize re-saves 'cur' as the reading place
    if (/[?&]zones=1/.test(location.search)) document.body.classList.add('zones-debug');
    $('tot').textContent = D.pages; $('gotoMax').textContent = D.pages; $('gotoInput').max = D.pages;
    $('coverImg').src = pageSrc(1);
    $('editionInfo').textContent = tr('App version ' + APP_VERSION + ' (' + ltr(APP_DATE) + '). Book edition ' + D.edition + ' (' +
      ltr(new Date(D.editionDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })) + ').');
    applyTheme();
    buildPages();
    reader.classList.toggle('paged', S.mode === 'paged');
    Array.prototype.forEach.call($('modeSeg').children, function (b) { b.classList.toggle('on', b.dataset.mode === S.mode); });
    var m = /[?&#]p(?:age)?=(\d+)/.exec(location.href);
    if (m) cur = Math.min(D.pages, Math.max(1, +m[1]));
    quiet = Date.now() + 500;
    var fromAlert = /[?&]live=1/.test(location.search);
    try { history.replaceState({ base: 1 }, '', fromAlert ? location.pathname : undefined); if (m) deepGuard = true; } catch (e) {}
    requestAnimationFrame(function () {
      goTo(m ? +m[1] : S.last);
      if (fromAlert) { showHome(); openBayans(); } else if (!m) showHome(); else checkLive();
      if (!fromAlert && !m) setTimeout(function () { whatsNew(newUser); }, 600);   // shared links and alerts: wait for a normal open
    });
    maybeHint();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready; }).then(saveOffline).catch(function () {});
    }
  }
  fetch('data.json').then(function (r) { return r.json(); }).then(start).catch(function () {
    document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;top:40%;left:0;right:0;text-align:center;padding:20px">Could not load the book. Check your internet connection and open again.</p>');
  });
})();
