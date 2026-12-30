# Ayvo OS 3

Das Betriebssystem für ein Ayvo-Zuhause. Läuft als Windows-App auf PC oder Wand-Tablet und lässt sich vom Handy aus überall steuern.

## Was drin ist
- **Zuhause**: Shelly, Philips Hue, WLED, Tasmota und Home Assistant, dazu ein Beispiel-Zuhause zum Ausprobieren
- **Radio**: über 70.000 Sender, Globus, Länder, Richtungen, Podcasts, Klänge, mitlaufender Songtext
- **Ayvo**: versteht Sprache ohne Internet, spricht, schaltet. Freie Gespräche über die Ayvo KI oder ein eigenes Modell
- **Handy**: Code scannen, Webseite geht auf, verschlüsselt steuern, Gast-Rechte, Durchsagen
- Wetter, Uhr mit Wecker und Timer, Kalender, Abläufe, Listen, Energie, Bilder, Rechner, Ruhebild

## Ordner
| Ordner | Inhalt |
|---|---|
| `kern/` | Das Gehirn. Läuft gleich in der App, im Browser und in den Tests |
| `server/` | Kleiner Server auf dem Gerät, nur unter 127.0.0.1 erreichbar |
| `web/` | Die Oberfläche, ohne Build-Schritt |
| `electron/` | Das Windows-Fenster |
| `seite/`, `api/` | Download-Seite und Podcast-Suche für die Vorschau |
| `scripts/`, `bau/`, `test/` | Bauen, Installer, Prüfungen |

## Starten
```
npm install
node scripts/sprache-holen.js   # Sprachmodelle, etwa 190 MB
npm start                       # im Browser
npm run app                     # im Fenster
npm test && npm run check
```

## Bauen
```
npm ci --os=win32 --cpu=x64 --ignore-scripts
node scripts/installer-bauen.js Ayvo-OS-3.0.0-Setup.exe
node scripts/seite-bauen.js Ayvo-OS-3.0.0-Setup.exe     # fertige Website liegt in aus/
```

## Sicherheit
- Der Server hört nur auf dem eigenen Gerät und verlangt einen Schlüssel, der bei jedem Start neu ist.
- Radiosender, Kalender und Podcasts können nie Geräte im WLAN ansprechen, das Heimnetz ist getrennt (`server/netz.js`).
- Handy und Display verschlüsseln Ende zu Ende (AES-256-GCM). Der Code gilt einmal und fünf Minuten. Kopierte Pakete wirken nicht.
- Türschlösser gehen nur mit dem Finger auf, nie über Sprache, KI, Abläufe oder Gäste.
- Schlüssel (Hue, Home Assistant, KI) bleiben auf dem Gerät und werden nie an die Oberfläche geschickt.

## Einstellungen über Umgebungsvariablen
`AYVO_DATEN` Datenordner, `AYVO_WEBSEITE` Adresse der Handy-Seite, `AYVO_VERMITTLER` eigene MQTT-Server (wss, mit Komma getrennt; dieselben gehören in `kern/fern.js` und `vercel.json`), `PORT`.

Lizenzen und offene Punkte vor einem Verkauf: `LIZENZEN.md`.
