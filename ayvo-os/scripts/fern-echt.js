/* Prüft die Handy-Verbindung über die echten Vermittler im Internet. Aufruf: node scripts/fern-echt.js */
import { Zentrale } from '../kern/zentrale.js'; import { einrichten } from '../test/haus.js'; import { FernDisplay, FernHandy, VERMITTLER } from '../kern/fern.js';
const eins = async v => {
  const z = einrichten(new Zentrale({ netz: { json: async () => ({}), text: async () => '' } })), d = new FernDisplay(z, { webseite: 'https://ayvo-os.vercel.app/fern', vermittler: [v] }), h = new FernHandy({ vermittler: [v], bei() {} }), t = Date.now();
  try { const c = await z.befehl('handy.code'), zugang = await h.koppeln(c.link, 'Test'); const f = new FernHandy({ vermittler: [v], bei: art => art === 'da' && da() }); let da; const drin = new Promise(ok => da = ok); await f.anmelden(zugang); await drin; const l = z.alle().find(x => x.name === 'TV-Licht'), t1 = Date.now(); await f.befehl('geraet.setzen', { id: l.id, an: !l.an }); console.log('[fern]', v, 'ok, verbunden nach', t1 - t, 'ms, Schalten', Date.now() - t1, 'ms'); f.stopp(); return true; }
  catch (e) { console.log('[fern]', v, 'FEHLER', e.message); return false; } finally { h.stopp(); d.stopp(); z.stopp(); }
};
const uhr = new Promise(ok => setTimeout(() => ok([]), 45000)), r = await Promise.race([Promise.all(VERMITTLER.map(eins)), uhr]); process.exit(r.some(Boolean) ? 0 : 1);
