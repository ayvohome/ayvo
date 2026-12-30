/* Liest Kalender (Google, Apple, Outlook) mit Serienterminen. */
import ICAL from 'ical.js'; import { kurz } from '../kern/hilfe.js';
export function ics(text, von, bis) {
  const c = new ICAL.Component(ICAL.parse(text)); for (const z of c.getAllSubcomponents('vtimezone')) { const t = new ICAL.Timezone(z); if (!ICAL.TimezoneService.has(t.tzid)) ICAL.TimezoneService.register(t); }
  const l = [], ev = c.getAllSubcomponents('vevent').map(v => new ICAL.Event(v)), aus = new Map(); ev.filter(e => e.isRecurrenceException()).forEach(e => (aus.get(e.uid) || aus.set(e.uid, []).get(e.uid)).push(e));
  const nimm = (e, a, z) => { const s = +a.toJSDate(), b = z ? +z.toJSDate() : s; if (b > von && s < bis) l.push({ von: s, bis: b, ganz: a.isDate, titel: kurz(e.summary || 'Ohne Titel', 90), wo: kurz(e.location, 80) }); };
  for (const e of ev) { if (e.isRecurrenceException() || !e.startDate) continue; if (!e.isRecurring()) { nimm(e, e.startDate, e.endDate); continue; } (aus.get(e.uid) || []).forEach(x => e.relateException(x)); const it = e.iterator(); let n = 0, t; while ((t = it.next()) && n++ < 4000) { if (+t.toJSDate() > bis) break; const d = e.getOccurrenceDetails(t); nimm(d.item, d.startDate, d.endDate); } if (l.length > 2000) break; } return l;
}
