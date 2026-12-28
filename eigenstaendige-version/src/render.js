'use strict';
/* =====================================================================
   Baut die öffentlichen Seiten als fertiges HTML auf dem Server.
   Vorteil: Google sieht alle Texte, nichts flackert beim Laden.
   Alle Texte aus dem Admin-Menü werden hier mit esc() entschärft.
   Kein Inline-CSS und kein Inline-Script (Content-Security-Policy).
   ===================================================================== */
const { icon } = require('./icons');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl2p = s => String(s || '').split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const VERSION = require('../package.json').version;

const LEGAL_TITLES = { impressum: 'Impressum', datenschutz: 'Datenschutz', agb: 'AGB' };

/* Kopf, Fuß und Rahmen für jede Seite */
function layout(ctx, { title, description, body, page = '', noindex = false }) {
  const { content: c, settings: s } = ctx;
  const L = s.links || {};
  const fullTitle = title ? `${title} · Ayvo` : c.seo.title;
  const canonical = L.siteUrl ? L.siteUrl.replace(/\/$/, '') + (ctx.path || '/') : '';
  const banner = c.banner.on && c.banner.text ? `<div class="banner" role="note"><span>${esc(c.banner.text)}</span>${c.banner.link ? ` <a href="${esc(c.banner.link)}">${esc(c.banner.linkLabel || 'Mehr')}</a>` : ''}</div>` : '';
  const nav = [['/#ayvo', 'Ayvo'], ['/warteliste', 'Warteliste'], ['/#community', 'Community'], ['/#team', 'Team'], ['/support', 'Support']];
  return `<!doctype html>
<html lang="de" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description || c.seo.description)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description || c.seo.description)}">
<meta property="og:type" content="website">
<meta name="theme-color" content="#000000">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/site.css?v=${VERSION}">
<script src="/theme.js?v=${VERSION}"></script>
<script src="/site.js?v=${VERSION}" defer></script>
</head>
<body class="${esc(page)}">
<a class="skip" href="#main">Zum Inhalt springen</a>
${banner}
<header class="hd" id="top">
  <div class="hd-in">
    <a class="brand" href="/" aria-label="Ayvo Startseite">
      <img class="logo logo-on-dark" src="/assets/logo-hell.svg" alt="Ayvo" width="86" height="32">
      <img class="logo logo-on-light" src="/assets/logo.svg" alt="Ayvo" width="86" height="32">
    </a>
    <nav class="hd-nav" id="hd-nav" aria-label="Hauptmenü">
      ${nav.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}
      <a class="hd-nav-shop" href="${esc(L.shopUrl || '/shop')}">Shop ${icon('external', 'ic ic-xs')}</a>
    </nav>
    <div class="hd-tools">
      <button class="icon-btn" type="button" data-theme-toggle aria-label="Hell oder dunkel">${icon('sun', 'ic only-dark')}${icon('moon', 'ic only-light')}</button>
      <a class="pill pill-sm hd-shop" href="${esc(L.shopUrl || '/shop')}">${icon('bag', 'ic ic-sm')}Shop</a>
      <button class="icon-btn hd-burger" type="button" aria-controls="hd-nav" aria-expanded="false" aria-label="Menü öffnen">${icon('menu', 'ic only-closed')}${icon('close', 'ic only-open')}</button>
    </div>
  </div>
</header>
<main id="main">
${body}
</main>
${footer(ctx)}
</body>
</html>`;
}

function footer(ctx) {
  const { content: c, settings: s } = ctx;
  const L = s.links || {};
  const team = p => `${esc((L.teamUrl || '').replace(/\/$/, ''))}${p}`;
  const col = (h, links) => `<div><h2>${h}</h2>${links.map(([href, t]) => `<a href="${href}">${t}</a>`).join('')}</div>`;
  return `<footer class="ft">
  <div class="ft-panel">
    <div class="ft-top">
      <a class="ft-brand" href="/"><span class="plate"><img src="/assets/geist.svg" alt="" width="32" height="29"></span>AYVO</a>
      <p>${esc(c.footer.tagline)}</p>
    </div>
    <div class="ft-cols">
      ${col('Ayvo', [['/warteliste', 'Warteliste'], [esc(L.shopUrl || '/shop'), 'Shop'], ['/support', 'Support'], [esc(L.discordUrl || '/community'), 'Discord']])}
      ${col('Team', [[L.teamUrl ? team('/bewerben') : '/bewerben', 'Bewerben'], [L.teamUrl ? team('/befehle') : '/befehle', 'Wer macht was'], [L.teamUrl ? team('/panel') : '/panel', 'Team-Panel'], [L.teamUrl ? team('/teamdaten') : '/teamdaten', 'Teamdaten']])}
      ${col('Rechtliches', [['/impressum', 'Impressum'], ['/datenschutz', 'Datenschutz'], ['/agb', 'AGB']])}
    </div>
    <p class="ft-word" aria-hidden="true">AYVO</p>
    <div class="ft-bottom"><span>© ${new Date().getFullYear()} Ayvo</span><a href="/admin" rel="nofollow">Admin-Login</a></div>
  </div>
</footer>`;
}

const sticker = (name, cls = '') => `<span class="sticker ${cls}">${icon(name)}</span>`;

/* Mini-Oberfläche (Startseite oben und "Probier es aus") */
function dashboard(c, { big = false } = {}) {
  const rooms = (c.demo.rooms || []).slice(0, big ? 6 : 4);
  const scenes = [['morgen', 'Morgen'], ['abend', 'Abend'], ['kino', 'Kino'], ['aus', 'Alles aus']];
  return `<div class="dash${big ? ' dash-big' : ''}" data-dash>
  <div class="dash-head">
    <div><p class="dash-greet" data-greet>${esc(c.demo.greeting)}</p><p class="dash-sub" data-dash-sub>${esc(c.demo.hint)}</p></div>
    <div class="dash-clock"><span class="dash-time" data-clock>18:42</span><span class="dash-date" data-date>Montag, 7. Dezember</span></div>
  </div>
  <div class="dash-scenes" role="group" aria-label="Szenen">
    ${scenes.map(([k, t]) => `<button type="button" class="scene" data-scene="${k}" aria-pressed="false">${t}</button>`).join('')}
  </div>
  <div class="dash-rooms">
    ${rooms.map((r, i) => `<button type="button" class="room" data-room="${i}" data-light="${Number(r.light) || 0}" aria-pressed="${Number(r.light) > 0}">
      ${icon('bulb', 'ic room-ic')}
      <span class="room-name">${esc(r.name)}</span>
      <span class="room-meta"><span>${esc(r.temp)} °C</span><span class="room-pct" data-pct>${Number(r.light) > 0 ? Number(r.light) + ' %' : 'Aus'}</span></span>
      <span class="room-bar"><span data-bar></span></span>
    </button>`).join('')}
  </div>
</div>`;
}

function waitlistForm(ctx, { compact = false } = {}) {
  const c = ctx.content.waitlist;
  if (!ctx.settings.forms.waitlistOpen) return `<p class="form-closed">Die Warteliste ist gerade geschlossen. Schau bald wieder vorbei.</p>`;
  return `<form class="form wl-form${compact ? ' compact' : ''}" action="/api/warteliste" method="post" data-form="warteliste" novalidate>
  <div class="row2">
    <label class="field"><span>Vorname <em>optional</em></span><input name="firstName" autocomplete="given-name" maxlength="40"></label>
    <label class="field"><span>E-Mail-Adresse</span><input name="email" type="email" autocomplete="email" required maxlength="200" inputmode="email"></label>
  </div>
  <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
  <label class="check"><input type="checkbox" name="consent" value="1" required><span>${esc(c.consent)} <a href="/datenschutz#warteliste">Datenschutz</a></span></label>
  <div class="form-foot"><button class="btn btn-primary" type="submit">${esc(c.button)}</button><p class="form-msg" role="status" aria-live="polite" data-msg></p></div>
</form>`;
}

function pageHome(ctx) {
  const { content: c, settings: s } = ctx;
  const L = s.links;
  const chips = c.chips.items.map(x => `<span class="chip">${icon(x.icon, 'ic ic-sm')}${esc(x.text)}</span>`).join('');
  const body = `
<section class="hero">
  <div class="hero-panel">
    <div class="hero-text">
      <p class="hero-badge"><span class="dot"></span>${esc(c.hero.badge)}</p>
      <h1 class="hero-title">${esc(c.hero.title)}</h1>
      <p class="hero-lead">${esc(c.hero.text)}</p>
      <div class="hero-cta">
        <a class="btn btn-white" href="#warteliste">${esc(c.hero.primaryLabel)}</a>
        <a class="btn btn-dark" href="${esc(L.discordUrl || '#community')}">${esc(c.hero.secondaryLabel)}</a>
      </div>
      ${c.hero.note ? `<p class="hero-note">${icon('check', 'ic ic-sm')}${esc(c.hero.note)}</p>` : ''}
    </div>
    <div class="hero-visual">${dashboard(c)}</div>
    <img class="hero-geist" src="/assets/geist.svg" alt="" width="150" height="134">
  </div>
</section>
<div class="marquee" aria-label="Was Ayvo steuert">
  <span class="marquee-label">${esc(c.chips.label)}</span>
  <div class="marquee-track"><div class="marquee-row">${chips}</div><div class="marquee-row" aria-hidden="true">${chips}</div></div>
</div>

<section class="sec" id="ayvo">
  <div class="sec-head">${sticker('home')}<h2 class="title">${esc(c.features.title)}</h2><p class="lead">${esc(c.features.text)}</p></div>
  <div class="cards cards-${Math.min(3, c.features.items.length)}">
    ${c.features.items.map((f, i) => `<article class="card reveal"><span class="sticker sticker-sm t${i % 3}">${icon(f.icon)}</span><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></article>`).join('')}
  </div>
</section>

<section class="sec" id="ausprobieren">
  <div class="sec-head">${sticker('spark', 't2')}<h2 class="title">${esc(c.demo.title)}</h2><p class="lead">${esc(c.demo.text)}</p></div>
  <div class="demo reveal">
    <div class="demo-list" role="group" aria-label="Szenen">
      <button type="button" class="demo-item" data-scene="morgen">${icon('sunrise')}<span><strong>Guten Morgen.</strong><small>Küche hell, Flur an, Schlafzimmer sanft.</small></span></button>
      <button type="button" class="demo-item" data-scene="abend">${icon('moon')}<span><strong>Warm gedimmt.</strong><small>Wohnzimmer gemütlich, alles andere leiser.</small></span></button>
      <button type="button" class="demo-item" data-scene="kino">${icon('film')}<span><strong>Licht runter.</strong><small>Fast dunkel, nur ein leichter Schein.</small></span></button>
      <button type="button" class="demo-item" data-scene="aus">${icon('power')}<span><strong>Alles aus.</strong><small>Beim Gehen einmal tippen.</small></span></button>
    </div>
    <div class="demo-screen">${dashboard(c, { big: true })}</div>
  </div>
</section>

<section class="sec" id="warteliste">
  <div class="wl-card reveal">
    <div class="wl-text">${sticker('mail', 't1')}<h2 class="title">${esc(c.waitlist.title)}</h2><p class="lead">${esc(c.waitlist.text)}</p><a class="more" href="/warteliste">So läuft es ab ${icon('arrow', 'ic ic-sm')}</a></div>
    ${waitlistForm(ctx, { compact: true })}
  </div>
</section>

<section class="sec" id="community">
  <div class="dc reveal">
    <div class="dc-head">
      <div>${sticker('chat', 't2')}<h2 class="title">${esc(c.community.title)}</h2><p class="lead">${esc(c.community.text)}</p></div>
      <div class="dc-stats" data-stats hidden>
        <div><strong data-stat="members">–</strong><span>Mitglieder</span></div>
        <div><strong data-stat="online">–</strong><span>gerade online</span></div>
        <div><strong data-stat="voice">–</strong><span>im Sprachkanal</span></div>
      </div>
    </div>
    <div class="dc-points">
      ${c.community.points.map(p => `<div class="dc-point">${icon(p.icon)}<div><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></div></div>`).join('')}
    </div>
    <a class="btn btn-primary" href="${esc(L.discordUrl || '#')}">${esc(c.community.button)}</a>
  </div>
</section>

<section class="sec" id="team">
  <div class="sec-head">${sticker('users', 't1')}<h2 class="title">${esc(c.team.title)}</h2><p class="lead">${esc(c.team.text)}</p></div>
  <h3 class="sub">${esc(c.team.rolesTitle)}</h3>
  <div class="roles">${c.team.roles.map(r => `<div class="role reveal">${icon(r.icon)}<h4>${esc(r.title)}</h4><p>${esc(r.text)}</p></div>`).join('')}</div>
  <h3 class="sub">${esc(c.team.stepsTitle)}</h3>
  <ol class="steps">${c.team.steps.map((st, i) => `<li class="reveal"><span class="num">${i + 1}</span><div><h4>${esc(st.title)}</h4><p>${esc(st.text)}</p></div></li>`).join('')}</ol>
  <div class="center"><a class="btn btn-primary" href="/bewerben">${esc(c.team.button)}</a></div>
</section>

${c.shop.on ? `<section class="sec">
  <div class="shop-card reveal">
    <div><h2 class="title">${esc(c.shop.title)}</h2><p class="lead">${esc(c.shop.text)}</p><a class="btn btn-white" href="${esc(L.shopUrl || '/shop')}">${esc(c.shop.button)} ${icon('arrow', 'ic ic-sm')}</a></div>
    <img src="/assets/geist.svg" alt="" width="220" height="196" class="shop-geist">
  </div>
</section>` : ''}`;
  return layout(ctx, { body, page: 'p-home' });
}

function pageHead(stickerName, title, lead, cls = '') {
  return `<section class="phead ${cls}"><div class="phead-in">${sticker(stickerName)}<h1 class="ptitle">${esc(title)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}</div></section>`;
}

function pageWaitlist(ctx, { msg } = {}) {
  const c = ctx.content.waitlist;
  const body = `${pageHead('mail', c.title, c.text)}
<section class="sec sec-tight">
  <div class="panel-card">${msg ? `<p class="notice">${esc(msg)}</p>` : ''}${waitlistForm(ctx)}</div>
</section>
<section class="sec sec-tight">
  <h2 class="sub">${esc(c.stepsTitle)}</h2>
  <ol class="steps">${c.steps.map((st, i) => `<li><span class="num">${i + 1}</span><div><h3>${esc(st.title)}</h3><p>${esc(st.text)}</p></div></li>`).join('')}</ol>
</section>
<section class="sec sec-tight">
  <h2 class="sub">${esc(c.faqTitle)}</h2>
  <div class="faq">${c.faq.map(f => `<details><summary>${esc(f.q)}<span class="plus" aria-hidden="true"></span></summary><div>${nl2p(f.a)}</div></details>`).join('')}</div>
</section>`;
  return layout(ctx, { title: 'Warteliste', description: c.text, body, page: 'p-sub' });
}

function pageSupport(ctx, { msg } = {}) {
  const c = ctx.content.support;
  const form = ctx.settings.forms.supportOpen ? `<form class="form" action="/api/support" method="post" data-form="support" novalidate>
  <div class="row2">
    <label class="field"><span>Name</span><input name="name" autocomplete="name" required maxlength="80"></label>
    <label class="field"><span>E-Mail-Adresse</span><input name="email" type="email" autocomplete="email" required maxlength="200" inputmode="email"></label>
  </div>
  <div class="row2">
    <label class="field"><span>Thema</span><select name="topic">${c.topics.map(x => `<option>${esc(x.text)}</option>`).join('')}</select></label>
    <label class="field"><span>Betreff</span><input name="subject" required maxlength="120"></label>
  </div>
  <label class="field"><span>Nachricht</span><textarea name="message" rows="6" required maxlength="5000"></textarea></label>
  <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
  <label class="check"><input type="checkbox" name="consent" value="1" required><span>${esc(c.consent)} <a href="/datenschutz#support">Datenschutz</a></span></label>
  <div class="form-foot"><button class="btn btn-primary" type="submit">${esc(c.button)}</button><p class="form-msg" role="status" aria-live="polite" data-msg></p></div>
</form>` : '<p class="form-closed">Das Formular ist gerade geschlossen. Schreib uns gern im Discord.</p>';
  const body = `${pageHead('headset', c.title, c.text)}
<section class="sec sec-tight"><div class="panel-card">${msg ? `<p class="notice">${esc(msg)}</p>` : ''}${form}</div></section>`;
  return layout(ctx, { title: 'Support', description: c.text, body, page: 'p-sub' });
}

/* Rechtstexte: einfache Textform -> HTML (Überschriften, Listen, Absätze) */
function legalHtml(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  if (lines.length && !/^\d+\.|^§/.test(lines[0])) lines.shift(); // erste Zeile = Seitentitel
  const out = []; let list = null;
  const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/^[\d.§\s]+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const ANCHORS = { warteliste: 'warteliste', 'online-support': 'support', 'shop-und-bestellungen': 'shop', cookies: 'cookies' };
  const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/([\w.+-]+@[\w-]+\.[\w.-]+)/g, '<a href="mailto:$1">$1</a>');
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) { if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; } continue; }
    if (/^[*\-•]\s+/.test(l)) { (list = list || []).push(`<li>${inline(l.replace(/^[*\-•]\s+/, ''))}</li>`); continue; }
    if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
    if (/^(\d{1,2}\.\s+\S|§\s*\d+)/.test(l) && l.length < 90 && !/[.:]$/.test(l)) {
      const sl = slug(l); out.push(`<h2 id="${ANCHORS[sl] || sl}">${esc(l)}</h2>`);
    } else if (l.length < 60 && /^(Kontakt|Angaben gemäß|Verantwortlich)/.test(l) && !/[.,;]$/.test(l)) {
      out.push(`<h2>${esc(l)}</h2>`);
    } else if (l.length < 50 && !/[.!?:]$/.test(l) && /^<p class="addr">/.test(out[out.length - 1] || '')) {
      out[out.length - 1] = out[out.length - 1].replace(/<\/p>$/, `<br>${inline(l)}</p>`); // Adresszeilen zusammenfassen
    } else out.push(l.length < 50 && !/[.!?:]$/.test(l) ? `<p class="addr">${inline(l)}</p>` : `<p>${inline(l)}</p>`);
  }
  if (list) out.push(`<ul>${list.join('')}</ul>`);
  return out.join('\n');
}

function pageLegal(ctx, key) {
  const body = `${pageHead('shield', LEGAL_TITLES[key], '')}
<section class="sec sec-tight"><article class="legal">${legalHtml(ctx.legal[key])}</article></section>`;
  return layout(ctx, { title: LEGAL_TITLES[key], body, page: 'p-sub p-legal' });
}

/* Kurze Meldungsseite (Bestätigung, Abmeldung, 404, Wartung) */
function pageMessage(ctx, { title, text, stickerName = 'check', button = ['/', 'Zur Startseite'], status = '', noindex = true }) {
  const body = `<section class="msg"><div class="msg-card">${sticker(stickerName, status === 'err' ? 't3' : 't1')}<h1 class="ptitle">${esc(title)}</h1>${nl2p(text)}${button ? `<a class="btn btn-primary" href="${esc(button[0])}">${esc(button[1])}</a>` : ''}</div></section>`;
  return layout(ctx, { title, body, page: 'p-msg', noindex });
}

function pageMaintenance(ctx) {
  const m = ctx.settings.maintenance;
  const title = (m.title || 'Wartungsarbeiten').trim();
  const until = (m.until || '').trim();
  const head = esc(title).replace(/(ungs|ions|heits|keits)(?=[a-zäöüß]{4,})/gi, '$1&shy;') + (until ? `<br>bis ${esc(until)}${/uhr$/i.test(until) ? '' : ' Uhr'}` : '');
  const plain = title + (until ? ` bis ${until}${/uhr$/i.test(until) ? '' : ' Uhr'}` : '');
  const discord = m.showDiscord && ctx.settings.links.discordUrl
    ? `<a class="btn mt-btn mt-btn-soft" href="${esc(ctx.settings.links.discordUrl)}">Zum Discord</a>` : '';
  return `<!doctype html><html lang="de" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(plain)} · Ayvo</title><link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/site.css?v=${VERSION}"></head>
<body class="p-maint"><main class="mt">
<header class="mt-top"><img src="/assets/logo.svg" alt="Ayvo" width="86" height="32"></header>
<div class="mt-text">
<h1 class="mt-title">${head}</h1>
${m.label ? `<p class="mt-label">${esc(m.label)}</p>` : ''}
${m.text ? `<div class="mt-sub">${nl2p(m.text)}</div>` : ''}
<div class="mt-cta"><a class="btn mt-btn" href="${esc(ctx.path || '/')}">Erneut prüfen</a>${discord}</div>
</div>
<footer class="mt-foot"><a class="mt-login" href="/admin">Team-Login</a></footer>
<img class="mt-geist" src="/assets/geist-helm.svg" alt="" width="460" height="520">
</main></body></html>`;
}

module.exports = { pageHome, pageWaitlist, pageSupport, pageLegal, pageMessage, pageMaintenance, legalHtml, esc, LEGAL_TITLES };
