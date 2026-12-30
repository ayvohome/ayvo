/* Prüft die Regeln der Ayvo-Dev-Richtlinie: Syntax, keine Emojis, kein Skript im HTML, keine Geheimnisse, keine leeren Dateien. */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const W = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), fehler = []; let n = 0;
const lauf = o => fs.readdirSync(path.join(W, o), { withFileTypes: true }).flatMap(e => ['node_modules', 'sprache', 'aus', 'fertig', '.git', '.werk'].includes(e.name) ? [] : e.isDirectory() ? lauf(path.join(o, e.name)) : [path.join(o, e.name)]);
for (const f of lauf('.')) {
  if (!/\.(js|css|html|json|md|nsi|webmanifest)$/.test(f) || f.endsWith('welt.json')) continue; const t = fs.readFileSync(path.join(W, f), 'utf8'); n++; if (!t.trim()) fehler.push(f + ': leer');
  if (f.endsWith('.js')) try { execFileSync(process.execPath, ['--check', path.join(W, f)], { stdio: 'pipe' }); } catch (e) { fehler.push(f + ': ' + String(e.stderr).split('\n').slice(0, 4).join(' ')); }
  if (/\p{Extended_Pictographic}/u.test(t.replace(/[©®™↔]/g, ''))) fehler.push(f + ': Emoji'); if (f.endsWith('.html') && (/<script(?![^>]*\bsrc=)/.test(t) || /<style|\son\w+=|\sstyle=/.test(t))) fehler.push(f + ': Skript oder Stil direkt im HTML');
  if (!f.startsWith('test') && /(sk-[A-Za-z0-9]{20}|ayvo_sk_[A-Za-z0-9]{12}|BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{20}|AKIA[A-Z0-9]{16})/.test(t)) fehler.push(f + ': sieht nach einem Schlüssel aus'); if (f.endsWith('.js') && !f.startsWith('scripts') && /\beval\(|new Function\(/.test(t)) fehler.push(f + ': eval');
}
if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); } console.log('In Ordnung:', n, 'Dateien geprüft.');
