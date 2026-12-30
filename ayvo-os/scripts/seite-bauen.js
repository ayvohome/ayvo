/* Baut den Ordner aus/: Download-Seite, Handy-Steuerung (/fern), Vorschau (/probe) und den Installer.
   Aufruf: node scripts/seite-bauen.js pfad/zum/Installer.exe */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const W = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), A = path.join(W, 'aus'), v = JSON.parse(fs.readFileSync(path.join(W, 'package.json'))).version, exe = process.argv[2], datei = `Ayvo-OS-${v}-Setup.exe`;
fs.rmSync(A, { recursive: true, force: true }); fs.cpSync(path.join(W, 'web'), A, { recursive: true }); fs.cpSync(path.join(W, 'kern'), path.join(A, 'kern'), { recursive: true }); for (const n of ['fern', 'probe']) fs.copyFileSync(path.join(W, 'web/index.html'), path.join(A, n + '.html')); fs.copyFileSync(path.join(W, 'LIZENZEN.md'), path.join(A, 'lizenzen.txt'));
let groesse = '…', summe = 'folgt'; if (exe) { fs.mkdirSync(path.join(A, 'laden')); fs.copyFileSync(exe, path.join(A, 'laden', datei)); groesse = Math.round(fs.statSync(exe).size / 1e6); const h = crypto.createHash('sha256'); for await (const s of fs.createReadStream(exe)) h.update(s); summe = h.digest('hex'); }
const setze = t => t.replaceAll('__VERSION__', v).replaceAll('__DATEI__', datei).replaceAll('__GROESSE__', groesse).replaceAll('__SUMME__', summe);
fs.mkdirSync(path.join(A, 'seite')); for (const f of fs.readdirSync(path.join(W, 'seite'))) if (/\.(css|jpg)$/.test(f) || f === 'seite.js') fs.copyFileSync(path.join(W, 'seite', f), path.join(A, 'seite', f)); for (const f of ['index.html', 'datenschutz.html', 'wache.js']) fs.writeFileSync(path.join(A, f), setze(fs.readFileSync(path.join(W, 'seite', f), 'utf8')));
console.log('[seite]', datei, groesse, 'MB', summe);
