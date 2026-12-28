# Ayvo-Website (ayvo-home.eu) – Version 1.4.1

Eigenständige Version mit eigenem Admin-Menü, ohne Ayvo-Bot. Die Dateien im Hauptordner dieses Repositorys sind davon unabhängig und unverändert.

Die Ayvo-Website im Design vom Ayvo-Shop (shop.ayvo-home.eu): blaue Startfläche mit riesiger Überschrift, klobige Pill-Knöpfe, runde Karten, schräge Icon-Sticker, Laufband und der helle Fußbereich mit dem großen „AYVO“. Alle Inhalte und Funktionen der alten Website sind drin, dazu ein **Admin-Menü** unter `/admin`.

## Was drin ist

**Öffentliche Seiten**
- **Startseite**: Hero mit nachgebauter Ayvo-Oberfläche (echte Uhr, Szenen und Räume zum Antippen), Funktionen, „Probier es aus“, Warteliste, Community mit Discord-Zahlen, Team mit Rollen und Ablauf, Shop-Hinweis.
- **/warteliste**: Eintragen mit **Double-Opt-In** (Bestätigungsmail mit Link), Ablauf, häufige Fragen. Abmelden per Link löscht die Adresse.
- **/support**: Formular (Name, E-Mail, Thema, Betreff, Nachricht). Die Person bekommt eine Eingangsbestätigung, das Team auf Wunsch eine Benachrichtigung.
- **/impressum, /datenschutz, /agb**: die echten Ayvo-Rechtstexte (aus dem Shop übernommen), im Admin-Menü bearbeitbar.
- **/bewerben, /befehle, /panel, /teamdaten, /community** leiten wie bisher auf team.ayvo-home.eu weiter (Adresse einstellbar).
- Hell/Dunkel-Knopf, Handy-Menü, Wartungsseite, 404-Seite, `robots.txt`, `sitemap.xml`.

**Admin-Menü (`/admin`)**
| Bereich | Was man dort macht |
|---|---|
| Übersicht | Zahlen (Warteliste, Support, Mail-Versand), Einträge der letzten 14 Tage, Schnell-Schalter (Warteliste, Support, Wartungsmodus) |
| Texte & Seiten | **Jeden Text** der Website ändern: Überschriften, Knöpfe, Karten, Räume der Vorschau, Rollen, FAQ, Hinweisleiste, SEO. Icons per Klick wählen. |
| Warteliste | Alle Einträge, Suche, Filter, löschen, Export als CSV, Bestätigungsmails nachschicken |
| Support | Posteingang, Status (offen / in Arbeit / erledigt), direkt per Mail antworten, interne Notizen |
| Rechtstexte | Impressum, Datenschutz, AGB bearbeiten |
| Einstellungen | Adressen (Discord, Shop, Team, Ayvo-API), Formulare an/aus, Wartungsmodus, E-Mail-Versand (Resend oder EmailJS) + Test-Mail |
| Zugänge | Weitere Logins anlegen: **Leitung** (alles außer Zugänge/Sicherung) oder **Redaktion** (nur Texte und Support) |
| Protokoll & Sicherung | Wer hat was geändert, Sicherung herunterladen / einspielen |

## 1.4 = Zentrales Ayvo-Panel (26.12.)

- Texte, Warteliste, Support, Rechtstexte und Einstellungen lassen sich zusätzlich im zentralen Ayvo-Panel bearbeiten (https://ayvo-panel.vercel.app). Beide arbeiten auf denselben Daten, deshalb ist alles sofort überall gleich.
- Das Panel unterschreibt jede Anfrage (Ed25519). In `panel-schluessel.json` steht nur der öffentliche Schlüssel, der ist kein Geheimnis. Leer = Verbindung aus. Zugänge, Mail-Schlüssel und Sicherung bleiben für das Panel gesperrt.
- Die Login-Bremse lässt sich nicht mehr über einen gefälschten `X-Forwarded-For`-Kopf umgehen. Dazu COOP- und CORP-Kopfzeilen.

## Starten

Braucht nur **Node.js 20 oder neuer**, keine Zusatzpakete.

```bash
node server.js
```

Oder Doppelklick auf `start.bat` (Windows) bzw. `start.command` (Mac). Dann `http://localhost:3000` öffnen, Admin unter `http://localhost:3000/admin`.

**Erster Login:** `INITIAL_ADMIN_PASSWORD=...` in die `.env` schreiben (wird nach dem ersten Start automatisch daraus gelöscht), Benutzername leer lassen. Beim ersten Login legst du ein eigenes Passwort fest.
Alternativ eine Datei `admin-start.json` mit `{"passwordHash": "scrypt$...", "mustChange": false}` auf den Server legen. Sie steht in `.gitignore` und gehört **nie** in dieses Repository.

## Auf dem Server

1. Ordner auf den Server, `.env.example` als `.env` kopieren und ausfüllen (`BASE_URL`, `DATA_DIR` mit **festem Speicher**, `TRUST_PROXY=1` hinter Caddy/Nginx).
2. `node server.js` als Dienst starten (oder im Container). Port per `PORT`.
3. **Wichtig:** `DATA_DIR/secret.key` (oder `DATA_KEY` in der `.env`) mitsichern. Ohne diesen Schlüssel sind Warteliste und Support nicht mehr lesbar.

## E-Mails einrichten

Im Admin-Menü unter **Einstellungen → E-Mail-Versand**:
- **Resend**: „Resend“ wählen, Absender eintragen (z. B. `Ayvo <noreply@ayvo-home.eu>`, Domain muss bei Resend bestätigt sein), API-Key unten bei „Geheime Schlüssel“ speichern.
- **EmailJS**: „EmailJS“ wählen, Service ID, Public Key und Vorlagen-ID eintragen, Private Key unten speichern. Vorlage: siehe `emailjs-vorlage.html`. In EmailJS unter *Account → Security* „Allow EmailJS API for non-browser applications“ einschalten.
- Mit **Test-Mail senden** prüfen. Wer sich vorher eingetragen hat, bekommt die Bestätigungsmail über **Warteliste → Bestätigungsmails jetzt senden**.

## Sicherheit und Datenschutz

- E-Mail-Adressen, Namen und Nachrichten liegen **verschlüsselt** (AES-256-GCM) in `data/db.json`. Doppelte Adressen werden über einen Prüfwert erkannt, nicht im Klartext.
- Passwörter nur als scrypt-Hash, Sitzungen 8 Stunden, Login-Bremse (5 Fehlversuche / 15 Min.), CSRF-Schutz, strenge Content-Security-Policy (kein Inline-CSS/JS).
- Rechte prüft immer der Server. Formulare mit Bot-Falle und Bremse gegen Spam.
- Keine Cookies für Besucher, keine Tracker, keine fremden Schriften. Hell/Dunkel merkt sich der Browser (`ayvo.theme`).

**Bitte in der Datenschutzerklärung anpassen, bevor es live geht:**
- Abschnitt 13/14 sagt „Versandmails laufen über unseren eigenen Mail-Server“. Wenn ihr Resend oder EmailJS nehmt, muss der Dienst dort genannt werden.
- Abschnitt 14 sagt, Support-Anfragen landen als Ticket im Discord. In dieser Version landen sie im Admin-Menü der Website.
- Abschnitt 3 nennt `ayvo-cookie-hinweis-v1`. Diese Website braucht keinen Cookie-Hinweis, speichert aber `ayvo.theme` (Hell/Dunkel).

## Prüfen

```bash
node scripts/check.js   # Richtlinien-Prüfung (Syntax, kein Inline-CSS/JS, keine Emojis, Schema)
npm test                # 9 Tests: Seiten, Warteliste, Support, Rechte, Wartung, Zugänge
```

## Aufbau

| Ordner / Datei | Inhalt |
|---|---|
| `server.js` | Start, `.env` lesen, ersten Admin anlegen |
| `src/app.js` | Alle Webrouten und die Admin-API (Rechte werden hier geprüft) |
| `src/render.js` | Baut die öffentlichen Seiten als HTML |
| `src/schema.js` | Alle Texte und Einstellungen: Aufbau + Startwerte. Neue Texte hier eintragen, dann erscheinen sie automatisch im Admin-Menü |
| `src/forms.js` | Warteliste (Double-Opt-In) und Support, reine Logik |
| `src/mail.js` | Versand (Resend / EmailJS) und Mail-Vorlagen |
| `src/crypt.js` | Verschlüsselung |
| `src/auth.js` | Passwörter, Sitzungen, Login-Bremse (wie im Shop) |
| `src/rechtstexte.js` | Startwerte Impressum, Datenschutz, AGB |
| `web/` | `site.css` + `site.js` (Website), `admin.*` (Admin-Menü), `theme.js`, Logos |
| `scripts/check.js` | Prüfung vor dem Push |
| `test/` | Tests |
| `vorlagen/updates.json` | Changelog-Vorlage für das Team |
