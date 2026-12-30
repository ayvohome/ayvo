/* Download-Seite: Vorschau direkt im Bild starten und die mitlaufende Textzeile zeigen. */
const pc = matchMedia('(min-width:900px) and (hover:hover)'), ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.querySelector('[data-probe]').addEventListener('click', e => {
  if (!pc.matches || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); const d = document.querySelector('#display'); if (d.querySelector('iframe')) return d.scrollIntoView({ block: 'center' });
  const f = document.createElement('iframe'); f.src = '/probe'; f.title = 'Ayvo OS zum Ausprobieren'; f.allow = 'autoplay'; f.addEventListener('load', () => { d.classList.add('live'); f.focus(); }); d.append(f); d.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'center' }); e.currentTarget.textContent = 'Läuft im Bild';
});
/* Eigene Beispielzeilen, kein echter Songtext. */
const ZEILEN = ['Die Stadt wird leise, das Licht geht aus', 'und irgendwo brennt noch ein Fenster zu Haus', 'Ich dreh das Radio ein bisschen auf', 'und warte, bis du nach Hause kommst'], z = document.querySelector('#zeile'); let i = 0;
z.textContent = ZEILEN[0]; if (!ruhig) setInterval(() => { if (document.hidden) return; z.classList.add('weg'); setTimeout(() => { z.textContent = ZEILEN[i = (i + 1) % ZEILEN.length]; z.classList.remove('weg'); }, 450); }, 3800);
