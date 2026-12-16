import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChordObject } from '../src/lib/harmony.js';
import { encodeVLQ, buildMidiBytes } from '../src/lib/midiExport.js';
import { generateSongBlueprint } from '../src/lib/songGenerator.js';

test('encodeVLQ encodes MIDI variable-length quantities accurately', () => {
  assert.deepEqual(encodeVLQ(0), [0x00]);
  assert.deepEqual(encodeVLQ(127), [0x7f]);
  assert.deepEqual(encodeVLQ(128), [0x81, 0x00]);
  assert.deepEqual(encodeVLQ(480), [0x83, 0x60]);
});

test('buildMidiBytes generates a valid Type 1 SMF binary with 3 tracks', () => {
  const chords = [
    buildChordObject({ rootPc: 9, rootOffset: 0, quality: 'minor', complexity: 'seventh', durationBars: 1 }),
    buildChordObject({ rootPc: 5, rootOffset: 8, quality: 'major', complexity: 'seventh', durationBars: 2 }),
    buildChordObject({ rootPc: 0, rootOffset: 3, quality: 'major', complexity: 'triad', durationBars: 0.5 })
  ];

  const bytes = buildMidiBytes({ chords, bpm: 92, groove: 'arpeggio', title: 'Test Song' });
  assert.ok(bytes instanceof Uint8Array);

  const headerTag = String.fromCharCode(...bytes.slice(0, 4));
  assert.equal(headerTag, 'MThd');

  // Format = 1, Track count = 3
  assert.equal(bytes[9], 1);
  assert.equal(bytes[11], 3);

  // Count MTrk headers
  let mtrkCount = 0;
  for (let i = 0; i < bytes.length - 3; i++) {
    if (
      bytes[i] === 0x4d &&
      bytes[i + 1] === 0x54 &&
      bytes[i + 2] === 0x72 &&
      bytes[i + 3] === 0x6b
    ) {
      mtrkCount += 1;
    }
  }
  assert.equal(mtrkCount, 3);
});

test('buildMidiBytes generates a 7-track multi-instrument SMF including Guitar and GM drums when all 6 tracks are enabled', () => {
  const bp = generateSongBlueprint({
    emotionId: 'epic',
    rootNote: 'E',
    styleId: 'rock',
    structure: 'verse_chorus',
    variationIndex: 0
  });

  const bytes = buildMidiBytes({
    sections: bp.sections,
    tracks: bp.tracks,
    rootNote: bp.rootNote,
    scaleType: 'minor',
    bpm: bp.bpm,
    title: bp.title
  });

  assert.equal(String.fromCharCode(...bytes.slice(0, 4)), 'MThd');
  assert.equal(bytes[11], 7);

  let mtrkCount = 0;
  for (let i = 0; i < bytes.length - 3; i++) {
    if (
      bytes[i] === 0x4d &&
      bytes[i + 1] === 0x54 &&
      bytes[i + 2] === 0x72 &&
      bytes[i + 3] === 0x6b
    ) {
      mtrkCount += 1;
    }
  }
  assert.equal(mtrkCount, 7);
  // Check presence of GM Drum channel Note On (0x99)
  assert.ok(bytes.includes(0x99), 'expected channel 10 (0x99) drum note-on events');
});
