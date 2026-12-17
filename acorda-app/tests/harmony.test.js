import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHROMATIC_SHARP,
  COMPLEXITY_OPTIONS,
  emotionPacks,
  buildChordObject,
  buildChordFromVocabKey,
  getContextualOptions,
  transposeChord,
  rebuildChordWithParams,
  getScalePitchClasses
} from '../src/lib/harmony.js';

function assertStrictlyAscending(midiNotes, label) {
  for (let i = 1; i < midiNotes.length; i++) {
    assert.ok(
      midiNotes[i] > midiNotes[i - 1],
      `${label}: expected strictly ascending MIDI notes, got [${midiNotes.join(', ')}]`
    );
  }
}

test('buildChordObject produces strictly ascending notes across all roots and complexities', () => {
  for (let pc = 0; pc < 12; pc++) {
    for (const quality of ['major', 'minor', 'dim']) {
      for (const { id: complexity } of COMPLEXITY_OPTIONS) {
        const chord = buildChordObject({
          rootPc: pc,
          rootOffset: pc,
          quality,
          complexity
        });
        assertStrictlyAscending(chord.midiNotes, `${CHROMATIC_SHARP[pc]} ${quality} ${complexity}`);
        assert.ok(chord.bassMidi >= 36 && chord.bassMidi <= 47, 'bass must stay in C2..B2');
        assert.ok(
          chord.midiNotes[0] >= 48 && chord.midiNotes[chord.midiNotes.length - 1] <= 83,
          'chord voicing must stay in C3..B5'
        );
      }
    }
  }
});

test('modal chord qualities and numerals are accurate for Lydian, Dorian, and Minor', () => {
  const dreamy = getContextualOptions({
    emotionId: 'dreamy',
    rootNote: 'F',
    progression: [
      buildChordObject({ rootPc: 5, rootOffset: 0, quality: 'major', degree: 'I' })
    ],
    targetIndex: 1,
    complexity: 'triad'
  });
  const lidioII = dreamy.main.find((c) => c.numeral === 'II');
  assert.ok(lidioII, 'Lydian should suggest major II chord');
  assert.equal(lidioII.quality, 'major');
  assert.equal(lidioII.chordName, 'G');

  const nostalgic = getContextualOptions({
    emotionId: 'nostalgic',
    rootNote: 'D',
    progression: [
      buildChordObject({ rootPc: 2, rootOffset: 0, quality: 'minor', degree: 'i' })
    ],
    targetIndex: 1,
    complexity: 'triad'
  });
  const dorianIV = nostalgic.main.find((c) => c.numeral === 'IV');
  assert.ok(dorianIV, 'Dorian should suggest major IV chord');
  assert.equal(dorianIV.quality, 'major');
  assert.equal(dorianIV.chordName, 'G');

  const melancholy = getContextualOptions({
    emotionId: 'melancholy',
    rootNote: 'A',
    progression: [
      buildChordObject({ rootPc: 9, rootOffset: 0, quality: 'minor', degree: 'i' })
    ],
    targetIndex: 1,
    complexity: 'seventh'
  });
  const domV = melancholy.main.find((c) => c.numeral === 'V');
  assert.ok(domV, 'Melancholy should include harmonic dominant V');
  assert.equal(domV.chordName, 'E7');
});

test('melancholy and epic packs produce distinct contextual suggestions', () => {
  const startA = buildChordObject({ rootPc: 9, rootOffset: 0, quality: 'minor', degree: 'i' });
  const mel = getContextualOptions({
    emotionId: 'melancholy',
    rootNote: 'A',
    progression: [startA],
    targetIndex: 1
  }).main.map((c) => c.chordName);

  const epic = getContextualOptions({
    emotionId: 'epic',
    rootNote: 'A',
    progression: [startA],
    targetIndex: 1
  }).main.map((c) => c.chordName);

  assert.notDeepEqual(mel, epic);
  assert.equal(Object.keys(emotionPacks).length, 6);
});

test('voice leading keeps adjacent chords smooth and compact', () => {
  const tonic = buildChordObject({ rootPc: 0, rootOffset: 0, quality: 'major', complexity: 'triad' });
  const dominant = buildChordObject({
    rootPc: 7,
    rootOffset: 7,
    quality: 'major',
    complexity: 'triad',
    prevMidiNotes: tonic.midiNotes
  });
  const avgTonic = tonic.midiNotes.reduce((a, b) => a + b, 0) / tonic.midiNotes.length;
  const avgDom = dominant.midiNotes.reduce((a, b) => a + b, 0) / dominant.midiNotes.length;
  assert.ok(Math.abs(avgDom - avgTonic) <= 5, 'voice-led dominant should stay close to tonic register');
});

test('transposition and slot rebuild preserve musical integrity', () => {
  const cm = buildChordObject({
    rootPc: 0,
    rootOffset: 0,
    quality: 'minor',
    complexity: 'seventh',
    numeral: 'i'
  });
  assert.equal(cm.chordName, 'Cm7');

  const am = transposeChord(cm, 'A', 'melancholy');
  assert.equal(am.chordName, 'Am7');
  assert.equal(am.rootPc, 9);

  const slash = rebuildChordWithParams(am, 'A', 'melancholy', {
    slashBassPc: 7,
    inversion: 1,
    durationBars: 2
  });
  assert.equal(slash.chordName, 'Am7/G');
  assert.equal(slash.bassMidi, 36 + 7);
  assert.equal(slash.durationBars, 2);
  assertStrictlyAscending(slash.midiNotes, 'rebuilt slash chord');
});

test('scale pitch classes return 7 unique pitch classes', () => {
  const pcs = getScalePitchClasses('C', 'dorian');
  assert.equal(pcs.length, 7);
  assert.equal(new Set(pcs).size, 7);
  assert.ok(pcs.includes(9)); // A natural (6th major in C dorian)
});

test('buildChordFromVocabKey supports walking slash bass and clean transposition', () => {
  const amOverG = buildChordFromVocabKey('melancholy', 'A', 'i', {
    complexity: 'triad',
    slashOffset: 10
  });
  assert.equal(amOverG.chordName, 'Am/G');
  assert.equal(amOverG.bassMidi, 36 + 7);

  const cmOverBb = transposeChord(amOverG, 'C', 'melancholy');
  assert.equal(cmOverBb.chordName, 'Cm/A♯');
  assert.equal(cmOverBb.bassMidi, 36 + 10);
});
