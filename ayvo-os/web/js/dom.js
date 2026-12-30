/* Zeichnen: HTML als Text, dann wird nur das getauscht, was sich wirklich geändert hat.
   So bleiben Eingaben, Regler und Animationen beim Aktualisieren stehen. */
export const $ = (s, w = document) => w.querySelector(s);
export const s = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export function male(el, html) { const t = document.createElement('template'); t.innerHTML = html; kinder(el, t.content); }
const schl = n => n.nodeType === 1 ? n.getAttribute('data-k') : null;
function kinder(a, b) {
  const alt = [...a.childNodes], mit = new Map(); alt.forEach(n => { const k = schl(n); if (k) mit.set(k, n); }); let i = 0;
  for (const n of [...b.childNodes]) { const k = schl(n), da = a.childNodes[i]; let z = k ? mit.get(k) : da && !schl(da) && da.nodeType === n.nodeType && da.nodeName === n.nodeName ? da : null; if (z && z.nodeName !== n.nodeName) z = null; if (!z) a.insertBefore(n, da || null); else { if (z !== da) a.insertBefore(z, da || null); knoten(z, n); } i++; } while (a.childNodes.length > i) a.lastChild.remove();
}
function knoten(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; } if (a.hasAttribute('data-fest') && b.hasAttribute('data-fest') || a.classList.contains('zieht')) return;
  for (const x of [...a.attributes]) if (!b.hasAttribute(x.name)) a.removeAttribute(x.name); for (const x of b.attributes) if (a.getAttribute(x.name) !== x.value && !(x.name === 'value' && document.activeElement === a)) { a.setAttribute(x.name, x.value); if (x.name === 'value' && a.nodeName === 'INPUT') a.value = x.value; } kinder(a, b);
}
export const uhr = (d, sek) => new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', ...(sek && { second: '2-digit' }) });
export const tag = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(d).toLocaleDateString('de-DE', o);
export const lang = ms => { const t = Math.max(0, Math.round(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(t % 60).padStart(2, '0'); };
export const zahl = (n, st = 0) => (+n || 0).toLocaleString('de-DE', { maximumFractionDigits: st });
let hu; export function hinweis(t, art = '') { const h = $('#hinweis'); h.textContent = t; h.className = 'da ' + art; clearTimeout(hu); hu = setTimeout(() => h.className = '', Math.min(7000, 2200 + t.length * 45)); }
/* Klick auf ein Element mit data-tu */
export function klicks(el, tu) { el.addEventListener('click', e => { const k = e.target.closest('[data-tu]'); if (!k || !el.contains(k) || k.disabled) return; const f = tu[k.dataset.tu]; if (f) f(k.dataset, k, e); }); }
