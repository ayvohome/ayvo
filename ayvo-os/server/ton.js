/* Radiostrom durchreichen: trennt den Ton von den Titeln, die der Sender mitschickt (ICY).
   Es läuft immer nur der Sender, den die Zentrale gerade ausgewählt hat. Fremde Adressen nimmt diese Stelle nicht an. */
import { Transform } from 'node:stream'; import { oeffne } from './netz.js';
export class OhneTitel extends Transform {
  constructor(alle, melde) { super(); Object.assign(this, { alle, melde, rest: alle, meta: null, will: 0 }); }
  _transform(b, _, fertig) {
    if (!this.alle) { this.push(b); return fertig(); } let i = 0; while (i < b.length) {
      if (this.rest > 0) { const n = Math.min(this.rest, b.length - i); this.push(b.subarray(i, i + n)); i += n; this.rest -= n; } else if (this.meta === null) { this.will = b[i++] * 16; this.meta = Buffer.alloc(0); if (!this.will) { this.meta = null; this.rest = this.alle; } }
      else { const n = Math.min(this.will - this.meta.length, b.length - i); this.meta = Buffer.concat([this.meta, b.subarray(i, i + n)]); i += n; if (this.meta.length === this.will) { this.titel(this.meta); this.meta = null; this.rest = this.alle; } }
    } fertig();
  }
  titel(m) { let t = m.toString('utf8'); if (t.includes('\ufffd')) t = m.toString('latin1'); const x = t.match(/StreamTitle='([\s\S]*?)';(?:\s*Stream|\s*\w+=|\0|$)/)?.[1]; if (x !== undefined) this.melde(x.trim()); }
}
async function strom(url, signal, tiefe = 0) {
  const a = await oeffne(url, { kopf: { 'icy-metadata': '1' }, warte: 12000, signal }), art = String(a.headers['content-type'] || '').toLowerCase(); if (a.statusCode !== 200) { a.destroy(); throw new Error('Sender antwortet mit ' + a.statusCode); }
  if (/mpegurl|scpls|x-pn-realaudio/.test(art) || (/\.(m3u|pls)(\?|$)/i.test(a.url) && !/^audio\/(mpeg|aac|ogg)/.test(art))) { let t = ''; for await (const s of a) { t += s; if (t.length > 60000) break; } if (tiefe > 2 || /#EXT-X-/.test(t)) throw new Error('Dieses Format kann Ayvo noch nicht'); const u = t.match(/https?:\/\/[^\s"'<>]+/)?.[0]; if (!u) throw new Error('Leere Senderliste'); return strom(u, signal, tiefe + 1); } return a;
}
export async function radio(zentrale, req, res) {
  const q = zentrale.z.radio.quelle; if (!q || q.art !== 'radio') { res.writeHead(404); return res.end(); } const c = new AbortController(); res.on('close', () => c.abort()); let a;
  try { a = await strom(q.url, c.signal); } catch (e) { if (!res.headersSent && !c.signal.aborted) { res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Sender nicht erreichbar'); } return; }
  const art = String(a.headers['content-type'] || 'audio/mpeg').split(';')[0].toLowerCase(); let erster = true; const ab = Date.now(), f = new OhneTitel(Math.min(1e6, Math.max(0, parseInt(a.headers['icy-metaint'], 10) || 0)), t => { if (zentrale.z.radio.quelle === q) { zentrale.titel(t, !erster || !!t && Date.now() - ab > 12000); if (t) erster = false; } });
  res.writeHead(200, { 'content-type': /^(audio\/[\w.+-]+|application\/ogg)$/.test(art) ? art.replace('audio/aacp', 'audio/aac') : 'audio/mpeg', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); a.on('error', () => res.end()); f.on('error', () => res.end()); a.pipe(f).pipe(res);
}
