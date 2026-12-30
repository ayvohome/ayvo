/* Startet den Sprachdienst und hält ihn am Laufen. Fehlt das Sprachpaket, geht alles andere trotzdem. */
import { fork } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export class Sprache {
  constructor(ort, bei) { this.ort = ort; this.bei = bei; this.warten = new Map(); this.nr = 0; this.fehlversuche = 0; this.cache = new Map(); this.da = fs.existsSync(path.join(ort, 'hoeren', 'encoder.onnx')); if (this.da) this.start(); }
  start() {
    const p = this.p = fork(fileURLToPath(new URL('./sprachdienst.js', import.meta.url)), [this.ort], { serialization: 'advanced', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }), ab = Date.now(); p.on('error', () => {});
    p.on('message', m => { if (m.t === 'bereit') { if (this.worte_) this.worte(this.worte_, true); return; } if (m.id) { const w = this.warten.get(m.id); this.warten.delete(m.id); if (w) m.t === 'ton' ? w.ok(Buffer.from(m.b)) : w.nein(new Error(m.text)); return; } if (m.t !== 'fehler') this.bei(m); else console.error('[sprache]', m.text); });
    p.on('exit', () => { this.warten.forEach(w => w.nein(new Error('Sprache startet neu'))); this.warten.clear(); if (this.zu) return; if (Date.now() - ab > 60000) this.fehlversuche = 0; if (++this.fehlversuche > 3) { this.da = false; return this.bei({ t: 'kaputt' }); } setTimeout(() => this.start(), 1500 * this.fehlversuche); });
  }
  sende(m) { if (this.p?.connected) this.p.send(m); }
  worte(l, sicher) { const n = [...new Set(l.map(x => x.replace(/[^\p{L} ]/gu, ' ').replace(/\s+/g, ' ').trim()).filter(x => x.length > 2))].slice(0, 90); if (!sicher && JSON.stringify(n) === JSON.stringify(this.worte_)) return; this.worte_ = n; this.sende({ t: 'worte', l: n }); }
  ton(b, jetzt) { this.sende({ t: 'ton', b, jetzt }); } halt() { this.sende({ t: 'halt' }); }
  async sprich(text, stimme = 0) { text = text.replace(/\bAyvos?\b/g, 'Eiwo').replace(/\s+/g, ' ').slice(0, 700); const k = stimme + text; if (this.cache.has(k)) return this.cache.get(k); if (!this.p?.connected) throw new Error('Sprache nicht da'); if (this.warten.size > 6) throw new Error('Zu viel auf einmal'); const id = ++this.nr, b = await new Promise((ok, nein) => { this.warten.set(id, { ok, nein }); this.sende({ t: 'sprich', id, text, stimme }); }); this.cache.set(k, b); if (this.cache.size > 30) this.cache.delete(this.cache.keys().next().value); return b; }
  stopp() { this.zu = true; this.p?.kill(); }
}
