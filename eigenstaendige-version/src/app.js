'use strict';
/* =====================================================================
   Webserver: öffentliche Seiten, Formulare und das Admin-Menü (/admin).
   Rechte werden IMMER hier auf dem Server geprüft, nie im Browser.
   ===================================================================== */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const R = require('./render');
const S = require('./schema');
const F = require('./forms');
const M = require('./mail');
const A = require('./auth');
const { ICONS } = require('./icons');
const { createZentrale } = require('./zentrale');

const WEB = path.join(__dirname, '..', 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const COOKIE = 'ayvo_web';

/* Wer darf was. owner = Inhaber, admin = Leitung, redaktion = nur Texte und Support */
const ROLES = { owner: 'Inhaber', admin: 'Leitung', redaktion: 'Redaktion' };
const CAN = {
  content: ['owner', 'admin', 'redaktion'], support: ['owner', 'admin', 'redaktion'],
  waitlist: ['owner', 'admin'], legal: ['owner', 'admin'], settings: ['owner', 'admin'], audit: ['owner', 'admin'],
  backup: ['owner'], users: ['owner'],
};
/* Was das zentrale Panel hier darf (Rolle Leitung). Alles andere bleibt zu: Zugänge, Passwörter,
   geheime Schlüssel und Sicherungen gehen nur im Admin-Menü dieser Website. */
const PANEL_DARF = [
  ['GET', /^\/api\/admin\/(overview|schema|content|legal|settings|waitlist|waitlist\.csv|support|audit)$/],
  ['PUT', /^\/api\/admin\/(content|legal|settings)$/],
  ['POST', /^\/api\/admin\/(content\/reset|waitlist\/resend|support\/[\w-]+\/(reply|note))$/],
  ['PATCH', /^\/api\/admin\/support\/[\w-]+$/],
  ['DELETE', /^\/api\/admin\/(support|waitlist)\/[\w-]+$/],
];
const TEAM_PATHS = ['/bewerben', '/befehle', '/panel', '/teamdaten', '/community'];

function createApp({ db, crypt, env = process.env, baseUrl = '', fetchImpl, now = () => Date.now(), panelKey = '' }) {
  const zentrale = createZentrale({ ziel: 'website', schluessel: env.AYVO_PANEL_KEY || panelKey, now });
  const panelLimit = A.createLimiter({ max: 20, windowMs: 15 * 60e3 });
  const mailer = M.createMailer({ db, crypt, env, fetchImpl });
  const secureCookie = /^https:/.test(baseUrl) || env.COOKIE_SECURE === '1';
  const loginLimit = A.createLimiter({ max: 5, windowMs: 15 * 60e3 });
  const loginGlobal = A.createLimiter({ max: 40, windowMs: 15 * 60e3 });
  const formLimit = A.createLimiter({ max: 6, windowMs: 10 * 60e3 });
  let statsCache = { at: 0, data: null };

  const siteUrl = () => ((db.data.settings.links || {}).siteUrl || baseUrl || '').replace(/\/$/, '');
  const ctx = (p = '/') => ({ content: db.data.content, settings: db.data.settings, legal: db.data.legal, path: p });

  /* ---------- kleine Helfer ---------- */
  function headers(res, extra = {}) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
    if (secureCookie) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  }
  const send = (res, code, body, type = 'text/html; charset=utf-8', extra = {}) => { headers(res, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra }); res.statusCode = code; res.end(body); };
  const json = (res, code, obj, extra) => send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8', extra);
  const redirect = (res, to, code = 302) => { headers(res, { Location: to, 'Cache-Control': 'no-store' }); res.statusCode = code; res.end(); };
  // Letzter Eintrag = vom eigenen Proxy. Vorne kann jeder eine Adresse erfinden und so die Login-Bremse umgehen.
  const ipOf = req => (env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress || '?';
  const cookies = req => Object.fromEntries(String(req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(p => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));

  function readRaw(req, limit = 1e6) {
    if (req.rohBody) return Promise.resolve(req.rohBody);
    return new Promise((resolve, reject) => {
      let size = 0; const chunks = [];
      req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Zu groß.'), { code: 413 })); req.destroy(); } else chunks.push(c); });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }
  async function readBody(req, limit = 1e6) {
    const raw = (await readRaw(req, limit)).toString('utf8');
    const type = String(req.headers['content-type'] || '');
    try {
      if (type.includes('application/json')) return raw ? JSON.parse(raw) : {};
      if (type.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
      return {};
    } catch { throw Object.assign(new Error('Ungültige Daten.'), { code: 400 }); }
  }

  /* ---------- Zentrales Panel ---------- */
  async function panelZugang(req, res, p) {
    const ip = ipOf(req);
    if (panelLimit.blocked(ip)) { json(res, 429, { error: 'Zu viele ungültige Anfragen.' }); return null; }
    req.rohBody = await readRaw(req);
    const z = zentrale.pruefe(req, req.rohBody);
    if (!z) { panelLimit.hit(ip); json(res, 401, { error: 'Die Unterschrift vom zentralen Panel stimmt nicht.' }); return null; }
    if (!PANEL_DARF.some(([m, re]) => m === req.method && re.test(p))) { json(res, 403, { error: 'Das geht nur direkt im Admin-Menü der Website.' }); return null; }
    return { user: { id: 'zentrale', username: 'zentrale:' + z.nutzer, role: 'admin' }, session: { csrf: null }, panel: true };
  }
  /* Knopf "Öffnen" im Panel: gültiges Ticket = Inhaber-Sitzung für 1 Stunde */
  async function panelTicket(req, res) {
    const ip = ipOf(req);
    if (panelLimit.blocked(ip)) return send(res, 429, 'Zu viele Versuche.', 'text/plain; charset=utf-8');
    const b = await readBody(req, 5000);
    const z = zentrale.pruefeTicket(b.ticket);
    const owner = db.data.users.find(x => x.role === 'owner');
    if (!z || !owner) { panelLimit.hit(ip); return send(res, 403, R.pageMessage(ctx('/admin'), { title: 'Link abgelaufen.', text: 'Bitte klick im zentralen Panel noch einmal auf Öffnen.', stickerName: 'clock', status: 'err' })); }
    const { token } = A.createSession(db, owner.id, 1);
    db.log('zentrale:' + z.nutzer, 'login', 'über das zentrale Panel');
    // Eigene Seite statt 302: erst die Weiterleitung von hier aus schickt das SameSite=Strict-Cookie mit
    return send(res, 200, '<!doctype html><html lang="de"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/admin"><title>Ayvo</title><p>Du wirst angemeldet. <a href="/admin">Weiter</a></p></html>', undefined,
      { 'Set-Cookie': `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=3600${secureCookie ? '; Secure' : ''}` });
  }

  function serveStatic(req, res, rel) {
    const file = path.normalize(path.join(WEB, rel));
    if (!file.startsWith(WEB + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return false;
    const ext = path.extname(file);
    headers(res, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': /\.(svg|woff2|png|jpg|webp)$/.test(ext) ? 'public, max-age=604800' : 'public, max-age=300' });
    res.statusCode = 200;
    fs.createReadStream(file).pipe(res);
    return true;
  }

  /* ---------- Sitzung ---------- */
  function auth(req) {
    const s = A.getSession(db, cookies(req)[COOKIE]);
    return s ? { ...s, user: s.user } : null;
  }
  const userView = u => ({ id: u.id, username: u.username, role: u.role, roleLabel: ROLES[u.role] || u.role, mustChangePassword: !!u.mustChangePassword, createdAt: u.createdAt });
  const can = (u, what) => !!u && (CAN[what] || []).includes(u.role);

  /* ---------- Mails ---------- */
  async function trySend(mail) {
    try { return await mailer.send(mail); } catch (e) { db.log('system', 'mail.fehler', e.message); return { sent: false, reason: e.message }; }
  }

  /* ---------- öffentliche Formulare ---------- */
  async function postWaitlist(req, res, body, isForm) {
    const ip = ipOf(req);
    const done = (code, ok, message) => isForm ? send(res, code, R.pageWaitlist(ctx('/warteliste'), { msg: message })) : json(res, code, { ok, message });
    if (!db.data.settings.forms.waitlistOpen) return done(403, false, 'Die Warteliste ist gerade geschlossen.');
    if (body.website) return done(200, true, db.data.content.waitlist.sent); // Bot-Falle: still "ok"
    if (formLimit.blocked('wl:' + ip)) return done(429, false, 'Zu viele Versuche. Bitte probier es in ein paar Minuten noch mal.');
    formLimit.hit('wl:' + ip);
    let r;
    try { r = F.joinWaitlist(db, crypt, body, now()); } catch (e) { return done(400, false, e.message); }
    const msg = db.data.content.waitlist.sent;
    if (r.action === 'new' || r.action === 'resend') {
      const base = siteUrl();
      const mail = M.waitlistConfirmMail({ firstName: r.firstName, confirmUrl: `${base}/warteliste/bestaetigen?t=${r.confirmToken}`, unsubUrl: `${base}/warteliste/abmelden?t=${r.unsubToken}` });
      const sent = await trySend({ to: r.email, ...mail });
      db.tx(() => { r.entry.mailPending = !sent.sent; });
      if (!sent.sent) {
        db.log('system', 'warteliste.ohne-mail', sent.reason === 'off' ? 'Mail-Versand ist aus: Eintrag bleibt unbestätigt' : sent.reason);
        return done(200, true, 'Danke! Wir haben dich vorgemerkt. Die Bestätigungsmail kommt, sobald unser Versand läuft.');
      }
    }
    // Gleiche Antwort für neu, schon eingetragen und "warte kurz": verrät nicht, wer auf der Liste steht
    return done(200, true, msg);
  }

  async function postSupport(req, res, body, isForm) {
    const ip = ipOf(req);
    const c = db.data.content.support;
    const done = (code, ok, message, extra = {}) => isForm ? send(res, code, R.pageSupport(ctx('/support'), { msg: message })) : json(res, code, { ok, message, ...extra });
    if (!db.data.settings.forms.supportOpen) return done(403, false, 'Das Formular ist gerade geschlossen.');
    if (body.website) return done(200, true, c.sent);
    if (formLimit.blocked('sp:' + ip)) return done(429, false, 'Zu viele Nachrichten. Bitte probier es in ein paar Minuten noch mal.');
    let r;
    try { r = F.createTicket(db, crypt, body, c.topics.map(x => x.text), now()); } catch (e) { return done(400, false, e.message); }
    formLimit.hit('sp:' + ip);
    db.log('system', 'support.neu', `${r.ticket.number} (${r.ticket.topic})`);
    await trySend({ to: r.email, ...M.supportReceiptMail({ name: r.name, number: r.ticket.number, subject: r.subject }) });
    const team = db.data.settings.forms.teamEmail;
    if (team) await trySend({ to: team, replyTo: r.email, ...M.supportTeamMail({ number: r.ticket.number, topic: r.ticket.topic, subject: r.subject, adminUrl: `${siteUrl()}/admin#support/${r.ticket.id}` }) });
    return done(200, true, c.sent, { number: r.ticket.number });
  }

  async function communityStats(res) {
    const url = (db.data.settings.links || {}).statsUrl;
    if (!url) return json(res, 200, { ok: false });
    if (statsCache.data && now() - statsCache.at < 60e3) return json(res, 200, { ok: true, ...statsCache.data });
    try {
      const r = await (fetchImpl || fetch)(url, { signal: AbortSignal.timeout(4000), headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json();
      const n = v => (Number.isFinite(+v) && +v >= 0 ? Math.round(+v) : null);
      statsCache = { at: now(), data: { members: n(d.members), online: n(d.online), voice: n(d.voice) } };
      return json(res, 200, { ok: true, ...statsCache.data });
    } catch {
      return json(res, 200, statsCache.data ? { ok: true, ...statsCache.data, stale: true } : { ok: false });
    }
  }

  /* ---------- Admin-API ---------- */
  async function adminApi(req, res, p, url) {
    const method = req.method;
    // Login braucht keine Sitzung
    if (p === '/api/admin/login' && method === 'POST') {
      const ip = ipOf(req);
      if (loginLimit.blocked(ip) || loginGlobal.blocked('all')) return json(res, 429, { error: `Zu viele Versuche. Bitte warte ${Math.ceil(Math.max(loginLimit.retryAfter(ip), 60) / 60)} Minuten.` });
      const body = await readBody(req, 1e4);
      const name = String(body.username || '').trim().toLowerCase();
      const user = name ? db.data.users.find(u => u.username.toLowerCase() === name) : db.data.users.find(u => u.role === 'owner');
      if (!user || !A.verifyPassword(body.password || '', user.passwordHash)) {
        loginLimit.hit(ip); loginGlobal.hit('all');
        db.log(name || 'inhaber', 'login.fehler', ip);
        return json(res, 401, { error: 'Benutzername oder Passwort stimmt nicht.' });
      }
      loginLimit.reset(ip);
      const { token, csrf } = A.createSession(db, user.id);
      db.log(user.username, 'login', '');
      return json(res, 200, { ok: true, csrf, user: userView(user) }, { 'Set-Cookie': `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${A.SESSION_HOURS * 3600}${secureCookie ? '; Secure' : ''}` });
    }
    const vomPanel = zentrale.gemeint(req);
    const s = vomPanel ? await panelZugang(req, res, p) : auth(req);
    if (!s) return vomPanel ? undefined : json(res, 401, { error: 'Bitte melde dich an.' });
    const u = s.user;
    if (!s.panel && method !== 'GET' && req.headers['x-csrf'] !== s.session.csrf) return json(res, 403, { error: 'Sitzung abgelaufen. Bitte Seite neu laden.' });
    const deny = () => json(res, 403, { error: 'Dafür fehlen dir die Rechte.' });
    // Wer sein Start-Passwort noch nicht geändert hat, darf nur das tun
    if (u.mustChangePassword && !['/api/admin/me', '/api/admin/password', '/api/admin/logout'].includes(p)) return json(res, 403, { error: 'Bitte zuerst ein eigenes Passwort festlegen.', mustChangePassword: true });

    if (p === '/api/admin/me') return json(res, 200, { user: userView(u), csrf: s.session.csrf, can: Object.fromEntries(Object.keys(CAN).map(k => [k, can(u, k)])) });
    if (p === '/api/admin/logout' && method === 'POST') { A.destroySession(db, cookies(req)[COOKIE]); return json(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secureCookie ? '; Secure' : ''}` }); }
    if (p === '/api/admin/password' && method === 'POST') {
      const b = await readBody(req, 1e4);
      if (!A.verifyPassword(b.current || '', u.passwordHash)) return json(res, 400, { error: 'Das aktuelle Passwort stimmt nicht.' });
      const probs = A.passwordProblems(b.next);
      if (probs.length) return json(res, 400, { error: 'Neues Passwort braucht ' + probs.join(' und ') + '.' });
      if (b.next === b.current) return json(res, 400, { error: 'Bitte ein anderes Passwort als vorher wählen.' });
      db.tx(d => { const x = d.users.find(y => y.id === u.id); x.passwordHash = A.hashPassword(b.next); x.mustChangePassword = false; x.passwordChangedAt = new Date().toISOString(); });
      A.destroyAllSessions(db, u.id, cookies(req)[COOKIE]);
      db.log(u.username, 'passwort.geändert');
      return json(res, 200, { ok: true });
    }

    if (p === '/api/admin/schema') return json(res, 200, { content: S.CONTENT_SCHEMA, settings: S.SETTINGS_SCHEMA, icons: Object.fromEntries(S.ICON_NAMES.map(n => [n, ICONS[n]])), roles: ROLES, statuses: F.STATUSES, legalTitles: R.LEGAL_TITLES });

    if (p === '/api/admin/overview') {
      const d = db.data; const day = 864e5; const t = now();
      const wl = d.waitlist; const days = [...Array(14)].map((_, i) => { const start = new Date(new Date(t - (13 - i) * day).toDateString()).getTime(); return { day: new Date(start).toISOString().slice(0, 10), count: wl.filter(e => { const x = Date.parse(e.confirmedAt || ''); return x >= start && x < start + day; }).length }; });
      return json(res, 200, {
        waitlist: can(u, 'waitlist') ? { confirmed: wl.filter(e => e.status === 'confirmed').length, pending: wl.filter(e => e.status !== 'confirmed').length, days } : null,
        support: { open: d.support.filter(x => x.status === 'offen').length, working: d.support.filter(x => x.status === 'in Arbeit').length, total: d.support.length },
        mail: mailer.status(), maintenance: d.settings.maintenance.on, forms: d.settings.forms,
        latest: d.support.slice(-5).reverse().map(x => ({ id: x.id, number: x.number, topic: x.topic, status: x.status, createdAt: x.createdAt, subject: crypt.unseal(x.subject) })),
      });
    }

    /* Texte */
    if (p === '/api/admin/content') {
      if (!can(u, 'content')) return deny();
      if (method === 'GET') return json(res, 200, { content: db.data.content });
      if (method === 'PUT') {
        const b = await readBody(req);
        let val; try { val = S.cleanGroup(S.CONTENT_SCHEMA, b.group, b.value); } catch (e) { return json(res, 400, { error: e.message }); }
        db.tx(d => { d.content[b.group] = val; });
        db.log(u.username, 'texte.gespeichert', S.CONTENT_SCHEMA[b.group].label);
        return json(res, 200, { ok: true, value: val });
      }
    }
    if (p === '/api/admin/content/reset' && method === 'POST') {
      if (!can(u, 'content')) return deny();
      const b = await readBody(req);
      if (!S.DEFAULT_CONTENT[b.group]) return json(res, 400, { error: 'Unbekannter Bereich.' });
      db.tx(d => { d.content[b.group] = JSON.parse(JSON.stringify(S.DEFAULT_CONTENT[b.group])); });
      db.log(u.username, 'texte.zurückgesetzt', S.CONTENT_SCHEMA[b.group].label);
      return json(res, 200, { ok: true, value: db.data.content[b.group] });
    }

    /* Rechtstexte */
    if (p === '/api/admin/legal') {
      if (!can(u, 'legal')) return deny();
      if (method === 'GET') return json(res, 200, { legal: db.data.legal });
      if (method === 'PUT') {
        const b = await readBody(req);
        if (!R.LEGAL_TITLES[b.key]) return json(res, 400, { error: 'Unbekannte Seite.' });
        const text = S.clean(b.text, 60000);
        if (text.length < 20) return json(res, 400, { error: 'Der Text ist zu kurz.' });
        db.tx(d => { d.legal[b.key] = text; });
        db.log(u.username, 'recht.gespeichert', R.LEGAL_TITLES[b.key]);
        return json(res, 200, { ok: true });
      }
    }

    /* Einstellungen + Geheimnisse */
    if (p === '/api/admin/settings') {
      if (!can(u, 'settings')) return deny();
      if (method === 'GET') return json(res, 200, { settings: db.data.settings, mail: mailer.status() });
      if (method === 'PUT') {
        const b = await readBody(req);
        let val; try { val = S.cleanGroup(S.SETTINGS_SCHEMA, b.group, b.value); } catch (e) { return json(res, 400, { error: e.message }); }
        db.tx(d => { d.settings[b.group] = val; });
        if (b.group === 'links') statsCache = { at: 0, data: null };
        db.log(u.username, 'einstellungen.gespeichert', S.SETTINGS_SCHEMA[b.group].label);
        return json(res, 200, { ok: true, value: val, mail: mailer.status() });
      }
    }
    if (p === '/api/admin/secrets' && method === 'POST') {
      if (!can(u, 'settings')) return deny();
      const b = await readBody(req, 1e4);
      if (!['resendKey', 'emailjsPrivateKey'].includes(b.key)) return json(res, 400, { error: 'Unbekannter Schlüssel.' });
      const v = S.clean(b.value, 300);
      db.tx(d => { if (v) d.secrets[b.key] = crypt.seal(v); else delete d.secrets[b.key]; });
      db.log(u.username, v ? 'schlüssel.gesetzt' : 'schlüssel.gelöscht', b.key);
      return json(res, 200, { ok: true, mail: mailer.status() });
    }
    if (p === '/api/admin/mail/test' && method === 'POST') {
      if (!can(u, 'settings')) return deny();
      const b = await readBody(req, 1e4);
      let to; try { to = F.checkEmail(b.to); } catch (e) { return json(res, 400, { error: e.message }); }
      try { const r = await mailer.send({ to, ...M.testMail() }); if (!r.sent) return json(res, 400, { error: 'Der Versand ist noch nicht vollständig eingerichtet.' }); }
      catch (e) { return json(res, 502, { error: e.message }); }
      db.log(u.username, 'mail.test');
      return json(res, 200, { ok: true });
    }

    /* Warteliste */
    if (p === '/api/admin/waitlist' && method === 'GET') {
      if (!can(u, 'waitlist')) return deny();
      db.tx(d => F.cleanupWaitlist(d, now()));
      return json(res, 200, { entries: F.waitlistView(db, crypt) });
    }
    if (p === '/api/admin/waitlist.csv' && method === 'GET') {
      if (!can(u, 'waitlist')) return deny();
      const all = url.searchParams.get('alle') === '1';
      const rows = F.waitlistView(db, crypt).filter(r => all || r.status === 'confirmed');
      db.log(u.username, 'warteliste.export', `${rows.length} Einträge`);
      return send(res, 200, F.waitlistCsv(rows), 'text/csv; charset=utf-8', { 'Content-Disposition': `attachment; filename="ayvo-warteliste-${new Date().toISOString().slice(0, 10)}.csv"` });
    }
    if (p === '/api/admin/waitlist/resend' && method === 'POST') {
      if (!can(u, 'waitlist')) return deny();
      if (!mailer.status().active) return json(res, 400, { error: 'Bitte zuerst den Mail-Versand einrichten.' });
      const ids = db.data.waitlist.filter(e => e.status !== 'confirmed' && e.mailPending).map(e => e.id);
      let sent = 0, failed = 0;
      for (const id of ids) {
        const r = F.renewTokens(db, crypt, id, now());
        if (!r) continue;
        const base = siteUrl();
        const out = await trySend({ to: r.email, ...M.waitlistConfirmMail({ firstName: r.firstName, confirmUrl: `${base}/warteliste/bestaetigen?t=${r.confirmToken}`, unsubUrl: `${base}/warteliste/abmelden?t=${r.unsubToken}` }) });
        db.tx(() => { r.entry.mailPending = !out.sent; });
        out.sent ? sent++ : failed++;
      }
      db.log(u.username, 'warteliste.nachgeschickt', `${sent} gesendet, ${failed} fehlgeschlagen`);
      return json(res, 200, { ok: true, sent, failed });
    }
    let m;
    if ((m = p.match(/^\/api\/admin\/waitlist\/([\w-]+)$/)) && method === 'DELETE') {
      if (!can(u, 'waitlist')) return deny();
      const gone = db.tx(d => { const n = d.waitlist.length; d.waitlist = d.waitlist.filter(e => e.id !== m[1]); return n !== d.waitlist.length; });
      if (gone) db.log(u.username, 'warteliste.gelöscht');
      return json(res, gone ? 200 : 404, gone ? { ok: true } : { error: 'Eintrag nicht gefunden.' });
    }

    /* Support */
    if (p === '/api/admin/support' && method === 'GET') {
      if (!can(u, 'support')) return deny();
      return json(res, 200, { tickets: db.data.support.slice().reverse().map(t => F.ticketView(t, crypt)), mailActive: mailer.status().active });
    }
    if ((m = p.match(/^\/api\/admin\/support\/([\w-]+)(\/reply|\/note)?$/))) {
      if (!can(u, 'support')) return deny();
      const t = db.data.support.find(x => x.id === m[1]);
      if (!t) return json(res, 404, { error: 'Anfrage nicht gefunden.' });
      if (!m[2] && method === 'PATCH') {
        const b = await readBody(req, 1e4);
        if (!F.STATUSES.includes(b.status)) return json(res, 400, { error: 'Unbekannter Status.' });
        db.tx(() => { t.status = b.status; t.updatedAt = new Date().toISOString(); });
        db.log(u.username, 'support.status', `${t.number}: ${b.status}`);
        return json(res, 200, { ok: true, ticket: F.ticketView(t, crypt) });
      }
      if (!m[2] && method === 'DELETE') {
        if (!can(u, 'waitlist')) return deny(); // löschen nur Leitung
        db.tx(d => { d.support = d.support.filter(x => x.id !== t.id); });
        db.log(u.username, 'support.gelöscht', t.number);
        return json(res, 200, { ok: true });
      }
      if (m[2] === '/note' && method === 'POST') {
        const b = await readBody(req, 2e4); const text = S.clean(b.text, 2000);
        if (!text) return json(res, 400, { error: 'Notiz ist leer.' });
        db.tx(() => { t.notes.push({ at: new Date().toISOString(), by: u.username, text: crypt.seal(text) }); t.updatedAt = new Date().toISOString(); });
        return json(res, 200, { ok: true, ticket: F.ticketView(t, crypt) });
      }
      if (m[2] === '/reply' && method === 'POST') {
        const b = await readBody(req, 4e4); const text = S.clean(b.text, 8000);
        if (text.length < 2) return json(res, 400, { error: 'Antwort ist leer.' });
        const v = F.ticketView(t, crypt);
        try {
          const r = await mailer.send({ to: v.email, ...M.supportReplyMail({ name: v.name, number: v.number, subject: v.subject, reply: text, original: v.message }) });
          if (!r.sent) return json(res, 400, { error: 'Der Mail-Versand ist noch nicht eingerichtet. Antworte über "In Mail-Programm öffnen".' });
        } catch (e) { return json(res, 502, { error: 'Mail konnte nicht gesendet werden: ' + e.message }); }
        db.tx(() => { t.replies.push({ at: new Date().toISOString(), by: u.username, text: crypt.seal(text) }); if (t.status === 'offen') t.status = 'in Arbeit'; t.updatedAt = new Date().toISOString(); });
        db.log(u.username, 'support.antwort', t.number);
        return json(res, 200, { ok: true, ticket: F.ticketView(t, crypt) });
      }
    }

    /* Team-Zugänge */
    if (p === '/api/admin/users') {
      if (!can(u, 'users')) return deny();
      if (method === 'GET') return json(res, 200, { users: db.data.users.map(userView) });
      if (method === 'POST') {
        const b = await readBody(req, 1e4);
        const username = S.clean(b.username, 30).toLowerCase();
        if (!/^[a-z0-9._-]{3,30}$/.test(username)) return json(res, 400, { error: 'Benutzername: 3 bis 30 Zeichen, nur a-z, 0-9, Punkt, Strich.' });
        if (db.data.users.some(x => x.username.toLowerCase() === username)) return json(res, 400, { error: 'Den Benutzernamen gibt es schon.' });
        if (!['admin', 'redaktion'].includes(b.role)) return json(res, 400, { error: 'Bitte eine Rolle wählen.' });
        const pw = crypto.randomBytes(9).toString('base64url') + 'A7!';
        db.tx(d => d.users.push({ id: crypto.randomUUID(), username, role: b.role, passwordHash: A.hashPassword(pw), mustChangePassword: true, createdAt: new Date().toISOString() }));
        db.log(u.username, 'zugang.neu', `${username} (${ROLES[b.role]})`);
        return json(res, 200, { ok: true, startPassword: pw });
      }
    }
    if ((m = p.match(/^\/api\/admin\/users\/([\w-]+)(\/reset)?$/))) {
      if (!can(u, 'users')) return deny();
      const x = db.data.users.find(y => y.id === m[1]);
      if (!x) return json(res, 404, { error: 'Zugang nicht gefunden.' });
      if (x.role === 'owner') return json(res, 400, { error: 'Den Inhaber-Zugang kann man hier nicht ändern.' });
      if (m[2] && method === 'POST') {
        const pw = crypto.randomBytes(9).toString('base64url') + 'A7!';
        db.tx(() => { x.passwordHash = A.hashPassword(pw); x.mustChangePassword = true; });
        A.destroyAllSessions(db, x.id);
        db.log(u.username, 'zugang.passwort-neu', x.username);
        return json(res, 200, { ok: true, startPassword: pw });
      }
      if (!m[2] && method === 'DELETE') {
        db.tx(d => { d.users = d.users.filter(y => y.id !== x.id); });
        A.destroyAllSessions(db, x.id);
        db.log(u.username, 'zugang.gelöscht', x.username);
        return json(res, 200, { ok: true });
      }
    }

    /* Protokoll + Sicherung */
    if (p === '/api/admin/audit' && method === 'GET') { if (!can(u, 'audit')) return deny(); return json(res, 200, { audit: db.data.audit.slice(-300).reverse() }); }
    if (p === '/api/admin/backup' && method === 'GET') {
      if (!can(u, 'backup')) return deny();
      const { sessions, ...rest } = db.data;
      db.log(u.username, 'sicherung.download');
      return send(res, 200, JSON.stringify({ ayvoWebsiteBackup: 1, at: new Date().toISOString(), data: rest }, null, 1), 'application/json; charset=utf-8', { 'Content-Disposition': `attachment; filename="ayvo-website-sicherung-${new Date().toISOString().slice(0, 10)}.json"` });
    }
    if (p === '/api/admin/restore' && method === 'POST') {
      if (!can(u, 'backup')) return deny();
      const b = await readBody(req, 2e7);
      if (!b || b.ayvoWebsiteBackup !== 1 || !b.data || !Array.isArray(b.data.users) || !b.data.users.some(x => x.role === 'owner')) return json(res, 400, { error: 'Das ist keine gültige Sicherung der Ayvo-Website.' });
      db.replace({ ...b.data, sessions: db.data.sessions });
      db.log(u.username, 'sicherung.eingespielt', b.at || '');
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: 'Unbekannte Anfrage.' });
  }

  /* ---------- Hauptweiche ---------- */
  async function handle(req, res) {
    let url;
    try { url = new URL(req.url, 'http://x'); } catch { return send(res, 400, 'Bad request', 'text/plain'); }
    const p = url.pathname.replace(/\/+$/, '') || '/';
    try {
      if (p.startsWith('/api/admin/')) return await adminApi(req, res, p, url);

      if (p === '/admin/zentrale' && req.method === 'POST') return await panelTicket(req, res);

      // Wartungsmodus: nur angemeldete Admins sehen die Seite
      const maint = db.data.settings.maintenance.on && !auth(req);
      const isAsset = /^\/(assets\/|site\.css|site\.js|theme\.js|admin)/.test(p);
      if (maint && !isAsset) {
        if (p.startsWith('/api/')) return json(res, 503, { ok: false, message: 'Die Website wird gerade gewartet.' });
        return send(res, 503, R.pageMaintenance(ctx(p)), undefined, { 'Retry-After': '600' });
      }

      if (req.method === 'POST' && (p === '/api/warteliste' || p === '/api/support')) {
        const isForm = String(req.headers['content-type'] || '').includes('application/x-www-form-urlencoded');
        const body = await readBody(req, 3e4);
        return p === '/api/warteliste' ? await postWaitlist(req, res, body, isForm) : await postSupport(req, res, body, isForm);
      }
      if (p === '/api/community/stats') return await communityStats(res);
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Methode nicht erlaubt', 'text/plain; charset=utf-8');

      if (p === '/') return send(res, 200, R.pageHome(ctx('/')));
      if (p === '/warteliste') return send(res, 200, R.pageWaitlist(ctx(p)));
      if (p === '/support') return send(res, 200, R.pageSupport(ctx(p)));
      if (R.LEGAL_TITLES[p.slice(1)]) return send(res, 200, R.pageLegal(ctx(p), p.slice(1)));
      if (p === '/warteliste/bestaetigen') {
        const e = F.confirmWaitlist(db, url.searchParams.get('t'), now());
        return send(res, e ? 200 : 404, R.pageMessage(ctx(p), e
          ? { title: 'Du bist dabei.', text: db.data.content.waitlist.confirmed, stickerName: 'check' }
          : { title: 'Link ungültig.', text: 'Der Link ist abgelaufen oder wurde schon benutzt. Trag dich einfach noch mal ein.', stickerName: 'clock', status: 'err', button: ['/warteliste', 'Zur Warteliste'] }));
      }
      if (p === '/warteliste/abmelden') {
        const ok = F.unsubscribeWaitlist(db, url.searchParams.get('t'));
        if (ok) db.log('system', 'warteliste.abgemeldet');
        return send(res, 200, R.pageMessage(ctx(p), { title: ok ? 'Abgemeldet.' : 'Schon erledigt.', text: ok ? 'Deine Adresse ist gelöscht. Du bekommst keine Mails mehr von uns.' : 'Zu diesem Link gibt es keinen Eintrag (mehr). Du bekommst keine Mails von uns.', stickerName: 'mail' }));
      }
      const L = db.data.settings.links || {};
      if (TEAM_PATHS.includes(p)) {
        if (p === '/community' && L.discordUrl && !L.discordUrl.startsWith('/')) return redirect(res, L.discordUrl);
        if (L.teamUrl) return redirect(res, L.teamUrl.replace(/\/$/, '') + p);
        return redirect(res, '/#team');
      }
      if (p === '/shop') return redirect(res, L.shopUrl || '/');
      if (p === '/admin') return serveStatic(req, res, 'admin.html') || send(res, 404, 'Fehlt');
      if (p === '/robots.txt') return send(res, 200, `User-agent: *\nDisallow: /admin\nDisallow: /api/\n${L.siteUrl ? `Sitemap: ${L.siteUrl.replace(/\/$/, '')}/sitemap.xml\n` : ''}`, 'text/plain; charset=utf-8');
      if (p === '/sitemap.xml') {
        const base = siteUrl();
        return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/warteliste', '/support', '/impressum', '/datenschutz', '/agb'].map(x => `<url><loc>${base}${x}</loc></url>`).join('')}</urlset>`, 'application/xml; charset=utf-8');
      }
      if (p === '/healthz') return json(res, 200, { ok: true });
      if (/^\/(assets\/[\w.-]+|site\.css|site\.js|theme\.js|admin\.css|admin\.js)$/.test(p) && serveStatic(req, res, p.slice(1))) return;
      return send(res, 404, R.pageMessage(ctx(p), { title: 'Seite nicht gefunden.', text: 'Diese Adresse gibt es bei Ayvo nicht. Vielleicht hilft dir die Startseite weiter.', stickerName: 'home', status: 'err' }));
    } catch (e) {
      if (e.code === 413 || e.code === 400) return json(res, e.code, { error: e.message });
      console.error('  Fehler:', e);
      if (!res.headersSent) return json(res, 500, { error: 'Da ist etwas schiefgegangen. Bitte versuch es noch mal.' });
    }
  }

  return { handle, mailer };
}

module.exports = { createApp, ROLES, CAN };
