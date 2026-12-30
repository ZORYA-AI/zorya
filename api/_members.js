// Brevo list "Inner Circle – Members": everyone who is in the Inner Circle right now
// (paying members and gifted friends). The website keeps it up to date by itself:
// added after payment or gift, removed after cancellation. Created on first use.
const MEMBERS_LIST_NAME = 'Inner Circle – Members';
let membersListId = 0;

function headers(key) {
  return { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' };
}

async function call(key, path, method, body) {
  const send = () => fetch('https://api.brevo.com/v3' + path, { method, headers: headers(key), body: body ? JSON.stringify(body) : undefined });
  let r = await send();
  for (let i = 0; i < 3 && r.status === 429; i++) {
    await new Promise(ok => setTimeout(ok, 1200 * (i + 1)));
    r = await send();
  }
  return r;
}

async function membersList(key) {
  if (membersListId) return membersListId;
  if (Number(process.env.BREVO_MEMBERS_LIST_ID || 0)) return (membersListId = Number(process.env.BREVO_MEMBERS_LIST_ID));
  try {
    let folderId = 1;
    for (let offset = 0; offset < 500; offset += 50) {
      const r = await call(key, '/contacts/lists?limit=50&offset=' + offset, 'GET');
      if (!r.ok) break;
      const d = await r.json();
      const lists = d.lists || [];
      const hit = lists.find(l => l.name === MEMBERS_LIST_NAME);
      if (hit) return (membersListId = hit.id);
      if (lists[0] && lists[0].folderId) folderId = lists[0].folderId;
      if (lists.length < 50) break;
    }
    const c = await call(key, '/contacts/lists', 'POST', { name: MEMBERS_LIST_NAME, folderId });
    if (c.ok) { const d = await c.json(); return (membersListId = d.id || 0); }
  } catch (e) {}
  return 0;
}

async function addMember(key, email) {
  const id = await membersList(key);
  if (!id || !email) return false;
  const r = await call(key, '/contacts/lists/' + id + '/contacts/add', 'POST', { emails: [email] });
  return r.ok || r.status === 400; // 400: already in the list
}

async function removeMember(key, email) {
  const id = await membersList(key);
  if (!id || !email) return false;
  const r = await call(key, '/contacts/lists/' + id + '/contacts/remove', 'POST', { emails: [email] });
  return r.ok || r.status === 400; // 400: was not in the list
}

module.exports = { membersList, addMember, removeMember, call, MEMBERS_LIST_NAME };
