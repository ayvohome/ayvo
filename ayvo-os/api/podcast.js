/* Podcasts für die Vorschau im Browser. Fragt nur das Podcast-Verzeichnis und den dort eingetragenen Feed ab, nie eine Adresse vom Besucher. */
import { podcasts, folgen } from '../kern/radio.js'; import { netz } from '../server/netz.js';
const zahl = new Map(), MAX = 30;
function zuViel(ip) { const jetzt = Date.now(); if (zahl.size > 5000) for (const [k, v] of zahl) if (v.bis < jetzt) zahl.delete(k); const v = zahl.get(ip); if (!v || v.bis < jetzt) { if (zahl.size > 20000) return true; zahl.set(ip, { n: 1, bis: jetzt + 60000 }); return false; } return ++v.n > MAX; }
export default async function podcast(anfrage, antwort) {
  const ende = (c, o, halt = 'no-store') => { antwort.statusCode = c; antwort.setHeader('content-type', 'application/json; charset=utf-8'); antwort.setHeader('cache-control', halt); antwort.end(JSON.stringify(o)); };
  if (anfrage.method !== 'GET') return ende(405, { fehler: 'Das geht hier nicht.' });
  if (zuViel(String(anfrage.headers['x-real-ip'] || anfrage.socket?.remoteAddress || '?'))) return ende(429, { fehler: 'Zu viele Anfragen. Warte kurz.' });
  const f = new URL(anfrage.url, 'http://x').searchParams, q = (f.get('q') || '').trim(), id = f.get('id') || '';
  try {
    if (/^\d{4,14}$/.test(id)) return ende(200, await folgen(netz, id), 'public, s-maxage=1800');
    if (q.length > 1 && q.length <= 60) return ende(200, { liste: await podcasts(netz, q) }, 'public, s-maxage=3600');
    return ende(400, { fehler: 'Sag mir, welchen Podcast du suchst.' });
  } catch (e) { console.error('[podcast]', e.message); return ende(502, { fehler: 'Das Podcast-Verzeichnis antwortet gerade nicht.' }); }
}
