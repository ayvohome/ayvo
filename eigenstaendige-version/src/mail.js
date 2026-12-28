'use strict';
/* =====================================================================
   E-Mail-Versand: Resend oder EmailJS (vom Server aus), einstellbar im
   Admin-Menü unter Einstellungen -> E-Mail-Versand.
   Schlüssel kommen aus .env (RESEND_API_KEY / EMAILJS_PRIVATE_KEY) oder
   verschlüsselt aus dem Admin-Menü. Ohne Versand passiert einfach nichts.
   ===================================================================== */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function createMailer({ db, crypt, env = process.env, fetchImpl = (...a) => fetch(...a) }) {
  const secret = k => crypt.unseal((db.data.secrets || {})[k]);
  function transport() {
    const m = db.data.settings.mail || {};
    if (m.via === 'resend') {
      const apiKey = env.RESEND_API_KEY || secret('resendKey');
      const from = env.MAIL_FROM || m.from;
      return apiKey && from ? { kind: 'resend', apiKey, from } : null;
    }
    if (m.via === 'emailjs') {
      const privateKey = env.EMAILJS_PRIVATE_KEY || secret('emailjsPrivateKey');
      return m.emailjsServiceId && m.emailjsPublicKey && m.emailjsTemplateId && privateKey
        ? { kind: 'emailjs', serviceId: m.emailjsServiceId, publicKey: m.emailjsPublicKey, templateId: m.emailjsTemplateId, privateKey } : null;
    }
    return null;
  }
  function status() {
    const m = db.data.settings.mail || {};
    const missing = [];
    if (m.via === 'resend') { if (!(env.RESEND_API_KEY || secret('resendKey'))) missing.push('Resend API-Key'); if (!(env.MAIL_FROM || m.from)) missing.push('Absender'); }
    if (m.via === 'emailjs') {
      if (!m.emailjsServiceId) missing.push('Service ID'); if (!m.emailjsPublicKey) missing.push('Public Key'); if (!m.emailjsTemplateId) missing.push('Vorlagen-ID');
      if (!(env.EMAILJS_PRIVATE_KEY || secret('emailjsPrivateKey'))) missing.push('Private Key');
    }
    return { active: !!transport(), via: m.via || 'off', missing, resendKeySet: !!secret('resendKey'), emailjsKeySet: !!secret('emailjsPrivateKey'),
      resendKeyEnv: !!env.RESEND_API_KEY, emailjsKeyEnv: !!env.EMAILJS_PRIVATE_KEY };
  }
  async function send({ to, subject, html, text, replyTo }) {
    const t = transport();
    if (!t) return { sent: false, reason: 'off' };
    const reply = replyTo || (db.data.settings.mail || {}).replyTo || undefined;
    if (t.kind === 'resend') {
      const r = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${t.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: t.from, to: [to], subject, html, text, ...(reply ? { reply_to: reply } : {}) }), signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch { } throw new Error(`Resend ${r.status}${m ? ': ' + m : ''}`); }
      return { sent: true };
    }
    const r = await fetchImpl('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service_id: t.serviceId, template_id: t.templateId, user_id: t.publicKey, accessToken: t.privateKey,
        template_params: { to_email: to, subject, html, text, reply_to: reply || '' } }), signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) {
      const m = await r.text().catch(() => '');
      if (r.status === 403 && /non-browser/i.test(m)) throw new Error('EmailJS blockiert Server-Mails: In EmailJS unter Account -> Security "Allow EmailJS API for non-browser applications" einschalten.');
      throw new Error(`EmailJS ${r.status}${m ? ': ' + m.slice(0, 160) : ''}`);
    }
    return { sent: true };
  }
  return { transport, status, send };
}

/* ---------- Mail-Vorlagen im Ayvo-Look (Inline-Stile sind in Mails nötig) ---------- */
function layout({ title, intro, button, link, after = '', footer = '' }) {
  const html = `<!doctype html><html lang="de"><body style="margin:0;background:#f5f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1d1d1f">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
 <p style="margin:0 0 20px;font-size:20px;font-weight:900;letter-spacing:.04em">AYVO</p>
 <div style="background:#fff;border-radius:24px;padding:30px;border:1px solid #e4e5ea">
  <h1 style="margin:0 0 10px;font-size:26px;line-height:1.15;letter-spacing:-.02em">${esc(title)}</h1>
  <div style="margin:0 0 20px;color:#424245;font-size:16px;line-height:1.55">${intro}</div>
  ${button ? `<a href="${esc(link)}" style="display:inline-block;background:#2f6fe4;color:#fff;text-decoration:none;font-weight:800;padding:14px 26px;border-radius:999px;border-bottom:4px solid #1b4fb0">${esc(button)}</a>
  <p style="margin:16px 0 0;font-size:12px;color:#6e6e73;word-break:break-all">Klappt der Knopf nicht? Diese Adresse öffnen:<br>${esc(link)}</p>` : ''}
  ${after}
 </div>
 <p style="margin:16px 6px 0;font-size:12px;color:#6e6e73;line-height:1.5">${footer}</p>
</div></body></html>`;
  return html;
}
const para = s => esc(s).replace(/\n/g, '<br>');

function waitlistConfirmMail({ firstName, confirmUrl, unsubUrl }) {
  const hi = firstName ? `Hallo ${firstName},` : 'Hallo,';
  const subject = 'Bitte bestätige deine Anmeldung für die Ayvo-Warteliste';
  const text = `${hi}\n\ndu möchtest auf die Ayvo-Warteliste. Bitte bestätige deine Adresse über diesen Link:\n${confirmUrl}\n\nWarst du das nicht? Dann ignoriere diese Mail einfach. Ohne Bestätigung tragen wir dich nicht ein und löschen die Adresse nach 14 Tagen.\n\nAbmelden: ${unsubUrl}\n\nDein Ayvo-Team`;
  const html = layout({ title: 'Fast geschafft.', intro: `${esc(hi)}<br>du möchtest auf die Ayvo-Warteliste. Bitte bestätige deine Adresse mit einem Klick.`,
    button: 'Adresse bestätigen', link: confirmUrl,
    footer: `Warst du das nicht? Dann ignoriere diese Mail. Ohne Bestätigung tragen wir dich nicht ein und löschen die Adresse nach 14 Tagen. <a href="${esc(unsubUrl)}" style="color:#6e6e73">Abmelden</a>` });
  return { subject, html, text };
}
function supportReceiptMail({ name, number, subject: subj }) {
  const subject = `Deine Anfrage ${number} ist angekommen`;
  const text = `Hallo ${name},\n\ndanke für deine Nachricht "${subj}". Sie ist bei uns angekommen (Nummer ${number}). Wir melden uns per E-Mail bei dir. Auf diese Mail kannst du einfach antworten.\n\nDein Ayvo-Team`;
  const html = layout({ title: 'Danke, ist angekommen.', intro: `Hallo ${esc(name)},<br>deine Nachricht <strong>„${esc(subj)}“</strong> ist bei uns angekommen. Wir melden uns per E-Mail bei dir.<br><br>Nummer: <strong>${esc(number)}</strong>`,
    footer: 'Auf diese Mail kannst du einfach antworten.' });
  return { subject, html, text };
}
function supportTeamMail({ number, topic, subject: subj, adminUrl }) {
  const subject = `Neue Support-Anfrage ${number}: ${topic}`;
  const text = `Neue Anfrage ${number}\nThema: ${topic}\nBetreff: ${subj}\n\nAnsehen und antworten: ${adminUrl}`;
  const html = layout({ title: `Neue Anfrage ${number}`, intro: `Thema: <strong>${esc(topic)}</strong><br>Betreff: ${esc(subj)}`, button: 'Im Admin-Menü öffnen', link: adminUrl });
  return { subject, html, text };
}
function supportReplyMail({ name, number, subject: subj, reply, original }) {
  const subject = `Re: ${subj} [${number}]`;
  const text = `Hallo ${name},\n\n${reply}\n\nDein Ayvo-Team\n\n--- Deine Nachricht ---\n${original}`;
  const html = layout({ title: `Antwort zu ${number}`, intro: `Hallo ${esc(name)},<br><br>${para(reply)}<br><br>Dein Ayvo-Team`,
    after: `<div style="margin-top:22px;padding-top:16px;border-top:1px solid #e4e5ea;color:#6e6e73;font-size:13px"><strong>Deine Nachricht:</strong><br>${para(original)}</div>`,
    footer: 'Auf diese Mail kannst du einfach antworten.' });
  return { subject, html, text };
}
function testMail() {
  return { subject: 'Test von der Ayvo-Website', text: 'Der Mail-Versand der Ayvo-Website funktioniert.', html: layout({ title: 'Es klappt.', intro: 'Der Mail-Versand der Ayvo-Website funktioniert.' }) };
}

module.exports = { createMailer, waitlistConfirmMail, supportReceiptMail, supportTeamMail, supportReplyMail, testMail, esc };
