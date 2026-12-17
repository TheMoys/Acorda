// @ts-check
import {
  STEPS_PER_BAR,
  resolveMelodyNoteMidi,
  buildBassEventsForChord,
  buildGuitarEventsForChord,
  buildDrumEventsForBar
} from './melodyGenerator.js';

const PPQ = 480;

const GM_DRUM_MAP = {
  kick: 36,
  rim: 37,
  snare: 38,
  tom3: 41,
  hat: 42,
  tom2: 45,
  openHat: 46,
  tom1: 48,
  crash: 49
};

export function encodeVLQ(value) {
  let val = Math.max(0, Math.floor(value));
  const bytes = [val & 0x7f];
  while ((val >>= 7) > 0) {
    bytes.unshift((val & 0x7f) | 0x80);
  }
  return bytes;
}

function uint32BE(n) {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function uint16BE(n) {
  return [(n >>> 8) & 0xff, n & 0xff];
}

function asciiBytes(str) {
  return Array.from(str, (ch) => ch.charCodeAt(0) & 0x7f);
}

function buildTrack(events) {
  const sorted = [...events].sort((a, b) => {
    if (a.tick !== b.tick) return a.tick - b.tick;
    return (a.order ?? 1) - (b.order ?? 1);
  });

  const body = [];
  let prevTick = 0;
  for (const ev of sorted) {
    const delta = Math.max(0, ev.tick - prevTick);
    prevTick = ev.tick;
    body.push(...encodeVLQ(delta), ...ev.bytes);
  }

  body.push(0x00, 0xff, 0x2f, 0x00);

  return [...asciiBytes('MTrk'), ...uint32BE(body.length), ...body];
}

function pushNote(events, channel, midi, startTick, durationTicks, velocity = 84) {
  const clampedMidi = Math.max(0, Math.min(127, Math.round(midi)));
  const clampedVel = Math.max(1, Math.min(127, Math.round(velocity)));
  const endTick = Math.max(startTick + 1, Math.round(startTick + durationTicks));
  events.push({
    tick: Math.round(startTick),
    order: 1,
    bytes: [0x90 | (channel & 0x0f), clampedMidi, clampedVel]
  });
  events.push({
    tick: endTick,
    order: 0,
    bytes: [0x80 | (channel & 0x0f), clampedMidi, 0]
  });
}

function pushKeysPattern(chordEvents, chord, cursorTick, durTicks, bars, groove) {
  const midiNotes = chord.midiNotes || [];
  if (!midiNotes.length) return;

  if (groove === 'arpeggio') {
    const seq = midiNotes.length >= 3 ? [...midiNotes, midiNotes[1]] : midiNotes;
    const step = Math.round(PPQ / 2);
    const cycles = Math.max(1, Math.round(bars));
    const cycleTicks = Math.round(durTicks / cycles);
    for (let c = 0; c < cycles; c++) {
      const cStart = cursorTick + c * cycleTicks;
      seq.forEach((m, idx) => {
        const t = cStart + idx * step;
        if (t < cursorTick + durTicks) {
          pushNote(chordEvents, 0, m, t, Math.min(step * 1.8, cursorTick + durTicks - t), 78);
        }
      });
    }
  } else if (groove === 'pop') {
    const hits = [0, 1.5, 2.5];
    const cycles = Math.max(1, Math.round(bars));
    const cycleTicks = Math.round(durTicks / cycles);
    for (let c = 0; c < cycles; c++) {
      hits.forEach((bOffset, idx) => {
        const t = cursorTick + c * cycleTicks + Math.round(bOffset * PPQ);
        if (t < cursorTick + durTicks) {
          midiNotes.forEach((m) =>
            pushNote(chordEvents, 0, m, t, Math.round(PPQ * 0.85), idx === 0 ? 88 : 74)
          );
        }
      });
    }
  } else if (groove === 'ballad') {
    midiNotes.forEach((m) => pushNote(chordEvents, 0, m, cursorTick, Math.round(PPQ * 1.9), 80));
    if (durTicks > PPQ * 2.2) {
      midiNotes.forEach((m) =>
        pushNote(chordEvents, 0, m, cursorTick + PPQ * 2, Math.round(PPQ * 1.8), 68)
      );
    }
  } else {
    midiNotes.forEach((m) => {
      pushNote(chordEvents, 0, m, cursorTick, Math.round(durTicks * 0.95), 82);
    });
  }
}

export function buildMidiBytes({
  chords = [],
  sections = null,
  tracks = null,
  rootNote = 'C',
  scaleType = 'minor',
  bpm = 110,
  groove = 'block',
  title = 'Acorda Progression'
}) {
  const safeBpm = Math.max(40, Math.min(220, Number(bpm) || 110));
  const mpqn = Math.round(60_000_000 / safeBpm);

  const metaEvents = [
    {
      tick: 0,
      order: 0,
      bytes: [0xff, 0x03, Math.min(64, title.length), ...asciiBytes(title.slice(0, 64))]
    },
    {
      tick: 0,
      order: 0,
      bytes: [0xff, 0x58, 0x04, 4, 2, 24, 8]
    },
    {
      tick: 0,
      order: 0,
      bytes: [0xff, 0x51, 0x03, (mpqn >>> 16) & 0xff, (mpqn >>> 8) & 0xff, mpqn & 0xff]
    }
  ];

  // Classic 3-track mode when called with chords[] only
  if (!sections || !tracks) {
    const chordEvents = [
      { tick: 0, order: 0, bytes: [0xff, 0x03, 6, ...asciiBytes('Chords')] }
    ];
    const bassEvents = [
      { tick: 0, order: 0, bytes: [0xff, 0x03, 4, ...asciiBytes('Bass')] }
    ];

    let cursorTick = 0;
    const barTicks = PPQ * 4;

    for (const chord of chords) {
      if (!chord) continue;
      const bars = chord.durationBars || 1;
      const durTicks = Math.round(bars * barTicks);
      const bassMidi = chord.bassMidi;

      if (bassMidi !== undefined && bassMidi !== null) {
        if (groove === 'ballad' && durTicks >= PPQ * 3) {
          pushNote(bassEvents, 1, bassMidi, cursorTick, PPQ * 1.8, 86);
          pushNote(bassEvents, 1, bassMidi, cursorTick + PPQ * 2, PPQ * 1.8, 72);
        } else {
          pushNote(bassEvents, 1, bassMidi, cursorTick, Math.round(durTicks * 0.92), 84);
        }
      }

      pushKeysPattern(chordEvents, chord, cursorTick, durTicks, bars, groove);
      cursorTick += durTicks;
    }

    const header = [
      ...asciiBytes('MThd'),
      ...uint32BE(6),
      ...uint16BE(1),
      ...uint16BE(3),
      ...uint16BE(PPQ)
    ];

    return new Uint8Array([
      ...header,
      ...buildTrack(metaEvents),
      ...buildTrack(chordEvents),
      ...buildTrack(bassEvents)
    ]);
  }

  // Full multi-track export
  const keysEvents = [{ tick: 0, order: 0, bytes: [0xff, 0x03, 6, ...asciiBytes('Teclas')] }];
  const guitarEvents = [{ tick: 0, order: 0, bytes: [0xff, 0x03, 8, ...asciiBytes('Guitarra')] }];
  const bassEvents = [{ tick: 0, order: 0, bytes: [0xff, 0x03, 4, ...asciiBytes('Bajo')] }];
  const leadEvents = [{ tick: 0, order: 0, bytes: [0xff, 0x03, 7, ...asciiBytes('Melodia')] }];
  const padEvents = [{ tick: 0, order: 0, bytes: [0xff, 0x03, 3, ...asciiBytes('Pad')] }];
  const drumEvents = [{ tick: 0, order: 0, bytes: [0xff, 0x03, 7, ...asciiBytes('Bateria')] }];

  const barTicks = PPQ * 4;
  const eighthTicks = PPQ / 2;
  const sixteenthTicks = PPQ / 4;
  let sectionStartTick = 0;

  for (const sec of sections) {
    if (!sec?.chords?.length) continue;

    let chordCursorTick = sectionStartTick;
    let totalSectionSteps = 0;

    for (let chordIdx = 0; chordIdx < sec.chords.length; chordIdx++) {
      const chord = sec.chords[chordIdx];
      const bars = chord.durationBars || 1;
      const durTicks = Math.round(bars * barTicks);
      const durationBeats = bars * 4;
      totalSectionSteps += Math.max(4, Math.round(bars * STEPS_PER_BAR));

      // Keys
      if (tracks.keys?.enabled) {
        pushKeysPattern(
          keysEvents,
          chord,
          chordCursorTick,
          durTicks,
          bars,
          tracks.keys.pattern || groove
        );
      }

      // Guitar
      if (tracks.guitar?.enabled && tracks.guitar.pattern !== 'off') {
        const gEvents = buildGuitarEventsForChord(
          chord,
          tracks.guitar.pattern || 'strum_pop',
          durationBeats,
          sec.intensity || 'medium'
        );
        for (const ev of gEvents) {
          ev.midiNotes.forEach((m, strIdx) => {
            pushNote(
              guitarEvents,
              4,
              m,
              chordCursorTick + Math.round(ev.beatOffset * PPQ) + strIdx * 10,
              Math.round(ev.durationBeats * PPQ),
              Math.round((ev.velocity || 0.8) * 108)
            );
          });
        }
      }

      // Bass
      if (tracks.bass?.enabled) {
        const bEvents = buildBassEventsForChord(
          chord,
          tracks.bass.pattern || 'sustained',
          durationBeats,
          rootNote,
          scaleType
        );
        for (const ev of bEvents) {
          pushNote(
            bassEvents,
            1,
            ev.midi,
            chordCursorTick + Math.round(ev.beatOffset * PPQ),
            Math.round(ev.durationBeats * PPQ),
            Math.round((ev.velocity || 0.8) * 110)
          );
        }
      }

      // Pad
      if (tracks.pad?.enabled) {
        const padNotes =
          tracks.pad.pattern === 'shimmer'
            ? (chord.midiNotes || []).map((m) => Math.min(84, m + 12))
            : chord.midiNotes || [];
        padNotes.forEach((m) => {
          pushNote(padEvents, 3, m, chordCursorTick, Math.round(durTicks * 0.96), 68);
        });
      }

      // Drums
      if (tracks.drums?.enabled && tracks.drums.pattern !== 'off') {
        const totalSixteenths = Math.round(bars * 16);
        const barRepeats = Math.max(1, Math.ceil(bars));
        for (let b = 0; b < barRepeats; b++) {
          const barDrums = buildDrumEventsForBar(
            tracks.drums.pattern,
            sec.intensity || 'medium',
            chordIdx + b
          );
          for (const ev of barDrums) {
            const absSixteenth = b * 16 + ev.step;
            if (absSixteenth < totalSixteenths) {
              const midiDrum = GM_DRUM_MAP[ev.piece] || 36;
              pushNote(
                drumEvents,
                9,
                midiDrum,
                chordCursorTick + absSixteenth * sixteenthTicks,
                sixteenthTicks,
                Math.round((ev.velocity || 0.75) * 115)
              );
            }
          }
        }
      }

      chordCursorTick += durTicks;
    }

    // Melody for this section
    if (tracks.lead?.enabled && Array.isArray(sec.melody)) {
      for (const note of sec.melody) {
        if (note.step >= 0 && note.step < totalSectionSteps) {
          const midi = resolveMelodyNoteMidi(note, rootNote, scaleType);
          pushNote(
            leadEvents,
            2,
            midi,
            sectionStartTick + note.step * eighthTicks,
            Math.max(eighthTicks, (note.durationSteps || 1) * eighthTicks * 0.9),
            Math.round((note.velocity || 0.85) * 112)
          );
        }
      }
    }

    sectionStartTick = chordCursorTick;
  }

  const builtTracks = [buildTrack(metaEvents)];
  if (tracks.keys?.enabled) builtTracks.push(buildTrack(keysEvents));
  if (tracks.guitar?.enabled && tracks.guitar.pattern !== 'off') {
    builtTracks.push(buildTrack(guitarEvents));
  }
  if (tracks.bass?.enabled) builtTracks.push(buildTrack(bassEvents));
  if (tracks.lead?.enabled) builtTracks.push(buildTrack(leadEvents));
  if (tracks.pad?.enabled) builtTracks.push(buildTrack(padEvents));
  if (tracks.drums?.enabled && tracks.drums.pattern !== 'off') {
    builtTracks.push(buildTrack(drumEvents));
  }

  const header = [
    ...asciiBytes('MThd'),
    ...uint32BE(6),
    ...uint16BE(1),
    ...uint16BE(builtTracks.length),
    ...uint16BE(PPQ)
  ];

  const merged = [...header];
  for (const t of builtTracks) merged.push(...t);
  return new Uint8Array(merged);
}

export function downloadMidi({
  chords,
  sections = null,
  tracks = null,
  rootNote = 'C',
  scaleType = 'minor',
  bpm,
  groove,
  filename = 'acorda-cancion.mid',
  title
}) {
  const bytes = buildMidiBytes({
    chords,
    sections,
    tracks,
    rootNote,
    scaleType,
    bpm,
    groove,
    title: title || filename
  });
  const blob = new Blob([bytes], { type: 'audio/midi' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
