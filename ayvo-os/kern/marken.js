/* Geräte verschiedener Marken. Jede Marke kann lesen (Stand holen) und setzen (Stand schicken).
   Alles läuft direkt im Heimnetz, ohne Cloud der Hersteller. "heim" ist die Verbindung ins Heimnetz. */
import { grenze, farbeZuHs, hsZuFarbe, farbeZuRgb, rgbZuFarbe, kurz } from './hilfe.js';

const von = (v, max) => Math.max(1, Math.round(v / max * 100));
/* Farbtemperatur bei uns 0 (kalt) bis 100 (warm). In Mired: 153 bis 500. */
const zuMired = ct => Math.round(153 + ct / 100 * 347), vonMired = m => Math.round(grenze((m - 153) / 347 * 100, 0, 100));
const enc = encodeURIComponent;

export const MARKEN = {
  demo: { async lesen() {}, async setzen() {} },

  shelly1: {
    async lesen(g, heim) {
      const s = await heim.json(`http://${g.ref.ip}/${g.ref.pfad}/${g.ref.kanal}`);
      g.an = !!s.ison; if (g.kann.hell && s.brightness != null) g.hell = s.brightness; if (s.power != null) g.watt = s.power;
      if (g.art === 'rollladen' && s.current_pos != null) g.pos = s.current_pos;
    },
    async setzen(g, was, heim) {
      const b = `http://${g.ref.ip}/${g.ref.pfad}/${g.ref.kanal}`;
      if (g.art === 'rollladen') return heim.json(was.stopp ? b + '?go=stop' : `${b}?go=to_pos&roller_pos=${g.pos}`);
      return heim.json(`${b}?turn=${g.an ? 'on' : 'off'}${g.kann.hell && g.an ? '&brightness=' + g.hell : ''}`);
    }
  },

  shelly2: {
    async lesen(g, heim) {
      const s = await heim.json(`http://${g.ref.ip}/rpc/${g.ref.pfad}.GetStatus?id=${g.ref.kanal}`);
      if (g.art === 'rollladen') { if (s.current_pos != null) g.pos = s.current_pos; return; }
      g.an = !!s.output; if (g.kann.hell && s.brightness != null) g.hell = s.brightness; if (s.apower != null) g.watt = s.apower;
    },
    async setzen(g, was, heim) {
      const b = `http://${g.ref.ip}/rpc/${g.ref.pfad}`;
      if (g.art === 'rollladen') return heim.json(was.stopp ? `${b}.Stop?id=${g.ref.kanal}` : `${b}.GoToPosition?id=${g.ref.kanal}&pos=${g.pos}`);
      return heim.json(`${b}.Set?id=${g.ref.kanal}&on=${!!g.an}${g.kann.hell && g.an ? '&brightness=' + g.hell : ''}`);
    }
  },

  wled: {
    async lesen(g, heim) {
      const s = await heim.json(`http://${g.ref.ip}/json/state`);
      g.an = !!s.on; g.hell = von(s.bri, 255); const c = s.seg?.[0]?.col?.[0]; if (Array.isArray(c)) g.farbe = rgbZuFarbe(c[0], c[1], c[2]);
    },
    async setzen(g, was, heim) {
      const b = { on: !!g.an }; if (g.an) b.bri = Math.round(g.hell * 2.55);
      if (g.an && was.farbe) b.seg = [{ col: [farbeZuRgb(g.farbe)], fx: 0 }];
      return heim.json(`http://${g.ref.ip}/json/state`, { methode: 'POST', daten: b });
    }
  },

  tasmota: {
    async lesen(g, heim) {
      const s = await heim.json(`http://${g.ref.ip}/cm?cmnd=State`); g.an = (s['POWER' + g.ref.kanal] ?? s.POWER) === 'ON'; if (g.kann.hell && s.Dimmer != null) g.hell = s.Dimmer;
      if (g.kann.watt) { const w = await heim.json(`http://${g.ref.ip}/cm?cmnd=${enc('Status 8')}`).catch(() => null); if (w?.StatusSNS?.ENERGY) g.watt = +w.StatusSNS.ENERGY.Power || 0; }
    },
    async setzen(g, was, heim) {
      let b = `Power${g.ref.kanal} ${g.an ? 'On' : 'Off'}`; if (g.an && g.kann.hell && was.hell != null) b = 'Dimmer ' + g.hell; if (g.an && was.farbe) b = 'Color1 ' + g.farbe;
      return heim.json(`http://${g.ref.ip}/cm?cmnd=${enc(b)}`);
    }
  },

  hue: {
    async lesen(g, heim) { hueStand(g, (await heim.json(`http://${g.ref.ip}/api/${heim.schluessel('hue', g.ref.bruecke)}/lights/${g.ref.kanal}`)).state); },
    async setzen(g, was, heim) {
      const b = { on: !!g.an };
      if (g.an && g.kann.hell) b.bri = Math.round(g.hell * 2.54);
      if (g.an && was.farbe) { const [h, s] = farbeZuHs(g.farbe); b.hue = Math.round(h / 360 * 65535); b.sat = Math.round(s * 2.54); }
      if (g.an && was.ct != null) b.ct = zuMired(g.ct);
      return heim.json(`http://${g.ref.ip}/api/${heim.schluessel('hue', g.ref.bruecke)}/lights/${g.ref.kanal}/state`, { methode: 'PUT', daten: b });
    }
  },

  ha: {
    async lesen(g, heim) { haStand(g, await heim.ha('GET', '/api/states/' + g.ref.id)); },
    async setzen(g, was, heim) {
      const id = g.ref.id, [art] = id.split('.'), ruf = (dienst, mehr = {}) => heim.ha('POST', '/api/services/' + dienst, { entity_id: id, ...mehr });
      if (art === 'light') {
        if (!g.an) return ruf('light/turn_off'); const m = {}; if (g.kann.hell) m.brightness_pct = g.hell;
        if (was.farbe) m.hs_color = farbeZuHs(g.farbe); else if (was.ct != null) m.color_temp_kelvin = Math.round(1e6 / zuMired(g.ct)); return ruf('light/turn_on', m);
      }
      if (art === 'climate') return was.soll != null ? ruf('climate/set_temperature', { temperature: g.soll }) : ruf('climate/turn_' + (g.an ? 'on' : 'off'));
      if (art === 'cover') return was.stopp ? ruf('cover/stop_cover') : g.kann.pos ? ruf('cover/set_cover_position', { position: g.pos }) : ruf(g.pos > 50 ? 'cover/open_cover' : 'cover/close_cover');
      if (art === 'lock') return ruf('lock/' + (g.an ? 'lock' : 'unlock'));
      if (art === 'media_player') return was.hell != null ? ruf('media_player/volume_set', { volume_level: g.hell / 100 }) : ruf('media_player/turn_' + (g.an ? 'on' : 'off'));
      if (art === 'fan' && g.an && was.hell != null) return ruf('fan/set_percentage', { percentage: g.hell });
      return ruf('homeassistant/turn_' + (g.an ? 'on' : 'off'));
    }
  }
};

function hueStand(g, s) {
  if (!s || s.reachable === false) throw new Error('Nicht erreichbar');
  g.an = !!s.on; if (s.bri != null) g.hell = von(s.bri, 254); if (s.colormode === 'ct' && s.ct) { g.ct = vonMired(s.ct); g.farbe = null; } else if (s.hue != null && s.colormode) g.farbe = hsZuFarbe(s.hue / 65535 * 360, s.sat / 2.54);
}
export function haStand(g, s) {
  if (!s || s.state === 'unavailable' || s.state === 'unknown') throw new Error('Nicht erreichbar');
  const a = s.attributes || {}, art = s.entity_id.split('.')[0];
  if (art === 'sensor' || art === 'binary_sensor') { g.wert = art === 'sensor' ? kurz(s.state, 20) : s.state === 'on'; g.einheit = kurz(a.unit_of_measurement, 8); if (g.einheit === 'W') g.watt = +s.state || 0; return; }
  if (art === 'climate') { g.an = s.state !== 'off'; if (a.current_temperature != null) g.ist = +a.current_temperature; if (a.temperature != null) g.soll = +a.temperature; return; }
  if (art === 'cover') { g.pos = a.current_position ?? (s.state === 'open' ? 100 : 0); return; }
  if (art === 'lock') { g.an = s.state === 'locked'; return; }
  if (art === 'media_player') { g.an = !['off', 'standby'].includes(s.state); if (a.volume_level != null) g.hell = Math.round(a.volume_level * 100); g.titel = kurz([a.media_artist, a.media_title].filter(Boolean).join(', '), 80); return; }
  g.an = s.state === 'on'; if (a.brightness != null) g.hell = von(a.brightness, 255); if (art === 'fan' && a.percentage != null) g.hell = a.percentage;
  if (a.color_mode === 'color_temp') { g.farbe = null; if (a.color_temp_kelvin) g.ct = vonMired(1e6 / a.color_temp_kelvin); } else if (Array.isArray(a.rgb_color) && a.color_mode) g.farbe = rgbZuFarbe(...a.rgb_color);
}
const HA_ART = { light: 'licht', switch: 'dose', input_boolean: 'dose', fan: 'ventilator', climate: 'thermostat', cover: 'rollladen', lock: 'schloss', media_player: 'medien', sensor: 'sensor', binary_sensor: 'sensor' };
const HA_SENSOR = ['temperature', 'humidity', 'power', 'door', 'window', 'motion', 'smoke', 'moisture', 'co2', 'battery', 'illuminance', 'occupancy'];
export function haGeraet(s, raum) {
  const id = String(s.entity_id || ''), art = HA_ART[id.split('.')[0]], a = s.attributes || {}; if (!art || !/^[a-z_]+\.[a-z0-9_]+$/.test(id)) return null;
  if (art === 'sensor' && !HA_SENSOR.includes(a.device_class)) return null;
  const m = a.supported_color_modes || [], kann = {};
  if (art === 'licht') { kann.hell = m.some(x => x !== 'onoff'); kann.farbe = m.some(x => ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(x)); kann.ct = m.includes('color_temp'); }
  if (art === 'rollladen') kann.pos = a.current_position != null; if (art === 'medien' || art === 'ventilator') kann.hell = true;
  const g = { id: 'ha-' + id, marke: 'ha', ref: { id }, art, kann, name: kurz(a.friendly_name || id, 40), raum: kurz(raum, 30), sorte: a.device_class || '' };
  try { haStand(g, s); } catch { g.weg = true; } return g;
}

/* Wer steckt hinter dieser Adresse im Heimnetz? */
export async function erkenne(ip, heim) {
  const u = 'http://' + ip, hol = p => heim.json(u + p, { warte: 2500 });
  const s = await hol('/shelly').catch(() => null);
  if (s?.mac) {
    const name = kurz(s.name || 'Shelly ' + (s.app || s.type || ''), 40), z = 'shelly-' + kurz(s.mac, 20);
    if (s.auth || s.auth_en) return [{ gesperrt: name }];
    if (s.gen >= 2) {
      const st = await hol('/rpc/Shelly.GetStatus');
      return Object.keys(st).filter(k => /^(switch|light|cover):\d+$/.test(k)).map(k => {
        const [t, n] = k.split(':'), art = { switch: 'dose', light: 'licht', cover: 'rollladen' }[t];
        return { id: z + '-' + t + n, marke: 'shelly2', ref: { ip, pfad: t[0].toUpperCase() + t.slice(1), kanal: +n }, art, kann: { hell: t === 'light', pos: t === 'cover', watt: st[k].apower != null }, name };
      });
    }
    const st = await hol('/status');
    if (st.rollers?.length) return st.rollers.map((x, n) => ({ id: z + '-r' + n, marke: 'shelly1', ref: { ip, pfad: 'roller', kanal: n }, art: 'rollladen', kann: { pos: true }, name }));
    const l = !!st.lights?.length; return (l ? st.lights : st.relays || []).map((x, n) => ({ id: z + '-' + n, marke: 'shelly1', ref: { ip, pfad: l ? 'light' : 'relay', kanal: n }, art: l ? 'licht' : 'dose', kann: { hell: l && x.brightness != null, watt: !!st.meters?.length }, name }));
  }
  const w = await hol('/json/info').catch(() => null);
  if (w?.brand === 'WLED') return [{ id: 'wled-' + kurz(w.mac, 20), marke: 'wled', ref: { ip }, art: 'licht', kann: { hell: true, farbe: true }, name: kurz(w.name || 'WLED', 40) }];
  const h = await hol('/api/0/config').catch(() => null);
  if (h?.bridgeid) return [{ bruecke: kurz(h.bridgeid, 24), ip, name: kurz(h.name || 'Hue Bridge', 40) }];
  const t = await hol('/cm?cmnd=' + enc('Status 0')).catch(() => null);
  if (t?.Status) {
    const st = t.StatusSTS || {}, mac = kurz(t.StatusNET?.Mac || ip, 20), d = st.Dimmer != null;
    return (t.Status.FriendlyName || ['Tasmota']).filter(Boolean).map((n, i) => ({ id: `tas-${mac}-${i + 1}`, marke: 'tasmota', ref: { ip, kanal: i + 1 }, art: d && !i ? 'licht' : 'dose', kann: { hell: d && !i, farbe: st.Color != null && !i, watt: !!t.StatusSNS?.ENERGY }, name: kurz(n, 40) }));
  }
  return [];
}
export function hueGeraete(bruecke, ip, lichter) {
  return Object.entries(lichter || {}).filter(([n, l]) => /^\d+$/.test(n) && l?.state).map(([n, l]) => {
    const g = { id: `hue-${bruecke}-${n}`, marke: 'hue', ref: { ip, bruecke, kanal: n }, art: 'licht', kann: { hell: l.state.bri != null, farbe: l.state.hue != null, ct: l.state.ct != null }, name: kurz(l.name, 40) };
    try { hueStand(g, l.state); } catch { g.weg = true; } return g;
  });
}

/* Beispielhaus zum Ausprobieren. Schaltet nichts in echt. */
export const DEMO = [
  ['licht', 'Deckenlicht', 'Wohnzimmer', { hell: 1, ct: 1 }, { an: true, hell: 72, ct: 70 }], ['licht', 'Stehlampe', 'Wohnzimmer', { hell: 1, farbe: 1, ct: 1 }, { an: true, hell: 45, farbe: '#ff9a4d' }],
  ['licht', 'TV-Licht', 'Wohnzimmer', { hell: 1, farbe: 1 }, { an: false, hell: 60, farbe: '#5b7cff' }], ['medien', 'Fernseher', 'Wohnzimmer', { hell: 1 }, { an: false, hell: 25, watt: 0, nenn: 95 }],
  ['thermostat', 'Heizung', 'Wohnzimmer', {}, { an: true, ist: 21.2, soll: 21.5 }], ['rollladen', 'Rollladen', 'Wohnzimmer', { pos: 1 }, { pos: 100 }],
  ['licht', 'Küchenzeile', 'Küche', { hell: 1, ct: 1 }, { an: true, hell: 90, ct: 40 }], ['dose', 'Kaffeemaschine', 'Küche', { watt: 1 }, { an: false, nenn: 1250 }], ['dose', 'Kühlschrank', 'Küche', { watt: 1 }, { an: true, nenn: 68 }],
  ['licht', 'Nachttisch', 'Schlafzimmer', { hell: 1, farbe: 1, ct: 1 }, { an: false, hell: 20, ct: 95 }], ['licht', 'Schrank', 'Schlafzimmer', { hell: 1 }, { an: false, hell: 60 }], ['rollladen', 'Rollo', 'Schlafzimmer', { pos: 1 }, { pos: 35 }], ['thermostat', 'Heizung', 'Schlafzimmer', {}, { an: true, ist: 18.4, soll: 18 }],
  ['licht', 'Spiegel', 'Bad', { hell: 1, ct: 1 }, { an: false, hell: 100, ct: 20 }], ['dose', 'Waschmaschine', 'Bad', { watt: 1 }, { an: true, nenn: 410 }],
  ['licht', 'Schreibtisch', 'Büro', { hell: 1, farbe: 1 }, { an: true, hell: 80, farbe: '#7fd0ff' }], ['dose', 'Computer', 'Büro', { watt: 1 }, { an: true, nenn: 180 }], ['ventilator', 'Ventilator', 'Büro', { hell: 1 }, { an: false, hell: 40 }],
  ['schloss', 'Haustür', 'Flur', {}, { an: true }], ['sensor', 'Fenster Flur', 'Flur', {}, { wert: false, sorte: 'window' }], ['licht', 'Flurlicht', 'Flur', { hell: 1 }, { an: false, hell: 50 }],
  ['sensor', 'Außentemperatur', 'Draußen', {}, { wert: '4.6', einheit: '°C', sorte: 'temperature' }], ['licht', 'Gartenlicht', 'Draußen', { hell: 1, farbe: 1 }, { an: false, hell: 70, farbe: '#ffb45c' }]
].map(([art, name, raum, kann, stand], i) => ({ id: 'demo-' + i, marke: 'demo', ref: {}, art, name, raum, kann, ...(stand.nenn && { watt: stand.an ? stand.nenn : 0 }), ...stand }));
