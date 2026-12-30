/* Holt die beiden Sprachmodelle (hören und sprechen) und prüft sie. Aufruf: node scripts/sprache-holen.js */
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import crypto from 'node:crypto'; import { Readable } from 'node:stream'; import { pipeline } from 'node:stream/promises'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const W = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), G = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/';
const M = [['hoeren', 'asr-models/sherpa-onnx-streaming-zipformer-de-kroko-2025-08-06', '9e27b783c20e67b0d0f13a258c1861fce199917c969d9176a438bee38df64962', 'bpe.vocab'], ['sprechen', 'tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11', '82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427', 'LIZENZ-Supertonic-OpenRAIL-M.txt']];
export async function hole(url, ziel, sha) { const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); const h = crypto.createHash('sha256'); await pipeline(Readable.fromWeb(r.body), async function* (s) { for await (const x of s) { h.update(x); yield x; } }, fs.createWriteStream(ziel)); if (h.digest('hex') !== sha) { fs.rmSync(ziel); throw new Error('Prüfsumme stimmt nicht: ' + url); } }
export async function sprache(ordner = path.join(W, 'sprache')) {
  await Promise.all(M.map(async ([n, u, sha, extra]) => {
    const ziel = path.join(ordner, n); if (fs.existsSync(path.join(ziel, extra))) return; const t = fs.mkdtempSync(path.join(os.tmpdir(), 'ayvo-')), a = path.join(t, 'm.tar.bz2'); await hole(G + u + '.tar.bz2', a, sha); fs.mkdirSync(ziel, { recursive: true });
    execFileSync('tar', ['xjf', a, '-C', ziel, '--strip-components', '1', '--exclude', '*/test_wavs*', '--exclude', '*/README.md']); fs.copyFileSync(path.join(W, 'bau', extra), path.join(ziel, extra)); fs.rmSync(t, { recursive: true }); console.log('[sprache]', n, 'da');
  }));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await sprache();
