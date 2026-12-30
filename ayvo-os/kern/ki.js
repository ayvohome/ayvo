/* Verbindung zur großen KI. Standard ist die Ayvo KI, es geht aber jede Schnittstelle nach dem OpenAI-Muster,
   zum Beispiel ein eigenes Modell mit Ollama im Heimnetz.
   Die KI bekommt den Stand des Hauses und darf Aktionen vorschlagen. Ausgeführt wird nur, was auf der Liste steht. */
import { kurz, grenze } from './hilfe.js';
export const AYVO_KI = 'https://ayvo-ki-two.vercel.app/api/v1';
export const DARF = new Set(['geraet.setzen', 'szene.los', 'musik.suche', 'musik.podcast', 'musik.pause', 'musik.play', 'musik.laut', 'musik.klang', 'timer.neu', 'wecker.speichern', 'liste.dazu', 'ablauf.speichern', 'app.oeffnen', 'spaeter']);
const REGELN = `Du bist Ayvo, die Stimme in einem Smart Home. Antworte auf Deutsch, freundlich und kurz, meist ein bis zwei Sätze, ohne Sternchen und Emojis, denn deine Antwort wird vorgelesen.
Wenn du etwas im Haus tun sollst, schreib als allerletzte Zeile TUN: und dahinter eine JSON-Liste. Sonst keine TUN-Zeile. Erfinde keine Geräte.
Erlaubt: ["geraet.setzen",{"id":"...","an":true,"hell":0-100,"farbe":"#rrggbb","ct":0-100 kalt bis warm,"soll":Grad,"pos":0-100 Rollladen offen}] (nur nötige Felder), ["szene.los",{"id":"..."}], ["musik.suche",{"text":"Jazz aus Frankreich"}], ["musik.podcast",{"text":"..."}], ["musik.pause",{}], ["musik.laut",{"laut":0-100}], ["timer.neu",{"ms":600000,"name":""}], ["wecker.speichern",{"h":7,"m":0,"tage":[1,2,3,4,5],"an":true}], ["liste.dazu",{"liste":"Einkauf","text":"Milch"}], ["app.oeffnen",{"app":"radio"}], ["ablauf.speichern",{"name":"...","an":true,"wenn":{"art":"zeit","h":22,"m":0,"tage":[]} oder {"art":"sonne","was":"unter" oder "auf","versatz":Minuten} oder {"art":"geraet","id":"...","ist":"an" oder "aus"},"tu":[weitere Aktionen]}].
Bei Stimmungen wie "mach es gemütlich" oder "mir ist kalt" wähle selbst passende Geräte. Türschlösser darfst du nie entsperren.`;
export function lage(z) {
  const d = new Date(), g = z.geraete.slice(0, 90).map(x => [x.id, x.name, x.raum, x.art, x.art === 'sensor' ? `${x.wert}${x.einheit || ''}` : x.art === 'thermostat' ? `${x.ist}/${x.soll} Grad` : x.art === 'rollladen' ? `${x.pos}% offen` : (x.an ? 'an' : 'aus') + (x.kann?.hell ? ` ${x.hell}%` : ''), Object.keys(x.kann || {}).filter(k => x.kann[k] && ['hell', 'farbe', 'ct'].includes(k)).join('+')].join('|'));
  return `Verstanden. Jetzt: ${d.toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}.${z.einst.name ? ` Die Person heißt ${z.einst.name}.` : ''}${z.ort ? ` Ort: ${z.ort.name}.` : ''}${z.wetter ? ` Wetter: ${Math.round(z.wetter.jetzt.t)} Grad, ${z.wetter.jetzt.wort}, heute ${z.wetter.tage[0].min} bis ${z.wetter.tage[0].max}.` : ''}
Geräte (id|Name|Raum|Art|Stand|kann):\n${g.join('\n') || 'keine'}\nSzenen: ${z.szenen.map(s => s.id + '=' + s.name).join(', ')}\nListen: ${z.listen.map(l => l.name + ': ' + l.punkte.filter(p => !p.ab).slice(0, 15).map(p => p.text).join(', ')).join(' / ')}\nMusik: ${z.radio.spielt ? z.radio.quelle?.name + (z.radio.titel ? ', ' + z.radio.titel : '') : 'aus'}`.slice(0, 12000);
}
export function zerlege(a) {
  a = String(a || ''); const i = a.search(/^\s*(?:\*\*)?TUN(?:\*\*)?\s*:/m); let tu = [], text = i < 0 ? a : a.slice(0, i);
  if (i >= 0) { const r = a.slice(i), von = r.indexOf('['), bis = r.lastIndexOf(']'); try { const j = JSON.parse(r.slice(von, bis + 1)); tu = typeof j[0] === 'string' ? [j] : j; } catch { return { text: text.trim(), tu: [], kaputt: true }; } }
  tu = (Array.isArray(tu) ? tu : []).filter(x => Array.isArray(x) && DARF.has(x[0]) && x[1] && typeof x[1] === 'object').slice(0, 40); return { text: text.replace(/\*\*|^#+\s*/gm, '').trim(), tu };
}
export async function frage(umwelt, einst, schluessel, z, text, verlauf) {
  const url = (einst.kiUrl || AYVO_KI).replace(/\/+$/, ''), ayvo = url === AYVO_KI, messages = [...verlauf.slice(-3).flatMap(v => [{ role: 'user', content: v.f }, { role: 'assistant', content: v.a.slice(0, 1500) }]).slice(-4), { role: 'user', content: REGELN.slice(0, 1990) }, { role: 'assistant', content: lage(z) }, { role: 'user', content: kurz(text, 900) }];
  if (!ayvo) messages.unshift({ role: 'system', content: REGELN }); const opt = { methode: 'POST', daten: { model: einst.kiModell || (ayvo ? 'ayvo-1' : ''), messages, ...(ayvo ? { internet: true } : { temperature: .4 }) }, kopf: schluessel ? { authorization: 'Bearer ' + schluessel } : {}, warte: 60000, eigene: true };
  const r = await umwelt.ki(url + '/chat/completions', opt), a = r?.choices?.[0]?.message?.content; if (!a) throw new Error('Die KI hat nichts geantwortet.'); return zerlege(a);
}
export const pruefeGrad = v => grenze(v, 5, 30);

/* Ohne KI-Schlüssel: Wissensfragen beantwortet Wikipedia. */
export async function wissen(netz, text) {
  let m = text.trim().replace(/[?!.]+$/, '').match(/^(?:wer|was|wo|wann|welche[rs]?|wie|erz[äa]hl\w* (?:mir )?(?:etwas |was )?(?:über|von))\s*(?:(?:ist|sind|war|waren|liegt|bedeutet|hei(?:ß|ss)t|war denn|genau|eigentlich)\s+)*(?:der|die|das|ein|eine|einen)?\s*(.+)$/i), q = m ? m[1] : text; if (kurz(q).length < 2) return null;
  const r = await netz.json('https://de.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: kurz(q, 120), gsrlimit: 1, prop: 'extracts', exintro: 1, explaintext: 1, exsentences: 3, redirects: 1 }), { warte: 8000 }), p = Object.values(r?.query?.pages || {})[0]; if (!p?.extract) return null;
  const t = p.extract.replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)/g, '').replace(/\s+/g, ' ').trim(); return t.length > 380 ? t.slice(0, t.lastIndexOf('. ', 380) + 1) || t.slice(0, 380) : t;
}
