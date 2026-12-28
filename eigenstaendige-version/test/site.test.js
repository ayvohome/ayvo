'use strict';
/* Prüfungen für Website, Formulare und Admin-Menü. Start: npm test */
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createDb } = require('../src/db');
const { createApp } = require('../src/app');
const { createCrypt } = require('../src/crypt');
const { hashPassword } = require('../src/auth');

async function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ayvo-web-'));
  const db = createDb(dir);
  const crypt = createCrypt(require('crypto').randomBytes(32));
  db.tx(d => d.users.push({ id: 'o1', username: 'team', role: 'owner', passwordHash: hashPassword('Inhaber-Pass-2026!'), mustChangePassword: false, createdAt: new Date().toISOString() }));
  db.tx(d => d.users.push({ id: 'r1', username: 'lisa', role: 'redaktion', passwordHash: hashPassword('Redaktion-Pass-26!'), mustChangePassword: false, createdAt: new Date().toISOString() }));
  const mails = [];
  const fetchImpl = async (url, opt) => { mails.push({ url, body: JSON.parse(opt.body) }); return { ok: true, json: async () => ({}), text: async () => '' }; };
  const app = createApp({ db, crypt, env: {}, baseUrl: 'http://test', fetchImpl });
  const server = http.createServer((q, s) => app.handle(q, s));
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const req = async (method, p, body, headers = {}) => {
    const r = await fetch(base + p, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { }
    return { status: r.status, text, json, headers: r.headers };
  };
  const loginAs = async (username, password) => {
    const r = await req('POST', '/api/admin/login', { username, password });
    assert.strictEqual(r.status, 200, r.text);
    const cookie = r.headers.get('set-cookie').split(';')[0];
    return (method, p, body) => req(method, p, body, { Cookie: cookie, 'X-CSRF': r.json.csrf });
  };
  const turnMailOn = () => db.tx(d => { d.settings.mail = { ...d.settings.mail, via: 'resend', from: 'Ayvo <noreply@test>' }; d.secrets.resendKey = crypt.seal('re_test'); });
  return { db, crypt, mails, req, loginAs, turnMailOn, close: () => server.close(), dir };
}

test('Seiten werden ausgeliefert, Team-Links leiten weiter', async () => {
  const t = await setup();
  try {
    for (const p of ['/', '/warteliste', '/support', '/impressum', '/datenschutz', '/agb']) {
      const r = await t.req('GET', p);
      assert.strictEqual(r.status, 200, p);
      assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
      assert.doesNotMatch(r.text, /style="/, `${p} hat Inline-Stil`);
      assert.doesNotMatch(r.text, /<script>/, `${p} hat Inline-Script`);
    }
    const b = await t.req('GET', '/bewerben');
    assert.strictEqual(b.status, 302);
    assert.strictEqual(b.headers.get('location'), 'https://team.ayvo-home.eu/bewerben');
    assert.strictEqual((await t.req('GET', '/gibtsnicht')).status, 404);
    const ds = await t.req('GET', '/datenschutz');
    assert.match(ds.text, /id="warteliste"/);
    assert.match(ds.text, /id="support"/);
  } finally { t.close(); }
});

test('Warteliste: Double-Opt-In, Bestätigen, Abmelden, Daten verschlüsselt', async () => {
  const t = await setup();
  try {
    t.turnMailOn();
    const r = await t.req('POST', '/api/warteliste', { email: 'Max@Example.com', firstName: 'Max', consent: true });
    assert.strictEqual(r.json.ok, true);
    assert.strictEqual(t.mails.length, 1);
    const mail = t.mails[0].body;
    assert.deepStrictEqual(mail.to, ['max@example.com']);
    const confirm = mail.text.match(/\/warteliste\/bestaetigen\?t=([\w-]+)/)[1];
    const unsub = mail.text.match(/\/warteliste\/abmelden\?t=([\w-]+)/)[1];
    assert.ok(!fs.readFileSync(t.db.file, 'utf8').includes('max@example.com'), 'E-Mail steht im Klartext in der Datenbank');
    // doppelt eintragen verrät nichts und schickt nicht sofort wieder
    const again = await t.req('POST', '/api/warteliste', { email: 'max@example.com', consent: true });
    assert.strictEqual(again.json.message, r.json.message);
    assert.strictEqual(t.mails.length, 1);
    assert.strictEqual((await t.req('GET', '/warteliste/bestaetigen?t=' + confirm)).status, 200);
    assert.strictEqual(t.db.data.waitlist[0].status, 'confirmed');
    assert.strictEqual((await t.req('GET', '/warteliste/bestaetigen?t=falsch')).status, 404);
    await t.req('GET', '/warteliste/abmelden?t=' + unsub);
    assert.strictEqual(t.db.data.waitlist.length, 0);
    // ohne Einwilligung / falsche Mail
    assert.strictEqual((await t.req('POST', '/api/warteliste', { email: 'a@b.de' })).status, 400);
    assert.strictEqual((await t.req('POST', '/api/warteliste', { email: 'kaputt', consent: true })).status, 400);
  } finally { t.close(); }
});

test('Warteliste ohne Mail-Versand: Eintrag bleibt und Mail kann nachgeschickt werden', async () => {
  const t = await setup();
  try {
    await t.req('POST', '/api/warteliste', { email: 'spaeter@example.com', consent: true });
    assert.strictEqual(t.db.data.waitlist[0].mailPending, true);
    const admin = await t.loginAs('', 'Inhaber-Pass-2026!');
    assert.strictEqual((await admin('POST', '/api/admin/waitlist/resend', {})).status, 400);
    t.turnMailOn();
    const r = await admin('POST', '/api/admin/waitlist/resend', {});
    assert.strictEqual(r.json.sent, 1);
    assert.strictEqual(t.db.data.waitlist[0].mailPending, false);
  } finally { t.close(); }
});

test('Support: Anfrage, Mails, Antwort aus dem Admin-Menü', async () => {
  const t = await setup();
  try {
    t.turnMailOn();
    t.db.tx(d => { d.settings.forms.teamEmail = 'team@ayvo.test'; });
    const r = await t.req('POST', '/api/support', { name: 'Max', email: 'max@example.com', topic: 'Fehler melden', subject: 'Licht', message: 'Das Licht geht nicht an.', consent: true });
    assert.strictEqual(r.json.ok, true);
    assert.strictEqual(r.json.number, 'S-0001');
    assert.strictEqual(t.mails.length, 2); // Eingangsbestätigung + Team
    const red = await t.loginAs('lisa', 'Redaktion-Pass-26!');
    const list = await red('GET', '/api/admin/support');
    const tk = list.json.tickets[0];
    assert.strictEqual(tk.message, 'Das Licht geht nicht an.');
    const rep = await red('POST', `/api/admin/support/${tk.id}/reply`, { text: 'Bitte einmal neu starten.' });
    assert.strictEqual(rep.json.ticket.status, 'in Arbeit');
    assert.match(t.mails[2].body.text, /Bitte einmal neu starten/);
    // Redaktion darf nicht löschen
    assert.strictEqual((await red('DELETE', `/api/admin/support/${tk.id}`)).status, 403);
    assert.strictEqual((await t.req('POST', '/api/support', { name: 'X', email: 'x@y.de', subject: 'a', message: 'kurz', consent: true })).status, 400);
  } finally { t.close(); }
});

test('Admin: Rechte, CSRF, Login-Bremse, Texte sicher ausgegeben', async () => {
  const t = await setup();
  try {
    assert.strictEqual((await t.req('GET', '/api/admin/overview')).status, 401);
    const red = await t.loginAs('lisa', 'Redaktion-Pass-26!');
    assert.strictEqual((await red('GET', '/api/admin/waitlist')).status, 403);
    assert.strictEqual((await red('GET', '/api/admin/settings')).status, 403);
    assert.strictEqual((await red('GET', '/api/admin/users')).status, 403);
    // ohne CSRF-Kopf
    const login = await t.req('POST', '/api/admin/login', { username: 'lisa', password: 'Redaktion-Pass-26!' });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const noCsrf = await t.req('PUT', '/api/admin/content', { group: 'hero', value: {} }, { Cookie: cookie });
    assert.strictEqual(noCsrf.status, 403);
    // Text mit HTML wird entschärft
    const hero = { ...t.db.data.content.hero, title: '<script>alert(1)</script>Hallo' };
    assert.strictEqual((await red('PUT', '/api/admin/content', { group: 'hero', value: hero })).status, 200);
    const home = await t.req('GET', '/');
    assert.ok(!home.text.includes('<script>alert(1)'));
    assert.match(home.text, /&lt;script&gt;alert\(1\)&lt;\/script&gt;Hallo/);
    // ungültige Adresse wird abgelehnt
    const owner = await t.loginAs('', 'Inhaber-Pass-2026!');
    const bad = await owner('PUT', '/api/admin/settings', { group: 'links', value: { ...t.db.data.settings.links, discordUrl: 'javascript:alert(1)' } });
    assert.strictEqual(bad.status, 400);
    // Login-Bremse
    let last;
    for (let i = 0; i < 6; i++) last = await t.req('POST', '/api/admin/login', { username: 'team', password: 'falsch' });
    assert.strictEqual(last.status, 429);
  } finally { t.close(); }
});

test('Wartungsmodus zeigt Besuchern nur die Wartungsseite', async () => {
  const t = await setup();
  try {
    t.db.tx(d => { d.settings.maintenance.on = true; });
    const r = await t.req('GET', '/');
    assert.strictEqual(r.status, 503);
    assert.match(r.text, /Wartungsarbeiten/);
    t.db.tx(d => { d.settings.maintenance.until = "20:00"; });
    assert.match((await t.req("GET", "/support")).text, /bis 20:00 Uhr/);
    assert.match(r.text, /href="\/admin">Team-Login/);
    assert.strictEqual((await t.req("GET", "/admin")).status, 200);
    assert.strictEqual((await t.req('GET', '/site.css')).status, 200);
  } finally { t.close(); }
});

test('Zugänge: anlegen, muss Passwort ändern, löschen', async () => {
  const t = await setup();
  try {
    const owner = await t.loginAs('', 'Inhaber-Pass-2026!');
    const r = await owner('POST', '/api/admin/users', { username: 'Tom', role: 'admin' });
    assert.strictEqual(r.status, 200);
    const tom = await t.loginAs('tom', r.json.startPassword);
    assert.strictEqual((await tom('GET', '/api/admin/overview')).status, 403);
    assert.strictEqual((await tom('POST', '/api/admin/password', { current: r.json.startPassword, next: 'Neues-Passwort-26!' })).status, 200);
    const id = t.db.data.users.find(u => u.username === 'tom').id;
    assert.strictEqual((await owner('DELETE', '/api/admin/users/' + id)).status, 200);
    assert.strictEqual((await owner('DELETE', '/api/admin/users/o1')).status, 400);
  } finally { t.close(); }
});

test('admin-start.json: festes Passwort ohne Zwangswechsel, neuer Hash wird einmal übernommen', () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const { createDb } = require('../src/db');
  const A = require('../src/auth');
  const db = createDb(fs.mkdtempSync(path.join(os.tmpdir(), 'ayvo-start-')));
  const h1 = A.hashPassword('Erstes-Pass-2026!'), h2 = A.hashPassword('Zweites-Pass-2026!');
  assert.ok(A.ensureInitialUser(db, '', () => { }, h1, { mustChange: false }).created);
  assert.strictEqual(db.data.users[0].mustChangePassword, false);
  assert.ok(!A.ensureInitialUser(db, '', () => { }, h1, { mustChange: false }).reset);
  assert.ok(A.ensureInitialUser(db, '', () => { }, h2, { mustChange: false }).reset);
  assert.ok(A.verifyPassword('Zweites-Pass-2026!', db.data.users[0].passwordHash));
  assert.ok(!A.ensureInitialUser(db, '', () => { }, h2, { mustChange: false }).reset);
});
