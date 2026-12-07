// Vercel serverless function: Stripe calls this after payments and cancellations.
// It marks the person in Brevo as a paying Inner Circle member (or cancelled),
// and sends the welcome email when a Brevo template is set.
// Env vars (Vercel > Settings > Environment Variables):
//   STRIPE_WEBHOOK_SECRET        required, the "Signing secret" (whsec_...) from the Stripe webhook
//   BREVO_API_KEY                required (already set)
//   BREVO_IC_LIST_ID             optional, Inner Circle list (falls back to BREVO_LIST_ID, then 3)
//   BREVO_WELCOME_TEMPLATE_ID    optional, Brevo template id of the welcome email (no email is sent until this is set)
//   BREVO_FRIEND_TEMPLATE_ID     optional, Brevo template id of the email to the friend in a 1+1 booking
//   STRIPE_SECRET_KEY            needed to move the next charge to after launch (a restricted key with
//                                "Subscriptions: write" and "Customers: read" is enough)
// Stripe events to send: checkout.session.completed, customer.subscription.deleted

const crypto = require('crypto');

const FIELDS = ['IC_STATUS', 'IC_PLAN', 'IC_PAID_AT', 'STRIPE_CUSTOMER', 'IC_GIFT_UNTIL'];

// Launch: 4 Jan 2027, 00:00 Berlin time. Anyone who pays before launch has their first period
// start at launch, so their next charge moves to one period after launch.
const LAUNCH = Date.UTC(2027, 0, 3, 23, 0, 0);
const NEXT_CHARGE = {
  monthly: Date.UTC(2027, 1, 3, 23, 0, 0), // 4 Feb 2027, 00:00 Berlin
  yearly: Date.UTC(2028, 0, 3, 23, 0, 0)   // 4 Jan 2028, 00:00 Berlin
};
const GIFT_UNTIL = { monthly: '2027-02-04', yearly: '2028-01-04' };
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
  return fetch('https://api.brevo.com/v3' + path, {
    method,
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
}

async function ensureFields(key) {
  if (fieldsReady) return;
  await Promise.all(FIELDS.map(n => brevo(key, '/contacts/attributes/normal/' + n, 'POST', { type: 'text' }).catch(() => null)));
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

async function stripeCustomerEmail(customerId) {
  // Only used if the cancellation event carries no email. Needs STRIPE_SECRET_KEY, which is optional.
  const sk = process.env.STRIPE_SECRET_KEY;
  if (!sk || !customerId) return '';
  const r = await fetch('https://api.stripe.com/v1/customers/' + customerId, { headers: { authorization: 'Bearer ' + sk } });
  if (!r.ok) return '';
  const c = await r.json();
  return (c.email || '').toLowerCase();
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
      const name = (s.customer_details && s.customer_details.name) || '';
      const [first, ...rest] = name.split(/\s+/).filter(Boolean);
      const attributes = {
        IC_STATUS: 'paid',
        IC_PLAN: planFrom(s),
        IC_PAID_AT: new Date((event.created || Date.now() / 1000) * 1000).toISOString().slice(0, 10),
        STRIPE_CUSTOMER: typeof s.customer === 'string' ? s.customer : ''
      };
      // Keep the name from the checkout page if we already have it; only fill it in for new contacts.
      const existing = await brevo(key, '/contacts/' + encodeURIComponent(email), 'GET');
      const before = existing.ok ? await existing.json().catch(() => ({})) : {};
      if (!existing.ok && first) Object.assign(attributes, { FIRSTNAME: first, LASTNAME: rest.join(' ') });
      await brevo(key, '/contacts', 'POST', { email, attributes, listIds: [list], updateEnabled: true });

      // Move the next charge to after launch (needs STRIPE_SECRET_KEY).
      try { await moveNextChargeAfterLaunch(s, attributes.IC_PLAN); } catch (e) {}

      // 1+1: the friend was saved on the checkout page with REFERRED_BY = member email.
      // Mark her as gifted for her first month or year and send her email if a template is set.
      // A 1+1 is recognised in two independent ways, so it never depends on one label alone:
      //   1. the Stripe payment link carries metadata offer = "1+1" (all four 1+1 links do), or
      //   2. the checkout page saved this member in Brevo with IC_OFFER = "1+1" just before payment.
      const isPair = (s.metadata || {}).offer === '1+1' || ((before.attributes || {}).IC_OFFER === '1+1');
      if (isPair) {
        const r = await brevo(key, '/contacts?limit=5&filter=' + encodeURIComponent('equals(REFERRED_BY,"' + email + '")'), 'GET');
        if (r.ok) {
          const d = await r.json();
          const friend = (d.contacts || []).sort((a, b) => String(b.modifiedAt || '').localeCompare(String(a.modifiedAt || '')))[0];
          if (friend) {
            // Gift length: from the payment link, else from what the checkout page saved for the friend, else the member's plan.
            const fPlan = (friend.attributes || {}).IC_PLAN;
            const giftPlan = ((s.metadata || {}).gift === 'yearly' || (s.metadata || {}).gift === 'monthly') ? s.metadata.gift
              : (fPlan === 'yearly' || fPlan === 'monthly') ? fPlan : attributes.IC_PLAN;
            await brevo(key, '/contacts/' + encodeURIComponent(friend.email), 'PUT', {
              attributes: { IC_STATUS: 'gifted', IC_PLAN: giftPlan, IC_GIFT_UNTIL: GIFT_UNTIL[giftPlan] || '' }
            });
            const ftpl = Number(process.env.BREVO_FRIEND_TEMPLATE_ID || 0);
            if (ftpl) {
              const fa = friend.attributes || {};
              await brevo(key, '/smtp/email', 'POST', {
                templateId: ftpl,
                to: [{ email: friend.email, name: fa.FIRSTNAME || undefined }],
                params: { FIRSTNAME: fa.FIRSTNAME || '', MEMBER_FIRSTNAME: first || '', PLAN: giftPlan, GIFT_UNTIL: GIFT_UNTIL[giftPlan] || '' }
              });
            }
          }
        }
      }

      const tpl = Number(process.env.BREVO_WELCOME_TEMPLATE_ID || 0);
      if (tpl) {
        await brevo(key, '/smtp/email', 'POST', {
          templateId: tpl,
          to: [{ email, name: name || undefined }],
          params: { FIRSTNAME: first || '', PLAN: attributes.IC_PLAN }
        });
      }
      return res.status(200).send('ok');
    }

    if (event.type === 'customer.subscription.deleted') {
      const sub = event.data.object;
      const email = await stripeCustomerEmail(sub.customer);
      if (email) await brevo(key, '/contacts', 'POST', { email, attributes: { IC_STATUS: 'cancelled' }, updateEnabled: true });
      else if (sub.customer) {
        // Find the contact by the Stripe customer id we stored at payment.
        const r = await brevo(key, '/contacts?limit=1&filter=' + encodeURIComponent('equals(STRIPE_CUSTOMER,"' + sub.customer + '")'), 'GET');
        if (r.ok) {
          const d = await r.json();
          const c = d.contacts && d.contacts[0];
          if (c) await brevo(key, '/contacts/' + encodeURIComponent(c.email), 'PUT', { attributes: { IC_STATUS: 'cancelled' } });
        }
      }
      return res.status(200).send('ok');
    }

    return res.status(200).send('ignored');
  } catch (e) {
    return res.status(500).send('error'); // Stripe retries automatically
  }
};
