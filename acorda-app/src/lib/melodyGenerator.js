// @ts-check
import {
  SCALE_FORMULAS,
  getNoteIndex,
  getScalePitchClasses,
  midiToNoteName,
  formatNoteDisplay
} from './harmony.js';

export const STEPS_PER_BAR = 8; // Eighth notes per 4/4 bar

export const TRACK_SOUNDS = {
  lead: [
    { id: 'voice_oohs', label: "Voz Humana 'Oohs'" },
    { id: 'choir_aahs', label: "Coro Vocal 'Aahs'" },
    { id: 'violin', label: 'Violín Solista' },
    { id: 'saxophone', label: 'Saxofón Alto' },
    { id: 'flute_lead', label: 'Flauta Traversa Real' },
    { id: 'guitar_lead', label: 'Guitarra Solista Rock' },
    { id: 'piano_lead', label: 'Piano de Cola' },
    { id: 'bell_lead', label: 'Celesta Real' },
    { id: 'warm_voice', label: 'Synth Vocal Fluido' },
    { id: 'synth_lead', label: 'Sinte Cálido' },
    { id: 'pluck_lead', label: 'Cuerda Punteada' }
  ],
  guitar: [
    { id: 'acoustic_guitar', label: 'Guitarra Acústica Acero' },
    { id: 'nylon_guitar', label: 'Guitarra Clásica Nylon' },
    { id: 'clean_electric', label: 'Eléctrica Limpia' },
    { id: 'rock_overdrive', label: 'Eléctrica Rock Overdrive' },
    { id: 'rock_distortion', label: 'Eléctrica Distorsión' }
  ],
  keys: [
    { id: 'piano', label: 'Piano de Cola' },
    { id: 'rhodes', label: 'Rhodes Eléctrico' },
    { id: 'organ', label: 'Órgano Hammond' },
    { id: 'nylon_keys', label: 'Guitarra Nylon Armónica' },
    { id: 'pluck', label: 'Celesta / Arpa' }
  ],
  bass: [
    { id: 'electric', label: 'Bajo Eléctrico Real' },
    { id: 'acoustic_bass', label: 'Contrabajo / Acústico' },
    { id: 'warm', label: 'Bajo Redondo Synth' },
    { id: 'sub', label: 'Sub-Bajo Cine' }
  ],
  pad: [
    { id: 'strings', label: 'Orquesta de Cuerdas' },
    { id: 'choir_pad', label: "Coro Humano 'Aahs'" },
    { id: 'voice_pad', label: "Voces Suaves 'Oohs'" },
    { id: 'synth_pad', label: 'Pad Atmosférico' }
  ],
  drums: [{ id: 'kit', label: 'Batería Acústica Real' }],
  vocal: [{ id: 'mic', label: 'Tu Voz (Micrófono)' }]
};

export const GUITAR_PATTERNS = [
  { id: 'off', label: 'Sin guitarra' },
  { id: 'strum_pop', label: 'Rasgueo Acústico / Pop' },
  { id: 'rock_drive', label: 'Rock / Power Chords' },
  { id: 'arpeggio_pick', label: 'Punteo / Arpegio' },
  { id: 'indie_clean', label: 'Indie / Rítmica Limpia' }
];

export const BASS_PATTERNS = [
  { id: 'sustained', label: 'Largo y suave' },
  { id: 'pulse', label: 'Pulso constante' },
  { id: 'octave', label: 'Salto de octava' },
  { id: 'walking', label: 'Bajo caminante' },
  { id: 'syncopated', label: 'Groove moderno' }
];

export const PAD_PATTERNS = [
  { id: 'warm_swell', label: 'Colchón continuo' },
  { id: 'shimmer', label: 'Brillo alto' },
  { id: 'pulse_pad', label: 'Pulso atmosférico' }
];

export const DRUM_PATTERNS = [
  { id: 'off', label: 'Sin batería' },
  { id: 'soft', label: 'Suave / Íntimo' },
  { id: 'lofi', label: 'Lo-Fi Chill' },
  { id: 'pop', label: 'Pop Moderno' },
  { id: 'rock', label: 'Rock / Estadio' },
  { id: 'cinematic', label: 'Percusión Cine' }
];

export function resolveMelodyNoteMidi(note, rootNote, scaleType) {
  const formula = SCALE_FORMULAS[scaleType] || SCALE_FORMULAS.major;
  const rootPc = getNoteIndex(rootNote);
  const rawDeg = Number.isFinite(note?.degreeIdx) ? note.degreeIdx : 0;
  const octShift = Number.isFinite(note?.octaveOffset) ? note.octaveOffset : 0;

  const extraOct = Math.floor(rawDeg / 7);
  const idx = ((rawDeg % 7) + 7) % 7;
  let midi = 60 + rootPc + formula[idx] + (extraOct + octShift) * 12;
  while (midi < 60) midi += 12;
  while (midi > 86) midi -= 12;
  return midi;
}

export function getScaleLadder(rootNote, scaleType, baseOctaveOffset = 0) {
  const rows = [];
  for (let deg = 7; deg >= 0; deg--) {
    const midi = resolveMelodyNoteMidi(
      { degreeIdx: deg, octaveOffset: baseOctaveOffset },
      rootNote,
      scaleType
    );
    const noteName = midiToNoteName(midi);
    rows.push({
      degreeIdx: deg,
      midi,
      noteName,
      display: formatNoteDisplay(noteName.replace(/\d+$/, ''))
    });
  }
  return rows;
}

export function getTotalStepsForChords(chords = []) {
  return chords.reduce(
    (sum, ch) => sum + Math.max(4, Math.round((ch?.durationBars || 1) * STEPS_PER_BAR)),
    0
  );
}

export function getChordTimelineRanges(chords = []) {
  let cursor = 0;
  return chords.map((chord, index) => {
    const steps = Math.max(4, Math.round((chord?.durationBars || 1) * STEPS_PER_BAR));
    const startStep = cursor;
    cursor += steps;
    return { index, chord, startStep, steps, endStep: cursor };
  });
}

function getChordDegreesInScale(chord, scalePcs) {
  const chordPcs = new Set((chord?.midiNotes || []).map((m) => ((m % 12) + 12) % 12));
  const matches = [];
  for (let deg = 0; deg <= 7; deg++) {
    if (chordPcs.has(scalePcs[deg % 7])) {
      matches.push(deg);
    }
  }
  return matches.length > 0 ? matches : [0, 2, 4, 7];
}

// 4-bar Motif arcs: Bar 1 (Motif A w/ appoggiatura) -> Bar 2 (Echo A' + breath rest) -> Bar 3 (Climax B) -> Bar 4 (Resolve + space)
// Each event: { bar: 0..3, offset: 0..7, dur: 1..5, role: 'anchor'|'tension'|'lift'|'passing'|'climax'|'resolve', vel }
const PHRASE_ARCS = {
  verse: [
    [
      // Bar 1: Motif A
      { bar: 0, offset: 0, dur: 2, role: 'anchor', vel: 0.78 },
      { bar: 0, offset: 2, dur: 1, role: 'tension', vel: 0.80 },
      { bar: 0, offset: 3, dur: 4, role: 'resolve', vel: 0.74 },
      // Bar 2: Echo A' + real breath rest (steps 5..7 silent)
      { bar: 1, offset: 0, dur: 2, role: 'anchor', vel: 0.78 },
      { bar: 1, offset: 2, dur: 1, role: 'tension', vel: 0.81 },
      { bar: 1, offset: 3, dur: 2, role: 'resolve', vel: 0.73 },
      // Bar 3: Climax B
      { bar: 2, offset: 0, dur: 2, role: 'lift', vel: 0.85 },
      { bar: 2, offset: 2, dur: 3, role: 'climax', vel: 0.90 },
      { bar: 2, offset: 5, dur: 2, role: 'passing', vel: 0.80 },
      // Bar 4: Soft resolve + breathing space (steps 5..7 silent)
      { bar: 3, offset: 0, dur: 5, role: 'resolve', vel: 0.74 }
    ],
    [
      { bar: 0, offset: 1, dur: 2, role: 'anchor', vel: 0.76 },
      { bar: 0, offset: 3, dur: 2, role: 'tension', vel: 0.80 },
      { bar: 0, offset: 5, dur: 3, role: 'resolve', vel: 0.74 },
      { bar: 1, offset: 1, dur: 2, role: 'anchor', vel: 0.76 },
      { bar: 1, offset: 3, dur: 2, role: 'resolve', vel: 0.72 },
      { bar: 2, offset: 0, dur: 3, role: 'climax', vel: 0.88 },
      { bar: 2, offset: 3, dur: 2, role: 'passing', vel: 0.80 },
      { bar: 2, offset: 5, dur: 3, role: 'lift', vel: 0.84 },
      { bar: 3, offset: 0, dur: 4, role: 'resolve', vel: 0.73 }
    ],
    [
      { bar: 0, offset: 0, dur: 3, role: 'anchor', vel: 0.78 },
      { bar: 0, offset: 4, dur: 1, role: 'tension', vel: 0.80 },
      { bar: 0, offset: 5, dur: 3, role: 'resolve', vel: 0.74 },
      { bar: 1, offset: 0, dur: 3, role: 'anchor', vel: 0.76 },
      { bar: 1, offset: 3, dur: 2, role: 'passing', vel: 0.72 },
      { bar: 2, offset: 1, dur: 2, role: 'lift', vel: 0.84 },
      { bar: 2, offset: 3, dur: 4, role: 'climax', vel: 0.90 },
      { bar: 3, offset: 0, dur: 5, role: 'resolve', vel: 0.74 }
    ]
  ],
  prechorus: [
    [
      { bar: 0, offset: 0, dur: 2, role: 'anchor', vel: 0.80 },
      { bar: 0, offset: 2, dur: 2, role: 'tension', vel: 0.83 },
      { bar: 0, offset: 4, dur: 3, role: 'lift', vel: 0.84 },
      { bar: 1, offset: 0, dur: 2, role: 'anchor', vel: 0.82 },
      { bar: 1, offset: 2, dur: 3, role: 'lift', vel: 0.86 },
      { bar: 2, offset: 0, dur: 2, role: 'lift', vel: 0.88 },
      { bar: 2, offset: 2, dur: 3, role: 'climax', vel: 0.93 },
      { bar: 2, offset: 5, dur: 3, role: 'climax', vel: 0.94 },
      // Ends by beat 3 (step 5) leaving beat 4 dramatic pause open!
      { bar: 3, offset: 0, dur: 5, role: 'climax', vel: 0.95 }
    ],
    [
      { bar: 0, offset: 1, dur: 2, role: 'anchor', vel: 0.79 },
      { bar: 0, offset: 3, dur: 3, role: 'lift', vel: 0.83 },
      { bar: 1, offset: 1, dur: 2, role: 'tension', vel: 0.86 },
      { bar: 1, offset: 3, dur: 2, role: 'lift', vel: 0.88 },
      { bar: 2, offset: 0, dur: 3, role: 'climax', vel: 0.92 },
      { bar: 2, offset: 3, dur: 2, role: 'passing', vel: 0.88 },
      { bar: 2, offset: 5, dur: 3, role: 'climax', vel: 0.94 },
      { bar: 3, offset: 0, dur: 5, role: 'climax', vel: 0.96 }
    ],
    [
      { bar: 0, offset: 0, dur: 3, role: 'anchor', vel: 0.80 },
      { bar: 0, offset: 4, dur: 3, role: 'lift', vel: 0.84 },
      { bar: 1, offset: 0, dur: 3, role: 'lift', vel: 0.86 },
      { bar: 1, offset: 3, dur: 2, role: 'climax', vel: 0.89 },
      { bar: 2, offset: 0, dur: 2, role: 'passing', vel: 0.88 },
      { bar: 2, offset: 2, dur: 4, role: 'climax', vel: 0.94 },
      { bar: 3, offset: 0, dur: 5, role: 'climax', vel: 0.95 }
    ]
  ],
  chorus: [
    [
      // Memorizable hook A -> Echo A' + rest -> High Climax -> Resolve
      { bar: 0, offset: 0, dur: 3, role: 'climax', vel: 0.93 },
      { bar: 0, offset: 3, dur: 1, role: 'tension', vel: 0.90 },
      { bar: 0, offset: 4, dur: 4, role: 'resolve', vel: 0.86 },
      { bar: 1, offset: 0, dur: 3, role: 'climax', vel: 0.92 },
      { bar: 1, offset: 3, dur: 2, role: 'resolve', vel: 0.84 },
      { bar: 2, offset: 0, dur: 2, role: 'lift', vel: 0.92 },
      { bar: 2, offset: 2, dur: 3, role: 'climax', vel: 0.96 },
      { bar: 2, offset: 5, dur: 3, role: 'tension', vel: 0.92 },
      { bar: 3, offset: 0, dur: 5, role: 'resolve', vel: 0.86 }
    ],
    [
      { bar: 0, offset: 0, dur: 2, role: 'climax', vel: 0.93 },
      { bar: 0, offset: 2, dur: 2, role: 'tension', vel: 0.90 },
      { bar: 0, offset: 4, dur: 4, role: 'anchor', vel: 0.86 },
      { bar: 1, offset: 0, dur: 2, role: 'climax', vel: 0.92 },
      { bar: 1, offset: 2, dur: 3, role: 'resolve', vel: 0.85 },
      { bar: 2, offset: 0, dur: 3, role: 'climax', vel: 0.95 },
      { bar: 2, offset: 3, dur: 2, role: 'passing', vel: 0.88 },
      { bar: 2, offset: 5, dur: 3, role: 'climax', vel: 0.94 },
      { bar: 3, offset: 0, dur: 5, role: 'resolve', vel: 0.87 }
    ],
    [
      { bar: 0, offset: 1, dur: 3, role: 'climax', vel: 0.92 },
      { bar: 0, offset: 4, dur: 1, role: 'tension', vel: 0.90 },
      { bar: 0, offset: 5, dur: 3, role: 'resolve', vel: 0.85 },
      { bar: 1, offset: 1, dur: 3, role: 'climax', vel: 0.91 },
      { bar: 1, offset: 4, dur: 2, role: 'resolve', vel: 0.84 },
      { bar: 2, offset: 0, dur: 2, role: 'lift', vel: 0.90 },
      { bar: 2, offset: 2, dur: 4, role: 'climax', vel: 0.96 },
      { bar: 3, offset: 0, dur: 5, role: 'resolve', vel: 0.86 }
    ]
  ],
  bridge: [
    [
      { bar: 0, offset: 0, dur: 4, role: 'lift', vel: 0.84 },
      { bar: 0, offset: 4, dur: 1, role: 'tension', vel: 0.82 },
      { bar: 0, offset: 5, dur: 3, role: 'resolve', vel: 0.78 },
      { bar: 1, offset: 0, dur: 4, role: 'anchor', vel: 0.80 },
      { bar: 2, offset: 0, dur: 3, role: 'climax', vel: 0.90 },
      { bar: 2, offset: 3, dur: 2, role: 'passing', vel: 0.84 },
      { bar: 2, offset: 5, dur: 3, role: 'lift', vel: 0.86 },
      { bar: 3, offset: 0, dur: 5, role: 'resolve', vel: 0.78 }
    ],
    [
      { bar: 0, offset: 1, dur: 3, role: 'anchor', vel: 0.82 },
      { bar: 0, offset: 4, dur: 4, role: 'lift', vel: 0.84 },
      { bar: 1, offset: 0, dur: 4, role: 'tension', vel: 0.86 },
      { bar: 2, offset: 0, dur: 4, role: 'climax', vel: 0.90 },
      { bar: 2, offset: 4, dur: 3, role: 'passing', vel: 0.82 },
      { bar: 3, offset: 0, dur: 5, role: 'resolve', vel: 0.78 }
    ],
    [
      { bar: 0, offset: 0, dur: 5, role: 'anchor', vel: 0.82 },
      { bar: 1, offset: 0, dur: 3, role: 'lift', vel: 0.84 },
      { bar: 1, offset: 3, dur: 2, role: 'tension', vel: 0.86 },
      { bar: 2, offset: 0, dur: 3, role: 'resolve', vel: 0.82 },
      { bar: 2, offset: 3, dur: 5, role: 'climax', vel: 0.90 },
      { bar: 3, offset: 0, dur: 5, role: 'resolve', vel: 0.80 }
    ]
  ]
};

let melodyIdCounter = 1;
export function createMelodyNoteId() {
  melodyIdCounter += 1;
  return `mel_${Date.now().toString(36)}_${melodyIdCounter}`;
}

export function generateSectionMelody({
  chords = [],
  rootNote = 'C',
  scaleType = 'minor',
  sectionKind = 'verse',
  variationIndex = 0
}) {
  if (!chords.length) return [];

  const scalePcs = getScalePitchClasses(rootNote, scaleType);
  const ranges = getChordTimelineRanges(chords);
  const bank = PHRASE_ARCS[sectionKind] || PHRASE_ARCS.verse;
  const arc = bank[Math.abs(variationIndex) % bank.length];
  const totalSteps = getTotalStepsForChords(chords);

  const notes = [];
  const registerFloor = sectionKind === 'chorus' ? 2 : 0;
  let prevDeg = sectionKind === 'chorus' ? 5 : 2;

  ranges.forEach((range, barIdx) => {
    const chordDegs = getChordDegreesInScale(range.chord, scalePcs);
    const barEvents = arc.filter((ev) => ev.bar === barIdx % 4);

    barEvents.forEach((ev, evIdx) => {
      if (ev.offset >= range.steps) return;
      const absStep = range.startStep + ev.offset;
      if (absStep >= totalSteps) return;

      let chosenDeg = prevDeg;

      if (ev.role === 'climax') {
        const highCandidates = chordDegs.filter((d) => d >= registerFloor + 2);
        const pool = highCandidates.length ? highCandidates : chordDegs;
        chosenDeg = pool[pool.length - 1] ?? 5;
      } else if (ev.role === 'tension') {
        // Emotional appoggiatura: 1 scale step above a chord tone (9th/4th suspension)
        const target = chordDegs.reduce((best, d) =>
          Math.abs(d - prevDeg) < Math.abs(best - prevDeg) ? d : best
        , chordDegs[0]);
        chosenDeg = Math.min(7, Math.max(registerFloor, target + 1));
      } else if (ev.role === 'resolve') {
        // Resolve smoothly down from tension or to stable chord tone
        const downCandidate = chordDegs.find((d) => d === prevDeg - 1);
        if (downCandidate !== undefined) {
          chosenDeg = downCandidate;
        } else {
          const lowCandidates = chordDegs.filter((d) => d >= registerFloor && d <= registerFloor + 4);
          const pool = lowCandidates.length ? lowCandidates : chordDegs;
          chosenDeg = pool.reduce((best, d) =>
            Math.abs(d - prevDeg) < Math.abs(best - prevDeg) ? d : best
          , pool[0]);
        }
      } else if (ev.role === 'anchor') {
        const scoped = chordDegs.filter((d) => d >= registerFloor);
        const pool = scoped.length ? scoped : chordDegs;
        chosenDeg = pool.reduce((best, d) =>
          Math.abs(d - prevDeg) < Math.abs(best - prevDeg) ? d : best
        , pool[0]);
      } else if (ev.role === 'lift') {
        const higher = chordDegs.find((d) => d > prevDeg);
        chosenDeg = higher !== undefined ? higher : Math.min(7, prevDeg + 1);
      } else {
        const nextEv = barEvents[evIdx + 1];
        const stepDir = nextEv?.role === 'climax' || nextEv?.role === 'lift' ? 1 : -1;
        chosenDeg = Math.max(registerFloor, Math.min(7, prevDeg + stepDir));
      }

      if (Math.abs(chosenDeg - prevDeg) > 4) {
        chosenDeg = prevDeg + Math.sign(chosenDeg - prevDeg) * 3;
        chosenDeg = Math.max(0, Math.min(7, chosenDeg));
      }

      const nextInBar = barEvents[evIdx + 1];
      const maxDurInBar = nextInBar
        ? Math.max(1, nextInBar.offset - ev.offset)
        : Math.max(1, range.steps - ev.offset);
      const dur = Math.max(1, Math.min(ev.dur, maxDurInBar, totalSteps - absStep));

      notes.push({
        id: createMelodyNoteId(),
        step: absStep,
        degreeIdx: chosenDeg,
        octaveOffset: 0,
        durationSteps: dur,
        velocity: ev.vel
      });

      prevDeg = chosenDeg;
    });
  });

  return notes;
}

export function buildGuitarEventsForChord(
  chord,
  pattern = 'strum_pop',
  durationBeats = 4,
  intensity = 'medium'
) {
  if (!chord || pattern === 'off') return [];

  const rootMidiBase = 40 + (((chord.rootPc ?? 0) - 4 + 12) % 12); // E2..D#3 range (40..51)
  const powerChord = [rootMidiBase, rootMidiBase + 7, rootMidiBase + 12];
  const openVoicing = (chord.midiNotes || [48, 52, 55]).map((m) =>
    m < 50 ? m + 12 : m > 74 ? m - 12 : m
  );
  const fullGuitarVoicing = [rootMidiBase, ...openVoicing.slice(0, 3)].sort((a, b) => a - b);

  if (pattern === 'rock_drive') {
    const events = [];
    if (intensity === 'soft') {
      // Palm-muted driving eighth notes
      for (let t = 0; t < durationBeats - 0.1; t += 0.5) {
        const isAccent = Math.abs(t % 2) < 0.01;
        events.push({
          beatOffset: t,
          midiNotes: powerChord.slice(0, 2),
          durationBeats: 0.32,
          velocity: isAccent ? 0.78 : 0.56,
          direction: 'down',
          palmMute: true
        });
      }
      return events;
    }

    // Energetic rock power chords
    const rockHits = [
      { t: 0, dur: 0.9, vel: 0.92, dir: 'down' },
      { t: 1, dur: 0.45, vel: 0.76, dir: 'down' },
      { t: 1.5, dur: 0.9, vel: 0.88, dir: 'up' },
      { t: 2.5, dur: 0.45, vel: 0.78, dir: 'up' },
      { t: 3, dur: 0.45, vel: 0.84, dir: 'down' },
      { t: 3.5, dur: 0.45, vel: 0.86, dir: 'up' }
    ];
    return rockHits
      .filter((h) => h.t < durationBeats - 0.1)
      .map((h) => ({
        beatOffset: h.t,
        midiNotes: powerChord,
        durationBeats: Math.min(h.dur, durationBeats - h.t),
        velocity: intensity === 'full' ? h.vel : h.vel * 0.86,
        direction: h.dir,
        palmMute: false
      }));
  }

  if (pattern === 'arpeggio_pick') {
    const strings = fullGuitarVoicing;
    const seq =
      strings.length >= 4
        ? [strings[0], strings[1], strings[2], strings[3], strings[2], strings[1], strings[3], strings[2]]
        : [strings[0], strings[1] || strings[0], strings[2] || strings[0], strings[1] || strings[0]];
    const events = [];
    for (let i = 0; i < Math.round(durationBeats * 2); i++) {
      const t = i * 0.5;
      if (t >= durationBeats - 0.05) break;
      events.push({
        beatOffset: t,
        midiNotes: [seq[i % seq.length]],
        durationBeats: 0.85,
        velocity: i % 4 === 0 ? 0.82 : 0.66,
        direction: 'down',
        palmMute: false
      });
    }
    return events;
  }

  if (pattern === 'indie_clean') {
    const hits = [
      { t: 0, dur: 0.4, vel: 0.76, dir: 'down' },
      { t: 0.5, dur: 0.4, vel: 0.64, dir: 'up' },
      { t: 1.5, dur: 0.7, vel: 0.78, dir: 'up' },
      { t: 2.5, dur: 0.4, vel: 0.68, dir: 'up' },
      { t: 3, dur: 0.4, vel: 0.74, dir: 'down' },
      { t: 3.5, dur: 0.4, vel: 0.66, dir: 'up' }
    ];
    return hits
      .filter((h) => h.t < durationBeats - 0.1)
      .map((h) => ({
        beatOffset: h.t,
        midiNotes: openVoicing,
        durationBeats: Math.min(h.dur, durationBeats - h.t),
        velocity: h.vel,
        direction: h.dir,
        palmMute: false
      }));
  }

  // Default: 'strum_pop' (D - D U - U D U)
  const strums = [
    { t: 0, dur: 0.9, vel: 0.86, dir: 'down' },
    { t: 1, dur: 0.45, vel: 0.72, dir: 'down' },
    { t: 1.5, dur: 0.85, vel: 0.76, dir: 'up' },
    { t: 2.5, dur: 0.45, vel: 0.72, dir: 'up' },
    { t: 3, dur: 0.45, vel: 0.80, dir: 'down' },
    { t: 3.5, dur: 0.45, vel: 0.68, dir: 'up' }
  ];
  return strums
    .filter((h) => h.t < durationBeats - 0.1)
    .map((h) => ({
      beatOffset: h.t,
      midiNotes: h.dir === 'up' ? fullGuitarVoicing.slice(-3) : fullGuitarVoicing,
      durationBeats: Math.min(h.dur, durationBeats - h.t),
      velocity: h.vel,
      direction: h.dir,
      palmMute: false
    }));
}

export function buildBassEventsForChord(
  chord,
  pattern = 'sustained',
  durationBeats = 4,
  rootNote = 'C',
  scaleType = 'minor'
) {
  const baseMidi = chord?.bassMidi ?? 36;
  const fifthMidi = baseMidi + 7 <= 52 ? baseMidi + 7 : baseMidi - 5;
  const octaveMidi = baseMidi + 12 <= 55 ? baseMidi + 12 : baseMidi;

  if (pattern === 'pulse') {
    const events = [];
    const totalSteps = Math.max(1, Math.round(durationBeats * 2));
    for (let s = 0; s < totalSteps; s++) {
      const t = s * 0.5;
      events.push({
        beatOffset: t,
        midi: s === totalSteps - 1 ? fifthMidi : baseMidi,
        durationBeats: 0.42,
        velocity: s % 2 === 0 ? 0.86 : 0.66
      });
    }
    return events;
  }

  if (pattern === 'octave') {
    const events = [];
    const step = 0.5;
    for (let t = 0; t < durationBeats - 0.1; t += step) {
      const idx = Math.round(t / step);
      events.push({
        beatOffset: t,
        midi: idx % 2 === 0 ? baseMidi : octaveMidi,
        durationBeats: 0.42,
        velocity: idx % 2 === 0 ? 0.86 : 0.7
      });
    }
    return events;
  }

  if (pattern === 'walking') {
    const scalePcs = getScalePitchClasses(rootNote, scaleType);
    const rootPc = ((baseMidi % 12) + 12) % 12;
    const scaleStepPc =
      scalePcs.find((pc) => (pc - rootPc + 12) % 12 >= 2 && (pc - rootPc + 12) % 12 <= 4) ??
      (rootPc + 3) % 12;
    const thirdMidi = 36 + scaleStepPc;
    const approachMidi = baseMidi + 5 <= 52 ? baseMidi + 5 : baseMidi;
    const seq = [baseMidi, thirdMidi, fifthMidi, approachMidi];
    const beats = Math.max(1, Math.round(durationBeats));
    const events = [];
    for (let b = 0; b < beats; b++) {
      events.push({
        beatOffset: b,
        midi: seq[b % seq.length],
        durationBeats: 0.88,
        velocity: b === 0 ? 0.85 : 0.74
      });
    }
    return events;
  }

  if (pattern === 'syncopated') {
    const hits = [
      { beatOffset: 0, midi: baseMidi, durationBeats: 1.3, velocity: 0.86 },
      { beatOffset: 1.5, midi: fifthMidi, durationBeats: 0.75, velocity: 0.74 },
      { beatOffset: 2.5, midi: baseMidi, durationBeats: 0.9, velocity: 0.82 },
      { beatOffset: 3.5, midi: octaveMidi, durationBeats: 0.42, velocity: 0.68 }
    ];
    return hits.filter((h) => h.beatOffset < durationBeats - 0.1);
  }

  return [
    {
      beatOffset: 0,
      midi: baseMidi,
      durationBeats: Math.max(0.5, durationBeats * 0.92),
      velocity: 0.82
    }
  ];
}

export function buildDrumEventsForBar(pattern = 'soft', intensity = 'medium', barIndex = 0) {
  if (pattern === 'off') return [];

  const velMult = intensity === 'soft' ? 0.74 : intensity === 'full' ? 1.0 : 0.88;
  const events = [];
  const push = (step, piece, velocity, timingOffset = 0) => {
    events.push({
      step,
      piece,
      velocity: Math.min(1, velocity * velMult),
      timingOffset
    });
  };

  if (intensity === 'full' && barIndex === 0) {
    push(0, 'crash', 0.72, 0);
  }

  if (pattern === 'soft') {
    push(0, 'kick', 0.78);
    push(8, 'rim', 0.62);
    if (intensity !== 'soft') {
      push(10, 'kick', 0.56);
    }
    for (let s = 0; s < 16; s += 4) {
      push(s, 'hat', s === 0 ? 0.48 : 0.34, s % 4 === 2 ? 0.008 : 0);
    }
    return events;
  }

  if (pattern === 'lofi') {
    // Subtle laid-back J-Dilla swing on off-beat 16ths
    push(0, 'kick', 0.84);
    push(6, 'kick', 0.62, 0.014);
    push(10, 'kick', 0.72, 0.01);
    push(4, 'snare', 0.72, 0.008);
    push(12, 'snare', 0.74, 0.01);
    push(15, 'snare', 0.25, 0.012); // ghost note
    for (let s = 0; s < 16; s += 2) {
      const swing = s % 4 === 2 ? 0.015 : 0;
      push(s, 'hat', s % 4 === 0 ? 0.48 : 0.28, swing);
    }
    return events;
  }

  if (pattern === 'pop') {
    push(0, 'kick', 0.90);
    push(6, 'kick', 0.72);
    push(8, 'kick', 0.85);
    push(4, 'snare', 0.82);
    push(12, 'snare', 0.85);
    push(7, 'snare', 0.26); // subtle ghost note
    if (barIndex === 3 && intensity !== 'soft') {
      push(13, 'tom1', 0.76);
      push(14, 'tom2', 0.80);
      push(15, 'tom3', 0.86);
    }
    for (let s = 0; s < 16; s += 2) {
      if (s === 14 && intensity === 'full') {
        push(s, 'openHat', 0.56);
      } else {
        push(s, 'hat', s % 4 === 0 ? 0.54 : 0.34);
      }
    }
    return events;
  }

  if (pattern === 'rock') {
    push(0, 'kick', 0.95);
    push(6, 'kick', 0.78);
    push(8, 'kick', 0.92);
    push(4, 'snare', 0.90);
    push(12, 'snare', 0.92);
    push(9, 'snare', 0.28); // ghost groove
    if (barIndex === 3 && intensity !== 'soft') {
      // Bar-4 acoustic tom fill leading back to bar 1
      push(12, 'tom1', 0.82);
      push(13, 'tom1', 0.76);
      push(14, 'tom2', 0.84);
      push(15, 'tom3', 0.90);
    }
    for (let s = 0; s < 16; s += 2) {
      push(s, s === 14 ? 'openHat' : 'hat', s % 4 === 0 ? 0.64 : 0.44);
    }
    return events;
  }

  if (pattern === 'cinematic') {
    push(0, 'kick', 0.96);
    push(6, 'kick', 0.75);
    push(10, 'kick', 0.82);
    push(12, 'snare', 0.74);
    if (intensity === 'full') {
      push(4, 'rim', 0.68);
      push(14, 'kick', 0.72);
    }
    return events;
  }

  return events;
}
