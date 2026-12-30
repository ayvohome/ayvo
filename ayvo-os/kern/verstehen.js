/* Versteht gesprochene und getippte Sätze direkt auf dem Gerät, ohne Internet und ohne KI.
   Heraus kommen fertige Aktionen. Was hier nicht klar ist, geht weiter an die KI: lieber fragen als falsch schalten. */
const ZAHL = { null: 0, ein: 1, eins: 1, eine: 1, einen: 1, einer: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwoelf: 12, dreizehn: 13, vierzehn: 14, fuenfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20, dreissig: 30, vierzig: 40, fuenfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, hundert: 100, einhundert: 100 };
const FARBEN = { rot: '#ff3b30', orange: '#ff8a1f', gelb: '#ffd60a', gruen: '#34c759', tuerkis: '#2fd6d0', blau: '#2f6fe4', hellblau: '#7fd0ff', dunkelblau: '#1a3fd0', lila: '#9a5bff', violett: '#8a4dff', pink: '#ff4fa3', rosa: '#ff8ab4', magenta: '#ff2fb3', gold: '#ffb93b', bernstein: '#ffab2e', mint: '#8ff0c0' };
const TAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];

export function norm(t) {
  return String(t).toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/%/g, ' prozent ').replace(/°\s*c?/g, ' grad ').replace(/(\d)[.:](\d\d)\b/g, '$1 uhr $2').replace(/(\d),(\d)/g, '$1komma$2')
    .replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean).map(wortZahl).join(' ').replace(/(\d)komma(\d)/g, '$1.$2').replace(/\b(\d+) komma (\d)\b/g, '$1.$2');
}
function wortZahl(w) {
  if (/^(ein|eine|einen|einer)$/.test(w)) return w; if (Object.hasOwn(ZAHL, w)) return String(ZAHL[w]);
  const m = w.match(/^(ein|zwei|drei|vier|fuenf|sechs|sieben|acht|neun)und(zwanzig|dreissig|vierzig|fuenfzig|sechzig|siebzig|achtzig|neunzig)$/); return m ? String(ZAHL[m[1]] + ZAHL[m[2]]) : w;
}
export function abstand(a, b) {
  let v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let alt = v[0]; v[0] = i; for (let j = 1; j <= b.length; j++) { const m = v[j]; v[j] = Math.min(v[j] + 1, v[j - 1] + 1, alt + (a[i - 1] === b[j - 1] ? 0 : 1)); alt = m; } }
  return v[b.length];
}
/* Steckt der Name im Satz? 0 = genau. Kleine Hörfehler sind bei längeren Namen erlaubt. */
function steckt(name, w) {
  const n = norm(name).replace(/ /g, ''); let best = null; if (!n) return null;
  for (let i = 0; i < w.length; i++) for (let k = 1; k <= 4 && i + k <= w.length; k++) {
    const s = w.slice(i, i + k).join(''), d = s === n || (k === 1 && n.length > 3 && s === n + 's') ? 0 : n.length < 5 || Math.abs(s.length - n.length) > 2 ? 9 : abstand(s, n);
    if (d <= Math.floor(n.length * .2) && (best === null || d < best)) best = d;
  }
  return best;
}
export function treffer(liste, w, feld = 'name') {
  const l = liste.map(x => [steckt(x[feld], w), x]).filter(x => x[0] !== null); if (!l.length) return [];
  const m = Math.min(...l.map(x => x[0])); let r = l.filter(x => x[0] === m).map(x => x[1]);
  /* "Licht Küche" soll "Küche" schlagen, wenn beides passt */
  const laenge = Math.max(...r.map(x => norm(x[feld]).length)); if (r.some(x => norm(x[feld]).length === laenge)) { const lang = r.filter(x => norm(x[feld]).length === laenge); r = r.filter(x => lang.includes(x) || !lang.some(y => norm(y[feld]).includes(norm(x[feld])))); }
  return r;
}
export const nein = text => ({ ok: false, text }), ok = (text, ...tu) => ({ ok: true, text, tu });

export function dauer(s) {
  let ms = 0, m; s = s.replace(/\b(eine|einer|einen|ein)\b/g, '1');
  if (/\bdrei ?viertel ?stunde|\b3 ?viertel ?stunde/.test(s)) ms += 45 * 6e4; else if (/\bviertel ?stunde/.test(s)) ms += 15 * 6e4; else if (/\bhalben? ?stunde/.test(s)) ms += 30 * 6e4;
  if ((m = s.match(/\b(anderthalb|1 ?einhalb|(\d+) ?einhalb|\d+(?:\.\d)?) ?(?:stunden?|std|h)\b/))) ms += (m[2] ? +m[2] + .5 : /^[\d.]+$/.test(m[1]) ? +m[1] : 1.5) * 36e5;
  if ((m = s.match(/\b(\d+)(?: ?min(?:uten?)?)\b/))) ms += m[1] * 6e4; if ((m = s.match(/\b(\d+) ?(?:sek(?:unden?)?|s)\b/))) ms += m[1] * 1e3; return ms;
}
export function uhrzeit(s) {
  let m, h, n = 0;
  if ((m = s.match(/\bhalb (\d+)\b/))) { h = m[1] - 1; n = 30; } else if ((m = s.match(/\b(?:drei|3) ?viertel (\d+)\b/))) { h = m[1] - 1; n = 45; }
  else if ((m = s.match(/\bviertel (nach|ueber|vor) (\d+)\b/))) { h = m[1] === 'vor' ? m[2] - 1 : +m[2]; n = m[1] === 'vor' ? 45 : 15; } else if ((m = s.match(/\bviertel (\d+)\b/))) { h = m[1] - 1; n = 15; }
  else if ((m = s.match(/\b(\d+) (?:minuten )?(nach|vor) (\d+)\b/))) { h = m[2] === 'vor' ? m[3] - 1 : +m[3]; n = m[2] === 'vor' ? 60 - m[1] : +m[1]; }
  else if ((m = s.match(/\b(\d+) uhr(?: (\d+))?\b/)) || (m = s.match(/\b(?:um|gegen|ab|auf) (\d+)(?: (\d\d))?\b(?! ?(?:prozent|grad|min|sek|stunde))/))) { h = +m[1]; n = +(m[2] || 0); }
  else if (/\bmitternacht\b/.test(s)) h = 0; else if (/\bmittags?\b/.test(s) && !/nachmittag/.test(s)) h = 12; else return null;
  if (h < 0) h += 24; if (h < 12 && h > 0 && /\b(abends?|nachmittags?)\b/.test(s)) h += 12; if (h === 24) h = 0; return h > 23 || n > 59 ? null : { h, m: n };
}
export function tageAus(s) {
  if (/\b(jeden tag|taeglich|jeden (morgen|abend))\b/.test(s)) return [0, 1, 2, 3, 4, 5, 6]; if (/\b(werktags|wochentags|unter der woche)\b/.test(s)) return [1, 2, 3, 4, 5]; if (/\b(am|jedes) wochenende\b/.test(s)) return [0, 6];
  return TAGE.flatMap((t, i) => new RegExp(`\\b${t}s\\b|\\bjeden ${t}\\b`).test(s) ? [i] : []);
}
const sprechUhr = z => z.h + ' Uhr' + (z.m ? ' ' + z.m : ''), im = r => ({ Küche: 'in der Küche', Draußen: 'draußen', Garage: 'in der Garage', Terrasse: 'auf der Terrasse' })[r] || 'im ' + r;
export function sprechDauer(ms) { let t = Math.max(1, Math.round(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; t = h || m > 4 ? 0 : t % 60; return [h && (h === 1 ? 'eine Stunde' : h + ' Stunden'), m && (m === 1 ? 'eine Minute' : m + ' Minuten'), t && (t === 1 ? 'eine Sekunde' : t + ' Sekunden')].filter(Boolean).join(' und '); }

/* Rechnen ohne eval: Punkt vor Strich, Prozent von */
function rechne(s) {
  let m = s.match(/\b(\d+(?:\.\d+)?) prozent von (\d+(?:\.\d+)?)\b/); const de = x => String(Math.round(x * 1e6) / 1e6).replace('.', ','); if (m) return `${de(+m[1])} Prozent von ${de(+m[2])} sind ${de(m[1] * m[2] / 100)}.`;
  m = s.match(/^(?:was (?:ist|sind|ergibt|macht)|wie ?viel (?:ist|sind|ergibt|macht)|rechne|berechne)?\s*(\d+(?:\.\d+)?(?: (?:plus|minus|mal|geteilt durch|durch|x) \d+(?:\.\d+)?)+)$/); if (!m) return null;
  const t = m[1].replace(/geteilt durch|durch/g, '/').replace(/mal|x/g, '*').replace(/plus/g, '+').replace(/minus/g, '-').split(' ').map(x => /^[\d.]+$/.test(x) ? +x : x);
  for (let i = 1; i < t.length;) if (t[i] === '*' || t[i] === '/') { if (t[i] === '/' && !t[i + 1]) return 'Durch null kann man nicht teilen.'; t.splice(i - 1, 3, t[i] === '*' ? t[i - 1] * t[i + 1] : t[i - 1] / t[i + 1]); } else i += 2;
  let r = t[0]; for (let i = 1; i < t.length; i += 2) r = t[i] === '+' ? r + t[i + 1] : r - t[i + 1]; return `Das ist ${de(r)}.`;
}

function zuhause(s, w, z) {
  const alle = z.geraete.filter(g => g.art !== 'sensor'), frage = /^(ist|sind|brennt|brennen|laeuft|hab ich|habe ich)\b/.test(s), raeume = treffer(z.raeume.map(name => ({ name })), w).map(r => r.name);
  if (!raeume.length) for (const r of z.raeume) { const n = norm(r).split(' ')[0].replace(/e$/, ''); if (n.length > 3 && w.some(x => x.length > n.length + 1 && x.startsWith(n) && /(licht|lampe|heizung|rollladen|rollo)/.test(x))) raeume.push(r); }
  const passt = g => !raeume.length || raeume.includes(g.raum), licht = /licht|lampe|leuchte|beleuchtung/.test(s), alles = /\b(alles|alle|ueberall|saemtliche|ganze[ns]? haus|komplett)\b/.test(s);
  let ziele = treffer(alle, w).filter(g => !raeume.length || passt(g)); const wo = raeume.length ? ' ' + raeume.map(im).join(' und ') : '';
  const tu = (l, was, text) => l.length ? ok(text, ...l.map(g => ['geraet.setzen', { id: g.id, ...was }])) : null; let m;

  if (/\b(heizung|thermostat|temperatur|grad|waermer|kaelter|warm|kalt|heiz\w*)\b/.test(s) && !/\b(draussen|wetter|aussen\w*|backofen|licht|lampe|heute|morgen|wird)\b/.test(s)) {
    const t = (ziele.some(g => g.art === 'thermostat') ? ziele : alle.filter(passt)).filter(g => g.art === 'thermostat');
    if (t.length) {
      if ((m = s.match(/\b(\d+(?:\.\d)?) grad\b/) || s.match(/\bauf (\d+(?:\.\d)?)\b/)) && !/\bum \d/.test(s)) { const v = +m[1]; return v < 5 || v > 30 ? nein('Die Heizung geht von 5 bis 30 Grad.') : tu(t, { soll: v }, `Die Heizung${wo} steht jetzt auf ${String(v).replace('.', ',')} Grad.`); }
      if (/\b(waermer|kaelter|kuehler)\b/.test(s)) { const d = +(s.match(/\bum (\d+(?:\.\d)?)\b/)?.[1] || 1) * (/waermer/.test(s) ? 1 : -1); return ok(`Ich stell die Heizung${wo} ${d > 0 ? 'wärmer' : 'kälter'}.`, ...t.map(g => ['geraet.setzen', { id: g.id, soll: Math.max(5, Math.min(30, (g.soll || 20) + d)) }])); }
      if (/\bwie\b|\bwelche\b|\bwas\b/.test(s)) return ok(t.filter(g => g.ist != null).map(g => `${g.raum || g.name}: ${String(g.ist).replace('.', ',')} Grad`).join(', ') + '.');
      if (/\b(aus|ab)\b/.test(s)) return tu(t, { an: false }, `Die Heizung${wo} ist aus.`); if (/\b(an|ein)\b/.test(s)) return tu(t, { an: true }, `Die Heizung${wo} ist an.`);
    }
  }
  if (/\b(rollladen|rollaeden|rolladen|rollo|rollos|jalousien?|vorhaenge?|markise)\b/.test(s) || ziele.some(g => g.art === 'rollladen')) {
    const r = (ziele.some(g => g.art === 'rollladen') ? ziele : alle.filter(passt)).filter(g => g.art === 'rollladen');
    if (r.length) {
      if ((m = s.match(/\b(\d+) prozent\b/))) return tu(r, { pos: Math.min(100, +m[1]) }, `Rollladen${wo} auf ${Math.min(100, +m[1])} Prozent.`); if (/\b(stopp?|halt|anhalten)\b/.test(s)) return tu(r, { stopp: true }, 'Gestoppt.');
      if (/\b(hoch|auf|oeffnen?|rauf|hochfahren|aufmachen)\b/.test(s)) return tu(r, { pos: 100 }, `Rollladen${wo} ${r.length > 1 ? 'gehen' : 'geht'} hoch.`); if (/\b(runter|zu|schliessen?|herunter|unten|zumachen|runterfahren)\b/.test(s)) return tu(r, { pos: 0 }, `Rollladen${wo} ${r.length > 1 ? 'gehen' : 'geht'} runter.`);
    }
  }
  if (/\b(tuer|haustuer|schloss)\b/.test(s)) {
    const t = alle.filter(g => g.art === 'schloss' && passt(g));
    if (t.length) { if (/\b(aufschliessen|entsperr\w*|aufsperren|oeffne|aufmachen)\b/.test(s) || /\bauf\b/.test(s)) return nein('Türen entsperre ich nie per Sprache oder Text. Das geht nur mit dem Finger in der App Zuhause.'); if (frage) return ok(t.map(g => `${g.name} ist ${g.an ? 'abgeschlossen' : 'offen'}`).join(', ') + '.'); if (/\b(ab|zu|abschliessen|verriegel\w*|absperren|schliess\w*)\b/.test(s)) return tu(t, { an: true }, `${t.map(g => g.name).join(' und ')} ist abgeschlossen.`); }
  }
  /* Licht, Steckdosen und alles andere mit an und aus */
  let was = null, wie = ''; const farbe = w.find(x => Object.hasOwn(FARBEN, x));
  if (farbe) { was = { an: true, farbe: FARBEN[farbe] }; wie = 'leuchtet jetzt ' + farbe.replace('ue', 'ü') + '.'; } else if (/\b(warmweiss|warm weiss|warmes? licht|waermeres licht|gemuetlich)\b/.test(s) && licht) { was = { an: true, ct: 90 }; wie = 'leuchtet jetzt warm.'; } else if (/\b(kaltweiss|kalt weiss|tageslicht|neutralweiss|kaltes licht)\b/.test(s)) { was = { an: true, ct: 15 }; wie = 'leuchtet jetzt kühl.'; }
  else if ((m = s.match(/\bum (\d+)(?: prozent)?\b/)) && /heller|dunkler/.test(s)) was = { rel: m[1] * (/dunkler/.test(s) ? -1 : 1) }; else if ((m = s.match(/\b(\d+) prozent\b/)) || (m = s.match(/\b(?:dimm\w*|auf)\b.*?\b(\d+)\b(?! ?(?:uhr|grad|min))/))) was = { hell: Math.min(100, +m[1]) };
  else if (/\bheller\b/.test(s)) was = { rel: 25 }; else if (/\b(dunkler|dimm\w*)\b/.test(s)) was = { rel: -25 }; else if (/\b(ganz|voll|volle|maximal)\b.*\b(hell|helligkeit)\b/.test(s)) was = { hell: 100 };
  else if (/\b(aus|ausschalten|ausmachen|abschalten|abdrehen|loesch\w*)\b/.test(s)) was = { an: false }; else if (/\b(an|ein|einschalten|anmachen|anschalten|aufdrehen|on)\b/.test(s)) was = { an: true };
  if (!was && !frage) return null; if (!ziele.length && !licht && !alles && !raeume.length) return null;
  if (!alle.length) return nein('Du hast noch keine Geräte verbunden. Öffne Zuhause und tippe auf Geräte hinzufügen.');
  const einzeln = ziele.length > 0 && !/^lichter?$/.test(s);
  if (!einzeln) { ziele = alle.filter(g => passt(g) && (licht || was?.farbe || was?.hell != null || was?.rel || was?.ct != null ? g.art === 'licht' : ['licht', 'dose', 'medien', 'ventilator'].includes(g.art))); if (!ziele.length) return nein(`Ich finde${wo || ' hier'} kein ${licht ? 'Licht' : 'Gerät'}.`); }
  else if (!/\bund\b/.test(s) && ziele.length > 1 && !raeume.length && !alles && new Set(ziele.map(g => g.raum)).size > 1) return nein(`${ziele[0].name} gibt es mehrmals: ${ziele.map(g => g.raum || 'ohne Raum').join(', ')}. Welches meinst du?`);
  const name = einzeln ? [...new Set(ziele.map(g => g.name))].join(' und ') : licht || was?.hell != null || was?.farbe ? 'Das Licht' + wo : 'Alles' + wo, viele = einzeln && ziele.length > 1 && new Set(ziele.map(g => g.name)).size > 1, ist = viele ? ' sind ' : ' ist ';
  if (frage) { const an = ziele.filter(g => g.an); return ok(einzeln ? ziele.map(g => `${g.name} ist ${g.an ? 'an' + (g.kann?.hell ? `, auf ${g.hell} Prozent` : '') : 'aus'}`).join(', ') + '.' : an.length ? `Ja, an: ${an.map(g => g.name + (raeume.length ? '' : ` (${g.raum})`)).join(', ')}.` : 'Nein, alles aus.'); }
  if (was.an === true && !was.farbe && was.ct == null && alles && !licht && !raeume.length) return nein('Alles auf einmal einschalten mache ich lieber nicht. Nenn mir einen Raum oder ein Gerät.');
  if (was.farbe) ziele = ziele.filter(g => g.kann?.farbe); if (was.ct != null) ziele = ziele.filter(g => g.kann?.ct); if (was.hell != null || was.rel) ziele = ziele.filter(g => g.kann?.hell);
  if (!ziele.length) return nein(`${name} kann das leider nicht.`);
  if (was.rel) { const an = ziele.filter(g => g.an); if (an.length) ziele = an; return ok(`${name}${ist}jetzt ${was.rel > 0 ? 'heller' : 'dunkler'}.`, ...ziele.map(g => ['geraet.setzen', { id: g.id, hell: Math.max(1, Math.min(100, (g.an ? g.hell : 0) + was.rel)) }])); }
  return tu(ziele, was, name + (wie ? ' ' + wie : was.hell != null ? `${ist}auf ${was.hell} Prozent.` : `${ist}${was.an ? 'an' : 'aus'}.`));
}

function musik(s, roh, z) {
  let m; const an = z.radio?.spielt, laut = z.radio?.laut ?? 60;
  if (/\b(lautstaerke|lauter|leiser|stumm)\b|\bton (aus|an)\b/.test(s)) { let v = null; if ((m = s.match(/\b(\d+)\b/))) v = /\bum\b/.test(s) ? laut + m[1] * (/leiser/.test(s) ? -1 : 1) : +m[1]; else if (/lauter/.test(s)) v = laut + 12; else if (/leiser/.test(s)) v = laut - 12; else if (/stumm|ton aus/.test(s)) v = 0; else if (/ton an/.test(s)) v = 50; if (v === null) return ok(`Die Lautstärke ist auf ${laut} Prozent.`); v = Math.max(0, Math.min(100, Math.round(v))); return ok(v ? `Lautstärke ${v} Prozent.` : 'Stumm.', ['musik.laut', { laut: v }]); }
  if (/^(stopp?|pause|pausieren?|halt|ruhe)$/.test(s) || /\b(musik|radio|lied|song|sender|podcast)\b.*\b(aus|stopp?|stoppen|pause|pausieren|anhalten|beenden)\b|\b(stoppe?|pausiere?|beende)\b.*\b(musik|radio|lied|song|podcast)\b/.test(s)) return ok(an ? 'Musik ist aus.' : 'Es läuft gerade nichts.', ['musik.pause', {}]);
  if (/^(was|welche[sr]?|wer|wie heisst)\b.*\b(laeuft|spielt|lied|song|singt|sender)\b/.test(s)) return ok(!an ? 'Gerade läuft nichts.' : z.radio.titel ? `Das ist ${z.radio.titel}, auf ${z.radio.quelle.name}.` : `Gerade läuft ${z.radio.quelle.name}. Der Sender verrät den Titel nicht.`);
  if (/\b(naechste[rsn]?|anderer|anderen) sender\b|\bsender wechseln\b/.test(s)) return ok('Nächster Sender.', ['musik.weiter', { richtung: 1 }]); if (/\b(vorige[rsn]?|letzte[rsn]?|vorherige[rsn]?) sender\b/.test(s)) return ok('Voriger Sender.', ['musik.weiter', { richtung: -1 }]);
  if (/\b(favorit\w*|merk dir|speicher\w*)\b.*\b(sender|radio)\b|\bsender\b.*\b(favorit\w*|merken|speichern)\b/.test(s)) return an ? ok('Gemerkt, der Sender ist jetzt ein Favorit.', ['musik.favorit', { an: true }]) : nein('Gerade läuft kein Sender, den ich merken kann.');
  if (/\b(regen|regengeraeusch\w*|meer\w*|wellen|wind|windgeraeusch\w*|kaminfeuer|kamin|rauschen|naturgeraeusche|gewitter)\b/.test(s) && /geraeusch|klang|klaenge|rauschen|\b(spiele?|starte)\b/.test(s)) { const k = /meer|wellen/.test(s) ? 'meer' : /wind/.test(s) ? 'wind' : /kamin/.test(s) ? 'kamin' : /regen|gewitter/.test(s) ? 'regen' : 'rauschen'; return ok('Klang läuft.', ['musik.klang', { klang: k }]); }
  if ((m = s.match(/^(?:bitte )?(?:spiele?|starte|mach|hoere|schalte?|ich will|ich moechte)\b(.*)$/)) && (/^(spiele?|starte)/.test(s) || /\b(radio|sender|musik|hoeren|podcast)\b/.test(s))) {
    const pod = /\bpodcast\b/.test(s); let t = m[1].replace(/\b(mir|mal|bitte|etwas|was|den|die|das|der|ein|eine|einen|sender|radiosender|radio|podcast|musik|an|ein|ab|hoeren|von|aus|auf|paar|gern|ein bisschen|bisschen|jetzt|namens)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return z.radio?.quelle || z.radio?.favoriten?.length ? ok('Musik läuft.', ['musik.play', {}]) : ok('Ich such dir einen beliebten Sender.', ['musik.suche', { text: '' }]);
    /* Für die Suche zählt das Original mit Umlauten */
    const o = roh.replace(/^.*?\b(spiele?|starte|mach|höre?|schalte?|will|möchte)\b/i, '').replace(/[.!?,]/g, ' ').split(/\s+/).filter(x => x && !/^(mir|mal|bitte|etwas|was|den|die|das|der|ein|eine|einen|sender|radiosender|podcast|musik|an|ab|hören|von|aus|auf|jetzt|namens)$/i.test(x)).join(' ') || t;
    return ok(pod ? `Ich such den Podcast ${o}.` : `Ich such ${o}.`, [pod ? 'musik.podcast' : 'musik.suche', { text: o }]);
  }
  if (/^(weiter|play|abspielen|weiterspielen)$|\b(musik|radio)\b.*\b(an|ein|weiter)\b/.test(s)) return ok('Musik läuft.', ['musik.play', {}]); return null;
}

function zeit(s, z, jetzt) {
  const ms = dauer(s); let m; const d = new Date(jetzt);
  if (/\bwie spaet\b|\bwie ?viel uhr\b|\buhrzeit\b/.test(s)) return ok(`Es ist ${sprechUhr({ h: d.getHours(), m: d.getMinutes() })}.`); if (/\b(welcher tag|welches datum|welchen tag|der wievielte|den wievielten|datum)\b/.test(s)) return ok('Heute ist ' + d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.');
  if ((z.klingelt || []).length) { if (/schlummer|spaeter|\bnoch\b|snooze/.test(s)) return ok(`Noch ${ms ? Math.round(ms / 6e4) : 9} Minuten.`, ['klingel.aus', { schlummern: ms ? Math.round(ms / 6e4) : 9 }]); if (/\b(aus|stopp?|halt|ruhe|okay|ok|wach|genug|danke|fertig)\b/.test(s)) return ok('Ist aus.', ['klingel.aus', {}]); }
  if (/timer\b|\btaimer\b|\bteimer\b/.test(s) || (ms && /^(erinner|sag mir in|stell)/.test(s) && !/\bweck|\bin \d+.*\b(an|aus)$/.test(s))) {
    if (/\b(aus|stopp?|stoppen|loesch\w*|abbrechen|beende\w*|weg)\b/.test(s)) return z.timer.length ? ok(z.timer.length > 1 ? 'Alle Timer sind aus.' : 'Der Timer ist aus.', ['timer.weg', { alle: true }]) : ok('Es läuft kein Timer.');
    if (!ms) return /\b(wie|noch|lange|laeuft|rest)\b/.test(s) ? ok(z.timer.length ? z.timer.map(t => `${t.name || 'Timer'}: noch ${sprechDauer(t.rest ?? t.ende - jetzt)}`).join(', ') + '.' : 'Es läuft kein Timer.') : nein('Wie lange? Sag zum Beispiel: Timer auf 10 Minuten.'); if (ms > 864e5) return nein('Ein Timer geht bis 24 Stunden.');
    m = s.match(/^(?!timer|stell|starte|mach|setz)(\w{3,})timer\b/) || s.match(/\b(\w{3,})timer\b/) || s.match(/\btimer (?:fuer|namens) (?:die|den|das )?\s?([a-z]{3,})\b/); const name = m && !/^(minuten|stunden|sekunden)$/.test(m[1]) ? m[1][0].toUpperCase() + m[1].slice(1) : ''; return ok(`${name ? name + '-Timer' : 'Timer'} läuft, ${sprechDauer(ms)}.`, ['timer.neu', { ms, name }]);
  }
  if (/\bweck(e|en|er|t)?\b|\baufwecken\b/.test(s)) {
    if (/\b(aus|loesch\w*|stopp?|abstellen|ausschalten|keinen?|nicht)\b/.test(s)) return ok('Alle Wecker sind aus.', ['wecker.alleAus', {}]); if (/\b(wann|welche[rn]?|ist)\b/.test(s)) { const l = z.wecker.filter(x => x.an); return ok(l.length ? 'Gestellt: ' + l.map(x => sprechUhr(x)).join(', ') + '.' : 'Es ist kein Wecker gestellt.'); }
    if (ms) { const e = new Date(jetzt + ms); return ok(`Ich weck dich um ${sprechUhr({ h: e.getHours(), m: e.getMinutes() })}.`, ['wecker.speichern', { h: e.getHours(), m: e.getMinutes(), tage: [], an: true }]); }
    const u = uhrzeit(s) || ((m = s.match(/\b(\d+)(?: (\d\d))?\b/)) && +m[1] < 24 ? { h: +m[1], m: +(m[2] || 0) } : null); if (!u) return nein('Um wie viel Uhr? Sag zum Beispiel: Weck mich um 7 Uhr 30.'); const tage = tageAus(s);
    return ok(`Wecker um ${sprechUhr(u)}${tage.length === 7 ? ', jeden Tag' : tage.length ? ', an ' + tage.map(t => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][t]).join(', ') : ''}.`, ['wecker.speichern', { ...u, tage, an: true }]);
  } return null;
}

function listen(s, roh, z) {
  let m = roh.match(/^(?:bitte\s+)?(?:schreib|setz|setze|pack|packe|füg|füge|tu|notiere?)\w*\s+(.+?)\s+(?:auf|zu|zur|in)\s+(?:die|der|meine|meiner)?\s*(\w*liste|notizen)\b/i);
  if (m) { const l = /einkauf/i.test(m[2]) || /^liste$/i.test(m[2]) ? 'Einkauf' : /to.?do|aufgabe/i.test(m[2]) ? 'Aufgaben' : m[2].replace(/s?liste$/i, '') || 'Einkauf', name = l[0].toUpperCase() + l.slice(1), t = m[1].split(/\s*,\s*|\s+und\s+/).map(x => x.trim()).filter(Boolean); return ok(`${t.join(', ')} ${t.length > 1 ? 'stehen' : 'steht'} auf der Liste ${name}.`, ...t.map(text => ['liste.dazu', { liste: name, text }])); }
  if (/\bliste\b|\beinkaufsliste\b/.test(s) && /\b(was|steht|lies|zeig)\b/.test(s)) { const l = treffer(z.listen, s.replace(/einkaufsliste/, 'einkauf').split(' '))[0] || z.listen[0], o = l?.punkte.filter(p => !p.ab) || []; return ok(o.length ? `Auf der Liste ${l.name}: ${o.map(p => p.text).join(', ')}.` : 'Die Liste ist leer.'); } return null;
}

const APPS = { zuhause: 'zuhause', geraete: 'zuhause', radio: 'radio', musik: 'radio', wetter: 'wetter', uhr: 'uhr', wecker: 'uhr', timer: 'uhr', kalender: 'kalender', termine: 'kalender', ablaeufe: 'ablaeufe', automationen: 'ablaeufe', listen: 'listen', einkaufsliste: 'listen', energie: 'energie', strom: 'energie', bilderrahmen: 'bilder', fotos: 'bilder', einstellungen: 'einstellungen', handy: 'handy', rechner: 'rechner' };
function ayvo(s, z) {
  let m; const dir = z.einst?.name ? ', ' + z.einst.name : '';
  if (/^(hallo|hi|hey|servus|moin|guten tag|guten abend)( ayvo)?$/.test(s)) return ok(`Hallo${dir}. Was soll ich machen?`); if (/\bwer bist du\b|\bwie heisst du\b/.test(s)) return ok('Ich bin Ayvo und kümmere mich um dein Zuhause.'); if (/\bdanke\b/.test(s) && s.length < 20) return ok('Gern' + dir + '.');
  if (/\bwas kannst du\b|^hilfe$/.test(s)) return ok('Sag zum Beispiel: Licht im Wohnzimmer auf 30 Prozent. Spiel Jazz. Stehlampe blau. Weck mich um halb sieben. Milch auf die Einkaufsliste. Oder frag mich einfach etwas.');
  if (/\bverbrauch\w*\b|\bstromverbrauch\b|\bwie ?viel (strom|watt)\b/.test(s)) { const l = z.geraete.filter(g => g.watt > 0).sort((a, b) => b.watt - a.watt); return ok(l.length ? `Gerade ${Math.round(l.reduce((a, g) => a + g.watt, 0))} Watt. Am meisten braucht ${l[0].name} mit ${Math.round(l[0].watt)} Watt.` : 'Ich hab noch kein Gerät, das den Verbrauch misst.'); }
  if (/\b(handy|telefon)\b.*\b(verbinden|koppeln|verbinde)\b|\bverbinde\b.*\bhandy\b/.test(s)) return ok('Scann den Code mit deinem Handy.', ['app.oeffnen', { app: 'handy' }]);
  if ((m = s.match(/^(?:oeffne|zeig\w*(?: mir)?|starte|geh\w* (?:zu|zur|zum|in))\s+(?:die |den |das |meine |mein |app )*(\w+)/)) && Object.hasOwn(APPS, m[1])) return ok('Hier.', ['app.oeffnen', { app: APPS[m[1]] }]); return null;
}

/* Ein ganzer Satz. Zwei Befehle mit "und" werden nacheinander ausgeführt. null = nicht verstanden, dann ist die KI dran. */
export function verstehe(roh, z, jetzt = Date.now()) {
  roh = rufname(roh) && String(roh).trim().split(/\s+/).length > rufname(roh) ? ohneRuf(roh) : String(roh).trim();
  const s0 = norm(roh).replace(/^(?:kannst|koenntest|wuerdest) du (?:bitte )?/, '').replace(/\b(bitte|doch|kurz)\b|(?<!\d )\bmal\b/g, ' ').replace(/\s+/g, ' ').trim(); if (!s0) return null;
  const FUELL = new Set('mach mache machs stell stelle starte starten aktiviere aktivieren an anmachen einschalten es mir uns hier mal bitte jetzt doch ein eine einen etwas bisschen wenig schoen richtig ganz so im in der die das den dem am an ich will moechte haette gern gerne wir'.split(' '));
  const eins = (s, r) => { const w = s.split(' '); const sz = treffer(z.szenen, w)[0];
    return zeit(s, z, jetzt) || listen(s, r, z) || (sz && (/\bszene\b/.test(s) || w.filter(x => !FUELL.has(x) && !z.raeume.some(q => norm(q) === x)).length <= norm(sz.name).split(' ').length) ? ok(`${sz.name} ist an.`, ['szene.los', { id: sz.id }]) : null) || musik(s, r, z) || ayvo(s, z) || zuhause(s, w, z) || (() => { const t = rechne(s); return t ? ok(t) : null; })(); };
  if (/\bwenn\b|\bsobald\b|\bimmer\b|\bjeden (tag|morgen|abend)\b/.test(s0) && !/\bweck/.test(s0)) return null; /* Automationen baut die KI oder die App Abläufe */
  /* "in 10 Minuten Licht aus" und "um 22 Uhr Licht aus" */
  if (!/timer|weck|erinner/.test(s0)) { const m = s0.match(/\bin ((?:\w+ ){1,4}?(?:minuten?|stunden?|sekunden?))\b/), ms = m && dauer(m[1]); if (ms) { const a = eins(s0.replace(m[0], ' ').replace(/\s+/g, ' ').trim(), roh); if (a?.ok && a.tu.length) return ok(`Mach ich in ${sprechDauer(ms)}.`, ['spaeter', { ms, tu: a.tu, text: kurzText(roh) }]); }
    const u = /\b(um|gegen) \d+( uhr)?\b/.test(s0) && !/\bum \d+ (prozent|grad)\b|heller|dunkler|lauter|leiser|waermer|kaelter/.test(s0) && uhrzeit(s0); if (u) { const a = eins(s0.replace(/\b(um|gegen) (halb |viertel \w+ )?\d+( uhr( \d+)?)?\b/, ' ').replace(/\s+/g, ' ').trim(), roh); if (a?.ok && a.tu.length) { const d = new Date(jetzt); d.setHours(u.h, u.m, 0, 0); if (d <= jetzt) d.setDate(d.getDate() + 1); return ok(`Mach ich um ${sprechUhr(u)}.`, ['spaeter', { ms: d - jetzt, tu: a.tu, text: kurzText(roh) }]); } } }
  const teile = roh.split(/\s+und\s+(?:dann\s+)?/i); if (teile.length > 1 && teile.length < 5 && !/liste/i.test(roh)) { const a = teile.map(t => eins(norm(t).replace(/\b(bitte|doch|kurz)\b|(?<!\d )\bmal\b/g, ' ').replace(/\s+/g, ' ').trim(), t)); if (a.every(x => x?.ok)) return ok(a.map(x => x.text).join(' '), ...a.flatMap(x => x.tu)); }
  return eins(s0, roh);
}
const kurzText = t => t.slice(0, 80);
/* Wie viele Wörter gehören am Anfang zum Rufnamen? 0 = Ayvo wurde nicht gerufen. Die Erkennung schreibt oft "Ivo" oder "Eivo". */
export function rufname(text) {
  const w = String(text).trim().split(/\s+/).map(x => norm(x)), ruf = /^(h?(ai|ay|ei|ey|e|i|ih|a)(v|w)(o|oh|ou|u)|ayvos?|(ivo|eivo|aivo)w?i?)$/;
  for (let i = 0; i < Math.min(w.length, 5); i++) if (ruf.test(w[i])) return i + 1; return 0;
}
/* Kleine Hörfehler der Spracherkennung am Satzanfang geradeziehen: "Ivo macht das Licht an" */
export function ohneRuf(text) { const n = rufname(text); return !n ? String(text).trim() : String(text).trim().split(/\s+/).slice(n).join(' ').replace(/^(macht|spielt|schreibt|stellt|schaltet|weckt|startet|setzt|dreht)\b/i, x => x.slice(0, -1).replace(/te$/, 't').replace(/chalte$/, 'chalte')).replace(/^(schalte|starte)$/i, '$1'); }
