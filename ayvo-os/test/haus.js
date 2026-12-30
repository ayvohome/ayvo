/* Testhaus. Gibt es nur in den Prüfungen, nie in der App. */
import { MARKEN } from '../kern/marken.js';
MARKEN.test = { async lesen() {}, async setzen() {} };
const GERAETE = [
  ['licht', 'Deckenlicht', 'Wohnzimmer', { hell: 1, ct: 1 }, { an: true, hell: 72, ct: 70 }], ['licht', 'Stehlampe', 'Wohnzimmer', { hell: 1, farbe: 1, ct: 1 }, { an: true, hell: 45, farbe: '#ff9a4d' }],
  ['licht', 'TV-Licht', 'Wohnzimmer', { hell: 1, farbe: 1 }, { an: false, hell: 60, farbe: '#5b7cff' }], ['medien', 'Fernseher', 'Wohnzimmer', { hell: 1 }, { an: false, hell: 25, watt: 0, nenn: 95 }],
  ['thermostat', 'Heizung', 'Wohnzimmer', {}, { an: true, ist: 21.2, soll: 21.5 }], ['rollladen', 'Rollladen', 'Wohnzimmer', { pos: 1 }, { pos: 100 }],
  ['licht', 'Küchenzeile', 'Küche', { hell: 1, ct: 1 }, { an: true, hell: 90, ct: 40 }], ['dose', 'Kaffeemaschine', 'Küche', { watt: 1 }, { an: false, nenn: 1250 }], ['dose', 'Kühlschrank', 'Küche', { watt: 1 }, { an: true, nenn: 68 }],
  ['licht', 'Nachttisch', 'Schlafzimmer', { hell: 1, farbe: 1, ct: 1 }, { an: false, hell: 20, ct: 95 }], ['licht', 'Schrank', 'Schlafzimmer', { hell: 1 }, { an: false, hell: 60 }], ['rollladen', 'Rollo', 'Schlafzimmer', { pos: 1 }, { pos: 35 }], ['thermostat', 'Heizung', 'Schlafzimmer', {}, { an: true, ist: 18.4, soll: 18 }],
  ['licht', 'Spiegel', 'Bad', { hell: 1, ct: 1 }, { an: false, hell: 100, ct: 20 }], ['dose', 'Waschmaschine', 'Bad', { watt: 1 }, { an: true, nenn: 410 }],
  ['licht', 'Schreibtisch', 'Büro', { hell: 1, farbe: 1 }, { an: true, hell: 80, farbe: '#7fd0ff' }], ['dose', 'Computer', 'Büro', { watt: 1 }, { an: true, nenn: 180 }], ['ventilator', 'Ventilator', 'Büro', { hell: 1 }, { an: false, hell: 40 }],
  ['schloss', 'Haustür', 'Flur', {}, { an: true }], ['sensor', 'Fenster Flur', 'Flur', {}, { wert: false, sorte: 'window' }], ['licht', 'Flurlicht', 'Flur', { hell: 1 }, { an: false, hell: 50 }],
  ['sensor', 'Außentemperatur', 'Draußen', {}, { wert: '4.6', einheit: '°C', sorte: 'temperature' }], ['licht', 'Gartenlicht', 'Draußen', { hell: 1, farbe: 1 }, { an: false, hell: 70, farbe: '#ffb45c' }]
].map(([art, name, raum, kann, stand], i) => ({ id: 'test-' + i, marke: 'test', ref: {}, art, name, raum, kann, ...(stand.nenn && { watt: stand.an ? stand.nenn : 0 }), ...stand }));
export function einrichten(z) { z.z.geraete = JSON.parse(JSON.stringify(GERAETE)); return z; }
