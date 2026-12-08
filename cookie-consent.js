/* ZORYA cookie consent banner.
   Works with Google Consent Mode: the <head> of every page sets all tracking to "denied" by default
   (or to the visitor's saved choice). This file shows the banner and updates consent when she chooses.
   Choice is saved in localStorage under "zr_consent" ("granted" or "denied").
   To reopen the banner from any page, link to "#cookie-settings". */
(function () {
  var KEY = 'zr_consent';
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function apply(v) {
    var g = v === 'granted' ? 'granted' : 'denied';
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') { window.gtag = function () { window.dataLayer.push(arguments); }; }
    window.gtag('consent', 'update', {
      ad_storage: g, analytics_storage: g, ad_user_data: g, ad_personalization: g
    });
    window.dataLayer.push({ event: 'zr_consent_' + g });
  }

  var CSS = '' +
    '#zr-cookie{position:fixed;left:20px;bottom:20px;z-index:2147483000;max-width:440px;width:calc(100% - 40px);' +
    'background:#FFFFFF;color:#1B3AA0;border-radius:20px;box-shadow:0 18px 48px rgba(20,32,92,.22),inset 0 0 0 1px rgba(27,58,160,.10);' +
    'padding:18px 20px;font-family:"DM Sans",system-ui,-apple-system,sans-serif;font-size:14px;line-height:1.5;' +
    'transform:translateY(16px);opacity:0;transition:transform .35s ease,opacity .35s ease}' +
    '#zr-cookie.zr-in{transform:none;opacity:1}' +
    '#zr-cookie p{margin:0}' +
    '#zr-cookie a{color:#1B3AA0;text-decoration:underline;text-underline-offset:2px}' +
    '#zr-cookie .zr-ck-row{display:flex;gap:8px;margin-top:14px}' +
    '#zr-cookie button{flex:1;height:42px;border-radius:999px;font:inherit;font-weight:500;cursor:pointer;border:0}' +
    '#zr-cookie .zr-ck-yes{background:#1B3AA0;color:#FBF9F2}' +
    '#zr-cookie .zr-ck-yes:hover{background:#14205C}' +
    '#zr-cookie .zr-ck-no{background:#EDF1FB;color:#1B3AA0}' +
    '#zr-cookie .zr-ck-no:hover{background:#dde4f7}' +
    '@media (max-width:640px){#zr-cookie{left:12px;right:12px;bottom:12px;width:auto;max-width:none}}';

  function ensureStyle() {
    if (document.getElementById('zr-cookie-style')) return;
    var st = document.createElement('style');
    st.id = 'zr-cookie-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  var open = false;
  function show() {
    if (!document.body) return;
    ensureStyle();
    if (document.getElementById('zr-cookie')) return;
    var el = document.createElement('div');
    el.id = 'zr-cookie';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Cookie preferences');
    el.innerHTML =
      '<p>🍪 We use cookies to understand how people use our site and to improve what we share. ' +
      'You choose whether we can. <a href="/privacy#cookies">Privacy policy</a></p>' +
      '<div class="zr-ck-row"><button type="button" class="zr-ck-no">Decline</button>' +
      '<button type="button" class="zr-ck-yes">Accept</button></div>';
    document.body.appendChild(el);
    el.querySelector('.zr-ck-yes').onclick = function () { choose('granted'); };
    el.querySelector('.zr-ck-no').onclick = function () { choose('denied'); };
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('zr-in'); }); });
    open = true;
  }

  function hide() {
    open = false;
    var el = document.getElementById('zr-cookie');
    if (!el) return;
    el.classList.remove('zr-in');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 350);
  }

  function choose(v) { save(v); apply(v); hide(); }

  window.zrCookieSettings = function () { show(); };
  // Any link to "#cookie-settings" reopens the banner.
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href$="#cookie-settings"]') : null;
    if (!a) return;
    e.preventDefault();
    show();
  });

  function start() {
    if (saved()) return;
    show();
    // Some pages rebuild the document after load; put the banner back if it disappears before she chooses.
    var n = 0, t = setInterval(function () {
      n++;
      if (saved() || n > 20) { clearInterval(t); return; }
      if (open && !document.getElementById('zr-cookie')) { open = false; show(); }
    }, 750);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
