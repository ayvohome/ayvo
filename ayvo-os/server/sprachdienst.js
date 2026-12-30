/* Eigener Prozess für Hören und Sprechen. Alles bleibt auf dem Gerät, es wird nichts gespeichert. */
import { createRequire } from 'node:module'; import path from 'node:path'; import { rufname, ohneRuf } from '../kern/verstehen.js';
const sherpa = createRequire(import.meta.url)('sherpa-onnx-node'), ort = process.argv[2], H = n => path.join(ort, 'hoeren', n), P = n => path.join(ort, 'sprechen', n), sende = m => process.send?.(m);
let rec, st, tts, wach = false, bis = 0, worte = '', zuletzt = '';
function hoerer(l) {
  const neu = l.join('/'); if (rec && neu === worte) return; worte = neu; rec = new sherpa.OnlineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { transducer: { encoder: H('encoder.onnx'), decoder: H('decoder.onnx'), joiner: H('joiner.onnx') }, tokens: H('tokens.txt'), numThreads: 1, provider: 'cpu', modelingUnit: 'bpe', bpeVocab: H('bpe.vocab') }, decodingMethod: 'modified_beam_search', maxActivePaths: 4, enableEndpoint: true, rule1MinTrailingSilence: 2, rule2MinTrailingSilence: .8, rule3MinUtteranceLength: 15 }); neuerStrom();
}
function neuerStrom() { st = rec.createStream(worte || undefined); zuletzt = ''; }
function hoere(b, jetzt) {
  if (!rec) return; if (jetzt) { wach = true; bis = Date.now() + 7000; neuerStrom(); if (!b) return; } const p = new Int16Array(b.buffer, b.byteOffset, b.byteLength >> 1), f = new Float32Array(p.length); for (let i = 0; i < p.length; i++) f[i] = p[i] / 32768; st.acceptWaveform({ sampleRate: 16000, samples: f }); while (rec.isReady(st)) rec.decode(st);
  const t = rec.getResult(st).text.trim(), ruf = rufname(t); if (!wach && ruf) { wach = true; bis = Date.now() + 7000; sende({ t: 'wach' }); } if (wach && t && t !== zuletzt) { bis = Date.now() + 5000; sende({ t: 'teil', text: ohneRuf(t) }); } zuletzt = t;
  if (rec.isEndpoint(st)) { neuerStrom(); if (wach) { const r = ohneRuf(t); if (r) { wach = false; sende({ t: 'satz', text: r }); } else bis = Date.now() + 6000; } } else if (wach && Date.now() > bis) { wach = false; neuerStrom(); sende({ t: 'aus' }); }
}
function sprich(text, stimme) {
  tts ||= new sherpa.OfflineTts({ model: { supertonic: { durationPredictor: P('duration_predictor.int8.onnx'), textEncoder: P('text_encoder.int8.onnx'), vectorEstimator: P('vector_estimator.int8.onnx'), vocoder: P('vocoder.int8.onnx'), ttsJson: P('tts.json'), unicodeIndexer: P('unicode_indexer.bin'), voiceStyle: P('voice.bin') }, numThreads: 2, provider: 'cpu' }, maxNumSentences: 1 });
  const a = tts.generate({ text, enableExternalBuffer: false, generationConfig: new sherpa.GenerationConfig({ sid: stimme % tts.numSpeakers, speed: 1.08, numSteps: 5, extra: { lang: 'de' } }) }), n = a.samples.length, w = Buffer.alloc(44 + n * 2); w.write('RIFF', 0); w.writeUInt32LE(36 + n * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(a.sampleRate, 24); w.writeUInt32LE(a.sampleRate * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) w.writeInt16LE(Math.max(-32768, Math.min(32767, a.samples[i] * 32767)), 44 + i * 2); return w;
}
process.on('message', m => { try { if (m.t === 'ton') hoere(m.b, m.jetzt); else if (m.t === 'worte') hoerer(m.l); else if (m.t === 'halt') { wach = false; if (rec) neuerStrom(); } else if (m.t === 'sprich') sende({ t: 'ton', id: m.id, b: sprich(m.text, m.stimme) }); } catch (e) { sende({ t: 'fehler', id: m.id, text: e.message }); } }); process.on('disconnect', () => process.exit()); sende({ t: 'bereit' });
