// Vercel serverless function: contact form on /contact.
// Sends the message as an email to team@zoryaai.com via Brevo, with "reply to" set to the sender,
// so you can answer straight from your inbox. Nothing is added to any mailing list.
// Env vars: BREVO_API_KEY (required), CONTACT_TO (optional, default team@zoryaai.com),
//           CONTACT_SENDER (optional, default team@zoryaai.com, must be a verified Brevo sender)
const TOPICS = ['Partnership or sponsoring', 'Speaking or teaching', 'Inner Circle or membership', 'Organizations and teams', 'Press', 'Something else'];

function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  let body = {};
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) { return res.status(400).json({ error: 'body' }); }
  if (body.website) return res.status(200).json({ ok: true }); // honeypot: bots fill this hidden field

  const name = String(body.name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
  const org = String(body.org || '').trim().slice(0, 160);
  const message = String(body.message || '').trim().slice(0, 5000);
  const topic = TOPICS.indexOf(body.topic) >= 0 ? body.topic : '';

  if (!name || !message) return res.status(400).json({ error: 'fields' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'email' });

  const key = process.env.BREVO_API_KEY;
  if (!key) return res.status(500).json({ error: 'config' });
  const to = process.env.CONTACT_TO || 'team@zoryaai.com';
  const from = process.env.CONTACT_SENDER || 'team@zoryaai.com';

  const subject = 'Website contact' + (topic ? ': ' + topic : '') + ' · ' + name;
  const rows = [['Name', name], ['Email', email], ['Organisation', org || '–'], ['Topic', topic || '–']]
    .map(function (r) { return '<tr><td style="padding:4px 16px 4px 0;color:#4A5BB0">' + r[0] + '</td><td style="padding:4px 0">' + esc(r[1]) + '</td></tr>'; }).join('');
  const html = '<div style="font-family:Arial,sans-serif;color:#1B3AA0;font-size:15px;line-height:1.55">' +
    '<p style="margin:0 0 12px">New message from the contact form on zoryaai.com. Reply to this email to answer ' + esc(name.split(' ')[0]) + ' directly.</p>' +
    '<table style="border-collapse:collapse;margin:0 0 16px">' + rows + '</table>' +
    '<div style="white-space:pre-wrap;padding:14px 16px;background:#F3F5FC;border-radius:10px">' + esc(message) + '</div></div>';
  const text = 'Name: ' + name + '\nEmail: ' + email + '\nOrganisation: ' + (org || '-') + '\nTopic: ' + (topic || '-') + '\n\n' + message;

  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'ZORYA AI Website', email: from },
        to: [{ email: to, name: 'ZORYA AI' }],
        replyTo: { email: email, name: name },
        subject: subject, htmlContent: html, textContent: text,
        tags: ['website-contact']
      })
    });
    if (!r.ok) return res.status(502).json({ error: 'send' });
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ error: 'send' });
  }
};
