/* Die Zentrale: kennt den ganzen Stand des Zuhauses und führt jeden Befehl aus.
   Display, Handy, Sprache, KI und Abläufe gehen alle durch dieselbe Tür: befehl(name, daten, wer).
   Hier wird geprüft, wer was darf. Dieselbe Datei läuft im Gerät und in der Browser-Vorschau. */
import { neueId, grenze, kurz, kopie, Fehler, sonnenzeiten, tagKey } from './hilfe.js';
import { MARKEN, DEMO, erkenne, hueGeraete, haGeraet } from './marken.js';
import { verstehe, norm, sprechDauer, treffer } from './verstehen.js';
import * as Radio from './radio.js';
import * as Wetter from './wetter.js';
import * as KI from './ki.js';

export const VERSION = '3.0.0';
export const RAEUME = ['Wohnzimmer', 'Küche', 'Schlafzimmer', 'Bad', 'Büro', 'Kinderzimmer', 'Flur', 'Draußen'];
const DISPLAY = { art: 'display', name: 'Display' };
/* Gäste dürfen schalten und Musik machen, sonst nichts. */
const GAST = new Set(['geraet.setzen', 'alles.aus', 'szene.los', 'musik.spiel', 'musik.play', 'musik.pause', 'musik.laut', 'musik.weiter', 'musik.suche', 'musik.podcast', 'musik.klang', 'radio.suche', 'radio.laender', 'podcast.suche', 'podcast.folgen', 'timer.neu', 'timer.weg', 'klingel.aus', 'durchsage']);
/* Das geht nur direkt am Display: neue Handys, Schlüssel und alles, womit man sich selbst aussperren kann. */
const NUR_DISPLAY = new Set(['handy.code', 'handy.recht', 'handy.weg', 'ki.einrichten', 'ha.verbinden', 'ha.trennen', 'hue.verbinden', 'geraete.suchen', 'system.zuruecksetzen', 'musik.stand', 'musik.titel']);
/* Was in Szenen, Abläufen und "mach das später" stehen darf */
const AUTOMATISCH = new Set(['geraet.setzen', 'alles.aus', 'szene.los', 'musik.spiel', 'musik.suche', 'musik.podcast', 'musik.play', 'musik.pause', 'musik.laut', 'musik.klang', 'durchsage', 'timer.neu', 'liste.dazu', 'wecker.speichern', 'ablauf.speichern', 'app.oeffnen']);

export const STANDARD = () => ({
  einst: { name: '', fertig: false, demo: true, thema: 'auto', himmel: 'echt', uhr: 'duenn', schlaf: 5, stimme: true, antwort: true, untertitel: true, nachtAn: true, nachtVon: 22, nachtBis: 7, hell: 100, urlaub: false, haZu: false, kiAn: false, kiUrl: '', kiModell: '', fernAn: false, start: null, dock: ['zuhause', 'radio', 'ayvo', 'uhr'], widgets: ['wetter', 'zuhause', 'radio', 'szenen', 'uhr', 'listen', 'kalender', 'energie'] },
  ort: null, raeume: RAEUME.slice(), geraete: [], demo: kopie(DEMO), wetter: null,
  szenen: [
    { id: 's-morgen', name: 'Guten Morgen', icon: 'morgen', licht: { hell: 80, ct: 45 }, rollladen: 100, musik: 'an' }, { id: 's-gemuetlich', name: 'Gemütlich', icon: 'sofa', licht: { hell: 35, ct: 95 } },
    { id: 's-film', name: 'Filmabend', icon: 'film', licht: { hell: 8, ct: 100 }, rollladen: 0, musik: 'aus' }, { id: 's-nacht', name: 'Gute Nacht', icon: 'mond', licht: 'aus', rollladen: 0, musik: 'aus' }],
  ablaeufe: [], wecker: [], timer: [], spaeter: [], klingelt: [], listen: [{ id: 'l-einkauf', name: 'Einkauf', punkte: [] }, { id: 'l-aufgaben', name: 'Aufgaben', punkte: [] }], notizen: [],
  radio: { quelle: null, spielt: false, laut: 60, titel: '', titelSeit: 0, lied: null, favoriten: [], zuletzt: [], fehler: '', versatz: 0, vorlauf: 0 }, kalender: { abos: [], termine: [], am: 0 }, energie: { tag: '', wh: 0, stunden: [], verlauf: [] },
  chat: [], handys: [], meldungen: []
});
const text = (v, n, was) => { const t = kurz(v, n); if (!t) throw new Fehler(was + ' fehlt.'); return t; };
const finde = (l, id, was) => { const x = l.find(y => y.id === id); if (!x) throw new Fehler(was + ' gibt es nicht mehr.'); return x; };

export class Zentrale {
  /* umwelt: { netz, heim, ki, speichern(stand, geheim), suche(), ics(text), webseite } */
  constructor(umwelt, stand, geheim) {
    this.u = umwelt; const s = STANDARD(); this.z = { ...s, ...(stand || {}) }; this.z.einst = { ...s.einst, ...(stand?.einst || {}) }; this.z.radio = { ...s.radio, ...(stand?.radio || {}), spielt: false, fehler: '', lied: null, titel: '' }; this.z.klingelt = [];
    this.geheim = { hue: {}, ha: null, ki: '', handys: {}, raum: '', ...(geheim || {}) }; this.hoerer = new Set(); this.neu = new Set(); this.setzt = new Map(); this.minute = 0;
  }
  bei(f) { this.hoerer.add(f); return () => this.hoerer.delete(f); }
  get jetzt() { return this.u.jetzt ? this.u.jetzt() : Date.now(); }
  /* Änderungen sammeln und gemeinsam melden, damit zehn Lampen nicht zehn Nachrichten werden */
  merke(...was) {
    was.forEach(w => this.neu.add(w)); if (this.wartet) return; this.wartet = setTimeout(() => { this.wartet = 0; const l = [...this.neu]; this.neu.clear(); this.hoerer.forEach(f => { try { f(l); } catch (e) { console.error(e); } }); clearTimeout(this.sicherUhr); this.sicherUhr = setTimeout(() => this.sichern(), 600); }, 25);
  }
  sichern() { return this.u.speichern?.(this.z, this.geheim); }
  ereignis(e) { this.hoerer.forEach(f => f([], e)); }
  alle() { return this.z.einst.demo ? [...this.z.geraete, ...this.z.demo] : this.z.geraete; }
  sicht() { return { ...this.z, geraete: this.alle(), demo: undefined }; }
  /* Was ein Client sehen darf. Schlüssel verlassen das Gerät nie. */
  offen(wer = DISPLAY, nur = null) {
    const { demo, geraete, ...z } = this.z, r = { ...z, geraete: this.alle().map(({ ref, ...g }) => g), hatKi: !!this.geheim.ki || !!z.einst.kiUrl, hatHa: !!this.geheim.ha, version: VERSION, kann: this.u.kann || {} };
    if (wer.art === 'gast') { for (const k of ['handys', 'chat', 'notizen', 'listen', 'kalender', 'ablaeufe', 'wecker', 'meldungen', 'spaeter', 'ort']) r[k] = STANDARD()[k]; r.einst = { ...STANDARD().einst, fertig: true, name: '', demo: z.einst.demo, thema: z.einst.thema, untertitel: z.einst.untertitel }; r.energie = STANDARD().energie; }
    return nur ? Object.fromEntries([...new Set(nur.map(k => k === 'demo' ? 'geraete' : k))].filter(k => k in r).map(k => [k, r[k]])) : r;
  }
  async befehl(name, daten = {}, wer = DISPLAY) {
    if (!Object.hasOwn(BEFEHLE, name)) throw new Fehler('Das kenne ich nicht.'); if (wer.art === 'gast' && !GAST.has(name)) throw new Fehler('Als Gast darfst du das nicht.'); if (wer.art !== 'display' && NUR_DISPLAY.has(name)) throw new Fehler('Das geht nur direkt am Display.');
    if (wer.auto && !AUTOMATISCH.has(name)) throw new Fehler('Das darf nicht automatisch laufen.');
    if (!daten || typeof daten !== 'object' || Array.isArray(daten)) daten = {}; return (await BEFEHLE[name].call(this, daten, wer)) ?? {};
  }
  async reihe(tu, wer) { const r = []; let fehler = ''; for (const [n, d] of tu.slice(0, 60)) { if (!AUTOMATISCH.has(n) && !['spaeter', 'timer.weg', 'klingel.aus', 'wecker.alleAus', 'musik.weiter', 'musik.favorit'].includes(n)) continue; try { r.push(await this.befehl(n, d, { ...wer, stimme: true })); } catch (e) { fehler ||= e.message; } } return { ergebnisse: r, fehler }; }

  /* ---------- Geräte ---------- */
  async setzeGeraet(g, was, wer) {
    const vorher = { an: g.an, hell: g.hell, farbe: g.farbe, ct: g.ct, soll: g.soll, pos: g.pos }, d = {};
    if (g.art === 'sensor') throw new Fehler(g.name + ' misst nur, da gibt es nichts zu schalten.');
    if (g.art === 'schloss' && was.an === false && (wer.stimme || wer.auto || wer.art === 'gast' || was.bestaetigt !== true)) throw new Fehler('Türen entsperrst du nur selbst mit dem Finger in der App Zuhause.');
    if (typeof was.an === 'boolean') d.an = was.an; if (was.hell != null && g.kann?.hell) { d.hell = Math.round(grenze(was.hell, 0, 100)); d.an = d.hell > 0; if (!d.hell) delete d.hell; }
    if (was.farbe && g.kann?.farbe && /^#[0-9a-f]{6}$/i.test(was.farbe)) { d.farbe = was.farbe.toLowerCase(); d.an = true; } if (was.ct != null && g.kann?.ct) { d.ct = Math.round(grenze(was.ct, 0, 100)); d.an = true; }
    if (was.soll != null && g.art === 'thermostat') { d.soll = Math.round(grenze(was.soll, 5, 30) * 2) / 2; d.an = true; } if (g.art === 'rollladen') { if (was.pos != null) d.pos = Math.round(grenze(was.pos, 0, 100)); if (was.stopp === true) d.stopp = true; delete d.an; }
    if (!Object.keys(d).length) return; const { stopp, ...stand } = d; Object.assign(g, stand); if (d.ct != null && !d.farbe) g.farbe = null; if (g.kann?.hell && g.an && !g.hell) g.hell = 100; if (g.marke === 'demo' && g.nenn) g.watt = g.an ? g.nenn : 0; this.setzt.set(g.id, Date.now()); this.merke('geraete');
    if (d.an !== undefined && d.an !== vorher.an) this.geschaltet(g);
    try { await MARKEN[g.marke].setzen(g, d, this.heim()); g.weg = false; } catch (e) { Object.assign(g, vorher); g.weg = true; this.merke('geraete'); throw new Fehler(g.name + ' antwortet nicht. Ist es am Strom und im WLAN?'); }
  }
  heim() {
    const h = this.u.heim, ich = this, aus = async () => { throw new Fehler('Im Browser geht das nicht, nur in der App.'); };
    return { json: h ? h.json : aus, schluessel: (art, id) => ich.geheim[art]?.[id] || '', ha: async (m, pfad, daten) => { if (!ich.geheim.ha) throw new Fehler('Home Assistant ist nicht verbunden.'); return h.json(ich.geheim.ha.basis + pfad, { methode: m, daten, kopf: { authorization: 'Bearer ' + ich.geheim.ha.token }, ziel: 'ha' }); } };
  }
  async abfragen() {
    if (this.fragt || !this.z.geraete.length) return; this.fragt = true; const start = Date.now(), alt = JSON.stringify(this.z.geraete); let ha = null;
    try {
      if (this.z.geraete.some(g => g.marke === 'ha')) ha = new Map((await this.heim().ha('GET', '/api/states').catch(() => [])).map(s => [s.entity_id, s]));
      await Promise.all(this.z.geraete.map(async g => { const k = { ...g }; try { if (g.marke === 'ha') await MARKEN.ha.lesen(k, { ha: async () => ha.get(g.ref.id) }); else await MARKEN[g.marke].lesen(k, this.heim()); k.weg = false; } catch { k.weg = true; } if ((this.setzt.get(g.id) || 0) < start - 1500) { const war = g.an, wert = g.wert; Object.assign(g, k); if (!g.weg && (war !== g.an || wert !== g.wert)) this.geschaltet(g); } }));
    } finally { this.fragt = false; } if (JSON.stringify(this.z.geraete) !== alt) this.merke('geraete');
  }
  geschaltet(g) { const an = g.art === 'sensor' ? !!g.wert : !!g.an; for (const a of this.z.ablaeufe) if (a.an && a.wenn.art === 'geraet' && a.wenn.id === g.id && (a.wenn.ist === 'an') === an && this.jetzt - (a.zuletzt || 0) > 5000) this.laufe(a); }
  nimm(liste) { let n = 0; for (const g of liste) { const da = this.z.geraete.find(x => x.id === g.id); if (da) { da.ref = g.ref; da.kann = g.kann; continue; } if (this.z.geraete.length >= 300) break; this.z.geraete.push({ raum: '', an: false, hell: 100, ...g }); if (g.raum && !this.z.raeume.includes(g.raum) && this.z.raeume.length < 40) this.z.raeume.push(g.raum); n++; } if (n && this.z.einst.demo) this.z.einst.demo = false; this.merke('geraete', 'raeume', 'einst'); this.abfragen(); return n; }

  /* ---------- Szenen und Abläufe ---------- */
  async szene(s, wer) {
    const g = this.alle().filter(x => !s.raum || x.raum === s.raum), jobs = [], tu = (x, d) => jobs.push(this.setzeGeraet(x, d, { ...wer, auto: true }).catch(() => {}));
    if (s.licht === 'aus') g.filter(x => x.art === 'licht' && x.an).forEach(x => tu(x, { an: false })); else if (s.licht === 'merk') for (const x of g) { const m = s.merk?.[x.id]; if (m && x.art !== 'schloss') tu(x, m); }
    else if (s.licht) g.filter(x => x.art === 'licht').forEach(x => tu(x, x.kann?.hell ? { an: true, hell: s.licht.hell, ...(s.licht.farbe && x.kann.farbe ? { farbe: s.licht.farbe } : x.kann.ct && s.licht.ct != null ? { ct: s.licht.ct } : {}) } : { an: s.licht.hell > 30 }));
    if (s.rollladen != null) g.filter(x => x.art === 'rollladen').forEach(x => tu(x, { pos: s.rollladen })); if (s.heizung != null) g.filter(x => x.art === 'thermostat').forEach(x => tu(x, { soll: s.heizung }));
    if (s.musik === 'aus') await this.befehl('musik.pause', {}, wer); else if (s.musik === 'an' && this.z.radio.quelle) await this.befehl('musik.play', {}, wer); else if (s.musik?.id) await this.befehl('musik.spiel', { quelle: s.musik }, wer).catch(() => {}); await Promise.all(jobs); this.ereignis({ art: 'szene', id: s.id, name: s.name });
  }
  async laufe(a) { a.zuletzt = this.jetzt; this.merke('ablaeufe'); const r = await this.reihe(a.tu, { art: 'voll', name: a.name, auto: true }); if (r.fehler) this.melde('ablaeufe', a.name, r.fehler); }
  melde(app, titel, t) { this.z.meldungen.unshift({ id: neueId('m'), app, titel: kurz(titel, 60), text: kurz(t, 200), am: this.jetzt }); this.z.meldungen.length = Math.min(this.z.meldungen.length, 30); this.merke('meldungen'); }

  /* ---------- Uhrwerk: läuft jede Sekunde ---------- */
  start() { this.takt = setInterval(() => this.tick().catch(e => console.error('[takt]', e)), 1000); this.abruf = setInterval(() => this.abfragen().catch(() => {}), 6000); this.tick(); this.wetter().catch(() => {}); }
  stopp() { clearInterval(this.takt); clearInterval(this.abruf); clearTimeout(this.wartet); clearTimeout(this.sicherUhr); }
  klingle(k) { this.z.klingelt.push({ seit: this.jetzt, ...k }); this.merke('klingelt'); }
  async tick() {
    const t = this.jetzt, d = new Date(t), z = this.z;
    const fertig = z.timer.filter(x => x.ende && x.ende <= t); if (fertig.length) { z.timer = z.timer.filter(x => !fertig.includes(x)); fertig.forEach(x => this.klingle({ id: x.id, art: 'timer', name: x.name || 'Timer', dauer: x.ms })); this.merke('timer'); }
    const dran = z.spaeter.filter(x => x.um <= t); if (dran.length) { z.spaeter = z.spaeter.filter(x => !dran.includes(x)); this.merke('spaeter'); for (const x of dran) if (t - x.um < 6e5) await this.reihe(x.tu, { art: 'voll', name: 'Später', auto: true }); }
    const alt = z.klingelt.length; z.klingelt = z.klingelt.filter(x => t - x.seit < 10 * 6e4); if (alt !== z.klingelt.length) this.merke('klingelt');
    const m = Math.floor(t / 6e4); if (m === this.minute) return; const verpasst = this.minute && m - this.minute < 5 ? m - this.minute : 1; this.minute = m;
    for (let i = verpasst - 1; i >= 0; i--) await this.jedeMinute(new Date((m - i) * 6e4)); if (this.z.wetter ? t - this.z.wetter.am > 35 * 6e4 : z.ort) this.wetter().catch(() => {}); if (z.kalender.abos.length && t - z.kalender.am > 20 * 6e4) this.termine().catch(() => {});
  }
  async jedeMinute(d) {
    const z = this.z, h = d.getHours(), m = d.getMinutes(), tag = d.getDay(), passt = l => !l?.length || l.includes(tag), so = z.ort ? sonnenzeiten(d, z.ort.lat, z.ort.lon) : null;
    for (const w of z.wecker) {
      if (w.an && w.h === h && w.m === m && passt(w.tage)) { this.klingle({ id: w.id, art: 'wecker', name: w.name || 'Wecker', h, m, ton: w.ton, sender: w.sender || null }); if (!w.tage.length) w.an = false; if (w.szene) this.befehl('szene.los', { id: w.szene }, { art: 'voll', auto: true }).catch(() => {}); this.merke('wecker'); }
      /* Sonnenaufgang: das Licht wird 15 Minuten vorher langsam heller */
      if (w.an && w.licht && passt(w.tage)) { const v = (w.h * 60 + w.m - h * 60 - m + 1440) % 1440; if (v > 0 && v <= 15) for (const g of this.alle()) if (g.art === 'licht' && g.kann?.hell && (!w.raum || g.raum === w.raum)) this.setzeGeraet(g, { hell: Math.round((16 - v) / 15 * 70), ...(g.kann.ct && { ct: 90 }) }, { art: 'voll', auto: true }).catch(() => {}); }
    }
    for (const a of z.ablaeufe) { if (!a.an) continue; const w = a.wenn; let ja = w.art === 'zeit' && w.h === h && w.m === m && passt(w.tage); if (w.art === 'sonne' && so && passt(w.tage)) { const s = so[w.was === 'auf' ? 'auf' : 'unter']; if (s) ja = Math.floor((+s + (w.versatz || 0) * 6e4) / 6e4) === Math.floor(d / 6e4); } if (ja) await this.laufe(a); }
    if (z.einst.urlaub && so?.unter && d > so.unter && h < 23 && Math.random() < .05) { const l = this.alle().filter(g => g.art === 'licht' && g.raum !== 'Draußen'); const g = l[Math.floor(Math.random() * l.length)]; if (g) this.setzeGeraet(g, { an: !g.an }, { art: 'voll', auto: true }).catch(() => {}); }
    const watt = this.alle().reduce((a, g) => a + (g.weg ? 0 : +g.watt || 0), 0), e = z.energie, k = tagKey(d); if (e.tag !== k) { if (e.tag) e.verlauf = [...e.verlauf, { tag: e.tag, wh: Math.round(e.wh) }].slice(-30); e.tag = k; e.wh = 0; e.stunden = Array(24).fill(0); } if (watt) { e.wh += watt / 60; e.stunden[h] += watt / 60; this.merke('energie'); }
  }
  async wetter() { const o = this.z.ort; if (!o) return; const w = await Wetter.hole(this.u.netz, o); if (this.z.ort !== o) return; this.z.wetter = w; this.merke('wetter'); }
  async termine() {
    const k = this.z.kalender; k.am = this.jetzt; if (!this.u.ics) return; const l = []; for (const a of k.abos) try { l.push(...this.u.ics(await this.u.netz.text(this.geheim.kalender?.[a.id] || '', { max: 8e6, warte: 15000 }), this.jetzt - 864e5, this.jetzt + 60 * 864e5).map(t => ({ ...t, abo: a.id }))); a.fehler = ''; } catch { a.fehler = 'Nicht erreichbar'; } k.termine = l.sort((a, b) => a.von - b.von).slice(0, 400); this.merke('kalender');
  }
  /* ---------- Musik ---------- */
  spiele(q) {
    const r = this.z.radio; Object.assign(r, { quelle: q, spielt: true, titel: '', titelSeit: 0, lied: null, fehler: '', versatz: 0, vorlauf: 0, seit: this.jetzt }); if (q.art !== 'klang') r.zuletzt = [q, ...r.zuletzt.filter(x => x.id !== q.id)].slice(0, 18); this.merke('radio');
  }
  /* miterlebt = der Titel hat gewechselt, während wir zuhören. Nur dann wissen wir, wo im Lied wir sind. */
  async titel(t, miterlebt) {
    const r = this.z.radio; t = kurz(t, 160); if (!r.spielt || r.titel === t) return; Object.assign(r, { titel: t, titelSeit: miterlebt ? this.jetzt : 0, lied: null }); this.merke('radio'); const l = await Radio.lied(this.u.netz, t).catch(() => null); if (l && r.titel === t) { r.lied = l; this.merke('radio'); }
  }
  /* ---------- Fragen an Ayvo ---------- */
  async frage(roh, wer) {
    const t = text(roh, 900, 'Die Frage'), z = this.sicht(), s = norm(t); let a = verstehe(t, z, this.jetzt), oeffne;
    if (wer.art === 'gast' && a?.tu) a.tu = a.tu.filter(x => GAST.has(x[0]));
    if (!a && /\b(wetter\w*|regnet|regen\w*|schneit|sonne scheint|schirm|wie (warm|kalt)|temperatur draussen)\b/.test(s)) a = { ok: true, text: Wetter.sage(s, z.wetter, z.ort), tu: [] };
    if (!a && wer.art !== 'gast' && /\b(termine?|kalender|steht\b.*\b(an|heute|morgen)|mein tag|ueberblick|briefing)\b/.test(s)) a = { ok: true, text: this.ueberblick(/\bmorgen\b/.test(s) && !/guten morgen/.test(s)), tu: [] };
    let art = 'geraet';
    if (!a) {
      if (wer.art === 'gast') a = { ok: false, text: 'Das hab ich nicht verstanden. Als Gast kannst du Licht, Musik und Szenen steuern.' };
      else if (this.z.einst.kiAn) try { const r = await KI.frage(this.u, this.z.einst, this.geheim.ki, z, t, this.z.chat.slice(-3)); a = { ok: true, text: r.text || (r.tu.length ? 'Mach ich.' : 'Dazu fällt mir gerade nichts ein.'), tu: r.tu }; art = 'ki'; } catch (e) { console.error('[ki]', e.message); a = null; }
      if (!a && wer.art !== 'gast') { const w = /\b(mach|schalte?|stell|spiel|oeffne)\b/.test(s) ? null : await KI.wissen(this.u.netz, t).catch(() => null); art = 'wissen'; a = w ? { ok: true, text: w, tu: [] } : { ok: false, text: this.z.einst.kiAn ? 'Die KI antwortet gerade nicht. Geräte, Musik und Wecker gehen trotzdem.' : 'Das versteh ich noch nicht. Mit der Ayvo KI kann ich frei antworten, einschalten kannst du sie in den Einstellungen.' }; }
    }
    if (a.tu?.length) { const r = await this.reihe(a.tu, { ...wer }); if (r.fehler) { a.ok = false; a.text = r.fehler; } oeffne = r.ergebnisse.find(x => x.oeffne)?.oeffne; const eigen = r.ergebnisse.find(x => x.text)?.text; if (eigen && !r.fehler) a.text = art === 'ki' ? a.text : a.tu.length > 1 ? a.text.replace(/Ich such [^.]*\./, eigen) : eigen; }
    if (wer.art !== 'gast') { this.z.chat = [...this.z.chat, { id: neueId('c'), f: t, a: a.text, ok: a.ok, art, am: this.jetzt, von: wer.name }].slice(-40); this.merke('chat'); } return { text: a.text, ok: a.ok, oeffne };
  }
  ueberblick(morgen) {
    const z = this.z, d = new Date(this.jetzt); if (morgen) d.setDate(d.getDate() + 1); const k = tagKey(d), l = z.kalender.termine.filter(t => tagKey(new Date(t.von)) === k && (morgen || t.ganz || t.bis > this.jetzt)), w = z.wetter?.tage.find(t => t.tag === k), o = z.listen.find(x => x.id === 'l-aufgaben')?.punkte.filter(p => !p.ab).length || 0;
    return [l.length ? `${morgen ? 'Morgen' : 'Heute'} ${l.length === 1 ? 'steht an' : 'stehen ' + l.length + ' Termine an'}: ${l.slice(0, 5).map(t => (t.ganz ? '' : new Date(t.von).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' }) + ' ') + t.titel).join(', ')}.` : `${morgen ? 'Morgen' : 'Heute'} steht nichts im Kalender.`, w && `Das Wetter: ${w.wort}, ${w.min} bis ${w.max} Grad.`, !morgen && o && `Auf deiner Aufgabenliste ${o === 1 ? 'steht ein Punkt' : `stehen ${o} Punkte`}.`].filter(Boolean).join(' ');
  }
}

const TUN = l => (Array.isArray(l) ? l : []).filter(x => Array.isArray(x) && AUTOMATISCH.has(x[0]) && x[1] && typeof x[1] === 'object').slice(0, 30).map(x => [x[0], JSON.parse(JSON.stringify(x[1]).slice(0, 4000))]);
const TAGE = l => [...new Set((Array.isArray(l) ? l : []).map(Number).filter(x => x >= 0 && x < 7))].sort();
const uhr = d => ({ h: Math.floor(grenze(d.h, 0, 23)), m: Math.floor(grenze(d.m, 0, 59)) });
function quelle(q) {
  if (!q || typeof q !== 'object') throw new Fehler('Was soll laufen?'); const art = ['radio', 'podcast', 'klang'].includes(q.art) ? q.art : 'radio', r = { art, id: text(q.id, 80, 'Der Sender'), name: kurz(q.name, 80) || 'Unbekannt' };
  if (art === 'klang') return r; if (!/^https?:\/\/[^\s"'<>]+$/.test(q.url || '')) throw new Fehler('Dieser Sender hat keine gültige Adresse.'); return { ...r, url: q.url.slice(0, 900), logo: /^https:\/\//.test(q.logo || '') ? q.logo.slice(0, 400) : '', land: kurz(q.land, 40), cc: kurz(q.cc, 2), tags: (Array.isArray(q.tags) ? q.tags : []).slice(0, 4).map(t => kurz(t, 24)), ...(art === 'podcast' && { folge: kurz(q.folge, 140), dauer: grenze(q.dauer, 0, 864e2) }) };
}
export const KLAENGE = { regen: 'Regen', meer: 'Meer', wind: 'Wind', kamin: 'Kaminfeuer', rauschen: 'Rauschen' };

const BEFEHLE = {
  async 'geraet.setzen'(d, wer) { await this.setzeGeraet(finde(this.alle(), d.id, 'Das Gerät'), d, wer); },
  async 'geraet.aendern'(d) { const g = finde(this.alle(), d.id, 'Das Gerät'); if (d.name != null) g.name = text(d.name, 40, 'Der Name'); if (d.raum != null) g.raum = this.z.raeume.includes(d.raum) ? d.raum : ''; if (d.art && ['licht', 'dose', 'ventilator', 'medien'].includes(d.art) && ['licht', 'dose', 'ventilator', 'medien'].includes(g.art)) g.art = d.art; this.merke('geraete'); },
  async 'geraet.weg'(d) { this.z.geraete = this.z.geraete.filter(g => g.id !== d.id); this.merke('geraete'); },
  async 'alles.aus'(d, wer) { const l = this.alle().filter(g => ['licht', 'dose', 'medien', 'ventilator'].includes(g.art) && g.an && (!d.raum || g.raum === d.raum) && (!d.licht || g.art === 'licht')); await Promise.all(l.map(g => this.setzeGeraet(g, { an: false }, wer).catch(() => {}))); return { n: l.length }; },
  async 'raum.neu'(d) { const n = text(d.name, 30, 'Der Name'); if (this.z.raeume.length >= 40) throw new Fehler('Mehr als 40 Räume gehen nicht.'); if (!this.z.raeume.includes(n)) this.z.raeume.push(n); this.merke('raeume'); },
  async 'raum.weg'(d) { this.z.raeume = this.z.raeume.filter(r => r !== d.name); this.alle().forEach(g => { if (g.raum === d.name) g.raum = ''; }); this.merke('raeume', 'geraete'); },
  async 'geraete.suchen'() {
    if (!this.u.heim) throw new Fehler('Im Browser darf Ayvo nicht ins WLAN schauen. In der App klappt es.'); if (this.sucht) throw new Fehler('Ich suche schon.'); this.sucht = true;
    try { const { ips, ha } = await this.u.suche(p => this.ereignis({ art: 'suche', p })), funde = []; let i = 0, n = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (i < ips.length) { const ip = ips[i++]; funde.push(...await erkenne(ip, this.heim()).catch(() => [])); this.ereignis({ art: 'suche', p: .3 + .7 * ++n / ips.length }); } })); const neu = this.nimm(funde.filter(f => f.marke)); return { neu, gesamt: funde.filter(f => f.marke).length, gesperrt: funde.filter(f => f.gesperrt).map(f => f.gesperrt), bruecken: funde.filter(f => f.bruecke), ha: this.geheim.ha ? [] : ha }; } finally { this.sucht = false; }
  },
  async 'hue.verbinden'(d) {
    if (!this.u.heim) throw new Fehler('Das geht nur in der App.'); const ip = text(d.ip, 45, 'Die Adresse'), k = (await this.u.heim.json(`http://${ip}/api/0/config`)).bridgeid; if (!k) throw new Fehler('Dort antwortet keine Hue Bridge.'); const a = await this.u.heim.json(`http://${ip}/api`, { methode: 'POST', daten: { devicetype: 'ayvo_os#display' } }), ok = a?.[0]?.success?.username; if (!ok) throw new Fehler('Drück zuerst den runden Knopf auf der Bridge und tippe dann noch einmal auf Verbinden.');
    this.geheim.hue[kurz(k, 24)] = ok; return { neu: this.nimm(hueGeraete(kurz(k, 24), ip, await this.u.heim.json(`http://${ip}/api/${ok}/lights`))) };
  },
  async 'ha.verbinden'(d) {
    if (!this.u.heim) throw new Fehler('Das geht nur in der App.'); let basis = String(d.adresse || '').trim().replace(/\/+$/, ''); if (!/^https?:\/\//.test(basis)) basis = 'http://' + basis; let u; try { u = new URL(basis); } catch { throw new Fehler('Die Adresse stimmt nicht. Beispiel: 192.168.1.20:8123'); } if (!u.port && u.protocol === 'http:') u.port = '8123'; const token = String(d.token || '').replace(/\s/g, ''); if (token.length < 30 || token.length > 600) throw new Fehler('Der Zugangsschlüssel ist nicht vollständig.');
    const alt = this.geheim.ha; this.geheim.ha = { basis: u.origin, token }; try { const s = await this.heim().ha('GET', '/api/states'); let raeume = {}; try { const t = await this.heim().ha('POST', '/api/template', { template: '{% set ns = namespace(d={}) %}{% for s in states %}{% if area_name(s.entity_id) %}{% set ns.d = dict(ns.d, **{s.entity_id: area_name(s.entity_id)}) %}{% endif %}{% endfor %}{{ ns.d | tojson }}' }); raeume = typeof t === 'string' ? JSON.parse(t) : t || {}; } catch {} const l = s.map(x => haGeraet(x, raeume[x.entity_id])).filter(Boolean); return { neu: this.nimm(l.slice(0, 250)), gesamt: l.length }; } catch (e) { this.geheim.ha = alt; throw new Fehler(/40[13]/.test(e.message) ? 'Home Assistant lehnt den Zugangsschlüssel ab.' : 'Unter dieser Adresse antwortet kein Home Assistant.'); }
  },
  async 'ha.trennen'() { this.geheim.ha = null; this.z.geraete = this.z.geraete.filter(g => g.marke !== 'ha'); this.merke('geraete', 'hatHa'); },

  async 'szene.los'(d, wer) { const s = this.z.szenen.find(x => x.id === d.id) || treffer(this.z.szenen, norm(d.name || '').split(' '))[0]; if (!s) throw new Fehler('Die Szene gibt es nicht.'); if ((wer.tiefe || 0) > 2) return; await this.szene(s, { ...wer, tiefe: (wer.tiefe || 0) + 1 }); },
  async 'szene.speichern'(d) {
    const l = d.licht, s = { id: d.id && this.z.szenen.some(x => x.id === d.id) ? d.id : neueId('s-'), name: text(d.name, 30, 'Der Name'), icon: kurz(d.icon, 16) || 'licht', raum: this.z.raeume.includes(d.raum) ? d.raum : '', licht: l === 'aus' ? 'aus' : l === 'merk' ? 'merk' : l && typeof l === 'object' ? { hell: Math.round(grenze(l.hell, 1, 100)), ...(l.ct != null && { ct: grenze(l.ct, 0, 100) }), ...(/^#[0-9a-f]{6}$/i.test(l.farbe || '') && { farbe: l.farbe }) } : null, rollladen: d.rollladen == null ? null : grenze(d.rollladen, 0, 100), heizung: d.heizung == null ? null : grenze(d.heizung, 5, 30), musik: ['an', 'aus'].includes(d.musik) ? d.musik : d.musik?.id ? quelle(d.musik) : null };
    if (s.licht === 'merk') s.merk = Object.fromEntries(this.alle().filter(g => ['licht', 'dose', 'ventilator', 'rollladen'].includes(g.art) && (!s.raum || g.raum === s.raum)).map(g => [g.id, g.art === 'rollladen' ? { pos: g.pos } : { an: !!g.an, ...(g.an && g.kann?.hell && { hell: g.hell }), ...(g.an && g.farbe && { farbe: g.farbe }), ...(g.an && !g.farbe && g.ct != null && { ct: g.ct }) }]));
    const i = this.z.szenen.findIndex(x => x.id === s.id); if (i < 0) { if (this.z.szenen.length >= 40) throw new Fehler('Mehr als 40 Szenen gehen nicht.'); this.z.szenen.push(s); } else this.z.szenen[i] = s; this.merke('szenen'); return { id: s.id };
  },
  async 'szene.weg'(d) { this.z.szenen = this.z.szenen.filter(s => s.id !== d.id); this.merke('szenen'); },
  async 'ablauf.speichern'(d) {
    const w = d.wenn || {}, art = ['zeit', 'sonne', 'geraet'].includes(w.art) ? w.art : null; if (!art) throw new Fehler('Wann soll der Ablauf starten?'); const wenn = art === 'zeit' ? { art, ...uhr(w), tage: TAGE(w.tage) } : art === 'sonne' ? { art, was: w.was === 'auf' ? 'auf' : 'unter', versatz: Math.round(grenze(w.versatz || 0, -180, 180)), tage: TAGE(w.tage) } : { art, id: finde(this.alle(), w.id, 'Das Gerät').id, ist: w.ist === 'aus' ? 'aus' : 'an' };
    if (art === 'sonne' && !this.z.ort) throw new Fehler('Für die Sonne brauch ich deinen Ort. Stell ihn in der App Wetter ein.'); const tu = TUN(d.tu).filter(x => x[0] !== 'ablauf.speichern'); if (!tu.length) throw new Fehler('Was soll der Ablauf machen?'); const a = { id: this.z.ablaeufe.some(x => x.id === d.id) ? d.id : neueId('a-'), name: text(d.name, 40, 'Der Name'), an: d.an !== false, wenn, tu, zuletzt: 0 }, i = this.z.ablaeufe.findIndex(x => x.id === a.id); if (i < 0) { if (this.z.ablaeufe.length >= 60) throw new Fehler('Mehr als 60 Abläufe gehen nicht.'); this.z.ablaeufe.push(a); } else this.z.ablaeufe[i] = a; this.merke('ablaeufe'); return { id: a.id };
  },
  async 'ablauf.an'(d) { finde(this.z.ablaeufe, d.id, 'Der Ablauf').an = !!d.an; this.merke('ablaeufe'); }, async 'ablauf.weg'(d) { this.z.ablaeufe = this.z.ablaeufe.filter(a => a.id !== d.id); this.merke('ablaeufe'); }, async 'ablauf.los'(d) { await this.laufe(finde(this.z.ablaeufe, d.id, 'Der Ablauf')); },
  async 'spaeter'(d) { if (this.z.spaeter.length >= 40) throw new Fehler('Da wartet schon zu viel.'); this.z.spaeter.push({ id: neueId('p'), um: this.jetzt + grenze(d.ms, 1000, 7 * 864e5), tu: TUN(d.tu), text: kurz(d.text, 80) }); this.merke('spaeter'); }, async 'spaeter.weg'(d) { this.z.spaeter = this.z.spaeter.filter(x => x.id !== d.id); this.merke('spaeter'); },

  async 'wecker.speichern'(d) { const w = { id: this.z.wecker.some(x => x.id === d.id) ? d.id : neueId('w'), ...uhr(d), tage: TAGE(d.tage), an: d.an !== false, name: kurz(d.name, 30), ton: ['sanft', 'glocke', 'klassisch', 'radio'].includes(d.ton) ? d.ton : 'sanft', sender: d.sender?.url ? quelle(d.sender) : null, licht: !!d.licht, raum: kurz(d.raum, 30), szene: this.z.szenen.some(s => s.id === d.szene) ? d.szene : '' }, i = this.z.wecker.findIndex(x => x.id === w.id); if (i < 0) { if (this.z.wecker.length >= 30) throw new Fehler('Mehr als 30 Wecker gehen nicht.'); this.z.wecker.push(w); } else this.z.wecker[i] = w; this.z.wecker.sort((a, b) => a.h * 60 + a.m - b.h * 60 - b.m); this.merke('wecker'); },
  async 'wecker.an'(d) { finde(this.z.wecker, d.id, 'Der Wecker').an = !!d.an; this.merke('wecker'); }, async 'wecker.weg'(d) { this.z.wecker = this.z.wecker.filter(w => w.id !== d.id); this.merke('wecker'); }, async 'wecker.alleAus'() { this.z.wecker.forEach(w => w.an = false); this.merke('wecker'); },
  async 'timer.neu'(d) { if (this.z.timer.length >= 12) throw new Fehler('Es laufen schon 12 Timer.'); const ms = Math.round(grenze(d.ms, 1000, 864e5)); this.z.timer.push({ id: neueId('t'), name: kurz(d.name, 30), ms, ende: this.jetzt + ms }); this.merke('timer'); }, async 'timer.weg'(d) { this.z.timer = d.alle ? [] : this.z.timer.filter(t => t.id !== d.id); this.merke('timer'); },
  async 'timer.pause'(d) { const t = finde(this.z.timer, d.id, 'Der Timer'); if (t.ende) { t.rest = Math.max(1000, t.ende - this.jetzt); t.ende = 0; } else { t.ende = this.jetzt + t.rest; delete t.rest; } this.merke('timer'); },
  async 'klingel.aus'(d) { const n = grenze(d.schlummern || 0, 0, 60); if (n) for (const k of this.z.klingelt) this.z.timer.push({ id: neueId('t'), name: k.name, ms: n * 6e4, ende: this.jetzt + n * 6e4 }); const r = this.z.klingelt.some(k => k.ton === 'radio'); this.z.klingelt = []; if (r && n) this.z.radio.spielt = false; this.merke('klingelt', 'timer', 'radio'); },

  async 'liste.neu'(d) { if (this.z.listen.length >= 30) throw new Fehler('Mehr als 30 Listen gehen nicht.'); const l = { id: neueId('l'), name: text(d.name, 30, 'Der Name'), punkte: [] }; this.z.listen.push(l); this.merke('listen'); return { id: l.id }; }, async 'liste.weg'(d) { this.z.listen = this.z.listen.filter(l => l.id !== d.id); this.merke('listen'); },
  async 'liste.dazu'(d) { let l = this.z.listen.find(x => x.id === d.id) || treffer(this.z.listen, norm(d.liste || 'Einkauf').split(' '))[0]; if (!l) { if (this.z.listen.length >= 30) throw new Fehler('Mehr als 30 Listen gehen nicht.'); l = { id: neueId('l'), name: text(d.liste, 30, 'Der Name'), punkte: [] }; this.z.listen.push(l); } if (l.punkte.length >= 300) throw new Fehler('Die Liste ist voll.'); l.punkte.push({ id: neueId('p'), text: text(d.text, 140, 'Der Text'), ab: false }); this.merke('listen'); },
  async 'liste.ab'(d) { const l = finde(this.z.listen, d.id, 'Die Liste'); finde(l.punkte, d.punkt, 'Der Punkt').ab = !!d.ab; this.merke('listen'); }, async 'liste.punktWeg'(d) { const l = finde(this.z.listen, d.id, 'Die Liste'); l.punkte = d.erledigte ? l.punkte.filter(p => !p.ab) : l.punkte.filter(p => p.id !== d.punkt); this.merke('listen'); },
  async 'notiz.speichern'(d) { const n = this.z.notizen.find(x => x.id === d.id), t = String(d.text || '').slice(0, 5000); if (n) { n.text = t; n.am = this.jetzt; } else { if (this.z.notizen.length >= 100) throw new Fehler('Mehr als 100 Notizen gehen nicht.'); this.z.notizen.unshift({ id: neueId('n'), text: t, am: this.jetzt }); } this.merke('notizen'); return { id: n?.id || this.z.notizen[0].id }; }, async 'notiz.weg'(d) { this.z.notizen = this.z.notizen.filter(n => n.id !== d.id); this.merke('notizen'); },

  async 'radio.suche'(d) { return { liste: d.frei ? (await Radio.finde(this.u.netz, kurz(d.text, 80), { nurHttps: this.u.nurHttps })).liste : await Radio.suche(this.u.netz, { text: kurz(d.text, 60), land: kurz(d.land, 2), genre: kurz(d.genre, 40), ab: d.ab, menge: 48, nurHttps: this.u.nurHttps }) }; }, async 'radio.laender'() { return { liste: this.laender ||= await Radio.laender(this.u.netz) }; }, async 'podcast.suche'(d) { return { liste: await (this.u.podcasts || (t => Radio.podcasts(this.u.netz, t)))(text(d.text, 60, 'Der Suchtext')) }; }, async 'podcast.folgen'(d) { return (this.u.folgen || (i => Radio.folgen(this.u.netz, i)))(String(d.id)); },
  async 'musik.spiel'(d) { let q = d.quelle; if (d.id && !q) q = await Radio.mitId(this.u.netz, String(d.id)); this.spiele(quelle(q)); if (this.z.radio.quelle.art === 'radio') Radio.frag(this.u.netz, '/json/url/' + encodeURIComponent(this.z.radio.quelle.id)).catch(() => {}); return { text: this.z.radio.quelle.name + ' läuft.' }; },
  async 'musik.suche'(d) { const t = kurz(d.text, 80), fav = t && treffer(this.z.radio.favoriten, norm(t).split(' '))[0]; if (fav) { this.spiele(fav); return { text: `${fav.name} läuft.` }; } const { liste, zufall } = await Radio.finde(this.u.netz, t, { nurHttps: this.u.nurHttps, heimat: this.z.ort?.cc }).catch(() => { throw new Fehler('Das Senderverzeichnis antwortet gerade nicht.'); }); if (!liste.length) throw new Fehler(`Zu ${t} finde ich keinen Sender.`); const s = zufall ? liste[Math.floor(Math.random() * Math.min(8, liste.length))] : liste[0]; this.umfeld = liste.slice(0, 40); this.spiele(quelle(s)); return { text: `${s.name} läuft.` }; },
  async 'musik.podcast'(d) { const p = (await BEFEHLE['podcast.suche'].call(this, d)).liste[0]; if (!p) throw new Fehler('Diesen Podcast finde ich nicht.'); const f = await BEFEHLE['podcast.folgen'].call(this, { id: p.id }), x = f.folgen[0]; if (!x) throw new Fehler('Der Podcast hat keine Folgen.'); this.spiele(quelle({ art: 'podcast', id: p.id + '-' + x.am, name: f.name, folge: x.titel, url: x.url, logo: f.logo, dauer: x.dauer })); return { text: `Die neueste Folge von ${f.name}: ${x.titel}.` }; },
  async 'musik.klang'(d) { if (!Object.hasOwn(KLAENGE, d.klang)) throw new Fehler('Den Klang gibt es nicht.'); this.spiele({ art: 'klang', id: d.klang, name: KLAENGE[d.klang] }); return { text: KLAENGE[d.klang] + ' läuft.' }; },
  async 'musik.play'() { const r = this.z.radio, q = r.quelle || r.favoriten[0] || r.zuletzt[0]; if (!q) return BEFEHLE['musik.suche'].call(this, { text: '' }); if (q.art === 'podcast' && r.quelle === q) { r.spielt = true; r.fehler = ''; this.merke('radio'); } else this.spiele(q); }, async 'musik.pause'() { Object.assign(this.z.radio, { spielt: false, titelSeit: 0 }); this.merke('radio'); }, async 'musik.laut'(d) { this.z.radio.laut = Math.round(grenze(d.laut, 0, 100)); this.merke('radio'); },
  async 'musik.weiter'(d) { const r = this.z.radio, l = r.favoriten.some(f => f.id === r.quelle?.id) && r.favoriten.length > 1 ? r.favoriten : this.umfeld?.some(f => f.id === r.quelle?.id) ? this.umfeld : r.favoriten.length ? r.favoriten : r.zuletzt; if (l.length < 2) throw new Fehler('Merk dir ein paar Favoriten, dann kannst du durchschalten.'); const i = l.findIndex(x => x.id === r.quelle?.id); this.spiele(quelle(l[(i + (d.richtung < 0 ? -1 : 1) + l.length) % l.length])); return { text: r.quelle.name + ' läuft.' }; },
  async 'musik.favorit'(d) { const r = this.z.radio, q = d.quelle ? quelle(d.quelle) : r.quelle; if (!q || q.art === 'klang') throw new Fehler('Das lässt sich nicht merken.'); const da = r.favoriten.some(f => f.id === q.id), an = d.an ?? !da; r.favoriten = an ? da ? r.favoriten : [...r.favoriten, q].slice(-60) : r.favoriten.filter(f => f.id !== q.id); this.merke('radio'); return { an }; },
  async 'musik.stand'(d) { const r = this.z.radio; if (d.fehler) { r.fehler = kurz(d.fehler, 160); r.spielt = false; } if (d.ende) r.spielt = false; if (d.vorlauf != null) r.vorlauf = Math.round(grenze(d.vorlauf, 0, 12e4)); this.merke('radio'); }, /* Jemand tippt im Songtext auf die Zeile, die gerade gesungen wird: ab dann laufen die Untertitel mit. */
  async 'musik.gleich'(d) { this.z.radio.titelSeit = this.jetzt - grenze(d.ms, 0, 36e5); this.z.radio.versatz = 0; this.z.radio.vorlauf = 0; this.merke('radio'); }, async 'musik.versatz'(d) { this.z.radio.versatz = Math.round(grenze(d.ms, -6e4, 6e4)); this.merke('radio'); }, async 'musik.titel'(d) { this.titel(d.titel, !!d.miterlebt); },

  async 'ort.suche'(d) { return { liste: await Wetter.orte(this.u.netz, text(d.text, 80, 'Der Ort')) }; }, async 'ort.setzen'(d) { const lat = +d.lat, lon = +d.lon; if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new Fehler('Der Ort stimmt nicht.'); this.z.ort = { name: text(d.name, 40, 'Der Ort'), lat, lon, cc: kurz(d.cc, 2) }; this.z.wetter = null; this.merke('ort', 'wetter'); await this.wetter().catch(() => { throw new Fehler('Der Ort ist gespeichert, aber der Wetterdienst antwortet gerade nicht.'); }); }, async 'wetter.neu'() { await this.wetter(); },
  async 'kalender.dazu'(d) { if (!this.u.ics) throw new Fehler('Kalender verbinden geht in der App, nicht in der Vorschau.'); const u = String(d.url || '').trim().replace(/^webcal:/i, 'https:'); if (!/^https:\/\/\S{6,}$/.test(u) || u.length > 900) throw new Fehler('Das ist keine Kalender-Adresse. Sie beginnt mit https:// oder webcal://.'); if (this.z.kalender.abos.length >= 8) throw new Fehler('Mehr als 8 Kalender gehen nicht.'); const l = this.u.ics(await this.u.netz.text(u, { max: 8e6, warte: 15000 }).catch(() => { throw new Fehler('Unter dieser Adresse antwortet kein Kalender.'); }), this.jetzt, this.jetzt + 864e5), a = { id: neueId('k'), name: text(d.name || 'Kalender', 30, 'Der Name'), farbe: this.z.kalender.abos.length }; this.geheim.kalender = { ...this.geheim.kalender, [a.id]: u }; this.z.kalender.abos.push(a); await this.termine(); return { n: l.length }; },
  async 'kalender.weg'(d) { const k = this.z.kalender; k.abos = k.abos.filter(a => a.id !== d.id); k.termine = k.termine.filter(t => t.abo !== d.id); delete this.geheim.kalender?.[d.id]; this.merke('kalender'); },

  async 'ayvo.frage'(d, wer) { return this.frage(d.text, { ...wer, stimme: true }); }, async 'ayvo.leeren'() { this.z.chat = []; this.merke('chat'); }, async 'app.oeffnen'(d) { return { oeffne: kurz(d.app, 20) }; },
  async 'ki.einrichten'(d) { const url = String(d.url || '').trim().replace(/\/+$/, ''); if (url && !/^https?:\/\/[^\s]+$/.test(url)) throw new Fehler('Die Adresse der KI stimmt nicht.'); const alt = { ki: this.geheim.ki, url: this.z.einst.kiUrl, m: this.z.einst.kiModell }; if (d.aus) { this.z.einst.kiAn = false; this.geheim.ki = ''; this.merke('einst', 'hatKi'); return {}; } if (d.schluessel) this.geheim.ki = String(d.schluessel).trim().slice(0, 300); Object.assign(this.z.einst, { kiUrl: url, kiModell: kurz(d.modell, 80) }); if (!url && !this.geheim.ki) throw new Fehler('Trag den API-Schlüssel der Ayvo KI ein.'); try { const r = await KI.frage(this.u, this.z.einst, this.geheim.ki, this.sicht(), 'Sag in einem kurzen Satz Hallo.', []); this.z.einst.kiAn = true; this.merke('einst', 'hatKi'); return { text: r.text }; } catch (e) { this.geheim.ki = alt.ki; this.z.einst.kiUrl = alt.url; this.z.einst.kiModell = alt.m; throw new Fehler('Die Verbindung zur KI klappt nicht: ' + kurz(e.message, 120)); } },
  async 'durchsage'(d, wer) { const t = text(d.text, 240, 'Der Text'); this.ereignis({ art: 'durchsage', text: t, von: wer.name || 'Handy' }); if (!wer.auto) this.melde('handy', 'Nachricht von ' + (wer.name || 'Handy'), t); },
  async 'meldung.weg'(d) { this.z.meldungen = d.alle ? [] : this.z.meldungen.filter(m => m.id !== d.id); this.merke('meldungen'); },
  async 'einst.setzen'(d) {
    const e = this.z.einst, B = ['fertig', 'demo', 'stimme', 'antwort', 'untertitel', 'nachtAn', 'urlaub'], W = { thema: ['auto', 'hell', 'dunkel'], himmel: ['echt', 'nacht', 'morgen', 'tag', 'abend', 'foto', 'eigen'], uhr: ['duenn', 'fett', 'breit', 'zeiger'] }, N = { schlaf: [0, 120], nachtVon: [0, 23], nachtBis: [0, 23], hell: [10, 100] };
    for (const k in d) { if (B.includes(k)) e[k] = !!d[k]; else if (W[k]) { if (W[k].includes(d[k])) e[k] = d[k]; } else if (N[k]) e[k] = Math.round(grenze(d[k], ...N[k])); else if (k === 'name') e.name = kurz(d.name, 24); else if (k === 'dock' || k === 'widgets') e[k] = (Array.isArray(d[k]) ? d[k] : []).map(x => kurz(x, 20)).slice(0, k === 'dock' ? 6 : 16); } this.merke('einst', 'geraete');
  },
  async 'handy.code'() { if (!this.fern) throw new Fehler('In der Vorschau kann man kein Handy verbinden. Das geht in der App.'); return this.fern.code(); }, async 'handy.recht'(d) { finde(this.z.handys, d.id, 'Das Handy').recht = d.recht === 'gast' ? 'gast' : 'voll'; this.fern?.neuAnmelden(d.id); this.merke('handys'); },
  async 'handy.weg'(d) { this.z.handys = this.z.handys.filter(h => h.id !== d.id); delete this.geheim.handys[d.id]; this.fern?.raus(d.id); this.merke('handys'); await this.sichern(); },
  async 'system.zuruecksetzen'(d) { if (d.sicher !== 'JA') throw new Fehler('Bitte bestätigen.'); this.fern?.stopp(); this.z = STANDARD(); this.geheim = { hue: {}, ha: null, ki: '', handys: {}, raum: '' }; this.merke(...Object.keys(this.z)); await this.sichern(); }
};
export const BEFEHLSNAMEN = Object.keys(BEFEHLE); export { sprechDauer };
