/* Handy von überall. Display und Handy treffen sich bei einem Vermittler im Internet (MQTT).
   Der Vermittler sieht nur verschlüsselte Pakete: AES-256-GCM, der Schlüssel kommt per QR-Code aufs Handy
   und steht nie in einer Anfrage an einen Server. Mehrere Vermittler laufen parallel, fällt einer aus, geht es weiter. */
import { neueId, kurz } from './hilfe.js';
export const VERMITTLER = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const S = new TextEncoder(), L = new TextDecoder(), sub = crypto.subtle;
export const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), unhex = t => Uint8Array.from(t.match(/../g), x => parseInt(x, 16));
export const zufall = n => crypto.getRandomValues(new Uint8Array(n));
export const kennung = async geheim => hex(new Uint8Array(await sub.digest('SHA-256', new Uint8Array([...S.encode('ayvo-koppeln'), ...geheim]))).slice(0, 16));
const schluessel = b => sub.importKey('raw', b, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function strom(daten, art) { const s = new Blob([daten]).stream().pipeThrough(art); return new Uint8Array(await new Response(s).arrayBuffer()); }
/* Paket: Version, wer (16), Zufall (12), Rest verschlüsselt. Richtung und Raum sind mit gesichert, Vertauschen fällt auf. */
export async function packe(k, wer, zusatz, o) {
  let d = S.encode(JSON.stringify(o)); const zip = d.length > 1500; if (zip) d = await strom(d, new CompressionStream('deflate-raw')); const iv = zufall(12), c = new Uint8Array(await sub.encrypt({ name: 'AES-GCM', iv, additionalData: S.encode(zusatz + zip) }, k, d)), r = new Uint8Array(29 + c.length); r[0] = zip ? 2 : 1; r.set(unhex(wer), 1); r.set(iv, 17); r.set(c, 29); return r;
}
export async function oeffne(k, zusatz, p) { const zip = p[0] === 2, d = new Uint8Array(await sub.decrypt({ name: 'AES-GCM', iv: p.slice(17, 29), additionalData: S.encode(zusatz + zip) }, k, p.slice(29))); return JSON.parse(L.decode(zip ? await strom(d, new DecompressionStream('deflate-raw')) : d)); }
export const werIst = p => p.length > 45 && p.length < 4e5 && (p[0] === 1 || p[0] === 2) ? hex(p.slice(1, 17)) : null;

/* Kleiner MQTT-Client, nur was wir brauchen: verbinden, abonnieren, senden. */
export class Leitung {
  constructor(url, themen, bei, wenn, WS = globalThis.WebSocket) { Object.assign(this, { url, themen, bei, wenn, WS, versuch: 0 }); this.auf(); }
  auf() {
    if (this.zu) return; let ws; try { ws = this.ws = new this.WS(this.url, 'mqtt'); } catch { return this.nochmal(); } ws.binaryType = 'arraybuffer'; let puffer = new Uint8Array(0);
    ws.onopen = () => { const id = S.encode('ayvo' + neueId().slice(0, 14)); this.roh(0x10, [0, 4, ...S.encode('MQTT'), 4, 2, 0, 50, 0, id.length, ...id]); };
    ws.onmessage = e => { const n = new Uint8Array(e.data), b = new Uint8Array(puffer.length + n.length); b.set(puffer); b.set(n, puffer.length); puffer = b; if (puffer.length > 1e6) return ws.close(); for (;;) { let l = 0, i = 1, m = 1, x; do { if (i >= puffer.length) return; x = puffer[i++]; l += (x & 127) * m; m *= 128; } while (x & 128 && i < 5); if (puffer.length < i + l) return; this.paket(puffer[0], puffer.slice(i, i + l)); puffer = puffer.slice(i + l); } };
    ws.onclose = ws.onerror = () => { if (this.ws !== ws) return; this.ws = null; clearInterval(this.puls); if (this.da) { this.da = false; this.wenn?.(); } this.nochmal(); }; clearTimeout(this.frist); this.frist = setTimeout(() => { if (!this.da) try { ws.close(); } catch {} }, 12000);
  }
  nochmal() { if (this.zu) return; clearTimeout(this.uhr); this.uhr = setTimeout(() => this.auf(), Math.min(60000, 1500 * 2 ** this.versuch++) * (.7 + Math.random() * .6)); }
  roh(kopf, d) { const l = []; let n = d.length; do { let x = n % 128; n = Math.floor(n / 128); if (n) x |= 128; l.push(x); } while (n); const p = new Uint8Array(1 + l.length + d.length); p[0] = kopf; p.set(l, 1); p.set(d, 1 + l.length); if (this.ws?.readyState === 1) this.ws.send(p); }
  paket(k, d) {
    const art = k >> 4; if (art === 2) { if (d[1]) return this.ws.close(); this.versuch = 0; const l = [0, 1]; for (const t of this.themen) { const b = S.encode(t); l.push(b.length >> 8, b.length & 255, ...b, 0); } this.roh(0x82, l); this.puls = setInterval(() => this.roh(0xc0, []), 35000); } else if (art === 9) { this.da = true; this.wenn?.(); } else if (art === 3) { const n = d[0] << 8 | d[1]; this.bei(L.decode(d.slice(2, 2 + n)), d.slice(2 + n + (k & 6 ? 2 : 0))); }
  }
  sende(t, p) { if (!this.da) return false; const b = S.encode(t), d = new Uint8Array(2 + b.length + p.length); d[0] = b.length >> 8; d[1] = b.length & 255; d.set(b, 2); d.set(p, 2 + b.length); this.roh(0x30, d); return true; }
  stopp() { this.zu = true; clearTimeout(this.uhr); clearTimeout(this.frist); clearInterval(this.puls); try { this.ws?.close(); } catch {} }
}
class Einmal { constructor() { this.m = new Set(); } neu(p) { const k = hex(p.slice(17, 29)); if (this.m.has(k)) return false; this.m.add(k); if (this.m.size > 3000) this.m.delete(this.m.values().next().value); return true; } }
const thema = (raum, wer) => `ayvo-os/3/${raum}/${wer || 'z'}`;

/* Seite des Displays */
export class FernDisplay {
  constructor(zentrale, { webseite, vermittler = VERMITTLER, WS } = {}) { Object.assign(this, { k: zentrale, webseite, vermittler, WS }); this.sitzung = new Map(); this.schl = new Map(); this.einmal = new Einmal(); zentrale.fern = this; this.weg = zentrale.bei((neu, e) => this.neues(neu, e)); if (zentrale.z.handys.length) this.start(); }
  start() { if (this.l) return; const g = this.k.geheim; g.raum ||= hex(zufall(16)); this.l = this.vermittler.map(u => new Leitung(u, [thema(g.raum)], (t, p) => this.paket(p).catch(() => {}), () => this.k.ereignis({ art: 'fern', da: this.da }), this.WS)); }
  get da() { return !!this.l?.some(x => x.da); }
  stopp() { this.l?.forEach(x => x.stopp()); this.l = null; this.sitzung.clear(); this.schl.clear(); this.code_ = null; }
  async code() { this.start(); const geheim = zufall(32), bis = this.k.jetzt + 5 * 6e4; this.code_ = { geheim, wer: await kennung(geheim), k: await schluessel(geheim), bis, offen: true }; return { link: `${this.webseite}#k=${this.k.geheim.raum}.${b64(geheim)}`, bis, da: this.da }; }
  async sende(wer, k, o) { const p = await packe(k, wer, 'ab|' + this.k.geheim.raum + '|', o); this.l?.forEach(x => x.sende(thema(this.k.geheim.raum, wer), p)); }
  async paket(p) {
    const wer = werIst(p); if (!wer) return; const c = this.code_, zu = 'zu|' + this.k.geheim.raum + '|';
    if (c && wer === c.wer) {
      if (this.k.jetzt > c.bis || !this.einmal.neu(p)) return; const m = await oeffne(c.k, zu, p); if (m.t !== 'koppeln' || typeof m.z !== 'string') return; if (!c.offen) { if (c.antwort?.z === m.z) await this.sende(wer, c.k, c.antwort); return; }
      c.offen = false; if (this.k.z.handys.length >= 12) return this.sende(wer, c.k, { t: 'nein', z: m.z, text: 'Es sind schon 12 Handys verbunden. Entferne zuerst eins am Display.' });
      const id = hex(zufall(16)), s = zufall(32), name = kurz(m.name, 30) || 'Handy'; this.k.geheim.handys[id] = b64(s); this.k.z.handys.push({ id, name, recht: 'voll', seit: this.k.jetzt, zuletzt: this.k.jetzt }); this.k.melde('handy', 'Neues Handy verbunden', `${name} kann jetzt dein Zuhause steuern. Warst du das nicht? Dann entferne es in der App Handy.`); this.k.merke('handys'); await this.k.sichern(); c.antwort = { t: 'gekoppelt', z: m.z, id, s: b64(s), name: this.k.z.einst.name }; await this.sende(wer, c.k, c.antwort); this.k.ereignis({ art: 'gekoppelt', name }); return;
    }
    const h = this.k.z.handys.find(x => x.id === wer), roh = this.k.geheim.handys[wer]; if (!h || !roh || !this.einmal.neu(p)) return; if (!this.schl.has(wer)) this.schl.set(wer, await schluessel(unb64(roh))); const k = this.schl.get(wer), m = await oeffne(k, zu, p), si = this.sitzung.get(wer), als = { art: h.recht === 'gast' ? 'gast' : 'voll', name: h.name };
    if (m.t === 'hallo' && typeof m.z === 'string') { const s = { id: neueId(), rein: 0, raus: 0, um: this.k.jetzt }; this.sitzung.set(wer, s); h.zuletzt = this.k.jetzt; this.k.merke('handys'); return this.sende(wer, k, { t: 'da', z: m.z, s: s.id, recht: h.recht, stand: this.k.offen(als) }); }
    /* Alte oder kopierte Pakete zählen nicht: jede Sitzung ist neu und die Nummer muss steigen */
    if (!si || m.s !== si.id || !(m.n > si.rein)) return m.t !== 'ping' || !si ? this.sende(wer, k, { t: 'neuanmelden' }) : undefined; si.rein = m.n; si.um = this.k.jetzt; if (m.t === 'ping') return this.sende(wer, k, { t: 'pong', s: si.id, n: ++si.raus });
    if (m.t === 'tu') { const jetzt = this.k.jetzt; si.takt = (si.takt || []).filter(x => jetzt - x < 10000); if (si.takt.length > 80) return this.sende(wer, k, { t: 'ok', s: si.id, n: ++si.raus, r: m.r, fehler: 'Das war zu schnell. Warte kurz.' }); si.takt.push(jetzt); let a; try { a = { antwort: await this.k.befehl(String(m.name), m.daten, als) }; } catch (e) { a = { fehler: kurz(e.message, 200) }; } return this.sende(wer, k, { t: 'ok', s: si.id, n: ++si.raus, r: m.r, ...a }); }
  }
  async neues(neu, e) {
    if (!this.l) return; for (const [wer, s] of this.sitzung) { if (this.k.jetzt - s.um > 75000) { this.sitzung.delete(wer); continue; } const h = this.k.z.handys.find(x => x.id === wer), k = this.schl.get(wer); if (!h || !k) continue; const als = { art: h.recht === 'gast' ? 'gast' : 'voll' }; if (neu.length) { const teil = this.k.offen(als, neu.filter(n => n !== 'handys')); if (Object.keys(teil).length) await this.sende(wer, k, { t: 'neu', s: s.id, n: ++s.raus, teil }); } if (e && ['szene', 'gekoppelt'].includes(e.art)) await this.sende(wer, k, { t: 'e', s: s.id, n: ++s.raus, e }); }
  }
  neuAnmelden(id) { const k = this.schl.get(id); this.sitzung.delete(id); if (k) this.sende(id, k, { t: 'neuanmelden' }); }
  raus(id) { const k = this.schl.get(id); this.sitzung.delete(id); this.schl.delete(id); if (k) this.sende(id, k, { t: 'raus' }); }
}

/* Seite des Handys */
export class FernHandy {
  constructor({ vermittler = VERMITTLER, WS, bei }) { Object.assign(this, { vermittler, WS, bei }); this.offen = new Map(); this.einmal = new Einmal(); }
  verbinde(raum, wer, k, los) { this.stopp(); this.raum = raum; this.wer = wer; this.k = k; this.l = this.vermittler.map(u => new Leitung(u, [thema(raum, wer)], (t, p) => this.paket(p).catch(() => {}), () => { this.bei('leitung', this.l?.some(x => x.da)); if (this.l?.some(x => x.da)) los(); }, this.WS)); }
  async sende(o) { const p = await packe(this.k, this.wer, 'zu|' + this.raum + '|', o); this.l?.forEach(x => x.sende(thema(this.raum), p)); }
  koppeln(link, name) {
    const m = String(link).match(/k=([0-9a-f]{32})\.([\w-]{43})/); if (!m) return Promise.reject(new Error('Der Code stimmt nicht. Scann ihn noch einmal vom Display.')); const z = neueId();
    return new Promise(async (ok, nein) => { const g = unb64(m[2]); let fertig = false; const uhr = setInterval(() => this.sende({ t: 'koppeln', z, name }), 4000), schluss = f => { fertig = true; clearInterval(uhr); clearTimeout(ende); f(); }, ende = setTimeout(() => schluss(() => { this.stopp(); nein(new Error('Das Display antwortet nicht. Ist der Code noch frisch und das Display im Internet?')); }), 30000); this.warteAuf = a => { if (fertig || a.z !== z) return; if (a.t === 'nein') return schluss(() => nein(new Error(a.text))); if (a.t === 'gekoppelt') schluss(() => { this.stopp(); ok({ raum: m[1], id: a.id, s: a.s, name: a.name }); }); }; this.verbinde(m[1], await kennung(g), await schluessel(g), () => { if (!fertig) this.sende({ t: 'koppeln', z, name }); }); });
  }
  async anmelden(zugang) { this.zugang = zugang; this.verbinde(zugang.raum, zugang.id, await schluessel(unb64(zugang.s)), () => this.hallo()); clearInterval(this.puls); this.puls = setInterval(() => { if (this.s) { this.tu_({ t: 'ping' }); if (Date.now() - this.gehoert > 65000) { this.s = null; this.bei('getrennt'); this.hallo(); } } else this.hallo(); }, 20000); }
  hallo() { const t = Date.now(); if (t - (this.halloUm || 0) < 1500) return; this.halloUm = t; this.z = neueId(); this.sende({ t: 'hallo', z: this.z }); }
  tu_(o) { return this.sende({ ...o, s: this.s, n: ++this.n }); }
  async paket(p) {
    if (werIst(p) !== this.wer || !this.einmal.neu(p)) return; const m = await oeffne(this.k, 'ab|' + this.raum + '|', p); if (this.warteAuf && ['gekoppelt', 'nein'].includes(m.t)) return this.warteAuf(m); this.gehoert = Date.now();
    if (m.t === 'da') { if (m.z !== this.z) return; this.s = m.s; this.n = 0; this.r = 0; this.bei('da', m); return; } if (m.t === 'neuanmelden') { this.s = null; return this.hallo(); } if (m.t === 'raus') { this.stopp(); return this.bei('raus'); }
    if (m.s !== this.s) return; if (m.t === 'ok') { const f = this.offen.get(m.r); this.offen.delete(m.r); f?.(m); } else if (m.t === 'neu') this.bei('neu', m.teil); else if (m.t === 'e') this.bei('ereignis', m.e);
  }
  befehl(name, daten) { if (!this.s) return Promise.reject(new Error('Gerade keine Verbindung zum Display.')); const r = neueId(); return new Promise((ok, nein) => { const u = setTimeout(() => { this.offen.delete(r); nein(new Error('Das Display antwortet nicht.')); }, name === 'ayvo.frage' ? 70000 : 15000); this.offen.set(r, m => { clearTimeout(u); m.fehler ? nein(new Error(m.fehler)) : ok(m.antwort || {}); }); this.tu_({ t: 'tu', r, name, daten }); }); }
  stopp() { this.l?.forEach(x => x.stopp()); this.l = null; this.s = null; clearInterval(this.puls); }
}
