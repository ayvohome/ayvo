'use strict';
/* =====================================================================
   Ayvo-Website – Start
   Start:  node server.js   (oder Doppelklick auf start.bat / start.command)
   Braucht Node.js 20 oder neuer. Keine Zusatzpakete.
   ===================================================================== */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createDb } = require('./src/db');
const { createApp } = require('./src/app');
const { loadKey, createCrypt } = require('./src/crypt');
const { ensureInitialUser } = require('./src/auth');

// Einfache .env-Unterstützung (KEY=WERT pro Zeile)
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const PORT = Number(process.env.PORT) || 3000;
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const DATA_DIR = path.resolve(__dirname, process.env.DATA_DIR || './data');

const db = createDb(DATA_DIR);
if (db.fresh) console.log('  ✓ Neue Datenbank angelegt:', db.file);
const crypt = createCrypt(loadKey(DATA_DIR));

// Erster Admin-Zugang: Passwort aus .env oder als Hash aus admin-start.json
let startHash = '', startMustChange = true;
try { const st = JSON.parse(fs.readFileSync(path.join(__dirname, 'admin-start.json'), 'utf8')); startHash = st.passwordHash || ''; startMustChange = st.mustChange !== false; } catch { }
const setup = ensureInitialUser(db, process.env.INITIAL_ADMIN_PASSWORD, console.log, startHash, { mustChange: startMustChange });
if (setup.created && process.env.INITIAL_ADMIN_PASSWORD && fs.existsSync(envFile)) {
  const txt = fs.readFileSync(envFile, 'utf8');
  const cleaned = txt.replace(/^(\s*INITIAL_ADMIN_PASSWORD\s*=).*$/m, '$1');
  if (cleaned !== txt) { fs.writeFileSync(envFile, cleaned); console.log('  ✓ Start-Passwort aus .env entfernt (nur noch als Hash gespeichert).'); }
}
// Die Website-Adresse für Links in Mails einmalig aus BASE_URL übernehmen
if (!db.data.settings.links.siteUrl && process.env.BASE_URL) db.tx(d => { d.settings.links.siteUrl = BASE_URL; });

// Öffentlicher Schlüssel vom zentralen Panel (kein Geheimnis). Leer = Panel darf nichts.
let panelKey = '';
try { panelKey = JSON.parse(fs.readFileSync(path.join(__dirname, 'panel-schluessel.json'), 'utf8')).oeffentlich || ''; } catch { }
const app = createApp({ db, crypt, env: process.env, baseUrl: BASE_URL, panelKey });
const server = http.createServer((req, res) => app.handle(req, res));
server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.log(`\n  ⚠  Port ${PORT} ist schon belegt. Läuft die Website schon in einem anderen Fenster?\n     Dann einfach http://localhost:${PORT} öffnen. Sonst in .env einen anderen PORT eintragen.\n`);
  else console.log('\n  ⚠  Server-Fehler:', e.message);
  process.exitCode = 1;
});
server.listen(PORT, () => {
  console.log(`\n  Ayvo-Website läuft:  ${BASE_URL}\n  Admin-Menü:          ${BASE_URL}/admin\n  Dieses Fenster OFFEN lassen. Beenden mit Strg+C\n`);
});
