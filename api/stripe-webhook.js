// Vercel serverless function: Stripe calls this after payments and cancellations.
// It marks the person in Brevo as a paying Inner Circle member (or cancelled),
// and sends the welcome email when a Brevo template is set.
// Env vars (Vercel > Settings > Environment Variables):
//   STRIPE_WEBHOOK_SECRET        required, the "Signing secret" (whsec_...) from the Stripe webhook
//   BREVO_API_KEY                required (already set)
//   BREVO_IC_LIST_ID             optional, Inner Circle list (falls back to BREVO_LIST_ID, then 3)
//   BREVO_WELCOME_TEMPLATE_ID    optional, Brevo template id of the welcome email (no email is sent until this is set)
//   BREVO_FRIEND_TEMPLATE_ID     optional, Brevo template id of the email to the friend in a 1+1 booking
//   BREVO_WELCOME_FRIEND_TEMPLATE_ID optional, welcome email for a member who booked 1+1 (falls back to BREVO_WELCOME_TEMPLATE_ID)
//   BREVO_GIFT_GIVER_TEMPLATE_ID optional, thank-you to a member who bought a gift-only link (default 28)
//   STRIPE_SECRET_KEY            needed to move the next charge to after launch (a restricted key with
//                                "Subscriptions: write" and "Customers: read" is enough)
// Stripe events to send: checkout.session.completed, customer.subscription.deleted

const crypto = require('crypto');
const { addMember, removeMember } = require('./_members');
const { attioMember, attioLeft } = require('./_attio');

const FIELDS = ['IC_STATUS', 'IC_PLAN', 'IC_PAID_AT', 'STRIPE_CUSTOMER', 'IC_GIFT_UNTIL', 'IC_GIFT_UNTIL_TEXT', 'IC_GIFTED_BY', 'IC_GIFTED_TO', 'NL_SOURCE'];

// Launch: 4 Jan 2027, 00:00 Berlin time. Anyone who pays before launch has their first period
// start at launch, so their next charge moves to one period after launch.
const LAUNCH = Date.UTC(2027, 0, 3, 23, 0, 0);
const NEXT_CHARGE = {
  monthly: Date.UTC(2027, 1, 3, 23, 0, 0), // 4 Feb 2027, 00:00 Berlin
  yearly: Date.UTC(2028, 0, 3, 23, 0, 0)   // 4 Jan 2028, 00:00 Berlin
};
// Gift dates are worked out per friend: the gift starts on launch day (4 Jan 2027) if it was given
// before launch, otherwise on the day the member paid. It ends one month or one year later.
// They are saved on the friend in Brevo as real dates, so a Brevo automation can send the
// reminders (halfway, 1 month before for a gifted year, 1 week before, 1 day before).
const LAUNCH_DAY = '2027-01-04';
const DATE_FIELDS = ['IC_GIFT_START', 'IC_GIFT_HALFWAY', 'IC_GIFT_END'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function madridDay(unixSeconds) {
  // Calendar day in Madrid/Berlin time (YYYY-MM-DD).
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(unixSeconds * 1000));
}
function addMonths(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate(); // 31 Jan + 1 month = 28/29 Feb
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }
function prettyDay(day) { const [y, m, d] = day.split('-').map(Number); return d + ' ' + MONTHS[m - 1] + ' ' + y; }
function giftDates(paidUnix, giftPlan) {
  const paidDay = madridDay(paidUnix);
  const start = paidDay < LAUNCH_DAY ? LAUNCH_DAY : paidDay;
  const end = addMonths(start, giftPlan === 'yearly' ? 12 : 1);
  const halfway = giftPlan === 'yearly' ? addMonths(start, 6) : addDays(start, Math.floor(daysBetween(start, end) / 2));
  return { start, halfway, end, endText: prettyDay(end) };
}
// 1+1 is recognised by the label on the Stripe payment link, or by the total paid.
// Each total also tells us the length of the gift:
//   €73.50 = monthly member + gifted month    €735 = yearly member + gifted year
//   €294   = monthly member + gifted year     €514.50 = yearly member + gifted month
const PAIR_GIFT_BY_AMOUNT = { 7350: 'monthly', 73500: 'yearly', 29400: 'yearly', 51450: 'monthly' };
// It is also recognised when the checkout page saved the member in Brevo with IC_OFFER = "1+1".
function isPair(session, before) {
  return (session.metadata || {}).offer === '1+1' || Boolean(PAIR_GIFT_BY_AMOUNT[session.amount_total || 0]) || (before || {}).IC_OFFER === '1+1';
}
// Gift length: from the payment link, else from the amount paid, else the plan the checkout page saved for the friend, else the member's plan.
function giftPlanFrom(session, memberPlan, friendPlan) {
  const g = (session.metadata || {}).gift;
  if (g === 'monthly' || g === 'month') return 'monthly';
  if (g === 'yearly' || g === 'year') return 'yearly';
  return PAIR_GIFT_BY_AMOUNT[session.amount_total || 0] || ((friendPlan === 'monthly' || friendPlan === 'yearly') ? friendPlan : memberPlan);
}
let fieldsReady = false;

function readRaw(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(typeof c === 'string' ? Buffer.from(c) : c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function verify(raw, header, secret) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=')).filter(p => p.length === 2).map(([k, v]) => [k.trim(), v]));
  const t = parts.t;
  const sigs = header.split(',').filter(p => p.trim().startsWith('v1=')).map(p => p.trim().slice(3));
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return false; // older than 10 minutes
  const expected = crypto.createHmac('sha256', secret).update(t + '.' + raw.toString('utf8')).digest('hex');
  return sigs.some(s => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

async function brevo(key, path, method, body) {
  const send = () => fetch('https://api.brevo.com/v3' + path, {
    method,
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  // Brevo answers 429 when too many requests arrive at once: wait a moment and try again (up to 3 times).
  let r = await send();
  for (let i = 0; i < 3 && r.status === 429; i++) {
    await new Promise(ok => setTimeout(ok, 1200 * (i + 1)));
    r = await send();
  }
  return r;
}

async function ensureFields(key) {
  if (fieldsReady) return;
  await Promise.all([
    ...FIELDS.map(n => brevo(key, '/contacts/attributes/normal/' + n, 'POST', { type: 'text' }).catch(() => null)),
    ...DATE_FIELDS.map(n => brevo(key, '/contacts/attributes/normal/' + n, 'POST', { type: 'date' }).catch(() => null))
  ]);
  fieldsReady = true;
}

function planFrom(session) {
  const m = session.metadata || {};
  if (m.plan === 'monthly' || m.plan === 'yearly') return m.plan;
  const amount = session.amount_total || 0; // in cents
  if (amount >= 40000) return 'yearly';
  if (amount > 0) return 'monthly';
  return '';
}

async function stripe(path, form) {
  const sk = process.env.STRIPE_SECRET_KEY;
  if (!sk) return null;
  return fetch('https://api.stripe.com/v1' + path, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + sk, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString()
  });
}

// Paid before launch: the first payment covers the first period from launch,
// so the next charge is pushed to 4 Feb 2027 (monthly) or 4 Jan 2028 (yearly). No refund, no extra charge.
async function moveNextChargeAfterLaunch(session, plan) {
  if (Date.now() >= LAUNCH || !NEXT_CHARGE[plan]) return;
  const sub = typeof session.subscription === 'string' ? session.subscription : (session.subscription && session.subscription.id);
  if (!sub) return;
  await stripe('/subscriptions/' + sub, {
    trial_end: String(Math.floor(NEXT_CHARGE[plan] / 1000)),
    proration_behavior: 'none'
  });
}

async function moveFirstChargeTo(session, whenMs) {
  if (!(whenMs > Date.now())) return;
  const sub = typeof session.subscription === 'string' ? session.subscription : (session.subscription && session.subscription.id);
  if (!sub) return;
  await stripe('/subscriptions/' + sub, { trial_end: String(Math.floor(whenMs / 1000)), proration_behavior: 'none' });
}

// New members also join the ZORYA Newsletter: the same Brevo list the website's newsletter sign-ups go to.
let nlListId = 0;
const NL_LIST_NAME = 'Newsletter – Website';
async function newsletterList(key) {
  if (nlListId) return nlListId;
  if (Number(process.env.BREVO_NEWSLETTER_LIST_ID || 0)) return (nlListId = Number(process.env.BREVO_NEWSLETTER_LIST_ID));
  const h = { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' };
  try {
    let folderId = 1;
    for (let offset = 0; offset < 500; offset += 50) {
      const r = await fetch('https://api.brevo.com/v3/contacts/lists?limit=50&offset=' + offset, { headers: h });
      if (!r.ok) break;
      const d = await r.json();
      const lists = d.lists || [];
      const hit = lists.find(l => l.name === NL_LIST_NAME);
      if (hit) return (nlListId = hit.id);
      if (lists[0] && lists[0].folderId) folderId = lists[0].folderId;
      if (lists.length < 50) break;
    }
    const c = await fetch('https://api.brevo.com/v3/contacts/lists', { method: 'POST', headers: h, body: JSON.stringify({ name: NL_LIST_NAME, folderId }) });
    if (c.ok) { const d = await c.json(); return (nlListId = d.id || 0); }
  } catch (e) {}
  return 0;
}

async function stripeCustomerEmail(customerId) {
  // Only used if the cancellation event carries no email. Needs STRIPE_SECRET_KEY, which is optional.
  const sk = process.env.STRIPE_SECRET_KEY;
  if (!sk || !customerId) return '';
  const r = await fetch('https://api.stripe.com/v1/customers/' + customerId, { headers: { authorization: 'Bearer ' + sk } });
  if (!r.ok) return '';
  const c = await r.json();
  return (c.email || '').toLowerCase();
}

// The person's own name from Stripe. When she pays as a company, Stripe's name is the company name,
// so we use the individual name if Stripe has one, and otherwise no name (Brevo keeps the one from our checkout).
function personName(session) {
  const ci = session.collected_information || {};
  const cd = session.customer_details || {};
  if (ci.individual_name) return ci.individual_name;
  const n = cd.name || '';
  const biz = ci.business_name || cd.business_name || '';
  return biz && n.trim().toLowerCase() === biz.trim().toLowerCase() ? '' : n;
}

// Gift only: the gift links ask for "buyername", "friendname" and "friendemail" on the Stripe page.
function customField(session, k) {
  const f = (session.custom_fields || []).find(x => x.key === k);
  return f ? String((f.text && f.text.value) || (f.dropdown && f.dropdown.value) || '').trim() : '';
}
function splitName(full) {
  const [first, ...rest] = String(full || '').split(/\s+/).filter(Boolean);
  return { first: first || '', last: rest.join(' ') };
}
async function handleGiftOnly(key, list, s, buyerEmail, paidUnix) {
  const buyer = splitName(customField(s, 'buyername') || personName(s));
  const friendEmail = customField(s, 'friendemail').toLowerCase().replace(/\s+/g, '');
  const friendName = splitName(customField(s, 'friendname'));
  const giftPlan = giftPlanFrom(s, 'monthly', '');
  const g = giftDates(paidUnix, giftPlan);

  // The member who gave the gift: keep her status and plan, only note who she gifted.
  const existing = await brevo(key, '/contacts/' + encodeURIComponent(buyerEmail), 'GET');
  const buyerBefore = existing.ok ? (((await existing.json().catch(() => ({}))) || {}).attributes || {}) : {};
  const buyerAttrs = { IC_GIFTED_TO: friendEmail || '' };
  if (!existing.ok && buyer.first) Object.assign(buyerAttrs, { FIRSTNAME: buyer.first, LASTNAME: buyer.last });
  await brevo(key, '/contacts', 'POST', { email: buyerEmail, attributes: buyerAttrs, updateEnabled: true });
  const memberFirst = buyerBefore.FIRSTNAME || buyer.first || '';

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(friendEmail)) return; // no usable email for the friend: the team adds her by hand

  // The friend: gifted for one month or one year, in the Inner Circle list and the newsletter.
  const fr = await brevo(key, '/contacts/' + encodeURIComponent(friendEmail), 'GET');
  const friendBefore = fr.ok ? (((await fr.json().catch(() => ({}))) || {}).attributes || {}) : {};
  const friendAttrs = {
    IC_STATUS: 'gifted', IC_PLAN: giftPlan, IC_GIFTED_BY: memberFirst, REFERRED_BY: buyerEmail,
    IC_GIFT_START: g.start, IC_GIFT_HALFWAY: g.halfway, IC_GIFT_END: g.end,
    IC_GIFT_UNTIL: g.end, IC_GIFT_UNTIL_TEXT: g.endText
  };
  // A friend who already pays keeps her paid status; she only gets the gift note.
  if (friendBefore.IC_STATUS === 'paid') { delete friendAttrs.IC_STATUS; delete friendAttrs.IC_PLAN; }
  if (!friendBefore.FIRSTNAME && friendName.first) Object.assign(friendAttrs, { FIRSTNAME: friendName.first, LASTNAME: friendName.last });
  const fnl = await newsletterList(key).catch(() => 0);
  if (fnl && !friendBefore.NL_SOURCE) friendAttrs.NL_SOURCE = 'Gifted friend';
  await brevo(key, '/contacts', 'POST', { email: friendEmail, attributes: friendAttrs, listIds: fnl ? [list, fnl] : [list], updateEnabled: true });
  await addMember(key, friendEmail).catch(() => null);
  if (friendBefore.IC_STATUS !== 'paid') await attioMember(friendEmail, 'gifted', friendBefore.FIRSTNAME || friendName.first, friendBefore.LASTNAME || friendName.last);

  const started = paidUnix * 1000 >= LAUNCH ? 'yes' : '';
  const friendFirst = friendBefore.FIRSTNAME || friendName.first || '';
  const ftpl = Number(process.env.BREVO_FRIEND_TEMPLATE_ID || 0);
  if (ftpl) {
    await brevo(key, '/smtp/email', 'POST', {
      templateId: ftpl,
      to: [{ email: friendEmail, name: friendFirst || undefined }],
      params: { FIRSTNAME: friendFirst, MEMBER_FIRSTNAME: memberFirst, PLAN: giftPlan, GIFT_UNTIL: g.end, GIFT_UNTIL_TEXT: g.endText, STARTED: started }
    });
  }

  // Thank-you to the member who gave the gift: Brevo template 28 "IC 8 · Gift sent · Confirmation to giver".
  const gtpl = Number(process.env.BREVO_GIFT_GIVER_TEMPLATE_ID || 28);
  if (gtpl) {
    await brevo(key, '/smtp/email', 'POST', {
      templateId: gtpl,
      to: [{ email: buyerEmail, name: memberFirst || undefined }],
      params: { FIRSTNAME: memberFirst, FRIEND_FIRSTNAME: friendFirst, PLAN: giftPlan, GIFT_UNTIL: g.end, GIFT_UNTIL_TEXT: g.endText, STARTED: started }
    });
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send('method');
  const raw = await readRaw(req);
  if (!verify(raw, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET)) return res.status(400).send('bad signature');

  let event;
  try { event = JSON.parse(raw.toString('utf8')); } catch (e) { return res.status(400).send('bad json'); }

  const key = process.env.BREVO_API_KEY;
  if (!key) return res.status(500).send('config');
  const list = Number(process.env.BREVO_IC_LIST_ID || process.env.BREVO_LIST_ID || 3);

  try {
    await ensureFields(key);

    if (event.type === 'checkout.session.completed') {
      const s = event.data.object;
      if (s.payment_status && s.payment_status !== 'paid' && s.payment_status !== 'no_payment_required') return res.status(200).send('not paid');
      const email = ((s.customer_details && s.customer_details.email) || s.customer_email || '').toLowerCase();
      if (!email) return res.status(200).send('no email');
      // Gift only: a member buys a month or a year for a friend (payment links with offer = gift-only).
      // The member's own membership stays as it is; only the friend is marked as gifted.
      if ((s.metadata || {}).offer === 'gift-only') {
        await handleGiftOnly(key, list, s, email, event.created || Math.floor(Date.now() / 1000));
        return res.status(200).send('ok gift');
      }
      const name = personName(s);
      const [first, ...rest] = name.split(/\s+/).filter(Boolean);
      const attributes = {
        IC_STATUS: 'paid',
        IC_PLAN: planFrom(s),
        IC_PAID_AT: new Date((event.created || Date.now() / 1000) * 1000).toISOString().slice(0, 10),
        STRIPE_CUSTOMER: typeof s.customer === 'string' ? s.customer : ''
      };
      // Keep the name from the checkout page if we already have it; only fill it in for new contacts.
      const existing = await brevo(key, '/contacts/' + encodeURIComponent(email), 'GET');
      if (!existing.ok && first) Object.assign(attributes, { FIRSTNAME: first, LASTNAME: rest.join(' ') });
      const before = existing.ok ? (((await existing.json().catch(() => ({}))) || {}).attributes || {}) : {};
      // A gifted friend who adds her card before her gift ends: her first charge waits until the gift ends.
      const giftEnd = String(before.IC_GIFT_END || '').slice(0, 10);
      // The name she typed in our checkout (saved in Brevo) wins over the name on the card or Link account.
      const firstName = before.FIRSTNAME || first || '';
      const stillGifted = before.IC_STATUS === 'gifted' && /^\d{4}-\d{2}-\d{2}$/.test(giftEnd) && giftEnd > madridDay(event.created || Date.now() / 1000);
      const nl = await newsletterList(key).catch(() => 0);
      if (nl) attributes.NL_SOURCE = 'Inner Circle member';
      const saved = await brevo(key, '/contacts', 'POST', { email, attributes, listIds: nl ? [list, nl] : [list], updateEnabled: true });
      // If Brevo refuses the combined save, still mark her as paid with a plain update.
      if (!saved.ok && saved.status !== 204) {
        await brevo(key, '/contacts/' + encodeURIComponent(email), 'PUT', { attributes, listIds: [list] }).catch(() => null);
      }
      await addMember(key, email).catch(() => null);
      await attioMember(email, 'paid', before.FIRSTNAME || first || '', before.LASTNAME || rest.join(' '));

      // Move the next charge to after launch (needs STRIPE_SECRET_KEY).
      try {
        if (stillGifted) await moveFirstChargeTo(s, Date.parse(giftEnd + 'T00:00:00+01:00'));
        else await moveNextChargeAfterLaunch(s, attributes.IC_PLAN);
      } catch (e) {}

      // After launch the welcome emails say "you're in" instead of "save the date".
      const paidUnix = event.created || Math.floor(Date.now() / 1000);
      const started = paidUnix * 1000 >= LAUNCH ? 'yes' : '';

      // 1+1: the friend was saved on the checkout page with REFERRED_BY = member email.
      // Mark her as gifted for her first month or year and send her email if a template is set.
      let friendFirst = '';
      if (isPair(s, before)) {
        const r = await brevo(key, '/contacts?limit=5&filter=' + encodeURIComponent('equals(REFERRED_BY,"' + email + '")'), 'GET');
        if (r.ok) {
          const d = await r.json();
          const friend = (d.contacts || []).sort((a, b) => String(b.modifiedAt || '').localeCompare(String(a.modifiedAt || '')))[0];
          if (friend) {
            friendFirst = ((friend.attributes || {}).FIRSTNAME) || '';
            const giftPlan = giftPlanFrom(s, attributes.IC_PLAN, (friend.attributes || {}).IC_PLAN);
            const g = giftDates(paidUnix, giftPlan);
            const friendAttrs = {
              IC_STATUS: 'gifted', IC_PLAN: giftPlan, IC_GIFTED_BY: firstName,
              IC_GIFT_START: g.start, IC_GIFT_HALFWAY: g.halfway, IC_GIFT_END: g.end,
              IC_GIFT_UNTIL: g.end, IC_GIFT_UNTIL_TEXT: g.endText
            };
            // Gifted friends join the newsletter too (keeping her original source if she had already signed up).
            const fnl = await newsletterList(key).catch(() => 0);
            if (fnl && !(friend.attributes || {}).NL_SOURCE) friendAttrs.NL_SOURCE = 'Gifted friend';
            await brevo(key, '/contacts/' + encodeURIComponent(friend.email), 'PUT', fnl ? { attributes: friendAttrs, listIds: [fnl] } : { attributes: friendAttrs });
            await addMember(key, friend.email).catch(() => null);
            await attioMember(friend.email, 'gifted', (friend.attributes || {}).FIRSTNAME || '', (friend.attributes || {}).LASTNAME || '');
            // Note on the member who she gifted, so both records show how they are connected (the friend already has REFERRED_BY).
            await brevo(key, '/contacts/' + encodeURIComponent(email), 'PUT', { attributes: { IC_GIFTED_TO: friend.email } });
            const ftpl = Number(process.env.BREVO_FRIEND_TEMPLATE_ID || 0);
            if (ftpl) {
              const fa = friend.attributes || {};
              await brevo(key, '/smtp/email', 'POST', {
                templateId: ftpl,
                to: [{ email: friend.email, name: fa.FIRSTNAME || undefined }],
                params: { FIRSTNAME: fa.FIRSTNAME || '', MEMBER_FIRSTNAME: firstName, PLAN: giftPlan, GIFT_UNTIL: g.end, GIFT_UNTIL_TEXT: g.endText, STARTED: started }
              });
            }
          }
        }
      }

      // Member welcome: the 1+1 version (with the friend's name) when it exists, otherwise the standard one.
      const pairTpl = Number(process.env.BREVO_WELCOME_FRIEND_TEMPLATE_ID || 0);
      const tpl = (isPair(s, before) && pairTpl) ? pairTpl : Number(process.env.BREVO_WELCOME_TEMPLATE_ID || 0);
      if (tpl) {
        await brevo(key, '/smtp/email', 'POST', {
          templateId: tpl,
          to: [{ email, name: name || undefined }],
          params: { FIRSTNAME: firstName, PLAN: attributes.IC_PLAN, FRIEND_NAME: friendFirst, STARTED: started }
        });
      }
      return res.status(200).send('ok');
    }

    if (event.type === 'customer.subscription.deleted') {
      const sub = event.data.object;
      const email = await stripeCustomerEmail(sub.customer);
      if (email) {
        await brevo(key, '/contacts', 'POST', { email, attributes: { IC_STATUS: 'cancelled' }, updateEnabled: true });
        await removeMember(key, email).catch(() => null);
        await attioLeft(email);
      }
      else if (sub.customer) {
        // Find the contact by the Stripe customer id we stored at payment.
        const r = await brevo(key, '/contacts?limit=1&filter=' + encodeURIComponent('equals(STRIPE_CUSTOMER,"' + sub.customer + '")'), 'GET');
        if (r.ok) {
          const d = await r.json();
          const c = d.contacts && d.contacts[0];
          if (c) {
            await brevo(key, '/contacts/' + encodeURIComponent(c.email), 'PUT', { attributes: { IC_STATUS: 'cancelled' } });
            await removeMember(key, c.email).catch(() => null);
            await attioLeft(c.email);
          }
        }
      }
      return res.status(200).send('ok');
    }

    return res.status(200).send('ignored');
  } catch (e) {
    return res.status(500).send('error'); // Stripe retries automatically
  }
};
