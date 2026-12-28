'use strict';
/* =====================================================================
   Inhalte der Website: Aufbau (Schema) und Startwerte.
   Eine Quelle für beides: Der Server prüft damit jede Änderung,
   das Admin-Menü baut daraus seine Formulare. Neue Texte nur hier
   eintragen, dann tauchen sie automatisch im Admin-Menü auf.
   Feldarten: text (eine Zeile), area (mehrere Zeilen), bool (Schalter),
   icon (Auswahl aus ICONS), list (Liste aus Einträgen mit eigenen Feldern).
   ===================================================================== */

// Linien-Icons, die das Admin-Menü zur Auswahl anbietet (SVG in src/icons.js)
const ICON_NAMES = ['home', 'bulb', 'thermo', 'bolt', 'repeat', 'cloud', 'wifi', 'tablet', 'phone', 'chat', 'ticket', 'bell',
  'flask', 'share', 'users', 'code', 'shield', 'cpu', 'headset', 'star', 'mail', 'clock', 'lock', 'spark', 'heart', 'tool'];

const t = (label, max, extra = {}) => ({ type: 'text', label, max, ...extra });
const a = (label, max, extra = {}) => ({ type: 'area', label, max, ...extra });
const icon = (label = 'Icon') => ({ type: 'icon', label });
const list = (label, max, fields, extra = {}) => ({ type: 'list', label, max, fields, ...extra });

const CONTENT_SCHEMA = {
  seo: { label: 'Suchmaschinen', help: 'Titel und Beschreibung, die Google und Link-Vorschauen zeigen.', fields: {
    title: t('Seitentitel', 70), description: a('Beschreibung', 180) } },
  banner: { label: 'Hinweisleiste', help: 'Schmale Leiste ganz oben auf jeder Seite, z. B. für Neuigkeiten.', fields: {
    on: { type: 'bool', label: 'Anzeigen' }, text: t('Text', 140), linkLabel: t('Link-Text', 40), link: t('Link-Adresse', 300, { url: true }) } },
  hero: { label: 'Startseite: Oben (blaue Fläche)', fields: {
    badge: t('Kleine Marke über der Überschrift', 50), title: t('Große Überschrift', 80), text: a('Text darunter', 280),
    primaryLabel: t('Knopf 1 (Warteliste)', 30), secondaryLabel: t('Knopf 2 (Discord)', 30), note: t('Kleiner Hinweis unter den Knöpfen', 80) } },
  chips: { label: 'Startseite: Laufband', help: 'Die kleinen Pillen, die unter der blauen Fläche durchlaufen.', fields: {
    label: t('Wort davor', 20), items: list('Einträge', 16, { icon: icon(), text: t('Text', 24) }) } },
  features: { label: 'Startseite: Funktionen', fields: {
    title: t('Überschrift', 60), text: a('Text', 240),
    items: list('Karten', 6, { icon: icon(), title: t('Titel', 40), text: a('Text', 220) }) } },
  demo: { label: 'Startseite: Zum Ausprobieren', help: 'Die nachgebaute Ayvo-Oberfläche mit Uhr, Szenen und Räumen.', fields: {
    title: t('Überschrift', 60), text: a('Text', 240), greeting: t('Begrüßung im Bildschirm', 30), hint: t('Hinweis im Bildschirm', 120),
    rooms: list('Räume', 6, { name: t('Name', 20), temp: t('Temperatur (z. B. 21,5)', 6), light: { type: 'number', label: 'Licht in %', min: 0, max: 100 } }) } },
  waitlist: { label: 'Warteliste', fields: {
    title: t('Überschrift', 60), text: a('Text', 260), button: t('Knopf', 24), consent: a('Einwilligungs-Text', 300),
    sent: a('Meldung nach dem Eintragen', 200), confirmed: a('Meldung nach der Bestätigung', 200), stepsTitle: t('Überschrift Ablauf', 40),
    steps: list('Ablauf', 4, { title: t('Titel', 40), text: a('Text', 200) }), faqTitle: t('Überschrift Fragen', 40),
    faq: list('Häufige Fragen', 8, { q: t('Frage', 100), a: a('Antwort', 400) }) } },
  community: { label: 'Community (Discord)', fields: {
    title: t('Überschrift', 60), text: a('Text', 240), button: t('Knopf', 30),
    points: list('Punkte', 6, { icon: icon(), title: t('Titel', 40), text: a('Text', 200) }) } },
  team: { label: 'Team', fields: {
    title: t('Überschrift', 60), text: a('Text', 240), button: t('Knopf', 30), rolesTitle: t('Überschrift Rollen', 40),
    roles: list('Gesuchte Rollen', 8, { icon: icon(), title: t('Rolle', 30), text: a('Kurz erklärt', 160) }), stepsTitle: t('Überschrift Ablauf', 40),
    steps: list('Ablauf', 4, { title: t('Titel', 40), text: a('Text', 160) }) } },
  shop: { label: 'Shop-Hinweis', fields: {
    on: { type: 'bool', label: 'Anzeigen' }, title: t('Überschrift', 60), text: a('Text', 240), button: t('Knopf', 30) } },
  support: { label: 'Support-Seite', fields: {
    title: t('Überschrift', 60), text: a('Text', 300), topics: list('Themen zur Auswahl', 8, { text: t('Thema', 40) }),
    consent: a('Einwilligungs-Text', 300), button: t('Knopf', 30), sent: a('Meldung nach dem Senden', 200) } },
  footer: { label: 'Fußbereich', fields: { tagline: a('Satz unter dem Logo', 140) } },
};

const DEFAULT_CONTENT = {
  seo: { title: 'Ayvo – Dein Zuhause, auf einen Blick', description: 'Ayvo ist eine ruhige Oberfläche für Home Assistant. Licht, Klima, Energie und Automationen an einem Ort, lokal oder über die Cloud.' },
  banner: { on: false, text: '', linkLabel: '', link: '' },
  hero: { badge: 'Oberfläche für Home Assistant', title: 'Dein Zuhause, auf einen Blick.',
    text: 'Ayvo bündelt Licht, Klima, Energie und Automationen an einem Ort. Lokal in deinem eigenen Netz oder unterwegs über die Cloud.',
    primaryLabel: 'Auf die Warteliste', secondaryLabel: 'Discord beitreten', note: 'Kostenlos eintragen, jederzeit abmelden' },
  chips: { label: 'Steuert:', items: [
    { icon: 'bulb', text: 'Licht' }, { icon: 'spark', text: 'Szenen' }, { icon: 'thermo', text: 'Raumklima' }, { icon: 'bolt', text: 'Energie' },
    { icon: 'repeat', text: 'Automationen' }, { icon: 'wifi', text: 'Lokal' }, { icon: 'cloud', text: 'Cloud' }, { icon: 'home', text: 'Home Assistant' },
    { icon: 'tablet', text: 'Tablet' }, { icon: 'phone', text: 'Telefon' }] },
  features: { title: 'Alles an einem Ort.', text: 'Ayvo ist die ruhige Oberfläche für dein Home Assistant. Klar gestaltet, schnell bedient.',
    items: [
      { icon: 'home', title: 'Alles an einem Ort', text: 'Licht, Szenen, Klima pro Raum, Energie und Automationen in einer Oberfläche.' },
      { icon: 'cloud', title: 'Lokal und Cloud', text: 'Zuhause direkt an deinem eigenen Server, unterwegs über die Cloud. Eine Online-Verwaltung ist in Arbeit.' },
      { icon: 'tablet', title: 'Für die Wand gebaut', text: 'Gemacht für das Tablet an der Wand und fürs Telefon. Große Flächen, klare Schrift.' }] },
  demo: { title: 'Probier es aus.', text: 'Wähle eine Szene oder tippe auf einen Raum. Die Oberfläche ist hier im Browser nachgebaut.',
    greeting: 'Guten Abend', hint: 'Im Wohnzimmer ist das Licht abends gedimmt.',
    rooms: [
      { name: 'Wohnzimmer', temp: '21,5', light: 72 }, { name: 'Küche', temp: '19,8', light: 0 },
      { name: 'Schlafzimmer', temp: '18,4', light: 20 }, { name: 'Flur', temp: '20,1', light: 40 },
      { name: 'Bad', temp: '23,0', light: 0 }, { name: 'Büro', temp: '21,0', light: 0 }] },
  waitlist: { title: 'Sei von Anfang an dabei.', text: 'Ayvo ist eine ruhige Oberfläche für Home Assistant. Trag dich ein und erfahre als Erstes, wann es losgeht.',
    button: 'Eintragen',
    consent: 'Ich möchte Infos zum Start von Ayvo und gelegentlich Neuigkeiten per E-Mail bekommen. Abmelden geht jederzeit mit einem Klick.',
    sent: 'Fast geschafft. Wir haben dir eine Mail geschickt. Bitte bestätige deine Adresse über den Link darin.',
    confirmed: 'Danke, du stehst auf der Warteliste. Wir melden uns, sobald Ayvo startet.',
    stepsTitle: 'So läuft es ab',
    steps: [
      { title: 'Eintragen', text: 'Gib deine E-Mail-Adresse ein. Den Vornamen brauchen wir nur für eine persönliche Anrede.' },
      { title: 'Bestätigen', text: 'Du bekommst eine Mail mit einem Link. Erst mit dem Klick darauf stehst du auf der Liste.' },
      { title: 'Start erfahren', text: 'Wir sagen dir Bescheid, sobald Ayvo startet. Zwischendurch gibt es gelegentlich Neuigkeiten.' }],
    faqTitle: 'Gut zu wissen',
    faq: [
      { q: 'Was bekomme ich für Mails?', a: 'Eine Mail zum Start und gelegentlich Neuigkeiten zu Ayvo. Nicht regelmäßig und keine Werbung von anderen.' },
      { q: 'Wie melde ich mich ab?', a: 'Jede Mail hat einen Abmeldelink. Ein Klick reicht, dann ist deine Adresse gelöscht.' },
      { q: 'Was passiert mit meiner Adresse?', a: 'Sie liegt verschlüsselt auf unserem Server und wird nicht weitergegeben. Details stehen in der Datenschutzerklärung.' },
      { q: 'Brauche ich Discord?', a: 'Nein. Im Discord gibt es aber die Community, Support und das Team.' }] },
  community: { title: 'Komm in die Community.', text: 'Im Ayvo-Discord bekommst du Hilfe, erfährst Neuigkeiten zuerst und kannst mittesten.', button: 'Discord beitreten',
    points: [
      { icon: 'headset', title: 'Persönlicher Support', text: 'Tickets und Sprach-Support, wenn du nicht weiterkommst.' },
      { icon: 'bell', title: 'Updates zuerst', text: 'Neuigkeiten und Änderungen erfährst du dort als Erstes.' },
      { icon: 'flask', title: 'Beta-Programm', text: 'Teste neue Versionen, bevor sie für alle erscheinen.' },
      { icon: 'share', title: 'Setups teilen', text: 'Zeig dein Dashboard und hol dir Ideen von anderen.' }] },
  team: { title: 'Bau Ayvo mit uns.', text: 'Wir suchen Leute, die Lust auf Smart Home haben und mit anpacken wollen.', button: 'Jetzt bewerben',
    rolesTitle: 'Wen wir suchen',
    roles: [
      { icon: 'headset', title: 'Support', text: 'Hilfst Nutzern im Discord weiter.' },
      { icon: 'shield', title: 'Moderation', text: 'Sorgst für eine faire, freundliche Community.' },
      { icon: 'code', title: 'Developer', text: 'Baust an App, Website und Bot mit.' },
      { icon: 'cpu', title: 'Robotik', text: 'Tüftelst an Hardware und Geräten.' }],
    stepsTitle: 'So bewirbst du dich',
    steps: [
      { title: 'Mit Discord anmelden', text: 'Die Bewerbung läuft über dein Discord-Konto.' },
      { title: 'Formular ausfüllen', text: 'Ein paar Fragen zu dir und der Rolle, die dich reizt.' },
      { title: 'Antwort im Ticket', text: 'Wir melden uns in einem privaten Ticket bei dir.' }] },
  shop: { on: true, title: 'Das Ayvo-Display.', text: 'Der Bildschirm für deine Wand oder den Tisch. Im Ayvo-Shop kannst du ihn dir ansehen und konfigurieren.', button: 'Zum Shop' },
  support: { title: 'Wir helfen dir weiter.', text: 'Beschreib kurz dein Anliegen. Wir antworten per E-Mail, Discord brauchst du dafür nicht. Auf unsere Mail kannst du einfach antworten.',
    topics: [{ text: 'Allgemeine Frage' }, { text: 'Technischer Support' }, { text: 'Fehler melden' }, { text: 'Shop und Bestellungen' }],
    consent: 'Ich bin einverstanden, dass Ayvo meine Angaben verarbeitet, um mein Anliegen zu bearbeiten und mir per E-Mail zu antworten.',
    button: 'Nachricht senden', sent: 'Danke! Deine Nachricht ist angekommen. Wir melden uns per E-Mail bei dir.' },
  footer: { tagline: 'Eine ruhige Oberfläche für Home Assistant. Lokal und über die Cloud.' },
};

/* Einstellungen (nur Inhaber und Admins). Geheimnisse liegen getrennt. */
const SETTINGS_SCHEMA = {
  links: { label: 'Adressen', fields: {
    siteUrl: t('Adresse dieser Website', 200, { url: true, help: 'Für Links in Mails, z. B. https://ayvo-home.eu' }),
    discordUrl: t('Discord-Einladung', 300, { url: true }), shopUrl: t('Shop', 300, { url: true }),
    teamUrl: t('Team-Bereich (Bewerben, Panel, Teamdaten)', 300, { url: true, help: '/bewerben, /panel, /befehle, /teamdaten und /community leiten dorthin weiter.' }),
    statsUrl: t('Discord-Zahlen (Ayvo-API)', 300, { url: true, help: 'Leer lassen schaltet die Zahlen aus.' }),
    contactEmail: t('Kontakt-E-Mail (öffentlich)', 120, { email: true }) } },
  forms: { label: 'Formulare', fields: {
    waitlistOpen: { type: 'bool', label: 'Warteliste offen' }, supportOpen: { type: 'bool', label: 'Support-Formular offen' },
    teamEmail: t('Neue Support-Anfragen melden an', 120, { email: true, help: 'Leer = keine Benachrichtigung per Mail.' }) } },
  maintenance: { label: 'Wartungsmodus', help: 'Besucher sehen nur eine Wartungsseite. Angemeldete Admins sehen die Website weiter.', fields: {
    on: { type: 'bool', label: 'Wartungsmodus an' },
    title: t('Große Überschrift', 40, { help: 'Wird in Großbuchstaben angezeigt, z. B. Wartungsarbeiten.' }),
    until: t('Bis wann (Uhrzeit)', 20, { help: 'Z. B. 20:00. Dann steht da "bis 20:00 Uhr". Leer lassen = keine Uhrzeit.' }),
    label: t('Kleine Zeile unter der Überschrift', 40, { help: 'Z. B. Update.' }),
    text: a('Zusätzlicher Text (optional)', 240),
    showDiscord: { type: 'bool', label: 'Knopf zum Discord zeigen' } } },
  mail: { label: 'E-Mail-Versand', help: 'Ohne Versand gehen keine Bestätigungsmails raus. Dann bleiben neue Einträge auf der Warteliste unbestätigt.', fields: {
    via: { type: 'select', label: 'Versand über', options: [['off', 'Aus'], ['resend', 'Resend'], ['emailjs', 'EmailJS']] },
    from: t('Absender (Resend), z. B. Ayvo <noreply@ayvo-home.eu>', 160), replyTo: t('Antworten an', 120, { email: true }),
    emailjsServiceId: t('EmailJS Service ID', 60), emailjsPublicKey: t('EmailJS Public Key', 80), emailjsTemplateId: t('EmailJS Vorlagen-ID', 60) } },
};
const DEFAULT_SETTINGS = {
  links: { siteUrl: '', discordUrl: 'https://team.ayvo-home.eu/community', shopUrl: 'https://shop.ayvo-home.eu', teamUrl: 'https://team.ayvo-home.eu',
    statsUrl: 'https://api.ayvo-home.eu/v1/public/stats', contactEmail: 'co-founder@ayvo-home.eu' },
  forms: { waitlistOpen: true, supportOpen: true, teamEmail: '' },
  maintenance: { on: false, title: 'Wartungsarbeiten', until: '', label: 'Update', text: 'Wir bauen gerade um. Gleich sind wir wieder da.', showDiscord: true },
  mail: { via: 'off', from: '', replyTo: '', emailjsServiceId: '', emailjsPublicKey: '', emailjsTemplateId: '' },
};

/* ---------- Prüfen und säubern ---------- */
const clean = (s, max) => String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
const EMAIL_RE = /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[a-z]{2,}$/i;
function okUrl(s) {
  if (!s) return true;
  try { const u = new URL(s); return u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:'; } catch { return /^\/[^/]/.test(s) || /^#[\w-]+$/.test(s); }
}

/* Säubert einen Wert nach seinem Feld. Wirft mit verständlicher Meldung bei Fehlern. */
function cleanField(f, v, path) {
  switch (f.type) {
    case 'bool': return v === true || v === 'true' || v === 1;
    case 'number': { const n = Math.round(Number(v)); if (!Number.isFinite(n)) return f.min || 0; return Math.min(f.max ?? n, Math.max(f.min ?? n, n)); }
    case 'icon': return ICON_NAMES.includes(v) ? v : 'home';
    case 'select': return f.options.some(o => o[0] === v) ? v : f.options[0][0];
    case 'list': {
      const arr = Array.isArray(v) ? v.slice(0, f.max) : [];
      return arr.map((item, i) => cleanObject(f.fields, item || {}, `${path} ${i + 1}`));
    }
    default: {
      const s = clean(v, f.max || 200);
      const flat = f.type === 'text' ? s.replace(/\n+/g, ' ') : s;
      if (f.url && flat && !okUrl(flat)) throw new Error(`${f.label}: bitte eine Adresse mit https:// eingeben.`);
      if (f.email && flat && !EMAIL_RE.test(flat)) throw new Error(`${f.label}: das ist keine gültige E-Mail-Adresse.`);
      return flat;
    }
  }
}
function cleanObject(fields, input, path) {
  const out = {};
  for (const [k, f] of Object.entries(fields)) out[k] = cleanField(f, input[k], path ? `${path} – ${f.label}` : f.label);
  return out;
}
/* Ganze Gruppe (z. B. content.hero) prüfen */
function cleanGroup(schema, key, input) {
  if (!schema[key]) throw new Error('Unbekannter Bereich.');
  return cleanObject(schema[key].fields, input || {}, schema[key].label);
}

/* Fehlende Felder aus den Startwerten ergänzen (nach Updates) */
function fillDefaults(target, defaults) {
  for (const [k, v] of Object.entries(defaults)) {
    if (target[k] === undefined) target[k] = JSON.parse(JSON.stringify(v));
    else if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object') fillDefaults(target[k], v);
  }
  return target;
}

module.exports = { CONTENT_SCHEMA, DEFAULT_CONTENT, SETTINGS_SCHEMA, DEFAULT_SETTINGS, ICON_NAMES, cleanGroup, cleanField, fillDefaults, clean, EMAIL_RE, okUrl };
