import test from 'node:test';
import assert from 'node:assert/strict';
import { emotionPacks } from '../src/lib/harmony.js';
import { TIMBRES, GROOVES } from '../src/lib/audioEngine.js';
import {
  STYLE_PRESETS,
  STRUCTURE_PRESETS,
  ENERGY_LEVELS,
  generateSongBlueprint,
  generateSectionVariation
} from '../src/lib/songGenerator.js';

const validTimbres = new Set(TIMBRES.map((t) => t.id));
const validGrooves = new Set(GROOVES.map((g) => g.id));

test('STYLE_PRESETS map strictly to supported timbres and grooves and include rock with guitar track', () => {
  for (const style of STYLE_PRESETS) {
    assert.ok(validTimbres.has(style.timbre), `Invalid timbre ${style.timbre}`);
    assert.ok(validGrooves.has(style.groove), `Invalid groove ${style.groove}`);
    assert.ok(style.band.guitar, `Style ${style.id} must define guitar config`);
  }
  const rock = STYLE_PRESETS.find((s) => s.id === 'rock');
  assert.ok(rock, 'rock preset should exist');
  assert.equal(rock.band.guitar.sound, 'rock_overdrive');
  assert.equal(rock.band.drums.pattern, 'rock');

  const bp = generateSongBlueprint({ emotionId: 'melancholy', styleId: 'balada', structure: 'quick' });
  assert.ok(bp.tracks.vocal, 'song tracks should include vocal channel');
  assert.equal(bp.tracks.vocal.pattern, 'studio');
});

test('generateSongBlueprint creates valid multi-section songs across all emotions, structures, and variations', () => {
  for (const emotionId of Object.keys(emotionPacks)) {
    for (const { id: structure } of STRUCTURE_PRESETS) {
      for (const { id: energy } of ENERGY_LEVELS) {
        const bp0 = generateSongBlueprint({
          emotionId,
          rootNote: 'D',
          styleId: 'intimo',
          structure,
          energy,
          variationIndex: 0
        });
        const bp1 = generateSongBlueprint({
          emotionId,
          rootNote: 'D',
          styleId: 'intimo',
          structure,
          energy,
          variationIndex: 1
        });

        assert.ok(bp0.title.length > 0);
        assert.ok(bp0.bpm >= 55 && bp0.bpm <= 175);
        assert.notEqual(bp0.title, bp1.title);

        const expectedCount = structure === 'quick' ? 1 : structure === 'verse_chorus' ? 2 : 4;
        assert.equal(bp0.sections.length, expectedCount);

        for (const sec of bp0.sections) {
          assert.equal(sec.chords.length, 4);
          for (const ch of sec.chords) {
            assert.ok(ch.humanFunction && ch.humanFunction.length > 0);
            assert.ok(ch.bassMidi >= 36 && ch.bassMidi <= 47);
            for (let i = 1; i < ch.midiNotes.length; i++) {
              assert.ok(ch.midiNotes[i] > ch.midiNotes[i - 1]);
            }
          }
        }
      }
    }
  }
});

test('generateSectionVariation supports both 4-bar and 8-bar sections', () => {
  const four = generateSectionVariation({
    emotionId: 'dreamy',
    rootNote: 'F',
    sectionKind: 'chorus',
    maxSlots: 4,
    variationIndex: 0
  });
  const eight = generateSectionVariation({
    emotionId: 'dreamy',
    rootNote: 'F',
    sectionKind: 'chorus',
    maxSlots: 8,
    variationIndex: 0
  });
  assert.equal(four.length, 4);
  assert.equal(eight.length, 8);
});
