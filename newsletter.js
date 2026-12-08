/* ZORYA Newsletter
   0) A short email form in the footer of every page.
   1) A sign-up card above the footer on the home and contact pages (or inside [data-zrnl-slot] if a page has one; data-zrnl-slot="blue" = blue, centred, no photo).
   2) A small floating card that appears once after scrolling down a bit.
   After subscribing, the card turns calm and white: "You're in!" plus optional questions
   (country, interests). Sign-ups go to /api/subscribe (double opt-in via Brevo, list "Newsletter – Website"). */
(function () {
  if (window.__zrNewsletter) return;
  window.__zrNewsletter = true;

  var KEY_HIDE = 'zr_nl_hidden_until';
  var path = location.pathname.replace(/\/$/, '') || '/';
  var isInnerCircle = /\/inner-circle(\.html)?$/.test(path);
  // The big sign-up card and the floating card only on the home and contact pages; a short form sits in the footer everywhere.
  var isCardPage = path === '/' || /\/(index|contact)(\.html)?$/.test(path);
  var isHome = path === '/' || /\/index(\.html)?$/.test(path); // the small pop-up only shows on the home page

  var BENEFITS = ['Practical tips and knowledge worth your time', 'Events, masterclasses and networking', 'Inspiring women founders building with AI'];
  var TOPICS = ['Practical AI tips', 'AI news and trends', 'AI for my business', 'Events in my country', 'Online events', 'Grants and funding', 'Inspiring founder stories'];
  var ISO = 'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW'.split(' ');
  var COUNTRIES = (function () {
    try {
      var dn = new Intl.DisplayNames(['en'], { type: 'region' });
      return ISO.map(function (c) { try { return dn.of(c); } catch (e) { return ''; } }).filter(Boolean).sort(function (a, b) { return a.localeCompare(b); });
    } catch (e) {
      return ['Austria', 'Belgium', 'Canada', 'Croatia', 'France', 'Germany', 'Italy', 'Netherlands', 'Portugal', 'Slovenia', 'Spain', 'Switzerland', 'United Kingdom', 'United States'];
    }
  })();

  var FADE_SIDE = 'linear-gradient(to right, #000 66%, rgba(0,0,0,0.6) 84%, transparent 100%)';
  var FADE_IN = 'linear-gradient(to left, #000 90%, transparent 100%)';
  var FADE_DOWN = 'linear-gradient(to bottom, #000 72%, transparent 100%)';

  var css = [
    '.zrnl-mini { width: 100%; }',
    '.zrnl-mini .zrnl-row { display: flex; gap: 8px; }',
    '.zrnl-mini .zrnl-field { flex: 1; min-width: 0; height: 46px; font-size: 15px; padding: 0 18px; background: rgba(251,249,242,.10); border: 1px solid rgba(251,249,242,.35); color: #FBF9F2; }',
    '.zrnl-mini .zrnl-field::placeholder { color: rgba(251,249,242,.6); }',
    '.zrnl-mini .zrnl-btn { height: 46px; padding: 0 20px; font-size: 14px; background: #FFD500; color: #1B3AA0; }',
    '.zrnl-mini .zrnl-btn:hover { background: #F2C500; }',
    '.zrnl-mini .zrnl-err { color: #FFD500; }',
    '.zrnl-mini-done { font-size: 15px; line-height: 1.5; padding: 10px 0; color: #FBF9F2; }',
    '.zrnl-mini-label { font-size: 13px; font-weight: 500; margin-bottom: 8px !important; }',
    '.zrnl, .zrnl * { box-sizing: border-box; }',
    '.zrnl { font-family: "DM Sans", system-ui, sans-serif; color: #1B3AA0; }',
    '.zrnl h2, .zrnl h3, .zrnl p { margin: 0; }',
    '.zrnl-title { font-family: "Newsreader", Georgia, serif; font-weight: 300; letter-spacing: -0.015em; line-height: 1.15; font-size: clamp(26px, 2.6vw, 34px); }',
    '.zrnl-title .zrnl-red { color: #E8552E; display: block; }',
    '.zrnl-row { display: flex; gap: 10px; }',
    '.zrnl-field { width: 100%; min-width: 0; height: 50px; border-radius: 999px; border: 1px solid rgba(20,32,92,0.18); background: #fff; padding: 0 20px; font: inherit; font-size: 16px; color: #1B3AA0; }',
    'select.zrnl-field { appearance: none; -webkit-appearance: none; background-image: linear-gradient(45deg, transparent 50%, #1B3AA0 50%), linear-gradient(135deg, #1B3AA0 50%, transparent 50%); background-position: calc(100% - 24px) 22px, calc(100% - 19px) 22px; background-size: 5px 5px; background-repeat: no-repeat; }',
    '.zrnl-field:focus, .zrnl button:focus-visible { outline: 2px solid #E8552E; outline-offset: 2px; }',
    '.zrnl-btn { height: 50px; padding: 0 26px; border-radius: 999px; border: none; background: #FFD500; color: #1B3AA0; font: inherit; font-size: 15px; font-weight: 500; cursor: pointer; white-space: nowrap; flex: none; }',
    '.zrnl-btn:hover { background: #FFE14D; } .zrnl-btn[disabled] { opacity: .6; cursor: default; }',
    '.zrnl-link { background: none; border: none; color: #4A5BB0; font: inherit; font-size: 14px; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; padding: 8px; }',
    '.zrnl-fine { font-size: 12px; color: #4A5BB0; margin-top: 10px !important; line-height: 1.5; } .zrnl-fine a { color: #1B3AA0; text-decoration: underline; }',
    '.zrnl-err { font-size: 13px; color: #C8401A; margin-top: 8px; }',
    '.zrnl-ben { list-style: none; padding: 0; margin: 18px 0 24px; font-size: 15px; line-height: 1.5; }',
    '.zrnl-ben li { display: flex; gap: 10px; margin-top: 8px; } .zrnl-ben li::before { content: "\\2713"; color: #E8552E; }',
    '@keyframes zrnlFade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }',
    '.zrnl-thanks { text-align: center; animation: zrnlFade .5s ease both; }',
    '.zrnl-tick { width: 56px; height: 56px; border-radius: 50%; background: #EEF1FA; display: flex; align-items: center; justify-content: center; margin: 0 auto; }',
    '.zrnl-big { font-family: "Newsreader", Georgia, serif; font-weight: 300; font-size: clamp(30px, 3.4vw, 40px); line-height: 1.1; margin-top: 18px !important; letter-spacing: -0.015em; }',
    '.zrnl-lead { font-size: 16px; line-height: 1.6; margin: 12px auto 0 !important; max-width: 460px; }',
    '.zrnl-small { font-size: 13px; color: #4A5BB0; margin-top: 10px !important; }',
    '.zrnl-divider { height: 1px; background: rgba(27,58,160,.12); margin: 30px 0 26px; }',
    '.zrnl-more { text-align: left; }',
    '.zrnl-more h3 { font-family: "Newsreader", Georgia, serif; font-weight: 400; font-size: 22px; text-align: center; }',
    '.zrnl-more h3 span { font-family: "DM Sans", sans-serif; font-size: 13px; color: #4A5BB0; font-weight: 400; }',
    '.zrnl-sub2 { text-align: center; font-size: 14px; margin: 6px 0 20px !important; color: #4A5BB0; }',
    '.zrnl-label { font-size: 13px; margin: 18px 0 8px; display: block; }',
    '.zrnl-chips { display: flex; flex-wrap: wrap; gap: 8px; }',
    '.zrnl-chip { height: 40px; padding: 0 16px; border-radius: 999px; border: 1px solid rgba(27,58,160,.22); background: #fff; color: #1B3AA0; font: inherit; font-size: 14px; cursor: pointer; transition: background .15s, color .15s, border-color .15s; }',
    '.zrnl-chip:hover { border-color: #1B3AA0; } .zrnl-chip[aria-pressed=true] { background: #1B3AA0; border-color: #1B3AA0; color: #FBF9F2; } .zrnl-chip.zrnl-all { border-style: dashed; }',
    '.zrnl-actions { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: 26px; }',
    '.zrnl-sec { width: 100%; max-width: 1400px; margin: 0 auto; padding: 0 clamp(22px, 8vw, 112px) 56px; container-type: inline-size; }',
    '.zrnl-card { position: relative; background: #fff; border-radius: 28px; box-shadow: inset 0 0 0 1px rgba(27,58,160,.12); overflow: hidden; display: grid; grid-template-columns: 54fr 46fr; min-height: 380px; }',
    '.zrnl-photo { order: 2; background: url(/web/newsletter-women.webp) 46% 30% / cover; -webkit-mask-image: ' + FADE_IN + '; mask-image: ' + FADE_IN + '; transition: opacity .45s ease; }', // text first, photo on the right fading in
    '.zrnl-body { padding: clamp(32px, 4.4vw, 56px) 24px clamp(32px, 4vw, 48px) clamp(32px, 4.4vw, 56px); display: flex; flex-direction: column; justify-content: center; }',
    '.zrnl-card:not(.zrnl-blue) .zrnl-title { font-size: clamp(30px, 3.4vw, 46px); line-height: 1.08; }',
    '.zrnl-card.zrnl-done { grid-template-columns: 1fr; min-height: 0; }',
    '.zrnl-slotted { padding: 0 !important; max-width: none !important; }',
    '.zrnl-card.zrnl-blue { background: #1B3AA0; color: #FBF9F2; box-shadow: none; grid-template-columns: 1fr; min-height: 0; text-align: center; }',
    '.zrnl-blue .zrnl-photo { display: none; }',
    '.zrnl-kicker { display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 999px; font-size: 15px; background: #EEF1FA; color: #1B3AA0; margin-bottom: 22px !important; } .zrnl-blue .zrnl-kicker { background: rgba(251,249,242,.12); color: #FBF9F2; }',
    '.zrnl-lead2 { font-size: 17px; line-height: 1.6; margin-top: 14px !important; max-width: 600px; } .zrnl-blue .zrnl-lead2 { color: #DCE3F7; }',
    '.zrnl-blue .zrnl-body { padding: clamp(40px, 6vw, 64px) clamp(22px, 6vw, 72px); align-items: center; max-width: 820px; margin: 0 auto; width: 100%; }',
    '.zrnl-blue .zrnl-title { color: #FBF9F2; font-size: clamp(30px, 3.4vw, 44px); }',
    '.zrnl-blue .zrnl-title .zrnl-red { color: #FFD500; font-family: "DM Mono", monospace; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; margin-bottom: 14px; }',
    '.zrnl-blue .zrnl-ben { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 26px; color: #DCE3F7; margin: 20px 0 28px; }',
    '.zrnl-blue .zrnl-ben li { margin-top: 0; } .zrnl-blue .zrnl-ben li::before { color: #FFD500; }',
    '.zrnl-blue .zrnl-row { width: 100%; max-width: 540px; } .zrnl-blue .zrnl-field { border-color: transparent; }',
    '.zrnl-blue .zrnl-fine { color: #DCE3F7; } .zrnl-blue .zrnl-fine a { color: #FBF9F2; } .zrnl-blue .zrnl-err { color: #FFC2AE; }',
    '.zrnl-blue .zrnl-field:focus, .zrnl-blue button:focus-visible { outline-color: #FFD500; }',
    '.zrnl-card.zrnl-done .zrnl-photo { position: absolute; inset: 0; opacity: 0; pointer-events: none; }',
    '.zrnl-card .zrnl-thanks { max-width: 620px; margin: 0 auto; padding: 56px 32px 48px; }',
    '@container (max-width: 760px) {',
    '  .zrnl-card { grid-template-columns: 1fr; min-height: 0; }',
    '  .zrnl-photo { order: 0; }',
    '  .zrnl-card:not(.zrnl-blue) .zrnl-title { font-size: clamp(26px, 7vw, 32px); }',
    '  .zrnl-photo { aspect-ratio: 16 / 10; background-image: url(/web/newsletter-women-700.webp); background-position: 50% 30%;',
    '    -webkit-mask-image: ' + FADE_SIDE + ', ' + FADE_DOWN + '; -webkit-mask-composite: source-in; mask-image: ' + FADE_SIDE + ', ' + FADE_DOWN + '; mask-composite: intersect; }',
    '  .zrnl-body { padding: 4px 22px 28px; }',
    '  .zrnl-row { flex-direction: column; } .zrnl-row .zrnl-btn { width: 100%; }',
    '  .zrnl-card .zrnl-thanks { padding: 40px 22px 32px; }',
    '  .zrnl-actions { flex-direction: column-reverse; gap: 6px; } .zrnl-actions .zrnl-btn { width: 100%; }',
    '  .zrnl-blue .zrnl-ben { display: grid; justify-content: center; text-align: left; gap: 8px; }',
    '}',
    '.zrnl-float { position: fixed; right: 24px; bottom: 24px; z-index: 60; width: 380px; max-width: calc(100vw - 24px); max-height: calc(100vh - 48px); overflow-y: auto; background: #FBF9F2; border-radius: 22px; padding: 22px; box-shadow: 0 18px 48px rgba(20,32,92,.22), inset 0 0 0 1px rgba(27,58,160,.10); transform: translateY(24px); opacity: 0; transition: transform .35s ease, opacity .35s ease; }',
    '.zrnl-float.zrnl-show { transform: none; opacity: 1; }',
    '.zrnl-x { position: absolute; top: 8px; right: 8px; width: 40px; height: 40px; border: none; border-radius: 999px; background: transparent; color: #1B3AA0; font-size: 22px; line-height: 1; cursor: pointer; }',
    '.zrnl-x:hover { background: #EEF1FA; }',
    '.zrnl-float .zrnl-title { font-size: 22px; padding-right: 30px; }',
    '.zrnl-float .zrnl-row { flex-direction: column; } .zrnl-float .zrnl-btn { width: 100%; height: 46px; } .zrnl-float .zrnl-field { height: 46px; }',
    '.zrnl-float .zrnl-thanks { padding: 6px 0 0; } .zrnl-float .zrnl-big { font-size: 28px; } .zrnl-float .zrnl-divider { margin: 20px 0 18px; }',
    '.zrnl-float .zrnl-actions { flex-direction: column-reverse; gap: 4px; } .zrnl-float .zrnl-actions .zrnl-btn { width: 100%; }',
    '@media (max-width: 600px) { .zrnl-float { left: 12px; right: 12px; bottom: 12px; width: auto; padding: 14px 16px 12px; max-height: calc(100vh - 24px); border-radius: 18px; }',
    '  .zrnl-float .zrnl-fbody .zrnl-title { font-size: 18px; } .zrnl-float .zrnl-fbody .zrnl-title .zrnl-red { display: inline; } .zrnl-float .zrnl-fbody .zrnl-title .zrnl-red::after { content: " · "; }',
    '  .zrnl-float .zrnl-fbody > p { display: none; } .zrnl-float .zrnl-fbody .zrnl-row { flex-direction: row; margin-top: 10px; } .zrnl-float .zrnl-fbody .zrnl-btn { width: auto; padding: 0 18px; }',
    '  .zrnl-float .zrnl-fbody .zrnl-fine { display: none; } .zrnl-x { top: 4px; right: 4px; } }',
    '@media (prefers-reduced-motion: reduce) { .zrnl-float, .zrnl-photo { transition: none; } .zrnl-thanks { animation: none; } }'
  ].join('\n');

  // First match outside the raw page template (<x-dc>). The page runtime turns that template into React;
  // anything we put inside it would end up owned by React and crash it later (seen in Safari).
  function q(sel) { var all = document.querySelectorAll(sel); for (var i = 0; i < all.length; i++) { if (!all[i].closest('x-dc')) return all[i]; } return null; }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hideFloatFor(days) { try { localStorage.setItem(KEY_HIDE, String(Date.now() + days * 864e5)); } catch (e) {} }
  function floatHidden() { try { return Number(localStorage.getItem(KEY_HIDE) || 0) > Date.now(); } catch (e) { return false; } }
  function post(body) { return fetch('/api/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  var TICK = '<div class="zrnl-tick"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1B3AA0" stroke-width="2" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>';

  function titleHtml(tag) { return '<' + tag + ' class="zrnl-title"><span class="zrnl-red">ZORYA Newsletter</span>Join women building with AI</' + tag + '>'; }
  var formHtml = '<div class="zrnl-row"><input class="zrnl-field" type="email" placeholder="Your email" autocomplete="email" inputmode="email" aria-label="Your email">' +
    '<input type="text" class="zrnl-hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">' +
    '<button type="button" class="zrnl-btn zrnl-go">Subscribe</button></div><div class="zrnl-err" role="alert" hidden></div>' +
    '<p class="zrnl-fine">No spam. Unsubscribe anytime. See our <a href="/privacy">Privacy policy</a>.</p>';

  var uidCount = 0;
  function thanksView(email) {
    var uid = ++uidCount;
    var box = el('<div class="zrnl-thanks" aria-live="polite">' + TICK +
      '<h2 class="zrnl-big">You\'re in!</h2>' +
      '<p class="zrnl-lead">Welcome to the ZORYA community. We\'re so happy to have another brilliant woman with us.</p>' +
      '<p class="zrnl-small">We\'ve sent you a short email. One tap to confirm and you\'re all set.</p>' +
      '<div class="zrnl-divider"></div>' +
      '<div class="zrnl-more"><h3>Tell us a little about you <span>(optional)</span></h3>' +
      '<p class="zrnl-sub2">So we can send you what matters most to you.</p>' +
      '<span class="zrnl-label">What are you most curious about? <span style="color:#4A5BB0;">Pick as many as you like.</span></span>' +
      '<div class="zrnl-chips">' + TOPICS.map(function (t) { return '<button type="button" class="zrnl-chip" aria-pressed="false">' + esc(t) + '</button>'; }).join('') +
      '<button type="button" class="zrnl-chip zrnl-all" aria-pressed="false" data-all>All of it</button>' +
      '<button type="button" class="zrnl-chip" aria-pressed="false" data-other>Something else</button></div>' +
      '<div class="zrnl-otherwrap" hidden style="margin-top:10px;"><input class="zrnl-field zrnl-other" placeholder="Tell us what interests you" aria-label="Something else that interests you" maxlength="120"></div>' +
      '<label class="zrnl-label" style="margin-top:22px;">Where do you live and work?<span style="display:block;color:#4A5BB0;margin-top:2px;">So we can invite you to live events near you.</span>' +
      '<input class="zrnl-field zrnl-country" list="zrnl-countries-' + uid + '" placeholder="Start typing your country" autocomplete="country-name" style="margin-top:10px;"></label>' +
      '<datalist id="zrnl-countries-' + uid + '">' + COUNTRIES.map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join('') + '</datalist>' +
      '<div class="zrnl-actions"><button type="button" class="zrnl-link zrnl-skip">No thanks</button><button type="button" class="zrnl-btn zrnl-save">Save</button></div>' +
      '</div></div>');
    var chips = [].slice.call(box.querySelectorAll('.zrnl-chip'));
    var topics = chips.filter(function (c) { return !c.hasAttribute('data-all') && !c.hasAttribute('data-other'); });
    var allBtn = box.querySelector('[data-all]'), otherBtn = box.querySelector('[data-other]'), otherWrap = box.querySelector('.zrnl-otherwrap');
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var on = c.getAttribute('aria-pressed') !== 'true';
        c.setAttribute('aria-pressed', String(on));
        if (c === allBtn) topics.forEach(function (t) { t.setAttribute('aria-pressed', String(on)); });
        if (c === otherBtn) { otherWrap.hidden = !on; if (on) box.querySelector('.zrnl-other').focus(); }
        allBtn.setAttribute('aria-pressed', String(topics.every(function (t) { return t.getAttribute('aria-pressed') === 'true'; })));
      });
    });
    function finish(saved) {
      box.innerHTML = TICK + '<h2 class="zrnl-big">' + (saved ? 'Thank you!' : 'Thanks for joining!') + '</h2>' +
        '<p class="zrnl-lead">' + (saved ? 'That helps us a lot. ' : '') + 'Watch your inbox for the next ZORYA Newsletter.</p>' +
        '<p class="zrnl-small">Don\'t forget to confirm your email, the link is in your inbox.</p>';
    }
    box.querySelector('.zrnl-save').addEventListener('click', function () {
      var picked = topics.filter(function (t) { return t.getAttribute('aria-pressed') === 'true'; }).map(function (t) { return t.textContent; });
      var other = otherBtn.getAttribute('aria-pressed') === 'true' ? box.querySelector('.zrnl-other').value.trim() : '';
      var country = box.querySelector('.zrnl-country').value.trim().slice(0, 60);
      if (picked.length || other || country) post({ email: email, step: 'interests', interests: picked, other: other, country: country }).catch(function () {});
      finish(true);
    });
    box.querySelector('.zrnl-skip').addEventListener('click', function () { finish(false); });
    return box;
  }

  function wire(root, source, onSubscribed) {
    var input = root.querySelector('input[type=email]'), btn = root.querySelector('.zrnl-go'), err = root.querySelector('.zrnl-err'), hp = root.querySelector('.zrnl-hp');
    function go() {
      var email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Please enter a valid email address.'; err.hidden = false; input.focus(); return; }
      err.hidden = true; btn.disabled = true; btn.textContent = 'Sending…';
      post({ email: email, website: hp.value, source: source, page: path }).then(function (r) {
        if (!r.ok) throw new Error('bad');
        hideFloatFor(365);
        onSubscribed(email);
      }).catch(function () {
        btn.disabled = false; btn.textContent = 'Subscribe';
        err.textContent = 'Something went wrong. Please try again.'; err.hidden = false;
      });
    }
    btn.addEventListener('click', go);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    input.addEventListener('input', function () { err.hidden = true; });
  }

  var card = null, floatEl = null, cardVisible = false;

  function buildCard() {
    // a page can give the card its own words: <div data-zrnl-slot="blue" data-zrnl-title="…" data-zrnl-lead="…" data-zrnl-benefits="a|b|c" data-zrnl-button="…">
    var slot = q('[data-zrnl-slot]');
    var o = function (k) { return slot && slot.getAttribute('data-zrnl-' + k); };
    var title = o('title') ? '<h2 class="zrnl-title"><span class="zrnl-red">ZORYA Newsletter</span>' + esc(o('title')) + '</h2>' : titleHtml('h2');
    var kicker = o('kicker') ? '<p class="zrnl-kicker"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>' + esc(o('kicker')) + '</p>' : '';
    var lead = o('lead') ? '<p class="zrnl-lead2">' + esc(o('lead')) + '</p>' : '';
    var ben = o('benefits') ? o('benefits').split('|') : BENEFITS;
    var form = o('button') ? formHtml.replace('>Subscribe</button>', '>' + esc(o('button')) + '</button>') : formHtml;
    var node = el('<section class="zrnl zrnl-sec" id="zorya-newsletter" data-zrnl="card" aria-label="ZORYA Newsletter" style="scroll-margin-top: 90px;"><div class="zrnl-card">' +
      '<div class="zrnl-photo" role="img" aria-label="Two women talking and smiling at a table with a laptop"></div>' +
      '<div class="zrnl-body">' + kicker + title + lead + '<ul class="zrnl-ben">' + ben.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' + form + '</div>' +
      '</div></section>');
    if (!slot && document.body.getAttribute('data-zrnl-style') === 'blue') node.querySelector('.zrnl-card').classList.add('zrnl-blue');
    var box = node.querySelector('.zrnl-card');
    wire(node, 'website-footer-card', function (email) {
      box.classList.add('zrnl-done'); box.classList.remove('zrnl-blue');
      node.querySelector('.zrnl-body').replaceWith(thanksView(email));
      if (floatEl) floatEl.remove();
    });
    return node;
  }

  function buildFloat() {
    var node = el('<div class="zrnl zrnl-float" role="dialog" aria-label="ZORYA Newsletter" data-zrnl="float">' +
      '<button type="button" class="zrnl-x" aria-label="Close">&times;</button>' +
      '<div class="zrnl-fbody">' + titleHtml('h3') +
      '<p style="font-size:14px;line-height:1.5;margin:8px 0 14px;">Practical tips, events and inspiring women founders building with AI.</p>' + formHtml + '</div></div>');
    node.querySelector('.zrnl-x').addEventListener('click', function () {
      node.classList.remove('zrnl-show'); hideFloatFor(14);
      setTimeout(function () { node.remove(); }, 400);
    });
    wire(node, 'website-floating-card', function (email) {
      node.querySelector('.zrnl-fbody').replaceWith(thanksView(email));
    });
    return node;
  }

  function placeCard() {
    var footer = q('footer');
    var slot0 = q('[data-zrnl-slot]');
    if (card && slot0 && !card._slotBuilt && !card.querySelector('.zrnl-thanks')) { card.remove(); card = null; } // the page drew its own spot later: rebuild with its words
    if (!card) {
      card = buildCard(); card._slotBuilt = !!slot0;
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
        cardVisible = es[0].isIntersecting;
        if (!floatEl || floatEl.querySelector('.zrnl-thanks') || !floatEl.isConnected) return;
        floatEl.classList.toggle('zrnl-show', !cardVisible); // never show both at once
      }).observe(card);
    }
    var slot = q('[data-zrnl-slot]');
    if (slot) { // a page can host the card in its own place, e.g. the events page (blue, no photo)
      if (card.parentNode !== slot) {
        card.classList.add('zrnl-slotted');
        if (slot.getAttribute('data-zrnl-slot') === 'blue' && !card.querySelector('.zrnl-thanks')) card.querySelector('.zrnl-card').classList.add('zrnl-blue');
        slot.appendChild(card);
      }
      return;
    }
    if (footer && footer.parentNode) {
      if (card.nextElementSibling !== footer) footer.parentNode.insertBefore(card, footer);
    } else if (!card.isConnected && document.body) {
      document.body.appendChild(card); // pages without a footer
    }
  }

  function placeMini() {
    ensureStyle();
    var footer = q('footer');
    if (!footer || footer.querySelector('.zrnl-mini')) return;
    var slot = footer.querySelector('[data-zrnl-foot]');
    var node = el('<div class="zrnl zrnl-mini" data-zrnl="mini">' + (slot ? '' : '<p class="zrnl-mini-label">Get the ZORYA Newsletter</p>') +
      '<div class="zrnl-row"><input type="email" class="zrnl-field" placeholder="Your email" aria-label="Your email" autocomplete="email">' +
      '<input type="text" class="zrnl-hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">' +
      '<button type="button" class="zrnl-btn zrnl-go">Subscribe</button></div><div class="zrnl-err" role="alert" hidden></div></div>');
    wire(node, 'website-footer-form', function () {
      node.innerHTML = '<p class="zrnl-mini-done"><strong>Almost there!</strong> Check your inbox and confirm your email.</p>';
    });
    if (slot) { slot.appendChild(node); return; }
    var right = footer.lastElementChild;
    if (right && footer.children.length > 1) footer.insertBefore(node, right); else footer.appendChild(node);
  }

  function scrollInfo() {
    var de = document.documentElement, bd = document.body;
    return { top: Math.max(window.scrollY || 0, de.scrollTop || 0, bd.scrollTop || 0), height: Math.max(de.scrollHeight, bd.scrollHeight, 1) };
  }
  function maybeFloat() {
    if (!isHome || floatEl || floatHidden() || cardVisible) return;
    if (isInnerCircle && window.innerWidth < 600) return; // the founding-member bar lives there on phones
    var s = scrollInfo();
    if (s.top < 600 || (s.top + window.innerHeight) / s.height < 0.5) return; // only once she is about halfway down
    floatEl = buildFloat(); document.body.appendChild(floatEl);
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (!cardVisible) floatEl.classList.add('zrnl-show'); }); });
  }

  // Some pages rebuild the whole document after loading (bundled pages), which drops our styles; put them back when needed.
  function ensureStyle() {
    if (document.getElementById('zrnl-style')) return;
    var style = document.createElement('style'); style.id = 'zrnl-style'; style.textContent = css; (document.head || document.documentElement).appendChild(style);
  }

  function start() {
    ensureStyle();
    setTimeout(function () {
      if (isCardPage) placeCard();
      placeMini();
      new MutationObserver(function () {
        var f = q('footer');
        if (f && !f.querySelector('.zrnl-mini')) placeMini();
        if (!isCardPage) return;
        var sl = q('[data-zrnl-slot]');
        if (sl ? (card.parentNode !== sl || !card._slotBuilt) : (f && card.nextElementSibling !== f)) placeCard();
      }).observe(document.body, { childList: true, subtree: true });
    }, 300);
    document.addEventListener('scroll', maybeFloat, { passive: true, capture: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
