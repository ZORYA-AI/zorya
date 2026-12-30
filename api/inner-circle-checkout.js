// Vercel serverless function: saves Inner Circle checkout details to Brevo
// before the visitor is sent to Stripe to pay.
// Env vars (Vercel > Settings > Environment Variables):
//   BREVO_API_KEY              required (already set for the waitlist form)
//   BREVO_IC_LIST_ID           optional, Brevo list for Inner Circle checkouts (falls back to BREVO_LIST_ID, then 3)
// Contact fields it writes (created automatically in Brevo if missing, all text):
//   FIRSTNAME, LASTNAME, PHONE, SMS (when the number is valid), AI_CHALLENGE, AI_TOOL,
//   IC_PLAN (monthly | yearly), IC_OFFER (single | 1+1), IC_ROLE (member | friend),
//   IC_STATUS (checkout_started), REFERRED_BY (friend only: the member's email)

const FIELDS = ['PHONE', 'AI_CHALLENGE', 'AI_TOOL', 'IC_PLAN', 'IC_OFFER', 'IC_ROLE', 'IC_STATUS', 'REFERRED_BY'];
let fieldsReady = false;

const clean = (v, max) => String(v || '').trim().slice(0, max);
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const normPhone = p => {
  let s = String(p || '').replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  return s;
};
const validPhone = p => /^\+\d{8,15}$/.test(p);

function splitName(full) {
  const parts = full.split(/\s+/).filter(Boolean);
  return { first: parts.shift() || '', last: parts.join(' ') };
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
  // Creating a field that already exists returns an error, which is fine.
  await Promise.all(FIELDS.map(name =>
    brevo(key, '/contacts/attributes/normal/' + name, 'POST', { type: 'text' }).catch(() => null)
  ));
  fieldsReady = true;
}

async function saveContact(key, list, person) {
  // Someone who already paid or was gifted keeps that status when she opens the checkout again.
  let keepStatus = false;
  try {
    const r = await brevo(key, '/contacts/' + encodeURIComponent(person.email), 'GET');
    if (r.ok) { const d = await r.json(); keepStatus = ['paid', 'gifted'].includes(((d && d.attributes) || {}).IC_STATUS); }
  } catch (e) {}
  const { first, last } = splitName(person.name);
  const base = { FIRSTNAME: first, LASTNAME: last };
  const extra = {
    PHONE: person.phone,
    AI_CHALLENGE: person.challenge,
    AI_TOOL: person.tool,
    IC_PLAN: person.plan,
    IC_OFFER: person.offer,
    IC_ROLE: person.role,
    IC_STATUS: 'checkout_started',
    REFERRED_BY: person.referredBy || ''
  };
  if (keepStatus) { delete extra.IC_STATUS; delete extra.IC_PLAN; delete extra.IC_OFFER; delete extra.IC_ROLE; delete extra.REFERRED_BY; }
  const attempts = [
    { ...base, ...extra, ...(validPhone(person.phone) ? { SMS: person.phone } : {}) },
    { ...base, ...extra },          // SMS can clash if the number is already on another contact
    { ...base }                     // last resort: still save the person
  ];
  for (const attributes of attempts) {
    const r = await brevo(key, '/contacts', 'POST', { email: person.email, attributes, listIds: [list], updateEnabled: true });
    if (r.ok || r.status === 204) return true;
  }
  return false;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (body.website) return res.status(200).json({ ok: true }); // spam trap

  const plan = body.plan === 'yearly' ? 'yearly' : 'monthly';
  const offer = body.offer === '1+1' ? '1+1' : 'single';
  const member = {
    name: clean(body.name, 120), email: clean(body.email, 160).toLowerCase(), phone: normPhone(clean(body.phone, 40)),
    challenge: clean(body.challenge, 1000), tool: clean(body.tool, 120), plan, offer, role: 'member'
  };
  if (!member.name || !validEmail(member.email) || (member.phone && !validPhone(member.phone))) return res.status(400).json({ error: 'member' });

  let friend = null;
  if (offer === '1+1') {
    friend = {
      name: clean(body.friendName, 120), email: clean(body.friendEmail, 160).toLowerCase(), phone: normPhone(clean(body.friendPhone, 40)),
      challenge: clean(body.friendChallenge, 1000), tool: clean(body.friendTool, 120), plan: body.friendPlan === 'yearly' ? 'yearly' : body.friendPlan === 'monthly' ? 'monthly' : plan, offer, role: 'friend', referredBy: member.email
    };
    if (!friend.name || !validEmail(friend.email) || (friend.phone && !validPhone(friend.phone)) || friend.email === member.email) return res.status(400).json({ error: 'friend' });
  }

  const key = process.env.BREVO_API_KEY;
  if (!key) return res.status(500).json({ error: 'config' });
  const list = Number(process.env.BREVO_IC_LIST_ID || process.env.BREVO_LIST_ID || 3);

  try {
    await ensureFields(key);
    const ok = await saveContact(key, list, member);
    const okFriend = friend ? await saveContact(key, list, friend) : true;
    return res.status(ok && okFriend ? 200 : 502).json({ ok: ok && okFriend });
  } catch (e) {
    return res.status(502).json({ error: 'network' });
  }
};
