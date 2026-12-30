/* Radio: über 70.000 Sender aus dem offenen Verzeichnis radio-browser.info. */
import { kurz } from './hilfe.js';
import { norm } from './verstehen.js';
const SERVER = ['https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info', 'https://all.api.radio-browser.info'];
let erster = 0;
export async function frag(netz, pfad) {
  let fehler; for (let i = 0; i < SERVER.length; i++) try { const r = await netz.json(SERVER[(erster + i) % SERVER.length] + pfad, { warte: 9000 }); erster = (erster + i) % SERVER.length; return r; } catch (e) { fehler = e; } throw fehler;
}
export function sender(x) {
  const url = String(x.url_resolved || x.url || ''); if (!/^https?:\/\//.test(url) || x.hls) return null; const name = kurz(x.name, 60).replace(/^[\s\-_.*#]+/, ''); if (!name) return null;
  return { art: 'radio', id: kurz(x.stationuuid, 40), name, url: url.slice(0, 600), logo: /^https:\/\//.test(x.favicon || '') ? String(x.favicon).slice(0, 400) : '', land: kurz(x.country, 40), cc: kurz(x.countrycode, 2).toUpperCase(), ort: kurz(x.state, 40), tags: kurz(x.tags, 200).split(',').map(t => t.trim()).filter(Boolean).slice(0, 4), kbps: +x.bitrate || 0, codec: kurz(x.codec, 8) };
}
const Q = o => new URLSearchParams(o).toString();
/* nurHttps: Webseiten dürfen keine unverschlüsselten Sender abspielen, das Gerät schon. */
export async function suche(netz, { text = '', land = '', genre = '', ab = 0, menge = 40, nurHttps = false } = {}) {
  const q = { hidebroken: true, order: 'clickcount', reverse: true, limit: Math.min(100, menge) + 10, offset: Math.max(0, ab | 0) }; if (text) q.name = kurz(text, 60); if (/^[A-Z]{2}$/.test(land)) q.countrycode = land; if (genre) { q.tag = kurz(genre, 40).toLowerCase(); q.tagExact = 'false'; } if (nurHttps) q.is_https = true;
  const l = (await frag(netz, '/json/stations/search?' + Q(q))).map(sender).filter(Boolean), da = new Set();
  return l.filter(s => { const k = norm(s.name) + s.cc; return da.has(k) ? false : da.add(k); });
}
export const mitId = async (netz, id) => /^[0-9a-f-]{36}$/i.test(id) ? sender((await frag(netz, '/json/stations/byuuid/' + id))[0] || {}) : null;
export async function laender(netz) { return (await frag(netz, '/json/countries?hidebroken=true&order=stationcount&reverse=true')).filter(l => /^[A-Z]{2}$/.test(l.iso_3166_1)).map(l => ({ cc: l.iso_3166_1, n: l.stationcount })); }

export const GENRES = [['pop', 'Pop'], ['rock', 'Rock'], ['80s', '80er'], ['90s', '90er'], ['jazz', 'Jazz'], ['classical', 'Klassik'], ['hip hop', 'Hip-Hop'], ['electronic', 'Elektro'], ['house', 'House'], ['techno', 'Techno'], ['lounge', 'Lounge'], ['chillout', 'Chillout'], ['lofi', 'Lo-Fi'], ['news', 'Nachrichten'], ['talk', 'Talk'], ['schlager', 'Schlager'], ['metal', 'Metal'], ['soul', 'Soul'], ['reggae', 'Reggae'], ['country', 'Country'], ['latin', 'Latin'], ['indie', 'Indie'], ['blues', 'Blues'], ['funk', 'Funk'], ['disco', 'Disco'], ['kids', 'Kinder'], ['christmas', 'Weihnachten'], ['oldies', 'Oldies'], ['70s', '70er'], ['ambient', 'Ambient'], ['punk', 'Punk'], ['k-pop', 'K-Pop'], ['trance', 'Trance'], ['folk', 'Folk']];
const SYN = { klassische: 'classical', klassisch: 'classical', elektronische: 'electronic', edm: 'electronic', rap: 'hip hop', deutschrap: 'deutschrap', hiphop: 'hip hop', hop: 'hip hop', entspannte: 'chillout', entspanntes: 'chillout', ruhige: 'chillout', chill: 'chillout', chillige: 'chillout', sport: 'sports', fussball: 'football', weihnachtsmusik: 'christmas', weihnachtslieder: 'christmas', kindermusik: 'kids', kinderlieder: 'kids', volksmusik: 'volksmusik', achtziger: '80s', neunziger: '90s', siebziger: '70s', '80er': '80s', '90er': '90s', '70er': '70s', '60er': '60s', '2000er': '2000s', kpop: 'k-pop', oper: 'opera', piano: 'piano', klavier: 'piano', arbeiten: 'lofi', lernen: 'lofi', party: 'party', gute: '', laune: 'pop' };
const LAENDER = { deutschland: 'DE', deutsche: 'DE', oesterreich: 'AT', schweiz: 'CH', frankreich: 'FR', franzoesische: 'FR', italien: 'IT', italienische: 'IT', spanien: 'ES', spanische: 'ES', portugal: 'PT', england: 'GB', grossbritannien: 'GB', britische: 'GB', irland: 'IE', schottland: 'GB', holland: 'NL', niederlande: 'NL', belgien: 'BE', polen: 'PL', polnische: 'PL', tschechien: 'CZ', ungarn: 'HU', kroatien: 'HR', griechenland: 'GR', griechische: 'GR', tuerkei: 'TR', tuerkische: 'TR', russland: 'RU', russische: 'RU', ukraine: 'UA', schweden: 'SE', norwegen: 'NO', daenemark: 'DK', finnland: 'FI', island: 'IS', amerika: 'US', usa: 'US', kanada: 'CA', mexiko: 'MX', brasilien: 'BR', brasilianische: 'BR', argentinien: 'AR', kolumbien: 'CO', kuba: 'CU', jamaika: 'JM', japan: 'JP', japanische: 'JP', china: 'CN', korea: 'KR', indien: 'IN', indische: 'IN', australien: 'AU', neuseeland: 'NZ', suedafrika: 'ZA', nigeria: 'NG', aegypten: 'EG', marokko: 'MA', rumaenien: 'RO', bulgarien: 'BG', serbien: 'RS', bosnien: 'BA', albanien: 'AL', thailand: 'TH' };
/* "Jazz aus Frankreich", "FM4", "Radio Bob": erst Land und Richtung erkennen, sonst nach dem Namen suchen. */
export async function finde(netz, text, opt = {}) {
  const w = norm(text).split(' ').filter(Boolean); let land = '', genre = ''; const rest = [];
  for (const x of w) { if (LAENDER[x]) land = LAENDER[x]; else { const g = Object.hasOwn(SYN, x) ? SYN[x] : GENRES.find(([k, n]) => k === x || norm(n).replace(/ /g, '') === x)?.[0]; if (g) genre = g; else if (g === undefined && !['aus', 'radio', 'musik', 'sender'].includes(x)) rest.push(x); } }
  if (!rest.length && (genre || land)) return { liste: await suche(netz, { ...opt, genre, land }), zufall: true };
  if (!w.length) return { liste: await suche(netz, { ...opt, land: opt.heimat || 'DE' }), zufall: false };
  let l = await suche(netz, { ...opt, text }); if (!l.length && w.length > 1) l = await suche(netz, { ...opt, text: text.replace(/\bradio\b/ig, '').trim() }); if (!l.length && rest.length === 1) l = await suche(netz, { ...opt, genre: rest[0] });
  const ziel = norm(text).replace(/ |radio/g, ''), rang = s => { const n = norm(s.name).replace(/ |radio/g, ''); return n === ziel ? 0 : n.startsWith(ziel) ? 1 : 2; }; return { liste: l.map((s, i) => [rang(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]), zufall: false };
}

/* Podcasts: Suche über das offene Verzeichnis von Apple, Folgen direkt aus dem Feed des Podcasts. */
export async function podcasts(netz, text) {
  const r = await netz.json('https://itunes.apple.com/search?' + Q({ media: 'podcast', limit: 24, country: 'DE', term: kurz(text, 60) }));
  return (r.results || []).filter(p => /^https?:/.test(p.feedUrl || '')).map(p => ({ id: String(p.collectionId), name: kurz(p.collectionName, 80), von: kurz(p.artistName, 60), logo: /^https:/.test(p.artworkUrl600 || '') ? p.artworkUrl600.replace('600x600', '300x300') : '' }));
}
export async function folgen(netz, id) {
  if (!/^\d{4,14}$/.test(id)) throw new Error('Diesen Podcast gibt es nicht.'); const p = (await netz.json('https://itunes.apple.com/lookup?id=' + id)).results?.[0]; if (!p?.feedUrl) throw new Error('Diesen Podcast gibt es nicht.');
  return { name: kurz(p.collectionName, 80), logo: (p.artworkUrl600 || '').replace('600x600', '300x300'), folgen: ausFeed(await netz.text(p.feedUrl, { max: 12e6, warte: 15000 })) };
}
const klar = t => kurz(String(t || '').replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[n]), 300);
export function ausFeed(xml) {
  const l = []; for (const m of String(xml).matchAll(/<item[\s>][\s\S]*?<\/item>/g)) {
    const i = m[0], hol = n => i.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`))?.[1] || '', url = klar(i.match(/<enclosure[^>]*\burl=["']([^"']+)/)?.[1]).trim(); if (!/^https?:\/\//.test(url)) continue;
    const d = klar(hol('itunes:duration')), s = /^\d+$/.test(d) ? +d : d.split(':').reduce((a, x) => a * 60 + (+x || 0), 0); l.push({ url: url.slice(0, 900), titel: klar(hol('title')).slice(0, 140), text: klar(hol('description')).slice(0, 220), am: Date.parse(klar(hol('pubDate'))) || 0, dauer: s }); if (l.length >= 60) break;
  } return l;
}

/* Songtext und Cover zum laufenden Titel. */
export function zerlege(t) {
  t = kurz(t, 160).replace(/\s*[\[(](official|remaster|radio edit|live|lyric|video|explicit)[^\])]*[\])]/ig, ''); const m = t.match(/^(.{2,80}?)\s+[-–—|:]\s+(.{2,100})$/); if (!m || /^(www\.|https?:|werbung|nachrichten|news|jingle|advert)/i.test(t)) return null;
  return { kuenstler: m[1].trim(), titel: m[2].trim() };
}
export function ausLrc(t) { const l = []; for (const z of String(t || '').split('\n')) for (const m of z.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) l.push([Math.round((m[1] * 60 + +m[2]) * 1000), kurz(z.replace(/\[[^\]]*\]/g, ''), 160)]); return l.sort((a, b) => a[0] - b[0]).slice(0, 250); }
export async function lied(netz, t) {
  const l = zerlege(t); if (!l) return null; const q = Q({ artist_name: l.kuenstler, track_name: l.titel });
  const [text, cover] = await Promise.all([
    netz.json('https://lrclib.net/api/search?' + q, { warte: 9000 }).then(r => (Array.isArray(r) ? r : []).sort((a, b) => !!b.syncedLyrics - !!a.syncedLyrics)[0] || null, () => null),
    netz.json('https://musicbrainz.org/ws/2/recording?' + Q({ fmt: 'json', limit: 12, query: `artist:"${l.kuenstler.replace(/["\\]/g, '')}" AND recording:"${l.titel.replace(/["\\]/g, '')}"` }), { warte: 9000 }).then(async r => { const g = new Map(); for (const x of (r.recordings || []).flatMap(y => y.releases || [])) { const k = x['release-group']; if (k?.id && !g.has(k.id)) g.set(k.id, (k['secondary-types'] ? 2 : 0) + (k['primary-type'] === 'Album' ? 0 : 1)); } for (const [id] of [...g].sort((a, b) => a[1] - b[1]).slice(0, 3)) { const c = await netz.json(`https://coverartarchive.org/release-group/${encodeURIComponent(id)}`, { warte: 7000 }).catch(() => null), b = c?.images?.find(i => i.front)?.thumbnails, u = b?.['500'] || b?.large || b?.small; if (u) return u.replace(/^http:/, 'https:'); } return ''; }).catch(() => '')
  ]);
  return { ...l, cover: cover || '', zeilen: ausLrc(text?.syncedLyrics), text: String(text?.plainLyrics || '').slice(0, 6000), dauer: (text?.duration || 0) * 1000 };
}
