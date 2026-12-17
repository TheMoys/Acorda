import test from 'node:test';
import assert from 'node:assert/strict';
import { encodePcm16Wav } from '../src/lib/wavEncoder.js';

test('encodePcm16Wav produces valid RIFF/WAVE PCM 16-bit header and exact byte length', () => {
  const left = new Float32Array([0, 0.5, -0.5, 1, -1]);
  const right = new Float32Array([0, -0.25, 0.25, 0.75, -0.75]);

  const wav = encodePcm16Wav([left, right], 44100);
  assert.ok(wav instanceof Uint8Array);
  assert.equal(wav.length, 44 + 5 * 2 * 2);

  const riff = String.fromCharCode(...wav.slice(0, 4));
  const wave = String.fromCharCode(...wav.slice(8, 12));
  const fmt = String.fromCharCode(...wav.slice(12, 16));
  const data = String.fromCharCode(...wav.slice(36, 40));

  assert.equal(riff, 'RIFF');
  assert.equal(wave, 'WAVE');
  assert.equal(fmt, 'fmt ');
  assert.equal(data, 'data');

  const view = new DataView(wav.buffer);
  assert.equal(view.getUint16(20, true), 1); // PCM
  assert.equal(view.getUint16(22, true), 2); // Stereo
  assert.equal(view.getUint32(24, true), 44100);
  assert.equal(view.getUint16(34, true), 16); // 16-bit
});
