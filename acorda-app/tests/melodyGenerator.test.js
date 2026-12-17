import test from 'node:test';
import assert from 'node:assert/strict';
import { getScalePitchClasses } from '../src/lib/harmony.js';
import { generateSongBlueprint } from '../src/lib/songGenerator.js';
import {
  TRACK_SOUNDS,
  BASS_PATTERNS,
  GUITAR_PATTERNS,
  DRUM_PATTERNS,
  resolveMelodyNoteMidi,
  buildBassEventsForChord,
  buildGuitarEventsForChord,
  buildDrumEventsForBar
} from '../src/lib/melodyGenerator.js';

test('generateSectionMelody stays within scale across transpositions and section kinds', () => {
  const bp = generateSongBlueprint({
    emotionId: 'melancholy',
    rootNote: 'D',
    styleId: 'pop',
    structure: 'full',
    variationIndex: 0
  });

  const scalePcs = new Set(getScalePitchClasses('D', 'minor'));
  const transposedScalePcs = new Set(getScalePitchClasses('F#', 'minor'));

  for (const sec of bp.sections) {
    assert.ok(Array.isArray(sec.melody) && sec.melody.length > 0, `${sec.kind} should have melody`);
    const uniqueDurations = new Set(sec.melody.map((n) => n.durationSteps));
    assert.ok(uniqueDurations.size >= 2, `${sec.kind} melody should mix short and sustained notes`);
    // Verify breathing rests exist (does not densely occupy all 32 steps)
    const occupiedSteps = sec.melody.reduce((sum, n) => sum + n.durationSteps, 0);
    assert.ok(occupiedSteps < 30, `${sec.kind} melody should leave breathing rests`);
    for (const note of sec.melody) {
      assert.ok(note.degreeIdx >= 0 && note.degreeIdx <= 7);
      assert.ok(note.step >= 0 && note.step < 32);

      const midiD = resolveMelodyNoteMidi(note, 'D', 'minor');
      assert.ok(midiD >= 60 && midiD <= 86);
      assert.ok(scalePcs.has(midiD % 12), 'melody note must belong to D minor scale');

      const midiFSharp = resolveMelodyNoteMidi(note, 'F#', 'minor');
      assert.ok(transposedScalePcs.has(midiFSharp % 12), 'transposed melody must belong to F# minor scale');
    }
  }
});

test('buildBassEventsForChord and buildDrumEventsForBar produce valid events for all patterns', () => {
  const chord = { bassMidi: 41 };
  for (const { id: pattern } of BASS_PATTERNS) {
    const events = buildBassEventsForChord(chord, pattern, 4, 'C', 'minor');
    assert.ok(events.length >= 1);
    for (const ev of events) {
      assert.ok(ev.beatOffset >= 0 && ev.beatOffset < 4);
      assert.ok(ev.midi >= 24 && ev.midi <= 60);
    }
  }

  for (const { id: guitarPattern } of GUITAR_PATTERNS) {
    const gEvents = buildGuitarEventsForChord({ rootPc: 9, midiNotes: [57, 60, 64] }, guitarPattern, 4, 'full');
    if (guitarPattern === 'off') {
      assert.equal(gEvents.length, 0);
    } else {
      assert.ok(gEvents.length > 0);
      for (const ev of gEvents) {
        assert.ok(ev.midiNotes.length >= 1);
        assert.ok(ev.beatOffset >= 0 && ev.beatOffset < 4);
      }
    }
  }

  for (const { id: drumPattern } of DRUM_PATTERNS) {
    for (const intensity of ['soft', 'medium', 'full']) {
      const events = buildDrumEventsForBar(drumPattern, intensity);
      if (drumPattern === 'off') {
        assert.equal(events.length, 0);
      } else {
        assert.ok(events.length > 0);
        for (const ev of events) {
          assert.ok(ev.step >= 0 && ev.step < 16);
          assert.ok(ev.velocity > 0 && ev.velocity <= 1);
        }
      }
    }
  }

  const rockBar4 = buildDrumEventsForBar('rock', 'full', 3);
  const tomPieces = new Set(rockBar4.map((e) => e.piece));
  assert.ok(tomPieces.has('tom1') && tomPieces.has('tom2') && tomPieces.has('tom3'));

  const leadIds = new Set(TRACK_SOUNDS.lead.map((s) => s.id));
  assert.ok(leadIds.has('voice_oohs') && leadIds.has('violin') && leadIds.has('saxophone'));
  const guitarIds = new Set(TRACK_SOUNDS.guitar.map((s) => s.id));
  assert.ok(guitarIds.has('nylon_guitar'));
  const bassIds = new Set(TRACK_SOUNDS.bass.map((s) => s.id));
  assert.ok(bassIds.has('acoustic_bass'));
});
