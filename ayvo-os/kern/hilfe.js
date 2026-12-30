/* Kleine Helfer, die überall gleich laufen: im Gerät, im Browser und in den Tests. */
export const neueId = (vor = '') => vor + [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
export const grenze = (v, von, bis) => Math.max(von, Math.min(bis, Number.isFinite(+v) ? +v : von));
export const kurz = (t, n = 60) => String(t ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const kopie = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
export class Fehler extends Error {}
export const zwei = n => String(n).padStart(2, '0');
export const uhrText = (h, m) => zwei(h) + ':' + zwei(m);
export const tagKey = d => d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate());

/* Ort und Uhrzeit laufen immer nach der Zeitzone des Geräts. */
export function sonnenzeiten(datum, lat, lon) {
  const rad = Math.PI / 180, tag = Math.floor(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate(), 12) / 864e5) - 10957.5 + .5;
  const n = Math.round(tag - .0009 + lon / 360), J = n + .0009 - lon / 360;
  const M = (357.5291 + .98560028 * J) % 360, C = 1.9148 * Math.sin(M * rad) + .02 * Math.sin(2 * M * rad) + .0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360, mittag = J + .0053 * Math.sin(M * rad) - .0069 * Math.sin(2 * L * rad);
  const dek = Math.asin(Math.sin(L * rad) * Math.sin(23.44 * rad));
  const w = (Math.sin(-.833 * rad) - Math.sin(lat * rad) * Math.sin(dek)) / (Math.cos(lat * rad) * Math.cos(dek));
  const ms = j => new Date((j + 10957.5) * 864e5);
  if (w > 1) return { auf: null, unter: null, nacht: true, mittag: ms(mittag) };
  if (w < -1) return { auf: null, unter: null, nacht: false, mittag: ms(mittag) };
  const h = Math.acos(w) / rad / 360;
  return { auf: ms(mittag - h), unter: ms(mittag + h), nacht: false, mittag: ms(mittag) };
}
/* Höhe der Sonne über dem Horizont in Grad, damit der Himmel auf dem Display zum echten passt. */
export function sonnenhoehe(d, lat, lon) {
  const rad = Math.PI / 180, t = d / 864e5 - 10957.5, M = (357.5291 + .98560028 * t) * rad;
  const L = M + (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M)) * rad + (180 + 102.9372) * rad, e = 23.4397 * rad;
  const dek = Math.asin(Math.sin(L) * Math.sin(e)), ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
  const H = (280.16 + 360.9856235 * t) * rad + lon * rad - ra;
  return Math.asin(Math.sin(lat * rad) * Math.sin(dek) + Math.cos(lat * rad) * Math.cos(dek) * Math.cos(H)) / rad;
}
export function farbeZuRgb(hex) { const n = parseInt(String(hex).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
export function rgbZuFarbe(r, g, b) { return '#' + [r, g, b].map(x => Math.round(grenze(x, 0, 255)).toString(16).padStart(2, '0')).join(''); }
export function farbeZuHs(hex) {
  const [r, g, b] = farbeZuRgb(hex).map(x => x / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0; if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, max ? d / max * 100 : 0];
}
export function hsZuFarbe(h, s) {
  const c = s / 100, x = c * (1 - Math.abs(h / 60 % 2 - 1)), m = 1 - c, i = Math.floor(h / 60) % 6;
  const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][i];
  return rgbZuFarbe((r + m) * 255, (g + m) * 255, (b + m) * 255);
}
