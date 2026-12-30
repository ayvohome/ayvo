/* Zwei getrennte Wege nach draußen:
   netz: nur ins Internet, nie ins Heimnetz. Sonst könnte ein Radiosender oder Kalender Geräte im WLAN ansprechen.
   heim: nur ins Heimnetz, nie ins Internet. */
import http from 'node:http'; import https from 'node:https'; import dns from 'node:dns'; import net from 'node:net';
const UA = 'AyvoOS/3.0 (+https://ayvo-home.eu)', mitProxy = !!process.env.HTTPS_PROXY;
export function privat(ip) {
  if (net.isIPv6(ip)) { const v = ip.toLowerCase(); const m = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/); if (m) return privat(m[1]); return v === '::1' || v === '::' || /^(f[cd]|fe[89ab]|ff)/.test(v) || v.startsWith('::ffff:') || v.startsWith('64:ff9b'); }
  const [a, b] = ip.split('.').map(Number); return a === 10 || a === 127 || a === 0 || (a === 172 && b > 15 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b > 63 && b < 128) || a >= 224 || (a === 198 && (b === 18 || b === 19));
}
const heimIp = ip => { if (net.isIPv6(ip)) return /^(f[cd]|fe[89ab])/i.test(ip); const [a, b] = ip.split('.').map(Number); return a === 10 || (a === 172 && b > 15 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b > 63 && b < 128) || (a === 127 && process.env.AYVO_TEST === '1'); };
/* Die Adresse wird genau einmal aufgelöst und geprüft, damit sie sich zwischen Prüfen und Verbinden nicht ändern kann. */
const nachschlagen = darf => (name, opt, cb) => dns.lookup(name, { ...opt, all: true }, (f, l) => { if (f) return cb(f); const ok = l.filter(x => darf(x.address)); if (!ok.length) return cb(new Error('Adresse nicht erlaubt')); opt.all ? cb(null, ok) : cb(null, ok[0].address, ok[0].family); });
export function oeffne(url, { methode = 'GET', daten, kopf = {}, warte = 10000, darf, spruenge = 5, umleiten = true, signal } = {}) {
  return new Promise((ok, nein) => {
    darf ||= ip => !privat(ip); let u; try { u = new URL(url); } catch { return nein(new Error('Adresse stimmt nicht')); } if (!/^https?:$/.test(u.protocol) || u.username) return nein(new Error('Adresse nicht erlaubt')); const h = u.hostname.replace(/^\[|\]$/g, ''); if (net.isIP(h) && !darf(h)) return nein(new Error('Adresse nicht erlaubt'));
    const m = u.protocol === 'https:' ? https : http, b = daten === undefined || daten === null ? null : Buffer.from(JSON.stringify(daten)), agent = mitProxy ? new m.Agent({ proxyEnv: process.env }) : undefined;
    const r = m.request(u, { method: methode, lookup: mitProxy ? undefined : nachschlagen(darf), agent, signal, headers: { 'user-agent': UA, accept: '*/*', ...(b && { 'content-type': 'application/json', 'content-length': b.length }), ...kopf } }, a => { clearTimeout(uhr); if (umleiten && a.statusCode > 300 && a.statusCode < 400 && a.headers.location && methode === 'GET') { a.resume(); if (!spruenge) return nein(new Error('Zu viele Umleitungen')); let z; try { z = new URL(a.headers.location, u); } catch { return nein(new Error('Umleitung stimmt nicht')); } const k = z.origin === u.origin ? kopf : Object.fromEntries(Object.entries(kopf).filter(([n]) => n.toLowerCase() !== 'authorization')); return oeffne(z.href, { methode, kopf: k, warte, darf, spruenge: spruenge - 1, signal }).then(ok, nein); } a.url = u.href; ok(a); });
    const uhr = setTimeout(() => r.destroy(new Error('Keine Antwort')), warte); r.on('error', e => { clearTimeout(uhr); nein(e); }); r.end(b);
  });
}
async function lies(url, { max = 4e6, ...o } = {}) {
  const a = await oeffne(url, o), l = []; let n = 0; const uhr = setTimeout(() => a.destroy(new Error('Keine Antwort')), (o.warte || 10000) + 5000); try { for await (const s of a) { n += s.length; if (n > max) { a.destroy(); throw new Error('Antwort zu groß'); } l.push(s); } } finally { clearTimeout(uhr); } const t = Buffer.concat(l).toString('utf8'); if (a.statusCode < 200 || a.statusCode > 299) throw new Error(String(a.statusCode)); return t;
}
export const netz = { text: (u, o = {}) => lies(u, { ...o, darf: undefined }), json: async (u, o = {}) => JSON.parse(await lies(u, { max: 25e6, ...o, darf: undefined })) };
const alsJson = t => { try { return JSON.parse(t); } catch { return t; } };
/* Home Assistant darf auch eine eigene Internetadresse haben, alles andere muss im Heimnetz stehen. */
export const heim = { json: async (u, o = {}) => alsJson(await lies(u, { warte: 5000, max: 8e6, ...o, umleiten: false, darf: o.ziel === 'ha' ? ip => !/^(0\.|169\.254\.169\.254$)/.test(ip) : heimIp })) };
/* Die KI steht im Internet oder als eigenes Modell auf einem Rechner zu Hause. Die Adresse trägt nur jemand am Display ein. */
export const ki = async (u, o) => JSON.parse(await lies(u, { ...o, umleiten: false, max: 2e6, darf: ip => !/^(0\.|169\.254\.)/.test(ip) }));
