/* ZORYA events: one list for the whole site.
   To add an event, copy one block in EVENTS and change the details. Past events hide themselves.
   Fills every element with data-zr-events (value = how many to show; optional data-zr-filter="online|in-person",
   data-zr-style="ticket|compact|photo|featured", data-zr-skip="1" to leave out the first event). */
(function () {
  if (window.__zrEvents) return;
  window.__zrEvents = true;

  var EVENTS = [
    {
      start: '2026-12-10T13:30:00+01:00', end: '2026-12-10T17:00:00+01:00',
      title: 'Evolution.AI: Connected',
      blurb: 'Women from business, research and law on shaping responsible, ethical and inclusive AI. Interview, panel discussion and networking.',
      format: 'in-person', city: 'Ljubljana', place: 'Chamber of Commerce of Slovenia, Hall A',
      time: '13:30–17:00 CET', price: 'Registration via KCUI',
      brand: 'ZORYA AI Slovenia', partner: 'KCUI', kind: 'Partner event',
      image: '/web/si-ljubljana.webp', imagePos: '85% 30%',
      url: 'https://kcui.si/izobrazevanja/evolucija-ai-povezane', cta: 'Save my seat'
    },
    {
      start: '2026-12-15T18:30:00+01:00', end: '2026-12-15T20:00:00+01:00',
      title: 'Your AI Second Brain: guide to an AI-native company',
      blurb: 'A 90-minute live masterclass with Maja and Sara: build an AI knowledge system that holds your business context.',
      format: 'online', city: 'Online', place: 'Google Meet',
      time: '18:30 CET · 90 min', price: 'Free',
      brand: 'ZORYA AI', kind: 'Free masterclass',
      image: '/web/mc-second-brain.webp', imagePos: '50% 30%', more: '/free-masterclass',
      url: 'https://luma.com/6fe948r5', cta: 'Save my seat'
    },
    {
      start: '2026-12-22T18:30:00+01:00', end: '2026-12-22T22:00:00+01:00',
      title: 'Christmas Meetup: Women Building with AI',
      blurb: 'Our end-of-year evening in Ljubljana: a private room, a welcome drink, a small gift and good conversation.',
      format: 'in-person', city: 'Ljubljana', place: 'Kader grad Kodeljevo',
      time: '18:30 CET', price: '€10 incl. welcome drink and a small gift',
      brand: 'ZORYA AI Slovenia', kind: 'Community meetup',
      image: '/web/si-ljubljana.webp', imagePos: '25% 70%',
      url: 'https://luma.com/73qp4tm5', cta: 'Save my seat'
    }
  ];

  var css = [
    '.zrev, .zrev * { box-sizing: border-box; }',
    '.zrev { display: grid; gap: 16px; font-family: "DM Sans", system-ui, sans-serif; color: #1B3AA0; }',
    '.zrev a { text-decoration: none; }',
    '.zrev-tags { display: flex; flex-wrap: wrap; gap: 8px; }',
    '.zrev-tag { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 12px; border-radius: 999px; font-size: 12.5px; background: #EEF1FA; color: #1B3AA0; white-space: nowrap; }',
    '.zrev-tag.is-brand { background: #1B3AA0; color: #FBF9F2; }',
    '.zrev-tag.is-partner { background: #FDE8DE; color: #C8401A; }',
    '.zrev-title { font-family: "Newsreader", Georgia, serif; font-weight: 400; font-size: 23px; line-height: 1.2; margin: 0; letter-spacing: -.01em; }',
    '.zrev-blurb { font-size: 14.5px; line-height: 1.55; margin: 0; }',
    '.zrev-meta { font-size: 13.5px; display: flex; flex-wrap: wrap; gap: 4px 16px; color: #4A5BB0; }',
    '.zrev-meta span { display: inline-flex; align-items: center; gap: 6px; }',
    '.zrev-cta { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 46px; padding: 0 22px; border-radius: 999px; background: #1B3AA0; color: #FBF9F2 !important; font-size: 14.5px; font-weight: 500; white-space: nowrap; transition: filter .15s; }',
    '.zrev-cta.is-yellow { background: #FFD500; color: #1B3AA0 !important; }',
    '.zrev-cta:hover { filter: brightness(1.12); }',
    '.zrev-empty { background: #fff; border-radius: 24px; box-shadow: inset 0 0 0 1px rgba(27,58,160,.12); padding: 28px; font-size: 15px; line-height: 1.6; }',
    '.zrev-ticket { display: grid; grid-template-columns: 132px minmax(0, 1fr); background: #fff; border-radius: 24px; box-shadow: inset 0 0 0 1px rgba(27,58,160,.12); overflow: hidden; transition: transform .2s, box-shadow .2s; }',
    '.zrev-ticket:hover { transform: translateY(-2px); box-shadow: inset 0 0 0 1px rgba(27,58,160,.18), 0 14px 34px rgba(20,32,92,.10); }',
    '.zrev-stub { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 18px 8px; background-color: #1B3AA0; background-size: cover; background-position: center; color: #FBF9F2; text-align: center; }',
    '.zrev-stub > * { position: relative; z-index: 1; }',
    '.zrev-stub::before { content: none; }',
    '.is-online .zrev-stub { background-color: #FFD500; color: #1B3AA0; }',
    '.zrev-stub::after { content: none; }',
    '.zrev-dow, .zrev-mon { font-family: "DM Mono", monospace; font-size: 11.5px; letter-spacing: .14em; text-transform: uppercase; }',
    '.zrev-day { font-family: "Newsreader", Georgia, serif; font-weight: 300; font-size: 46px; line-height: 1; }',
    '.zrev-tbody { padding: 20px 24px 20px 26px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px 24px; align-items: center; }',
    '.zrev-tbody > .zrev-tags { grid-column: 1 / -1; }',
    '.zrev-tbody .zrev-text { display: grid; gap: 6px; }',
    '.zrev-actions { display: grid; gap: 8px; justify-items: center; align-self: center; }',
    '.zrev-more { font-size: 13.5px; color: #1B3AA0 !important; text-decoration: underline !important; text-underline-offset: 3px; }',
    '.zrev.is-compact { gap: 0; }',
    '.zrev-row { display: grid; grid-template-columns: 70px minmax(0, 1fr) auto; gap: 18px; align-items: center; padding: 18px 0; border-top: 1px solid rgba(27,58,160,.14); }',
    '.zrev-row:last-child { border-bottom: 1px solid rgba(27,58,160,.14); }',
    '.zrev-row .zrev-date { text-align: center; }',
    '.zrev-row .zrev-day { font-size: 36px; }',
    '.zrev-row .zrev-text { display: grid; gap: 6px; }',
    '.zrev-row .zrev-title { font-size: 20px; }',
    '.zrev-arrow { width: 46px; height: 46px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: #1B3AA0; color: #FBF9F2 !important; font-size: 18px; transition: transform .15s; }',
    '.zrev-row.is-online .zrev-arrow { background: #FFD500; color: #1B3AA0 !important; }',
    '.zrev-row:hover .zrev-arrow { transform: translateX(3px); }',
    '.zrev.is-photo { grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }',
    '.zrev-pcard { display: flex; flex-direction: column; background: #fff; border-radius: 24px; box-shadow: inset 0 0 0 1px rgba(27,58,160,.12); overflow: hidden; transition: transform .2s, box-shadow .2s; }',
    '.zrev-pcard:hover { transform: translateY(-3px); box-shadow: inset 0 0 0 1px rgba(27,58,160,.18), 0 16px 36px rgba(20,32,92,.12); }',
    '.zrev-pimg { position: relative; aspect-ratio: 16 / 10; background: #F6D2C3 center / cover; }',
    '.zrev-pdate { position: absolute; left: 14px; top: 14px; background: #FBF9F2; color: #1B3AA0; border-radius: 14px; padding: 8px 12px 6px; text-align: center; box-shadow: 0 6px 18px rgba(20,32,92,.18); }',
    '.zrev-pdate .zrev-day { font-size: 30px; display: block; }',
    '.zrev-pbody { padding: 18px 20px 20px; display: grid; gap: 10px; flex: 1; align-content: start; }',
    '.zrev-pbody .zrev-cta { justify-self: start; margin-top: 4px; }',
    '.zrev-feat { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); background: #fff; border-radius: 28px; box-shadow: inset 0 0 0 1px rgba(27,58,160,.12); overflow: hidden; min-height: 380px; }',
    '.zrev-feat .zrev-fimg { background: #F6D2C3 center / cover; position: relative; }',
    '.zrev-feat .zrev-flabel { position: absolute; left: 18px; top: 18px; background: #FFD500; color: #1B3AA0; font-family: "DM Mono", monospace; font-size: 11.5px; letter-spacing: .14em; text-transform: uppercase; padding: 7px 12px; border-radius: 999px; }',
    '.zrev-feat .zrev-fbody { padding: clamp(24px, 3vw, 40px); display: grid; gap: 12px; align-content: center; }',
    '.zrev-feat .zrev-fdate { font-family: "DM Mono", monospace; font-size: 13px; letter-spacing: .12em; text-transform: uppercase; color: #E8552E; }',
    '.zrev-feat .zrev-title { font-size: clamp(26px, 2.6vw, 34px); font-weight: 300; }',
    '.zrev-feat .zrev-cta { justify-self: start; margin-top: 6px; }',
    '@media (max-width: 760px) {',
    '  .zrev-ticket { grid-template-columns: 1fr; border-radius: 20px; }',
    '  .zrev-stub { flex-direction: row; justify-content: flex-start; gap: 10px; padding: 12px 18px; }',
    '  .zrev-stub::after { display: none; }',
    '  .zrev-stub { min-height: 64px; }',
    '  .zrev-stub .zrev-day { font-size: 26px; }',
    '  .zrev-tbody { grid-template-columns: 1fr; padding: 16px 16px 18px 18px; }',
    '  .zrev-tbody .zrev-cta { justify-self: start; }',
    '  .zrev-actions { justify-items: start; grid-auto-flow: column; align-items: center; gap: 16px; justify-content: start; }',
    '  .zrev-title { font-size: 20px; }',
    '  .zrev-row { grid-template-columns: 56px minmax(0, 1fr); }',
    '  .zrev-row .zrev-arrow { grid-column: 2; justify-self: start; width: auto; height: 40px; padding: 0 16px; border-radius: 999px; font-size: 14px; }',
    '  .zrev-row .zrev-arrow::before { content: attr(data-label); margin-right: 6px; }',
    '  .zrev-feat { grid-template-columns: 1fr; min-height: 0; border-radius: 22px; } .zrev-feat .zrev-fimg { aspect-ratio: 16 / 10; }',
    '}'
  ].join('\n');

  var PIN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  var CLOCK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var SCREEN = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/></svg>';
  var PEOPLE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 20c0-2.5 1.5-4.5 4-4.5"/></svg>';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function upcoming(filter) {
    var now = Date.now();
    return EVENTS.filter(function (e) { return new Date(e.end || e.start).getTime() > now && (!filter || e.format === filter); })
      .sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
  }
  function dateParts(e) {
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Ljubljana', weekday: 'short', day: 'numeric', month: 'short' }).formatToParts(new Date(e.start));
    var get = function (t) { var p = parts.find(function (x) { return x.type === t; }); return p ? p.value : ''; };
    return { dow: get('weekday'), day: get('day'), mon: get('month') };
  }
  function tags(e) {
    var online = e.format === 'online';
    return '<div class="zrev-tags">' +
      '<span class="zrev-tag is-brand">' + esc(e.brand) + '</span>' +
      (e.partner ? '<span class="zrev-tag is-partner">Partner with ' + esc(e.partner) + '</span>' : '') +
      '<span class="zrev-tag">' + (online ? SCREEN + 'Online' : PEOPLE + 'In person') + '</span>' +
      (e.kind && !e.partner ? '<span class="zrev-tag">' + esc(e.kind) + '</span>' : '') + '</div>';
  }
  function meta(e) {
    var online = e.format === 'online';
    return '<div class="zrev-meta"><span>' + CLOCK + '<time datetime="' + esc(e.start) + '">' + esc(e.time) + '</time></span><span>' + PIN + esc(online ? 'Online · ' + e.place : e.city + ', ' + e.place) + '</span><span>' + esc(e.price) + '</span></div>';
  }
  function link(e, cls, extra) { return '<a class="' + cls + '" href="' + esc(e.url) + '" target="_blank" rel="noopener"' + (extra || '') + '>'; }

  var R = {
    ticket: function (e) {
      var d = dateParts(e), on = e.format === 'online';
      return '<article class="zrev-ticket' + (on ? ' is-online' : '') + '">' +
        '<div class="zrev-stub" aria-hidden="true"><span class="zrev-dow">' + esc(d.dow) + '</span><span class="zrev-day">' + esc(d.day) + '</span><span class="zrev-mon">' + esc(d.mon) + '</span></div>' +
        '<div class="zrev-tbody">' + tags(e) + '<div class="zrev-text"><h3 class="zrev-title">' + esc(e.title) + '</h3><p class="zrev-blurb">' + esc(e.blurb) + '</p>' + meta(e) + '</div>' +
        '<div class="zrev-actions">' + link(e, 'zrev-cta' + (on ? ' is-yellow' : '')) + esc(e.cta) + ' <span aria-hidden="true">→</span></a>' +
        (e.more ? '<a class="zrev-more" href="' + esc(e.more) + '">What you\'ll learn</a>' : '') + '</div></div></article>';
    },
    compact: function (e) {
      var d = dateParts(e), on = e.format === 'online';
      return '<article class="zrev-row' + (on ? ' is-online' : '') + '">' +
        '<div class="zrev-date" aria-hidden="true"><div class="zrev-dow">' + esc(d.dow) + '</div><div class="zrev-day">' + esc(d.day) + '</div><div class="zrev-mon">' + esc(d.mon) + '</div></div>' +
        '<div class="zrev-text">' + tags(e) + '<h3 class="zrev-title">' + esc(e.title) + '</h3>' + meta(e) + '</div>' +
        link(e, 'zrev-arrow', ' data-label="' + esc(e.cta) + '" aria-label="' + esc(e.cta + ': ' + e.title) + '"') + '→</a></article>';
    },
    photo: function (e) {
      var d = dateParts(e), on = e.format === 'online';
      return '<article class="zrev-pcard">' +
        '<div class="zrev-pimg" style="background-image:url(' + esc(e.image) + ');background-position:' + esc(e.imagePos || 'center') + '"><div class="zrev-pdate" aria-hidden="true"><span class="zrev-mon">' + esc(d.mon) + '</span><span class="zrev-day">' + esc(d.day) + '</span></div></div>' +
        '<div class="zrev-pbody">' + tags(e) + '<h3 class="zrev-title">' + esc(e.title) + '</h3><p class="zrev-blurb">' + esc(e.blurb) + '</p>' + meta(e) +
        link(e, 'zrev-cta' + (on ? ' is-yellow' : '')) + esc(e.cta) + ' <span aria-hidden="true">→</span></a></div></article>';
    },
    featured: function (e) {
      var d = dateParts(e), on = e.format === 'online';
      return '<article class="zrev-feat"><div class="zrev-fimg" style="background-image:url(' + esc(e.image) + ');background-position:' + esc(e.imagePos || 'center') + '"><span class="zrev-flabel">Next event</span></div>' +
        '<div class="zrev-fbody"><div class="zrev-fdate">' + esc(d.dow + ' ' + d.day + ' ' + d.mon) + ' · ' + esc(on ? 'Online' : e.city) + '</div>' + tags(e) +
        '<h3 class="zrev-title">' + esc(e.title) + '</h3><p class="zrev-blurb">' + esc(e.blurb) + '</p>' + meta(e) +
        link(e, 'zrev-cta' + (on ? ' is-yellow' : '')) + esc(e.cta) + ' <span aria-hidden="true">→</span></a></div></article>';
    }
  };

  // Never touch the raw page template (inside <x-dc>): the page runtime reads it and hands it to React.
  // Writing into it makes React own our nodes and crash later ("removeChild ... not a child"), seen in Safari.
  function live(el) { return el && !(el.closest && el.closest('x-dc')); }

  function render(el) {
    if (!live(el)) return;
    var n = Number(el.getAttribute('data-zr-events')) || 0;
    var style = el.getAttribute('data-zr-style') || 'ticket';
    var list = upcoming(el.getAttribute('data-zr-filter') || '');
    var skip = el.getAttribute('data-zr-skip') === '1';
    if (skip) list = list.slice(1);
    if (n) list = list.slice(0, n);
    el.classList.add('zrev');
    ['is-ticket', 'is-compact', 'is-photo', 'is-featured'].forEach(function (c) { el.classList.remove(c); });
    el.classList.add('is-' + style);
    el.innerHTML = list.length ? list.map(R[style] || R.ticket).join('') :
      (skip ? '' : '<div class="zrev-empty">New dates are coming soon. Join the ZORYA Newsletter below and we\'ll invite you first.</div>');
    el.setAttribute('data-zr-done', '1');
  }

  function scan() {
    document.querySelectorAll('[data-zr-events]').forEach(function (el) { if (live(el) && !el.firstElementChild && el.getAttribute('data-zr-done') !== '1') render(el); });
  }

  // Event details for search engines (Google reads this on the events page; the list itself is drawn by this script).
  function schema() {
    if (!/\/events(\.html)?\/?$/.test(location.pathname) || document.querySelector('script[data-zr-ld]')) return;
    var items = upcoming('').map(function (e) {
      var on = e.format === 'online';
      var ev = {
        '@type': 'Event', name: e.title, description: e.blurb, startDate: e.start, endDate: e.end || e.start,
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: on ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
        location: on ? { '@type': 'VirtualLocation', url: e.url } : { '@type': 'Place', name: e.place, address: { '@type': 'PostalAddress', addressLocality: e.city, addressCountry: 'SI' } },
        organizer: { '@type': 'Organization', name: e.partner ? e.partner : 'ZORYA AI', url: e.partner ? e.url : 'https://www.zoryaai.com' },
        url: e.url
      };
      if (e.image) ev.image = location.origin + e.image;
      var price = /free/i.test(e.price) ? '0' : ((e.price.match(/€\s*(\d+)/) || [])[1]);
      if (price) ev.offers = { '@type': 'Offer', price: price, priceCurrency: 'EUR', url: e.url, availability: 'https://schema.org/InStock' };
      return ev;
    });
    if (!items.length) return;
    var ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.setAttribute('data-zr-ld', '1');
    ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': items });
    document.head.appendChild(ld);
  }

  function start() {
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    schema();
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  }
  window.ZORYA_EVENTS = { list: upcoming, render: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
