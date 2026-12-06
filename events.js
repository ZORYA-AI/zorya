/* ZORYA events: one list for the whole site.
   To add an event, copy one block in EVENTS and change the details. Past events hide themselves.
   Fills every element with data-zr-events (optional value = how many to show, data-zr-filter="online|in-person"). */
(function () {
  if (window.__zrEvents) return;
  window.__zrEvents = true;

  var EVENTS = [
    {
      start: '2026-12-10T13:30:00+01:00', end: '2026-12-10T17:00:00+01:00',
      title: 'Evolucija.AI: Povezane',
      blurb: 'Women from business, research and law on shaping responsible, inclusive AI. Interview, panel and networking.',
      format: 'in-person', city: 'Ljubljana', place: 'Chamber of Commerce of Slovenia (GZS), Hall A',
      time: '13:30–17:00 CET', price: 'Registration via KCUI',
      tag: 'Partner event with KCUI', url: 'https://kcui.si/izobrazevanja/evolucija-ai-povezane', cta: 'Register'
    },
    {
      start: '2026-12-15T18:30:00+01:00', end: '2026-12-15T20:00:00+01:00',
      title: 'Your AI Second Brain: guide to an AI-native company',
      blurb: 'A 90-minute live masterclass with Maja and Sara: build an AI knowledge system that holds your business context.',
      format: 'online', city: 'Online', place: 'Google Meet',
      time: '18:30 CET · 90 min', price: 'Free',
      tag: 'Free masterclass', url: 'https://luma.com/6fe948r5', cta: 'Save my seat'
    },
    {
      start: '2026-12-22T18:30:00+01:00', end: '2026-12-22T22:00:00+01:00',
      title: 'Christmas meetup: Women in AI',
      blurb: 'Our ZORYA AI Slovenia end-of-year evening: a private room, drinks and good conversation before the year ends.',
      format: 'in-person', city: 'Ljubljana', place: 'Kader grad Kodeljevo',
      time: '18:30 CET', price: '€10 incl. welcome drink and a small gift',
      tag: 'ZORYA AI Slovenia', url: 'https://luma.com/73qp4tm5', cta: 'Get a ticket'
    }
  ];

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  var css = [
    '.zrev, .zrev * { box-sizing: border-box; }',
    '.zrev { display: grid; gap: 16px; font-family: "DM Sans", system-ui, sans-serif; color: #1B3AA0; }',
    '.zrev-card { display: grid; grid-template-columns: 112px minmax(0, 1fr); background: #fff; border-radius: 24px; box-shadow: inset 0 0 0 1px rgba(27,58,160,.12); overflow: hidden; transition: transform .2s ease, box-shadow .2s ease; }',
    '.zrev-card:hover { transform: translateY(-2px); box-shadow: inset 0 0 0 1px rgba(27,58,160,.18), 0 14px 34px rgba(20,32,92,.10); }',
    /* the date stub, like a ticket */
    '.zrev-stub { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 18px 8px; background: #1B3AA0; color: #FBF9F2; text-align: center; }',
    '.zrev-card.is-online .zrev-stub { background: #FFD500; color: #1B3AA0; }',
    '.zrev-stub::after { content: ""; position: absolute; right: -1px; top: 12px; bottom: 12px; border-right: 2px dashed rgba(255,255,255,.55); }',
    '.zrev-card.is-online .zrev-stub::after { border-color: rgba(27,58,160,.35); }',
    '.zrev-dow { font-family: "DM Mono", monospace; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; opacity: .85; }',
    '.zrev-day { font-family: "Newsreader", Georgia, serif; font-weight: 300; font-size: 46px; line-height: 1; margin: 4px 0 2px; }',
    '.zrev-mon { font-family: "DM Mono", monospace; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; }',
    '.zrev-body { padding: 20px 24px 20px 26px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 24px; align-items: center; }',
    '.zrev-tags { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 8px; }',
    '.zrev-tag { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 12px; border-radius: 999px; font-size: 12.5px; background: #EEF1FA; color: #1B3AA0; }',
    '.zrev-tag.is-accent { background: #FDE8DE; color: #C8401A; }',
    '.zrev-title { font-family: "Newsreader", Georgia, serif; font-weight: 400; font-size: 23px; line-height: 1.2; margin: 4px 0 0; letter-spacing: -.01em; }',
    '.zrev-blurb { font-size: 14.5px; line-height: 1.55; margin: 4px 0 0; color: #1B3AA0; opacity: .9; }',
    '.zrev-meta { font-size: 13.5px; margin-top: 8px; display: flex; flex-wrap: wrap; gap: 4px 16px; color: #4A5BB0; }',
    '.zrev-meta span { display: inline-flex; align-items: center; gap: 6px; }',
    '.zrev-cta { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 46px; padding: 0 22px; border-radius: 999px; background: #1B3AA0; color: #FBF9F2 !important; font-size: 14.5px; font-weight: 500; text-decoration: none !important; white-space: nowrap; align-self: center; grid-row: 2 / span 3; grid-column: 2; }',
    '.zrev-card.is-online .zrev-cta { background: #FFD500; color: #1B3AA0 !important; }',
    '.zrev-cta:hover { filter: brightness(1.1); }',
    '.zrev-empty { background: #fff; border-radius: 24px; box-shadow: inset 0 0 0 1px rgba(27,58,160,.12); padding: 28px; font-size: 15px; line-height: 1.6; }',
    '@media (max-width: 720px) {',
    '  .zrev-card { grid-template-columns: 1fr; border-radius: 20px; }',
    '  .zrev-stub { flex-direction: row; justify-content: flex-start; gap: 10px; padding: 12px 18px; }',
    '  .zrev-stub::after { display: none; }',
    '  .zrev-day { font-size: 26px; margin: 0; }',
    '  .zrev-body { grid-template-columns: 1fr; padding: 16px 16px 18px 18px; }',
    '  .zrev-title { font-size: 20px; }',
    '  .zrev-cta { grid-row: auto; grid-column: 1; justify-self: start; margin-top: 6px; height: 44px; }',
    '}'
  ].join('\n');

  var PIN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  var CLOCK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var SCREEN = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/></svg>';
  var PEOPLE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 20c0-2.5 1.5-4.5 4-4.5"/></svg>';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function upcoming(filter) {
    var now = Date.now();
    return EVENTS.filter(function (e) { return new Date(e.end || e.start).getTime() > now && (!filter || e.format === filter); })
      .sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
  }

  function card(e) {
    var d = new Date(e.start);
    // show the date as it is in Central Europe, where all current events are
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Ljubljana', weekday: 'short', day: 'numeric', month: 'short' }).formatToParts(d);
    var get = function (t) { var p = parts.find(function (x) { return x.type === t; }); return p ? p.value : ''; };
    var online = e.format === 'online';
    return '<article class="zrev-card' + (online ? ' is-online' : '') + '">' +
      '<div class="zrev-stub" aria-hidden="true"><span class="zrev-dow">' + esc(get('weekday') || DAYS[d.getDay()]) + '</span><span class="zrev-day">' + esc(get('day') || d.getDate()) + '</span><span class="zrev-mon">' + esc(get('month') || MONTHS[d.getMonth()]) + '</span></div>' +
      '<div class="zrev-body">' +
        '<div class="zrev-tags"><span class="zrev-tag">' + (online ? SCREEN + 'Online' : PEOPLE + 'In person') + '</span>' + (e.tag ? '<span class="zrev-tag is-accent">' + esc(e.tag) + '</span>' : '') + '</div>' +
        '<div><h3 class="zrev-title">' + esc(e.title) + '</h3>' +
        '<p class="zrev-blurb">' + esc(e.blurb) + '</p>' +
        '<div class="zrev-meta"><span>' + CLOCK + '<time datetime="' + esc(e.start) + '">' + esc(e.time) + '</time></span><span>' + PIN + esc(online ? e.place : e.city + ', ' + e.place) + '</span><span>' + esc(e.price) + '</span></div></div>' +
        '<a class="zrev-cta" href="' + esc(e.url) + '" target="_blank" rel="noopener">' + esc(e.cta) + ' <span aria-hidden="true">→</span></a>' +
      '</div></article>';
  }

  function render(el) {
    var n = Number(el.getAttribute('data-zr-events')) || 0;
    var list = upcoming(el.getAttribute('data-zr-filter') || '');
    if (n) list = list.slice(0, n);
    el.classList.add('zrev');
    el.innerHTML = list.length ? list.map(card).join('') :
      '<div class="zrev-empty">New dates are coming soon. Join the ZORYA Newsletter below and we\'ll invite you first.</div>';
    el.setAttribute('data-zr-ready', '1');
  }

  function scan() { document.querySelectorAll('[data-zr-events]').forEach(function (el) { if (!el.querySelector('.zrev-card, .zrev-empty')) render(el); }); }

  function start() {
    var style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  }
  window.ZORYA_EVENTS = { list: upcoming, render: render, rescan: function () { document.querySelectorAll('[data-zr-events]').forEach(render); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
