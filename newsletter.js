/* ZORYA Newsletter: signup card above the footer + floating card after scrolling.
   Plain JS, no dependencies. Sign-ups go to /api/subscribe (double opt-in via Brevo). */
(function () {
  if (window.__zrNewsletter) return;
  window.__zrNewsletter = true;

  var KEY_HIDE = 'zr_nl_hidden_until';   // floating card closed or subscribed
  var path = location.pathname.replace(/\/$/, '') || '/';
  var isInnerCircle = /\/inner-circle(\.html)?$/.test(path);

  var TITLE = 'ZORYA Newsletter';
  var LINE = 'The best of AI for women who build';
  var BENEFITS = [
    'Practical tips and knowledge worth your time',
    'Events, masterclasses and networking',
    'Inspiring women founders building with AI'
  ];
  var INTERESTS = ['Practical AI tips', 'AI news', 'Events in my country', 'Grants and funding', 'Inspiring founder stories'];

  var css = [
    '.zrnl, .zrnl * { box-sizing: border-box; }',
    '.zrnl { font-family: "DM Sans", system-ui, sans-serif; color: #1B3AA0; }',
    '.zrnl-title { font-family: "Newsreader", Georgia, serif; font-weight: 300; letter-spacing: -0.015em; margin: 0; line-height: 1.15; }',
    '.zrnl-title .zrnl-red { color: #E8552E; display: block; }',
    '.zrnl-title .zrnl-blue { color: #1B3AA0; display: block; }',
    '.zrnl form { display: flex; gap: 10px; margin: 0; }',
    '.zrnl input[type=email], .zrnl input[type=text] { flex: 1; min-width: 0; height: 50px; border-radius: 999px; border: 1px solid rgba(20,32,92,0.18); background: #fff; padding: 0 20px; font: inherit; font-size: 15px; color: #1B3AA0; }',
    '.zrnl input:focus { outline: 2px solid #E8552E; outline-offset: 2px; }',
    '.zrnl .zrnl-btn { height: 50px; padding: 0 24px; border-radius: 999px; border: none; background: #FFD500; color: #1B3AA0; font: inherit; font-size: 15px; font-weight: 500; white-space: nowrap; cursor: pointer; }',
    '.zrnl .zrnl-btn:hover { background: #FFE14D; }',
    '.zrnl .zrnl-ghost { background: none; border: none; color: #4A5BB0; font: inherit; font-size: 14px; text-decoration: underline; cursor: pointer; padding: 0 6px; }',
    '.zrnl .zrnl-fine { font-size: 12px; color: #4A5BB0; margin-top: 10px; line-height: 1.5; }',
    '.zrnl .zrnl-fine a { color: #1B3AA0; }',
    '.zrnl .zrnl-err { font-size: 13px; color: #C8401A; margin-top: 8px; }',
    '.zrnl .zrnl-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }',
    '.zrnl .zrnl-chip { height: 38px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(27,58,160,0.25); background: #fff; color: #1B3AA0; font: inherit; font-size: 14px; cursor: pointer; }',
    '.zrnl .zrnl-chip[aria-pressed=true] { background: #1B3AA0; border-color: #1B3AA0; color: #FBF9F2; }',
    /* footer card */
    '.zrnl-sec { max-width: 1400px; margin: 0 auto; padding: 0 clamp(22px, 8vw, 112px) 56px; }',
    '.zrnl-card { background: #fff; border-radius: 28px; box-shadow: inset 0 0 0 1px rgba(27,58,160,0.12); overflow: hidden; display: flex; flex-wrap: wrap; }',
    '.zrnl-photo { flex: 1 1 360px; min-height: 320px; background: url(/web/newsletter-women.webp) 25% 35% / cover; -webkit-mask-image: linear-gradient(to right, #000 55%, transparent 100%); mask-image: linear-gradient(to right, #000 55%, transparent 100%); }',
    '.zrnl-body { flex: 1 1 380px; padding: clamp(24px, 4vw, 44px); }',
    '.zrnl-body .zrnl-title { font-size: clamp(26px, 2.6vw, 36px); }',
    '.zrnl-body ul { list-style: none; padding: 0; margin: 18px 0 22px; font-size: 15px; line-height: 1.5; }',
    '.zrnl-body li { display: flex; gap: 10px; margin-top: 8px; }',
    '.zrnl-body li span { color: #E8552E; }',
    /* floating card */
    '.zrnl-float { position: fixed; right: 24px; bottom: 24px; z-index: 60; width: 370px; max-width: calc(100vw - 24px); background: #FBF9F2; border-radius: 20px; padding: 22px; box-shadow: 0 18px 48px rgba(20,32,92,0.22), inset 0 0 0 1px rgba(27,58,160,0.10); transform: translateY(24px); opacity: 0; transition: transform .35s ease, opacity .35s ease; }',
    '.zrnl-float.zrnl-show { transform: none; opacity: 1; }',
    '.zrnl-float .zrnl-x { position: absolute; top: 8px; right: 8px; width: 36px; height: 36px; border: none; border-radius: 999px; background: transparent; color: #1B3AA0; font-size: 22px; line-height: 1; cursor: pointer; }',
    '.zrnl-float .zrnl-x:hover { background: #EEF1FA; }',
    '.zrnl-float form { flex-direction: column; }',
    '.zrnl-float input[type=email], .zrnl-float .zrnl-btn { flex: none; width: 100%; height: 46px; }',
    '@media (max-width: 760px) {',
    '  .zrnl-photo { flex-basis: 100%; min-height: 240px; background-image: url(/web/newsletter-women-700.webp); -webkit-mask-image: linear-gradient(to bottom, #000 60%, transparent 100%); mask-image: linear-gradient(to bottom, #000 60%, transparent 100%); }',
    '  .zrnl-sec form { flex-direction: column; } .zrnl-sec input[type=email], .zrnl-sec .zrnl-btn { flex: none; width: 100%; }',
    '}',
    '@media (max-width: 600px) { .zrnl-float { left: 12px; right: 12px; bottom: 12px; width: auto; padding: 18px; } }',
    '@media (prefers-reduced-motion: reduce) { .zrnl-float { transition: none; } }'
  ].join('\n');

  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hideFloatFor(days) { try { localStorage.setItem(KEY_HIDE, String(Date.now() + days * 864e5)); } catch (e) {} }
  function floatHidden() { try { return Number(localStorage.getItem(KEY_HIDE) || 0) > Date.now(); } catch (e) { return false; } }
  function post(body) {
    return fetch('/api/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  }

  var titleHtml = '<h3 class="zrnl-title"><span class="zrnl-red">' + TITLE + '</span><span class="zrnl-blue">' + LINE + '</span></h3>';
  var formHtml = '<form novalidate><input type="email" name="email" placeholder="Your email" autocomplete="email" inputmode="email" aria-label="Your email" required>' +
    '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">' +
    '<button type="submit" class="zrnl-btn">Subscribe</button></form><div class="zrnl-err" role="alert" hidden></div>';
  var fineHtml = '<div class="zrnl-fine">No spam. Unsubscribe anytime. See our <a href="/privacy">Privacy policy</a>.</div>';

  /* After a successful sign-up: confirm hint + optional interests step */
  function showInterests(box, email, onDone) {
    var picked = [];
    var html = '<div class="zrnl-done">' +
      '<p style="margin:0;font-size:16px;font-weight:500;">Almost there! Please check your inbox and confirm your email.</p>' +
      '<p style="margin:14px 0 0;font-size:15px;">What interests you most? <span style="color:#4A5BB0;">(optional)</span></p>' +
      '<div class="zrnl-chips">' + INTERESTS.map(function (t) { return '<button type="button" class="zrnl-chip" aria-pressed="false">' + esc(t) + '</button>'; }).join('') + '</div>' +
      '<div class="zrnl-country" hidden style="margin-top:12px;"><input type="text" name="country" placeholder="Your country" autocomplete="country-name" aria-label="Your country" style="width:100%;flex:none;"></div>' +
      '<div style="display:flex;align-items:center;gap:12px;margin-top:16px;"><button type="button" class="zrnl-btn zrnl-save">Save my interests</button><button type="button" class="zrnl-ghost zrnl-skip">Skip</button></div>' +
      '</div>';
    box.innerHTML = html;
    var country = box.querySelector('.zrnl-country');
    box.querySelectorAll('.zrnl-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(on));
        var t = b.textContent;
        picked = on ? picked.concat([t]) : picked.filter(function (x) { return x !== t; });
        country.hidden = picked.indexOf('Events in my country') < 0;
      });
    });
    function finish(msg) { box.innerHTML = '<p style="margin:0;font-size:16px;font-weight:500;">' + msg + '</p><p style="margin:8px 0 0;font-size:14px;">Don\'t forget to confirm your email, the link is in your inbox.</p>'; if (onDone) onDone(); }
    box.querySelector('.zrnl-save').addEventListener('click', function () {
      var c = (box.querySelector('input[name=country]') || {}).value || '';
      if (picked.length) post({ email: email, step: 'interests', interests: picked, country: c }).catch(function () {});
      finish('Thank you! We\'ll tailor what we send you.');
    });
    box.querySelector('.zrnl-skip').addEventListener('click', function () { finish('Thank you for joining!'); });
  }

  function wire(root, source, onSubscribed) {
    var form = root.querySelector('form'), err = root.querySelector('.zrnl-err');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Please enter a valid email address.'; err.hidden = false; form.email.focus(); return; }
      err.hidden = true;
      var btn = form.querySelector('.zrnl-btn'); btn.disabled = true; btn.textContent = 'Sending…';
      post({ email: email, website: form.website.value, source: source, page: path }).then(function (r) {
        if (!r.ok) throw new Error('bad');
        hideFloatFor(365);
        if (onSubscribed) onSubscribed();
        showInterests(root.querySelector('.zrnl-slot'), email);
      }).catch(function () {
        btn.disabled = false; btn.textContent = 'Subscribe';
        err.textContent = 'Something went wrong. Please try again.'; err.hidden = false;
      });
    });
    form.email.addEventListener('input', function () { err.hidden = true; });
  }

  function buildCard() {
    var node = el('<section class="zrnl zrnl-sec" data-zrnl="card" aria-label="ZORYA Newsletter"><div class="zrnl-card">' +
      '<div class="zrnl-photo" role="img" aria-label="Three women laughing together at a table with a laptop"></div>' +
      '<div class="zrnl-body">' + titleHtml +
      '<ul>' + BENEFITS.map(function (b) { return '<li><span aria-hidden="true">&#10003;</span>' + esc(b) + '</li>'; }).join('') + '</ul>' +
      '<div class="zrnl-slot">' + formHtml + fineHtml + '</div></div></div></section>');
    wire(node, 'footer-card');
    return node;
  }

  function buildFloat() {
    var node = el('<div class="zrnl zrnl-float" role="dialog" aria-label="ZORYA Newsletter" data-zrnl="float">' +
      '<button type="button" class="zrnl-x" aria-label="Close">&times;</button>' +
      '<h3 class="zrnl-title" style="font-size:22px;padding-right:28px;"><span class="zrnl-red">' + TITLE + '</span><span class="zrnl-blue">' + LINE + '</span></h3>' +
      '<p style="font-size:14px;line-height:1.5;margin:8px 0 14px;">Practical tips, events and inspiring women founders building with AI.</p>' +
      '<div class="zrnl-slot">' + formHtml + fineHtml + '</div></div>');
    node.querySelector('.zrnl-x').addEventListener('click', function () {
      node.classList.remove('zrnl-show'); hideFloatFor(14);
      setTimeout(function () { node.remove(); }, 400);
    });
    wire(node, 'floating-card');
    return node;
  }

  var card = null, floatEl = null, cardVisible = false;

  function placeCard() {
    var footer = document.querySelector('footer');
    if (!footer || !footer.parentNode) return;
    if (card && card.isConnected && card.nextElementSibling === footer) return;
    if (!card) {
      card = buildCard();
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          cardVisible = es[0].isIntersecting;
          if (cardVisible && floatEl) floatEl.classList.remove('zrnl-show');
        }).observe(card);
      }
    }
    footer.parentNode.insertBefore(card, footer);
  }

  function maybeFloat() {
    if (floatHidden() || cardVisible) return;
    if (isInnerCircle && window.innerWidth < 600) return; // the founding-member bar lives there on mobile
    var de = document.documentElement, bd = document.body;
    var top = Math.max(window.scrollY || 0, de.scrollTop || 0, bd.scrollTop || 0);
    var height = Math.max(de.scrollHeight, bd.scrollHeight, 1);
    if ((top + window.innerHeight) / height < 0.5) return;
    if (!floatEl) { floatEl = buildFloat(); document.body.appendChild(floatEl); }
    requestAnimationFrame(function () { if (!cardVisible) floatEl.classList.add('zrnl-show'); });
  }

  function start() {
    var style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    placeCard();
    new MutationObserver(placeCard).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('scroll', maybeFloat, { passive: true, capture: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
