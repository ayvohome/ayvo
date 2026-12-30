/* Eine Oberfläche, drei Wege: direkt am Gerät, vom Handy über das Internet oder als Vorschau im Browser. */
import { FernHandy } from '../kern/fern.js';
export const V = { art: '', z: null, da: false, recht: 'voll' };
const hoerer = new Set(), LAGER = 'ayvo-os-zugang'; export const bei = f => hoerer.add(f);
const sag = (neu, e) => hoerer.forEach(f => { try { f(neu, e); } catch (x) { console.error(x); } });
const nimm = teil => { if (!V.z) return; Object.assign(V.z, teil); sag(Object.keys(teil)); };
let ruf = async () => { throw new Error('Keine Verbindung.'); };
/* Schalten fühlt sich sofort an: erst hier ändern, dann schicken. Klappt es nicht, kommt der echte Stand zurück. */
export async function tu(name, daten = {}) {
  if (name === 'geraet.setzen') { const g = V.z?.geraete.find(x => x.id === daten.id); if (g && g.art !== 'schloss') { const { id, stopp, bestaetigt, ...d } = daten; if (d.hell != null) d.an = d.hell > 0; if (d.farbe || d.ct != null) d.an = true; if (d.ct != null) g.farbe = null; if (d.hell === 0) delete d.hell; Object.assign(g, d); sag(['geraete']); } } if (name === 'musik.laut' && V.z) { V.z.radio.laut = daten.laut; sag(['radio']); } return ruf(name, daten);
}
async function lokal() {
  V.art = 'lokal'; ruf = async (name, daten) => { const r = await fetch('/api/tu', { method: 'POST', headers: { 'content-type': 'application/json', 'x-ayvo': '1' }, body: JSON.stringify({ name, daten }) }), j = await r.json(); if (j.fehler) throw new Error(j.fehler); return j.antwort; };
  await new Promise(ok => { const q = new EventSource('/api/strom'); q.onmessage = e => { const m = JSON.parse(e.data); if (m.alles) { V.z = m.alles; V.da = true; sag(Object.keys(V.z), { art: 'verbindung' }); ok(); } if (m.neu) nimm(m.neu); if (m.e) sag([], m.e); }; q.onerror = () => { if (V.da) { V.da = false; sag([], { art: 'verbindung' }); } }; });
}
async function probe() {
  const { Zentrale } = await import('../kern/zentrale.js'); V.art = 'probe'; const hol = async (u, o = {}) => { const r = await fetch(u, { method: o.methode || 'GET', signal: AbortSignal.timeout(o.warte || 12000), headers: o.daten ? { 'content-type': 'application/json' } : {}, body: o.daten ? JSON.stringify(o.daten) : undefined, credentials: 'omit' }); if (!r.ok) throw new Error(r.status); return r; };
  let stand; try { stand = JSON.parse(localStorage.getItem('ayvo-os-probe')); } catch {} const api = p => fetch(p).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.fehler || 'Podcasts gehen gerade nicht.'); return j; });
  const k = V.kern = new Zentrale({ netz: { json: async (u, o) => (await hol(u, o)).json(), text: async (u, o) => (await hol(u, o)).text() }, nurHttps: true, ki: async () => { throw new Error('Die KI verbindest du in der App.'); }, kann: { probe: true }, podcasts: t => api('/api/podcast?q=' + encodeURIComponent(t)).then(j => j.liste), folgen: i => api('/api/podcast?id=' + encodeURIComponent(i)), speichern: z => { try { localStorage.setItem('ayvo-os-probe', JSON.stringify({ ...z, klingelt: [] })); } catch {} } }, stand);
  if (!stand) for (const [n, d] of [['einst.setzen', { fertig: true }], ['liste.dazu', { text: 'Milch' }], ['liste.dazu', { text: 'Äpfel' }], ['wecker.speichern', { h: 6, m: 30, tage: [1, 2, 3, 4, 5], ton: 'sanft' }]]) await k.befehl(n, d).catch(() => {});
  if (!stand) k.befehl('ort.setzen', { name: 'Berlin', lat: 52.52, lon: 13.4, cc: 'DE' }).catch(() => {});
  V.z = k.offen(); V.da = true; ruf = (n, d) => k.befehl(n, JSON.parse(JSON.stringify(d))); k.bei((neu, e) => { if (neu.length) nimm(JSON.parse(JSON.stringify(k.offen(undefined, neu)))); if (e) sag([], e); }); k.start(); sag(Object.keys(V.z), { art: 'verbindung' });
}
let handy;
export const zugang = () => { try { return JSON.parse(localStorage.getItem(LAGER)); } catch { return null; } };
export function uebernehmen(t) { try { const z = JSON.parse(atob(t)); if (/^[0-9a-f]{32}$/.test(z.raum) && /^[\w-]{1,40}$/.test(z.id) && /^[\w-]{43}$/.test(z.s)) localStorage.setItem(LAGER, JSON.stringify({ raum: z.raum, id: z.id, s: z.s })); } catch {} }
export function vergessen() { handy?.stopp(); localStorage.removeItem(LAGER); location.replace('/fern'); }
export async function koppeln(code, name) { const h = new FernHandy({ bei() {}, vermittler: window.AYVO_VERMITTLER }); const z = await h.koppeln(code, name); localStorage.setItem(LAGER, JSON.stringify(z)); return z; }
export function fern() {
  V.art = 'fern'; return new Promise(ok => {
    handy = new FernHandy({ vermittler: window.AYVO_VERMITTLER, bei: (art, m) => { if (art === 'da') { V.z = m.stand; V.recht = m.recht; V.da = true; sag(Object.keys(V.z), { art: 'verbindung' }); ok(); } else if (art === 'neu') nimm(m); else if (art === 'ereignis') sag([], m); else if (art === 'getrennt' || (art === 'leitung' && !m)) { V.da = false; sag([], { art: 'verbindung' }); } else if (art === 'raus') { localStorage.removeItem(LAGER); sag([], { art: 'raus' }); } } });
    ruf = (n, d) => handy.befehl(n, d); handy.anmelden(zugang()); addEventListener('online', () => handy.hallo()); document.addEventListener('visibilitychange', () => { if (!document.hidden) handy.hallo(); });
  });
}
export { lokal, probe };
