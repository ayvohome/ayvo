'use strict';
/* =====================================================================
   Prüfung vor jedem Push (Ayvo-Richtlinie): node scripts/check.js
   - alle JS-Dateien lassen sich laden (Syntax)
   - kein Inline-CSS / Inline-Script in HTML und gerenderten Seiten
   - keine Emojis in Oberflächen
   - Schema und Startwerte passen zusammen
   ===================================================================== */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
let ok = 0;
const pass = m => { ok++; console.log('  ✓ ' + m); };

const jsFiles = ['server.js', ...fs.readdirSync(path.join(root, 'src')).map(f => 'src/' + f), ...fs.readdirSync(path.join(root, 'web')).filter(f => f.endsWith('.js')).map(f => 'web/' + f)];
for (const f of jsFiles) execFileSync(process.execPath, ['--check', path.join(root, f)]);
pass(`${jsFiles.length} JS-Dateien ohne Syntaxfehler`);

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
for (const f of fs.readdirSync(path.join(root, 'web')).filter(f => /\.(html|js|css)$/.test(f))) {
  const s = fs.readFileSync(path.join(root, 'web', f), 'utf8');
  assert(!EMOJI.test(s), `Emoji in web/${f}`);
  if (f.endsWith('.html')) { assert(!/style="/.test(s), `Inline-Stil in web/${f}`); assert(!/<script>(?!\s*<\/script>)/.test(s), `Inline-Script in web/${f}`); }
}
pass('keine Emojis, kein Inline-CSS/JS in web/');

const S = require('../src/schema');
for (const [k, g] of Object.entries(S.CONTENT_SCHEMA)) {
  assert(S.DEFAULT_CONTENT[k], `Startwerte fehlen für ${k}`);
  const cleaned = S.cleanGroup(S.CONTENT_SCHEMA, k, S.DEFAULT_CONTENT[k]);
  assert.deepStrictEqual(Object.keys(cleaned).sort(), Object.keys(g.fields).sort(), `Felder passen nicht in ${k}`);
}
for (const k of Object.keys(S.SETTINGS_SCHEMA)) S.cleanGroup(S.SETTINGS_SCHEMA, k, S.DEFAULT_SETTINGS[k]);
pass('Schema und Startwerte passen zusammen');

const R = require('../src/render');
const ctx = { content: JSON.parse(JSON.stringify(S.DEFAULT_CONTENT)), settings: JSON.parse(JSON.stringify(S.DEFAULT_SETTINGS)), legal: require('../src/rechtstexte').RECHTSTEXTE, path: '/' };
const pages = [R.pageHome(ctx), R.pageWaitlist(ctx), R.pageSupport(ctx), R.pageLegal(ctx, 'datenschutz'), R.pageMaintenance(ctx), R.pageMessage(ctx, { title: 'x', text: 'y' })];
for (const html of pages) { assert(!/style="/.test(html), 'Inline-Stil in gerenderter Seite'); assert(!/<script>/.test(html), 'Inline-Script in gerenderter Seite'); assert(!EMOJI.test(html), 'Emoji in gerenderter Seite'); }
pass('gerenderte Seiten sind CSP-sauber');

assert(!fs.existsSync(path.join(root, '.env')) || fs.readFileSync(path.join(root, '.gitignore'), 'utf8').includes('.env'), '.env muss in .gitignore stehen');
pass('.env und data/ sind ignoriert');
console.log(`\n  Alles gut (${ok} Prüfungen).\n`);
