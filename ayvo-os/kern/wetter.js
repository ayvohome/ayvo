/* Wetter vom norwegischen Wetterdienst (MET Norway, CC BY 4.0), weltweit und ohne Konto. */
import { kurz, tagKey } from './hilfe.js';
const WORTE = { clearsky: 'Klar', fair: 'Heiter', partlycloudy: 'Teils bewölkt', cloudy: 'Bewölkt', fog: 'Nebel', lightrain: 'Leichter Regen', rain: 'Regen', heavyrain: 'Starker Regen', lightsleet: 'Leichter Schneeregen', sleet: 'Schneeregen', heavysleet: 'Starker Schneeregen', lightsnow: 'Leichter Schneefall', snow: 'Schnee', heavysnow: 'Starker Schneefall' };
/* Aus vielen Symbolen werden die paar Arten, die der Himmel und die Icons kennen. */
export function art(symbol) {
  const s = String(symbol || '').replace(/_(day|night|polartwilight)$/, ''), nacht = /_night$/.test(symbol || ''), gewitter = /thunder/.test(s), basis = s.replace(/andthunder$/, '').replace('showers', '');
  const a = gewitter ? 'gewitter' : /snow|sleet/.test(s) ? 'schnee' : /rain/.test(s) ? 'regen' : s === 'fog' ? 'nebel' : s === 'cloudy' ? 'wolken' : s === 'partlycloudy' ? 'teils' : 'klar';
  return { art: a, nacht, wort: gewitter ? 'Gewitter' : WORTE[basis] || 'Klar', stark: /heavy/.test(s) ? 1 : /light/.test(s) ? .35 : .65 };
}
export function lese(j) {
  const r = j.properties.timeseries, je = r.map(x => { const d = x.data.instant.details, n = x.data.next_1_hours || x.data.next_6_hours; return { am: Date.parse(x.time), t: Math.round(d.air_temperature * 10) / 10, wind: Math.round((d.wind_speed || 0) * 3.6), richtung: Math.round(d.wind_from_direction || 0), feuchte: Math.round(d.relative_humidity || 0), wolken: Math.round(d.cloud_area_fraction || 0), uv: d.ultraviolet_index_clear_sky || 0, regen: n?.details?.precipitation_amount || 0, std: x.data.next_1_hours ? 1 : 6, symbol: n?.summary?.symbol_code || '' }; }).filter(x => x.symbol);
  const tage = new Map(); for (const x of je) { const k = tagKey(new Date(x.am)); (tage.get(k) || tage.set(k, []).get(k)).push(x); }
  const jetzt = je[0], w = jetzt.wind, gef = jetzt.t <= 10 && w > 4.8 ? 13.12 + .6215 * jetzt.t - 11.37 * w ** .16 + .3965 * jetzt.t * w ** .16 : jetzt.t;
  return {
    am: Date.now(), jetzt: { ...jetzt, gefuehlt: Math.round(gef), ...art(jetzt.symbol) }, stunden: je.filter(x => x.std === 1).slice(0, 36).map(x => ({ am: x.am, t: Math.round(x.t), regen: x.regen, ...art(x.symbol) })),
    tage: [...tage].slice(0, 9).map(([k, l]) => { const mittag = l.reduce((a, x) => Math.abs(new Date(x.am).getHours() - 13) < Math.abs(new Date(a.am).getHours() - 13) ? x : a), nass = l.filter(x => x.regen > .3), s = nass.length > l.length / 3 ? nass.sort((a, b) => b.regen - a.regen)[0] : mittag; return { tag: k, am: mittag.am, min: Math.round(Math.min(...l.map(x => x.t))), max: Math.round(Math.max(...l.map(x => x.t))), regen: Math.round(l.reduce((a, x) => a + x.regen, 0) * 10) / 10, wind: Math.max(...l.map(x => x.wind)), ...art(s.symbol), nacht: false }; })
  };
}
export const hole = async (netz, ort) => lese(await netz.json(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${ort.lat.toFixed(2)}&lon=${ort.lon.toFixed(2)}`, { warte: 12000 }));
export async function orte(netz, text) {
  const r = await netz.json('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q: kurz(text, 80), format: 'jsonv2', limit: 6, 'accept-language': 'de', addressdetails: 1, featureType: 'settlement' }), { warte: 9000 });
  return r.map(x => { const a = x.address || {}; return { name: kurz(a.city || a.town || a.village || a.municipality || x.name, 40), wo: [a.state, a.country].filter(Boolean).join(', ').slice(0, 60), lat: +x.lat, lon: +x.lon, cc: kurz(a.country_code, 2).toUpperCase() }; }).filter(o => o.name && Number.isFinite(o.lat + o.lon));
}
const wt = d => new Date(d).toLocaleDateString('de-DE', { weekday: 'long' });
export function sage(s, w, ort) {
  if (!w) return 'Ich kenne deinen Ort noch nicht. Stell ihn in der App Wetter ein.'; const regenFrage = /\b(regen\w*|regnet|schirm|schnei\w*|nass)\b/.test(s), i = /\buebermorgen\b/.test(s) ? 2 : /\bmorgen\b/.test(s) && !/heute|guten/.test(s) ? 1 : w.tage.findIndex((t, n) => n && s.includes(wt(t.am).toLowerCase())), t = i > 0 && w.tage[i];
  if (t) return regenFrage ? `${wt(t.am)}: ${t.regen >= .5 ? `ja, etwa ${String(t.regen).replace('.', ',')} Millimeter` : 'nein, es bleibt trocken'}.` : `${i === 1 ? 'Morgen' : wt(t.am)} in ${ort.name}: ${t.wort}, ${t.min} bis ${t.max} Grad${t.regen >= 1 ? `, ${String(t.regen).replace('.', ',')} Millimeter Regen` : ''}.`;
  if (/\bwochenende\b/.test(s)) { const l = w.tage.filter(x => [0, 6].includes(new Date(x.am).getDay())).slice(0, 2); return l.map(x => `${wt(x.am)}: ${x.wort}, bis ${x.max} Grad`).join('. ') + '.'; }
  const n = w.stunden.slice(0, 12).find(x => x.regen > .1); if (regenFrage) return n ? `Ja, ab ${new Date(n.am).getHours()} Uhr: ${n.wort}.` : 'Nein, in den nächsten 12 Stunden bleibt es trocken.';
  return `In ${ort.name} sind es ${Math.round(w.jetzt.t)} Grad, ${w.jetzt.wort.toLowerCase()}. Heute ${w.tage[0].min} bis ${w.tage[0].max} Grad${n ? `, ab ${new Date(n.am).getHours()} Uhr ${n.wort}` : ''}.`;
}
