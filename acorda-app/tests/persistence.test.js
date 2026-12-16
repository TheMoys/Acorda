import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChordObject } from '../src/lib/harmony.js';
import { encodeSongToHash, decodeSongFromHash } from '../src/lib/persistence.js';

test('encodeSongToHash and decodeSongFromHash round-trip UTF-8 Spanish text and multi-section chords', () => {
  const snapshot = {
    v: 2,
    title: 'Canción de Otoño — Versión 2',
    rootNote: 'A',
    emotionId: 'nostalgic',
    bpm: 78,
    timbre: 'rhodes',
    groove: 'lofi',
    complexity: 'seventh',
    sections: [
      {
        id: 'sec_1',
        name: 'Verso ñ',
        kind: 'verse',
        maxSlots: 4,
        lyrics: 'Lluvia gris en el cristal\nMás allá del ventanal',
        chords: [
          buildChordObject({ rootPc: 9, rootOffset: 0, quality: 'minor', complexity: 'seventh', durationBars: 1 }),
          buildChordObject({ rootPc: 2, rootOffset: 5, quality: 'major', complexity: 'seventh', durationBars: 2 })
        ]
      },
      {
        id: 'sec_2',
        name: 'Coro',
        kind: 'chorus',
        maxSlots: 4,
        lyrics: 'Estribillo luminoso',
        chords: [
          buildChordObject({ rootPc: 7, rootOffset: 10, quality: 'major', complexity: 'add9', durationBars: 0.5 })
        ]
      }
    ]
  };

  const hash = encodeSongToHash(snapshot);
  assert.ok(hash.startsWith('#song='));

  const decoded = decodeSongFromHash(hash);
  assert.ok(decoded);
  assert.equal(decoded.title, snapshot.title);
  assert.equal(decoded.sections.length, 2);
  assert.equal(decoded.sections[0].lyrics, snapshot.sections[0].lyrics);
  assert.equal(decoded.sections[1].chords[0].durationBars, 0.5);
});

test('decodeSongFromHash returns null on invalid or empty hashes', () => {
  assert.equal(decodeSongFromHash(''), null);
  assert.equal(decodeSongFromHash('#song=invalid_base64_!!!'), null);
});
