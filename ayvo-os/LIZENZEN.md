# Fremde Bausteine in Ayvo OS

Der Code von Ayvo OS ist selbst geschrieben. Diese Bausteine kommen von anderen:

| Baustein | Wofür | Lizenz |
|---|---|---|
| Electron | Fenster unter Windows | MIT |
| sherpa-onnx | führt Hören und Sprechen aus | Apache-2.0 |
| Kroko ASR, deutsches Modell (Banafo) | versteht Sprache | CC BY-SA 4.0 |
| Supertonic 3 (Supertone) | spricht | OpenRAIL-M, Text liegt bei `sprache/sprechen` |
| ical.js | liest Kalender | MPL-2.0 |
| qrcode-generator | malt den QR-Code | MIT |
| Geist | Schrift | SIL OFL 1.1, Text liegt bei `web/schrift` |

## Dienste im Internet

| Dienst | Wofür | Bedingung |
|---|---|---|
| radio-browser.info | Senderliste | frei nutzbar |
| MET Norway | Wetter | CC BY 4.0, Name muss genannt werden (steht in der App) |
| OpenStreetMap Nominatim | Ortssuche | ODbL, höchstens eine Anfrage je Sekunde |
| Wikipedia | Wissen | CC BY-SA 4.0 |
| lrclib.net | Songtexte | freier Dienst. Die Rechte an den Texten liegen bei den Verlagen |
| MusicBrainz, Cover Art Archive | Cover | Daten CC0, Bilder gehören den Labels |
| Apple Podcasts Verzeichnis | Podcast-Suche | Bedingungen von Apple |
| HiveMQ und EMQX | verschlüsselte Handy-Verbindung | öffentliche Testserver, nicht für den Verkauf gedacht |

## Vor einem Verkauf klären
- Songtexte: Für ein verkauftes Produkt braucht man eine Lizenz, zum Beispiel über Musixmatch oder LyricFind.
- Handy-Verbindung: eigenen MQTT-Server auf dem Ayvo-Server betreiben (eine Zeile in `kern/fern.js`).
- Kroko-Modell: CC BY-SA erlaubt die Nutzung mit Namensnennung. Banafo bietet auch Firmenlizenzen an.
- Radiosender: Einzelne Sender verbieten das Einbinden in fremde Geräte.
