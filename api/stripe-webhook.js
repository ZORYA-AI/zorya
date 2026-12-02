// Vercel serverless function: Stripe calls this after payments and cancellations.
// It marks the person in Brevo as a paying Inner Circle member (or cancelled),
// and sends the welcome email when a Brevo template is set.
// Env vars (Vercel > Settings > Environment Variables):
//   STRIPE_WEBHOOK_SECRET        required, the "Signing secret" (whsec_...) from the Stripe webhook
//   BREVO_API_KEY                required (already set)
//   BREVO_IC_LIST_ID             optional, Inner Circle list (falls back to BREVO_LIST_ID, then 3)
//   BREVO_WELCOME_TEMPLATE_ID    optional, Brevo template id of the welcome email (no email is sent until this is set)
// Stripe events to send: checkout.session.completed, customer.subscription.deleted

const crypto = require('crypto');

const FIELDS = ['IC_STATUS', 'IC_PLAN', 'IC_PAID_AT', 'STRIPE_CUSTOMER'];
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
  const amount = session.amount_total || 0; // in cents
  if (amount >= 40000) return 'yearly';
  if (amount > 0) return 'monthly';
  return '';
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
      if (!existing.ok && first) Object.assign(attributes, { FIRSTNAME: first, LASTNAME: rest.join(' ') });
      await brevo(key, '/contacts', 'POST', { email, attributes, listIds: [list], updateEnabled: true });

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
