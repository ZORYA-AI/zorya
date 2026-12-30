// Attio: keeps the Inner Circle people up to date in the CRM.
// Paying member: Lifecycle stage "Member 🎉", tag "member", relationship "Customer", in the list "Inner Circle".
// Gifted friend:  Lifecycle stage "Member 🎉", tag "gifted", in the list "Inner Circle".
// Left (cancelled or gift ended): Lifecycle stage "Cancelled".
// Needs the env var ATTIO_API_KEY (Records read-write, List entries read-write, Object and List configuration read).
// Does nothing when the key is missing. Never throws.

const LIFECYCLE = 'biggest_painpoint'; // api slug of the people attribute "Lifecycle stage"
const IC_LIST = process.env.ATTIO_IC_LIST || 'interview_ladys'; // list "Inner Circle"
const MEMBER_STAGE = 'Member 🎉';
const LEFT_STAGE = 'Cancelled';

async function attio(path, method, body) {
  const key = process.env.ATTIO_API_KEY;
  if (!key) return null;
  const send = () => fetch('https://api.attio.com/v2' + path, {
    method,
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  let r = await send();
  for (let i = 0; i < 3 && r.status === 429; i++) {
    await new Promise(ok => setTimeout(ok, 1200 * (i + 1)));
    r = await send();
  }
  return r;
}

async function findPerson(email) {
  const r = await attio('/objects/people/records/query', 'POST', { filter: { email_addresses: email }, limit: 1 });
  if (!r || !r.ok) return null;
  const d = await r.json().catch(() => ({}));
  return (d.data && d.data[0] && d.data[0].id && d.data[0].id.record_id) || null;
}

// kind: 'paid' or 'gifted'. first/last are only used when the person is new in Attio.
async function attioMember(email, kind, first, last) {
  try {
    if (!process.env.ATTIO_API_KEY || !email) return false;
    const values = {
      [LIFECYCLE]: MEMBER_STAGE,
      tags: [kind === 'gifted' ? 'gifted' : 'member'],
      ...(kind === 'paid' ? { relationship_type: ['Customer'] } : {})
    };
    let id = await findPerson(email);
    if (id) {
      // PATCH adds tags and relationship types next to the ones she already has.
      await attio('/objects/people/records/' + id, 'PATCH', { data: { values } });
    } else {
      const name = [first, last].filter(Boolean).join(' ');
      const r = await attio('/objects/people/records', 'POST', { data: { values: {
        email_addresses: [email],
        ...(name ? { name: [{ first_name: first || '', last_name: last || '', full_name: name }] } : {}),
        ...values
      } } });
      if (r && r.ok) { const d = await r.json().catch(() => ({})); id = d.data && d.data.id && d.data.id.record_id; }
    }
    if (!id) return false;
    // Put her in the list "Inner Circle" (PUT keeps one entry per person).
    await attio('/lists/' + IC_LIST + '/entries', 'PUT', { data: { parent_record_id: id, parent_object: 'people', entry_values: {} } });
    return true;
  } catch (e) { return false; }
}

async function attioLeft(email) {
  try {
    if (!process.env.ATTIO_API_KEY || !email) return false;
    const id = await findPerson(email);
    if (!id) return false;
    const r = await attio('/objects/people/records/' + id, 'PATCH', { data: { values: { [LIFECYCLE]: LEFT_STAGE } } });
    return !!(r && r.ok);
  } catch (e) { return false; }
}

module.exports = { attioMember, attioLeft };
