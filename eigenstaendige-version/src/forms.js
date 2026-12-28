'use strict';
/* =====================================================================
   Warteliste (mit Double-Opt-In) und Support-Anfragen.
   Reine Logik ohne Web und Mail, damit man sie gut prüfen kann.
   Personenbezogene Daten liegen nur verschlüsselt in der Datenbank.
   ===================================================================== */
const crypto = require('crypto');
const { clean, EMAIL_RE } = require('./schema');
const { token, sha } = require('./crypt');

const PENDING_DAYS = 14;   // unbestätigte Einträge werden danach gelöscht
const RESEND_MIN = 10;     // Bestätigungsmail frühestens nach 10 Minuten erneut

function checkEmail(raw) {
  const email = clean(raw, 200).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new Error('Bitte gib eine gültige E-Mail-Adresse ein.');
  return email;
}

/* ---------- Warteliste ---------- */
function cleanupWaitlist(d, now = Date.now()) {
  const limit = now - PENDING_DAYS * 864e5;
  // Einträge, deren Mail noch nicht raus konnte (Versand aus), bleiben, bis sie nachgeschickt wird
  d.waitlist = d.waitlist.filter(e => e.status === 'confirmed' || e.mailPending || Date.parse(e.lastMailAt || e.createdAt) > limit);
}

/* Neue Links für einen offenen Eintrag (zum Nachschicken der Bestätigungsmail) */
function renewTokens(db, crypt, id, now = Date.now()) {
  return db.tx(d => {
    const e = d.waitlist.find(x => x.id === id && x.status !== 'confirmed');
    if (!e) return null;
    const confirmToken = token(), unsubToken = token();
    Object.assign(e, { confirmHash: sha(confirmToken), unsubHash: sha(unsubToken), lastMailAt: new Date(now).toISOString() });
    return { entry: e, confirmToken, unsubToken, email: crypt.unseal(e.email), firstName: crypt.unseal(e.name) };
  });
}

/* Trägt ein oder schickt bei offenem Eintrag die Mail erneut.
   action: 'new' | 'resend' | 'wait' | 'already'. Tokens nur bei new/resend. */
function joinWaitlist(db, crypt, input, now = Date.now()) {
  const email = checkEmail(input.email);
  const firstName = clean(input.firstName, 40).replace(/\s+/g, ' ');
  if (!input.consent) throw new Error('Bitte bestätige die Einwilligung.');
  const blind = crypt.blind(email);
  return db.tx(d => {
    cleanupWaitlist(d, now);
    const found = d.waitlist.find(e => e.emailBlind === blind);
    if (found && found.status === 'confirmed') return { action: 'already', entry: found };
    if (found && found.lastMailAt && now - Date.parse(found.lastMailAt) < RESEND_MIN * 6e4) return { action: 'wait', entry: found };
    const confirmToken = token(), unsubToken = token();
    const entry = found || { id: crypto.randomUUID(), emailBlind: blind, status: 'pending', createdAt: new Date(now).toISOString() };
    Object.assign(entry, {
      email: crypt.seal(email), name: crypt.seal(firstName || crypt.unseal(entry.name)),
      confirmHash: sha(confirmToken), unsubHash: sha(unsubToken), lastMailAt: new Date(now).toISOString(),
    });
    if (!found) d.waitlist.push(entry);
    return { action: found ? 'resend' : 'new', entry, confirmToken, unsubToken, email, firstName };
  });
}

function confirmWaitlist(db, tok, now = Date.now()) {
  if (!tok) return null;
  const h = sha(tok);
  return db.tx(d => {
    const e = d.waitlist.find(x => x.confirmHash === h);
    if (!e) return null;
    if (e.status !== 'confirmed') { e.status = 'confirmed'; e.confirmedAt = new Date(now).toISOString(); }
    return e;
  });
}

/* Abmelden = Eintrag ganz löschen */
function unsubscribeWaitlist(db, tok) {
  if (!tok) return false;
  const h = sha(tok);
  return db.tx(d => {
    const before = d.waitlist.length;
    d.waitlist = d.waitlist.filter(x => x.unsubHash !== h);
    return d.waitlist.length < before;
  });
}

/* Für das Admin-Menü: entschlüsselte Liste */
function waitlistView(db, crypt) {
  return db.data.waitlist.map(e => ({ id: e.id, email: crypt.unseal(e.email), firstName: crypt.unseal(e.name), status: e.status, mailPending: !!e.mailPending, createdAt: e.createdAt, confirmedAt: e.confirmedAt || null }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function waitlistCsv(rows) {
  return '\uFEFF' + [['E-Mail', 'Vorname', 'Status', 'Eingetragen', 'Bestätigt'], ...rows.map(r => [r.email, r.firstName, r.status === 'confirmed' ? 'bestätigt' : 'offen', r.createdAt, r.confirmedAt || ''])]
    .map(r => r.map(csvCell).join(';')).join('\r\n');
}

/* ---------- Support ---------- */
const STATUSES = ['offen', 'in Arbeit', 'erledigt'];

function createTicket(db, crypt, input, topics, now = Date.now()) {
  const name = clean(input.name, 80).replace(/\s+/g, ' ');
  const email = checkEmail(input.email);
  const topic = topics.includes(input.topic) ? input.topic : (topics[0] || 'Allgemeine Frage');
  const subject = clean(input.subject, 120).replace(/\s+/g, ' ');
  const message = clean(input.message, 5000);
  if (!name) throw new Error('Bitte gib deinen Namen ein.');
  if (subject.length < 3) throw new Error('Bitte gib einen Betreff ein.');
  if (message.length < 10) throw new Error('Bitte beschreib dein Anliegen etwas genauer (mindestens 10 Zeichen).');
  if (!input.consent) throw new Error('Bitte bestätige die Einwilligung.');
  return db.tx(d => {
    d.counters.support = (d.counters.support || 0) + 1;
    const t = { id: crypto.randomUUID(), number: `S-${String(d.counters.support).padStart(4, '0')}`, topic, status: 'offen', createdAt: new Date(now).toISOString(),
      name: crypt.seal(name), email: crypt.seal(email), subject: crypt.seal(subject), message: crypt.seal(message), notes: [], replies: [] };
    d.support.push(t);
    return { ticket: t, name, email, subject, message };
  });
}

function ticketView(t, crypt) {
  return { id: t.id, number: t.number, topic: t.topic, status: t.status, createdAt: t.createdAt, updatedAt: t.updatedAt || t.createdAt,
    name: crypt.unseal(t.name), email: crypt.unseal(t.email), subject: crypt.unseal(t.subject), message: crypt.unseal(t.message),
    notes: (t.notes || []).map(n => ({ at: n.at, by: n.by, text: crypt.unseal(n.text) })),
    replies: (t.replies || []).map(r => ({ at: r.at, by: r.by, text: crypt.unseal(r.text), sent: r.sent !== false })) };
}

module.exports = { renewTokens, joinWaitlist, confirmWaitlist, unsubscribeWaitlist, waitlistView, waitlistCsv, cleanupWaitlist, createTicket, ticketView, STATUSES, checkEmail };
