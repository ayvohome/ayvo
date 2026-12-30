/* Download-Seite: Vorschau direkt im Bild starten. */
const pc = matchMedia('(min-width:900px) and (hover:hover)'), ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.querySelector('[data-probe]').addEventListener('click', e => {
  if (!pc.matches || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); const d = document.querySelector('#display'); if (d.querySelector('iframe')) return d.scrollIntoView({ block: 'center' });
  const f = document.createElement('iframe'); f.src = '/probe'; f.title = 'Ayvo OS zum Ausprobieren'; f.allow = 'autoplay'; f.addEventListener('load', () => { d.classList.add('live'); f.focus(); }); d.append(f); d.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'center' }); e.currentTarget.textContent = 'Läuft im Bild';
});
