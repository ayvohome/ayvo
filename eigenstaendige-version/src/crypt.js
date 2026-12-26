'use strict';
/* =====================================================================
   Verschlüsselung für personenbezogene Daten (E-Mail, Name, Nachricht)
   und Geheimnisse (API-Schlüssel). AES-256-GCM.
   Schlüssel: DATA_KEY in .env (64 Hex-Zeichen) oder automatisch erzeugt
   in data/secret.key. Ohne diesen Schlüssel sind die Daten nicht lesbar,
   darum die Datei mitsichern (Backup im Admin-Menü enthält sie NICHT).
   ===================================================================== */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function loadKey(dataDir, env = process.env) {
  if (/^[0-9a-f]{64}$/i.test(env.DATA_KEY || '')) return Buffer.from(env.DATA_KEY, 'hex');
  const file = path.join(dataDir, 'secret.key');
  if (fs.existsSync(file)) return Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'hex');
  const key = crypto.randomBytes(32);
  fs.writeFileSync(file, key.toString('hex'), { mode: 0o600 });
  return key;
}

function createCrypt(key) {
  return {
    seal(text) {
      if (text == null || text === '') return '';
      const iv = crypto.randomBytes(12);
      const c = crypto.createCipheriv('aes-256-gcm', key, iv);
      const ct = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
      return `v1.${iv.toString('base64url')}.${c.getAuthTag().toString('base64url')}.${ct.toString('base64url')}`;
    },
    unseal(blob) {
      if (!blob) return '';
      try {
        const [v, iv, tag, ct] = String(blob).split('.');
        if (v !== 'v1') return '';
        const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
        d.setAuthTag(Buffer.from(tag, 'base64url'));
        return Buffer.concat([d.update(Buffer.from(ct, 'base64url')), d.final()]).toString('utf8');
      } catch { return ''; }
    },
    /* Fester Prüfwert, um doppelte E-Mails zu finden, ohne sie im Klartext zu speichern */
    blind(text) { return crypto.createHmac('sha256', key).update(String(text).toLowerCase().trim()).digest('base64url'); },
  };
}

const token = () => crypto.randomBytes(24).toString('base64url');
const sha = s => crypto.createHash('sha256').update(String(s)).digest('base64url');

module.exports = { loadKey, createCrypt, token, sha };
