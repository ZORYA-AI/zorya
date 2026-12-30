// Vercel serverless function: brings Brevo in line with Stripe for the Inner Circle.
// - Everyone with a running Inner Circle subscription in Stripe gets IC_STATUS = paid
//   and is put in the Brevo list "Inner Circle – Members".
// - Gifted friends whose gift has not ended yet are put in that list too.
// - Anyone else in that list is taken out.
// Protected: needs the header "x-sync-token" equal to the env var IC_SYNC_TOKEN.
// Add ?dry=1 to see what would change without changing anything.
// Env: IC_SYNC_TOKEN (required), STRIPE_SECRET_KEY, BREVO_API_KEY, IC_SYNC_IGNORE (optional, comma-separated emails to leave out)

const crypto = require('crypto');
const { membersList, addMember, removeMember, call } = require('./_members');
const { attioMember, attioLeft } = require('./_attio');

const RUNNING = ['active', 'trialing', 'past_due'];

function sameToken(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length >= 20 && crypto.timingSafeEqual(x, y);
}

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

async function stripeGet(path) {
  const r = await fetch('https://api.stripe.com/v1' + path, { headers: { authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY } });
  if (!r.ok) throw new Error('stripe ' + r.status);
  return r.json();
}

// Emails of everyone with a running Inner Circle subscription.
async function payingFromStripe() {
  const out = new Map();
  let after = '';
  for (let page = 0; page < 20; page++) {
    const d = await stripeGet('/subscriptions?status=all&limit=100&expand[]=data.customer' + (after ? '&starting_after=' + after : ''));
    for (const sub of d.data || []) {
      if (!RUNNING.includes(sub.status)) continue;
      const items = (sub.items && sub.items.data) || [];
      const isIC = items.some(it => String((it.price && it.price.lookup_key) || '').startsWith('ic_'));
      const c = sub.customer || {};
      const email = String(c.email || '').toLowerCase();
      if (isIC && email) out.set(email, { customer: c.id || '' });
    }
    if (!d.has_more || !d.data.length) break;
    after = d.data[d.data.length - 1].id;
  }
  return out;
}

async function brevoContacts(key, filter) {
  const all = [];
  for (let offset = 0; offset < 5000; offset += 500) {
    const r = await call(key, '/contacts?limit=500&offset=' + offset + '&filter=' + encodeURIComponent(filter), 'GET');
    if (!r.ok) break;
    const d = await r.json();
    all.push(...(d.contacts || []));
    if ((d.contacts || []).length < 500) break;
  }
  return all;
}

async function listEmails(key, listId) {
  const all = [];
  for (let offset = 0; offset < 5000; offset += 500) {
    const r = await call(key, '/contacts/lists/' + listId + '/contacts?limit=500&offset=' + offset, 'GET');
    if (!r.ok) break;
    const d = await r.json();
    all.push(...(d.contacts || []).map(c => String(c.email || '').toLowerCase()));
    if ((d.contacts || []).length < 500) break;
  }
  return all;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!sameToken(req.headers['x-sync-token'], process.env.IC_SYNC_TOKEN)) return res.status(401).json({ error: 'token' });
  const key = process.env.BREVO_API_KEY;
  if (!key || !process.env.STRIPE_SECRET_KEY) return res.status(500).json({ error: 'config' });
  const dry = String((req.query && req.query.dry) || '') === '1';
  const ignore = new Set(String(process.env.IC_SYNC_IGNORE || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean));
  const report = { dry, setPaid: [], added: [], removed: [], members: [], attio: process.env.ATTIO_API_KEY ? [] : 'no ATTIO_API_KEY' };
  const kinds = new Map(); // email -> { kind, first, last }

  try {
    const listId = await membersList(key);
    if (!listId) return res.status(502).json({ error: 'list' });
    report.listId = listId;

    // 1. Paying members from Stripe.
    const paying = await payingFromStripe();
    const keep = new Set();
    for (const [email, info] of paying) {
      if (ignore.has(email)) continue;
      keep.add(email);
      const r = await call(key, '/contacts/' + encodeURIComponent(email), 'GET');
      const attrs = r.ok ? (((await r.json().catch(() => ({}))) || {}).attributes || {}) : {};
      kinds.set(email, { kind: 'paid', first: attrs.FIRSTNAME || '', last: attrs.LASTNAME || '' });
      if (attrs.IC_STATUS !== 'paid') {
        report.setPaid.push(email);
        if (!dry) await call(key, '/contacts', 'POST', { email, attributes: { IC_STATUS: 'paid', ...(info.customer ? { STRIPE_CUSTOMER: info.customer } : {}) }, updateEnabled: true });
      }
    }

    // 2. Gifted friends whose gift is still running.
    const day = today();
    for (const c of await brevoContacts(key, 'equals(IC_STATUS,"gifted")')) {
      const email = String(c.email || '').toLowerCase();
      const end = String(((c.attributes || {}).IC_GIFT_END) || '').slice(0, 10);
      if (!email || ignore.has(email) || (end && end < day)) continue;
      keep.add(email);
      if (!kinds.has(email)) kinds.set(email, { kind: 'gifted', first: (c.attributes || {}).FIRSTNAME || '', last: (c.attributes || {}).LASTNAME || '' });
    }

    // 3. Bring the list in line.
    const inList = new Set(await listEmails(key, listId));
    for (const email of keep) {
      if (inList.has(email)) continue;
      report.added.push(email);
      if (!dry) await addMember(key, email);
    }
    for (const email of inList) {
      if (keep.has(email)) continue;
      report.removed.push(email);
      if (!dry) { await removeMember(key, email); await attioLeft(email); }
    }

    // 4. Attio: every current member as "Member 🎉" in the list "Inner Circle".
    if (Array.isArray(report.attio)) {
      for (const [email, k] of kinds) {
        const ok = dry ? 'dry' : await attioMember(email, k.kind, k.first, k.last);
        report.attio.push(email + ': ' + k.kind + (ok === true ? ' ok' : ok === 'dry' ? '' : ' failed'));
      }
    }
    report.members = [...keep].sort();
    return res.status(200).json(report);
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
