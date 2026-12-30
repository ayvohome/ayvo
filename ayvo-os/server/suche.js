/* Schaut, welche Geräte im eigenen WLAN auf Port 80 antworten. Nur eigene private Netze, höchstens 254 Adressen je Netz. */
import os from 'node:os'; import net from 'node:net'; import { heim } from './netz.js';
const offen = (ip, port, ms = 700) => new Promise(ok => { const s = net.connect({ host: ip, port }); const ende = a => { s.destroy(); ok(a); }; s.setTimeout(ms, () => ende(false)); s.on('connect', () => ende(true)); s.on('error', () => ende(false)); });
export async function suche(melde) {
  const netze = new Set(), eigen = new Set(); for (const [n, l] of Object.entries(os.networkInterfaces())) if (!/^(docker|veth|br-|vEthernet|vmnet|tun|tap|utun)/i.test(n)) for (const a of l) if (a.family === 'IPv4' && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) { netze.add(a.address.split('.').slice(0, 3).join('.')); eigen.add(a.address); }
  if (!netze.size) throw new Error('Ich finde kein WLAN. Ist das Gerät mit deinem Netz verbunden?'); const alle = [...netze].slice(0, 3).flatMap(n => Array.from({ length: 254 }, (_, i) => `${n}.${i + 1}`)).filter(ip => !eigen.has(ip)), ips = [], has = []; let i = 0, n = 0;
  await Promise.all(Array.from({ length: 64 }, async () => { while (i < alle.length) { const ip = alle[i++]; const [a, b] = await Promise.all([offen(ip, 80), offen(ip, 8123)]); if (a) ips.push(ip); if (b) has.push(ip); if (++n % 20 === 0) melde(.3 * n / alle.length); } }));
  const ha = []; for (const ip of has) if ((await heim.json(`http://${ip}:8123/manifest.json`, { warte: 2500 }).catch(() => null))?.name === 'Home Assistant') ha.push(`http://${ip}:8123`); return { ips, ha };
}
