'use strict';
/* =====================================================================
   Datenbank: eine JSON-Datei (data/db.json), keine Zusatzpakete.
   Schreibt atomar (erst Temp-Datei, dann umbenennen), damit die Datei
   bei einem Absturz nicht kaputtgeht. Fehlende Felder werden nach
   Updates automatisch aus den Startwerten ergänzt.
   ===================================================================== */
const fs = require('fs');
const path = require('path');
const { DEFAULT_CONTENT, DEFAULT_SETTINGS, fillDefaults } = require('./schema');
const { RECHTSTEXTE } = require('./rechtstexte');

function emptyDb() {
  return {
    version: 1,
    content: JSON.parse(JSON.stringify(DEFAULT_CONTENT)),
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    legal: { ...RECHTSTEXTE },
    secrets: {},            // verschlüsselt: Resend-Key, EmailJS Private Key
    users: [], sessions: [], audit: [],
    waitlist: [], support: [],
    counters: { support: 0 },
  };
}

function createDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const file = path.join(dataDir, 'db.json');
  let fresh = false;
  let data;
  if (fs.existsSync(file)) data = JSON.parse(fs.readFileSync(file, 'utf8'));
  else { data = emptyDb(); fresh = true; }
  fillDefaults(data, emptyDb());

  function persist() {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 1), { mode: 0o600 });
    fs.renameSync(tmp, file);
  }
  persist();

  return {
    get data() { return data; },
    file, dir: dataDir, fresh,
    /* Änderung + Speichern in einem Schritt */
    tx(fn) { const r = fn(data); if (data.audit.length > 2000) data.audit = data.audit.slice(-2000); persist(); return r; },
    /* Komplett ersetzen (Backup einspielen) */
    replace(next) { data = fillDefaults(next, emptyDb()); persist(); },
    log(user, action, detail = '') { this.tx(d => d.audit.push({ at: new Date().toISOString(), user, action, detail: String(detail).slice(0, 300) })); },
  };
}

module.exports = { createDb, emptyDb };
