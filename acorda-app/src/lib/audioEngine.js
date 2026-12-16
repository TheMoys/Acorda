import * as Tone from 'tone';
import { midiToNoteName } from './harmony.js';
import {
  STEPS_PER_BAR,
  resolveMelodyNoteMidi,
  buildBassEventsForChord,
  buildGuitarEventsForChord,
  buildDrumEventsForBar
} from './melodyGenerator.js';

export const TIMBRES = [
  { id: 'piano', label: 'Piano Acústico' },
  { id: 'rhodes', label: 'Electric Piano' },
  { id: 'organ', label: 'Órgano Suave' },
  { id: 'pad', label: 'Pad Atmosférico' },
  { id: 'pluck', label: 'Arpa / Clave' }
];

export const GROOVES = [
  { id: 'arpeggio', label: 'Arpegio Suave' },
  { id: 'block', label: 'Acordes en Bloque' },
  { id: 'ballad', label: 'Balada Pulso' },
  { id: 'pop', label: 'Pop Sincopado' },
  { id: 'lofi', label: 'Lo-Fi Chill' }
];

let masterComp = null;
let masterEq = null;
let limiter = null;
let reverb = null;

// 6 independent mixer buses
let leadBus = null;
let guitarBus = null;
let keysBus = null;
let bassBus = null;
let padBus = null;
let drumsBus = null;

// Keys instruments
let pianoSampler = null;
let pianoFallback = null;
let pianoReady = false;
let rhodesSynth = null;
let organSynth = null;
let pluckSynth = null;

// Guitar instruments
let acousticStrings = [];
let acousticStringIdx = 0;
let cleanElectricSynth = null;
let rockOverdriveSynth = null;

// Bass instruments
let warmBassSynth = null;
let electricBassSynth = null;
let subBassSynth = null;

// Pad instruments
let stringsPadSynth = null;
let synthPadSynth = null;
let choirPadSynth = null;

// Lead instruments
let warmVoiceLead = null;
let guitarLeadSynth = null;
let bellLeadSynth = null;
let fluteLeadSynth = null;
let synthLeadSynth = null;
let pluckLeadSynth = null;
let pianoLeadFallback = null;

// Drums
let kickSynth = null;
let snareNoise = null;
let snareBody = null;
let hatNoise = null;
let openHatNoise = null;
let crashNoise = null;
let rimSynth = null;

// Utility
let metroSynth = null;
let melodySynth = null;
let initPromise = null;

function createFallbackPoly(volume = -4) {
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.02, decay: 0.4, sustain: 0.35, release: 1.4 }
  });
  synth.volume.value = volume;
  return synth;
}

function humanizeTime(time, spreadSec = 0.007) {
  const offset = (Math.random() - 0.5) * 2 * spreadSec;
  return Math.max(0, time + offset);
}

function humanizeVel(vel, spread = 0.05) {
  return Math.max(0.08, Math.min(1, vel + (Math.random() - 0.5) * 2 * spread));
}

export async function initAudio() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await Tone.start();

    limiter = new Tone.Limiter(-1).toDestination();
    masterEq = new Tone.EQ3({ low: 1.5, mid: 0, high: 1.2 }).connect(limiter);
    masterComp = new Tone.Compressor({
      threshold: -16,
      ratio: 2.8,
      attack: 0.015,
      release: 0.18
    }).connect(masterEq);

    reverb = new Tone.Reverb({ decay: 2.3, wet: 0.24 }).connect(masterComp);

    // 6 Buses
    leadBus = new Tone.Gain(0.8);
    const leadVibrato = new Tone.Vibrato({ frequency: 5.0, depth: 0.05, wet: 0.45 });
    const leadDelay = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.2, wet: 0.14 });
    leadBus.chain(leadVibrato, leadDelay, reverb);

    guitarBus = new Tone.Gain(0.72).connect(reverb);
    keysBus = new Tone.Gain(0.85).connect(reverb);
    bassBus = new Tone.Gain(0.8).connect(masterComp);
    padBus = new Tone.Gain(0.55).connect(reverb);
    drumsBus = new Tone.Gain(0.75).connect(masterComp);

    // Acoustic 6-string physical model pool
    const acousticBodyEq = new Tone.EQ3({ low: 2.2, mid: -1.5, high: 1.5 }).connect(guitarBus);
    acousticStrings = Array.from({ length: 6 }, () => {
      const s = new Tone.PluckSynth({
        attackNoise: 1.25,
        dampening: 3400,
        resonance: 0.965
      }).connect(acousticBodyEq);
      s.volume.value = -2;
      return s;
    });

    // Clean electric guitar with stereo chorus
    const cleanChorus = new Tone.Chorus({
      frequency: 1.6,
      delayTime: 3.5,
      depth: 0.32,
      wet: 0.35
    }).start();
    const cleanEq = new Tone.EQ3({ low: -1, mid: 2, high: 2.2 }).connect(guitarBus);
    cleanChorus.connect(cleanEq);
    cleanElectricSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.008, decay: 0.55, sustain: 0.22, release: 0.9 }
    }).connect(cleanChorus);
    cleanElectricSynth.volume.value = -6;

    // Rock overdrive guitar
    const rockDist = new Tone.Distortion({ distortion: 0.52, oversample: '2x' });
    const rockCabFilter = new Tone.Filter(2500, 'lowpass');
    const rockEq = new Tone.EQ3({ low: 2, mid: 3, high: -1.8 }).connect(guitarBus);
    rockDist.chain(rockCabFilter, rockEq);
    rockOverdriveSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsawtooth', count: 2, spread: 14 },
      envelope: { attack: 0.008, decay: 0.35, sustain: 0.58, release: 0.38 }
    }).connect(rockDist);
    rockOverdriveSynth.volume.value = -10;

    // Keys
    pianoFallback = createFallbackPoly(-5).connect(keysBus);

    rhodesSynth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2,
      modulationIndex: 1.6,
      oscillator: { type: 'sine' },
      modulation: { type: 'triangle' },
      envelope: { attack: 0.015, decay: 0.6, sustain: 0.35, release: 1.3 }
    }).connect(keysBus);
    rhodesSynth.volume.value = -5;

    organSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine4' },
      envelope: { attack: 0.04, decay: 0.2, sustain: 0.8, release: 0.5 }
    }).connect(keysBus);
    organSynth.volume.value = -8;

    pluckSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle8' },
      envelope: { attack: 0.005, decay: 0.32, sustain: 0.08, release: 0.65 }
    }).connect(keysBus);
    pluckSynth.volume.value = -5;

    // Pads
    stringsPadSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.42, decay: 0.5, sustain: 0.75, release: 1.8 }
    });
    const stringsFilter = new Tone.Filter(1450, 'lowpass').connect(padBus);
    stringsPadSynth.connect(stringsFilter);
    stringsPadSynth.volume.value = -13;

    synthPadSynth = new Tone.PolySynth(Tone.AMSynth, {
      harmonicity: 1.5,
      oscillator: { type: 'sine' },
      modulation: { type: 'sine' },
      envelope: { attack: 0.35, decay: 0.6, sustain: 0.75, release: 1.8 }
    }).connect(padBus);
    synthPadSynth.volume.value = -9;

    choirPadSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.45, decay: 0.5, sustain: 0.72, release: 1.9 }
    }).connect(padBus);
    choirPadSynth.volume.value = -10;

    // Bass
    warmBassSynth = new Tone.MonoSynth({
      oscillator: { type: 'triangle' },
      filter: { Q: 1.4, type: 'lowpass', rolloff: -12 },
      envelope: { attack: 0.025, decay: 0.35, sustain: 0.55, release: 0.8 },
      filterEnvelope: {
        attack: 0.02,
        decay: 0.25,
        sustain: 0.3,
        release: 0.7,
        baseFrequency: 110,
        octaves: 2
      }
    }).connect(bassBus);
    warmBassSynth.volume.value = -7;

    electricBassSynth = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 2.2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.01, decay: 0.28, sustain: 0.42, release: 0.45 },
      filterEnvelope: {
        attack: 0.01,
        decay: 0.2,
        sustain: 0.28,
        release: 0.4,
        baseFrequency: 150,
        octaves: 2.6
      }
    }).connect(bassBus);
    electricBassSynth.volume.value = -9;

    subBassSynth = new Tone.MonoSynth({
      oscillator: { type: 'sine' },
      filter: { Q: 1, type: 'lowpass', rolloff: -12 },
      envelope: { attack: 0.04, decay: 0.4, sustain: 0.75, release: 1.1 }
    }).connect(bassBus);
    subBassSynth.volume.value = -6;

    // Lead voices (expressive monophonic & polyphonic)
    warmVoiceLead = new Tone.MonoSynth({
      portamento: 0.055,
      oscillator: { type: 'triangle' },
      filter: { Q: 1.2, type: 'lowpass', rolloff: -12 },
      envelope: { attack: 0.045, decay: 0.25, sustain: 0.72, release: 0.65 },
      filterEnvelope: {
        attack: 0.04,
        decay: 0.25,
        sustain: 0.55,
        release: 0.6,
        baseFrequency: 420,
        octaves: 2.4
      }
    }).connect(leadBus);
    warmVoiceLead.volume.value = -5;

    const leadDrive = new Tone.Distortion({ distortion: 0.28, oversample: '2x' });
    const leadTone = new Tone.Filter(2400, 'lowpass').connect(leadBus);
    leadDrive.connect(leadTone);
    guitarLeadSynth = new Tone.MonoSynth({
      portamento: 0.045,
      oscillator: { type: 'fatsawtooth', count: 2, spread: 10 },
      filter: { Q: 1.6, type: 'lowpass', rolloff: -12 },
      envelope: { attack: 0.015, decay: 0.3, sustain: 0.65, release: 0.55 },
      filterEnvelope: {
        attack: 0.015,
        decay: 0.2,
        sustain: 0.5,
        release: 0.45,
        baseFrequency: 520,
        octaves: 2.2
      }
    }).connect(leadDrive);
    guitarLeadSynth.volume.value = -8;

    pianoLeadFallback = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.35, sustain: 0.35, release: 0.9 }
    }).connect(leadBus);
    pianoLeadFallback.volume.value = -4;

    bellLeadSynth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.5,
      modulationIndex: 4,
      oscillator: { type: 'sine' },
      modulation: { type: 'sine' },
      envelope: { attack: 0.006, decay: 0.6, sustain: 0.12, release: 1.2 }
    }).connect(leadBus);
    bellLeadSynth.volume.value = -7;

    fluteLeadSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.07, decay: 0.2, sustain: 0.78, release: 0.75 }
    }).connect(leadBus);
    fluteLeadSynth.volume.value = -5;

    synthLeadSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.025, decay: 0.25, sustain: 0.65, release: 0.75 }
    }).connect(leadBus);
    synthLeadSynth.volume.value = -6;

    pluckLeadSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle8' },
      envelope: { attack: 0.004, decay: 0.28, sustain: 0.08, release: 0.55 }
    }).connect(leadBus);
    pluckLeadSynth.volume.value = -5;

    // Drums with subtle room send on snare & crash
    const drumRoomSend = new Tone.Gain(0.18).connect(reverb);
    drumsBus.connect(drumRoomSend);

    kickSynth = new Tone.MembraneSynth({
      pitchDecay: 0.045,
      octaves: 6,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.28, sustain: 0, release: 0.15 }
    }).connect(drumsBus);
    kickSynth.volume.value = -3.5;

    snareBody = new Tone.MembraneSynth({
      pitchDecay: 0.02,
      octaves: 3,
      envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.08 }
    }).connect(drumsBus);
    snareBody.volume.value = -9.5;

    const snareFilter = new Tone.Filter(1800, 'highpass').connect(drumsBus);
    snareNoise = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.002, decay: 0.16, sustain: 0, release: 0.06 }
    }).connect(snareFilter);
    snareNoise.volume.value = -10.5;

    const hatFilter = new Tone.Filter(7200, 'highpass').connect(drumsBus);
    hatNoise = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.045, sustain: 0, release: 0.02 }
    }).connect(hatFilter);
    hatNoise.volume.value = -14;

    const openHatFilter = new Tone.Filter(6200, 'highpass').connect(drumsBus);
    openHatNoise = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.002, decay: 0.24, sustain: 0, release: 0.08 }
    }).connect(openHatFilter);
    openHatNoise.volume.value = -13.5;

    const crashFilter = new Tone.Filter(4200, 'highpass').connect(drumsBus);
    crashNoise = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.004, decay: 0.9, sustain: 0, release: 0.25 }
    }).connect(crashFilter);
    crashNoise.volume.value = -12;

    rimSynth = new Tone.MembraneSynth({
      pitchDecay: 0.008,
      octaves: 2,
      envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.03 }
    }).connect(drumsBus);
    rimSynth.volume.value = -12;

    // Metronome & direct piano play
    metroSynth = new Tone.MembraneSynth({
      pitchDecay: 0.01,
      octaves: 2,
      envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.04 }
    }).connect(limiter);
    metroSynth.volume.value = -18;

    melodySynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.01, decay: 0.25, sustain: 0.35, release: 0.9 }
    }).connect(reverb);
    melodySynth.volume.value = -6;

    // Load Salamander sampler with non-blocking fallback if offline
    try {
      pianoSampler = new Tone.Sampler({
        urls: {
          C3: 'C3.mp3',
          C4: 'C4.mp3',
          C5: 'C5.mp3'
        },
        baseUrl: 'https://tonejs.github.io/audio/salamander/',
        onload: () => {
          pianoReady = true;
        },
        onerror: () => {
          pianoReady = false;
        }
      }).connect(keysBus);
      pianoSampler.volume.value = -2;

      await Promise.race([
        Tone.loaded(),
        new Promise((resolve) => setTimeout(resolve, 3500))
      ]);
      if (pianoSampler.loaded) {
        pianoReady = true;
      }
    } catch {
      pianoReady = false;
    }
  })();

  return initPromise;
}

function getKeysInstrument(soundId) {
  if (soundId === 'rhodes' && rhodesSynth) return rhodesSynth;
  if (soundId === 'organ' && organSynth) return organSynth;
  if (soundId === 'pluck' && pluckSynth) return pluckSynth;
  if (soundId === 'pad' && synthPadSynth) return synthPadSynth;
  if (pianoReady && pianoSampler) return pianoSampler;
  return pianoFallback;
}

function getBassInstrument(soundId) {
  if (soundId === 'electric' && electricBassSynth) return electricBassSynth;
  if (soundId === 'sub' && subBassSynth) return subBassSynth;
  return warmBassSynth;
}

function getPadInstrument(soundId) {
  if (soundId === 'synth_pad' && synthPadSynth) return synthPadSynth;
  if (soundId === 'choir_pad' && choirPadSynth) return choirPadSynth;
  return stringsPadSynth;
}

function getLeadInstrument(soundId) {
  if (soundId === 'warm_voice' && warmVoiceLead) return warmVoiceLead;
  if (soundId === 'guitar_lead' && guitarLeadSynth) return guitarLeadSynth;
  if (soundId === 'bell_lead' && bellLeadSynth) return bellLeadSynth;
  if (soundId === 'flute_lead' && fluteLeadSynth) return fluteLeadSynth;
  if (soundId === 'synth_lead' && synthLeadSynth) return synthLeadSynth;
  if (soundId === 'pluck_lead' && pluckLeadSynth) return pluckLeadSynth;
  if (pianoReady && pianoSampler) return pianoSampler;
  return pianoLeadFallback;
}

export function updateMixerGains(tracks) {
  if (!tracks) return;
  const anySolo = Object.values(tracks).some((t) => t?.solo);
  const resolveGain = (track) => {
    if (!track || !track.enabled) return 0;
    if (anySolo && !track.solo) return 0;
    return Math.max(0, Math.min(1.2, Number(track.volume) ?? 0.8));
  };

  if (leadBus) leadBus.gain.rampTo(resolveGain(tracks.lead), 0.05);
  if (guitarBus) guitarBus.gain.rampTo(resolveGain(tracks.guitar), 0.05);
  if (keysBus) keysBus.gain.rampTo(resolveGain(tracks.keys), 0.05);
  if (bassBus) bassBus.gain.rampTo(resolveGain(tracks.bass), 0.05);
  if (padBus) padBus.gain.rampTo(resolveGain(tracks.pad), 0.05);
  if (drumsBus) drumsBus.gain.rampTo(resolveGain(tracks.drums), 0.05);
}

export function setTempo(bpm) {
  const safe = Math.max(40, Math.min(220, Number(bpm) || 110));
  Tone.getTransport().bpm.value = safe;
}

export async function previewChord(chord, timbreId = 'piano') {
  if (!chord || !chord.notes?.length) return;
  await initAudio();
  const inst = getKeysInstrument(timbreId);
  if (!inst) return;

  const now = Tone.now() + 0.01;
  chord.notes.forEach((note, idx) => {
    inst.triggerAttackRelease(note, '2n', now + idx * 0.016, 0.82);
  });

  if (warmBassSynth && chord.bassNote) {
    warmBassSynth.triggerAttackRelease(chord.bassNote, '2n', now, 0.78);
  }
}

export async function playMelodyNote(noteName, duration = '8n') {
  if (!noteName) return;
  await initAudio();
  const inst = pianoReady && pianoSampler ? pianoSampler : melodySynth;
  if (!inst) return;
  inst.triggerAttackRelease(noteName, duration, Tone.now() + 0.005, 0.88);
}

export async function previewLeadNote(noteName, leadSound = 'warm_voice') {
  if (!noteName) return;
  await initAudio();
  const inst = getLeadInstrument(leadSound);
  if (!inst) return;
  inst.triggerAttackRelease(noteName, '4n', Tone.now() + 0.005, 0.88);
}

export async function previewDrumHit(piece = 'kick') {
  await initAudio();
  triggerDrumPiece(piece, Tone.now() + 0.005, 0.85);
}

function triggerDrumPiece(piece, time, velocity) {
  if (piece === 'kick' && kickSynth) {
    kickSynth.triggerAttackRelease('C1', '8n', time, velocity);
  } else if (piece === 'snare') {
    snareBody?.triggerAttackRelease('D2', '16n', time, velocity * 0.85);
    snareNoise?.triggerAttackRelease('16n', time, velocity);
  } else if (piece === 'hat' && hatNoise) {
    hatNoise.triggerAttackRelease('32n', time, velocity);
  } else if (piece === 'openHat' && openHatNoise) {
    openHatNoise.triggerAttackRelease('8n', time, velocity);
  } else if (piece === 'crash' && crashNoise) {
    crashNoise.triggerAttackRelease('2n', time, velocity);
  } else if (piece === 'rim' && rimSynth) {
    rimSynth.triggerAttackRelease('G4', '32n', time, velocity);
  }
}

function triggerAcousticStrum(midiNotes, baseTime, direction = 'down') {
  if (!acousticStrings.length || !midiNotes.length) return;
  const ordered = direction === 'up' ? [...midiNotes].reverse() : midiNotes;
  const stepSec = direction === 'up' ? 0.017 : 0.022;
  ordered.forEach((m, idx) => {
    const str = acousticStrings[acousticStringIdx % acousticStrings.length];
    acousticStringIdx += 1;
    // PluckSynth only supports triggerAttack(note, time)
    str.triggerAttack(midiToNoteName(m), baseTime + idx * stepSec);
  });
}

function scheduleGuitarEvents(soundId, events, startTime, beatSec) {
  if (!events.length) return;

  if (soundId === 'acoustic_guitar') {
    events.forEach((ev) => {
      const t = humanizeTime(startTime + ev.beatOffset * beatSec, 0.006);
      triggerAcousticStrum(ev.midiNotes, t, ev.direction);
    });
    return;
  }

  const synth = soundId === 'rock_overdrive' ? rockOverdriveSynth : cleanElectricSynth;
  if (!synth) return;

  events.forEach((ev) => {
    const baseT = humanizeTime(startTime + ev.beatOffset * beatSec, 0.006);
    const durSec = Math.max(0.09, ev.durationBeats * beatSec * (ev.palmMute ? 0.55 : 0.9));
    const ordered = ev.direction === 'up' ? [...ev.midiNotes].reverse() : ev.midiNotes;
    const strumGap = soundId === 'rock_overdrive' ? 0.007 : 0.014;
    ordered.forEach((m, idx) => {
      synth.triggerAttackRelease(
        midiToNoteName(m),
        durSec,
        baseT + idx * strumGap,
        humanizeVel(ev.velocity, 0.05)
      );
    });
  });
}

function scheduleKeysPattern(inst, chord, startTime, durationSec, grooveId, beatSec) {
  const notes = chord.notes || [];
  if (!notes.length || !inst) return;

  if (grooveId === 'arpeggio') {
    const step = Math.min(beatSec * 0.5, durationSec / Math.max(notes.length, 3));
    const seq = notes.length >= 3 ? [...notes, notes[1]] : notes;
    const cycles = Math.max(1, Math.round(chord.durationBars || 1));
    for (let c = 0; c < cycles; c++) {
      const cycleStart = startTime + c * (durationSec / cycles);
      seq.forEach((note, idx) => {
        const t = humanizeTime(cycleStart + idx * step, 0.005);
        if (t < startTime + durationSec - 0.04) {
          inst.triggerAttackRelease(
            note,
            Math.max(0.25, step * 1.9),
            t,
            humanizeVel(0.74 + (idx % 2) * 0.08, 0.04)
          );
        }
      });
    }
    return;
  }

  if (grooveId === 'ballad') {
    notes.forEach((n, idx) => {
      inst.triggerAttackRelease(n, beatSec * 1.9, startTime + idx * 0.014, humanizeVel(0.78, 0.04));
    });
    if (durationSec > beatSec * 2.2) {
      notes.forEach((n, idx) => {
        inst.triggerAttackRelease(
          n,
          beatSec * 1.7,
          startTime + beatSec * 2 + idx * 0.014,
          humanizeVel(0.66, 0.04)
        );
      });
    }
    return;
  }

  if (grooveId === 'pop') {
    const hits = [0, 1.5, 2.5];
    const cycles = Math.max(1, Math.round(chord.durationBars || 1));
    const barDur = durationSec / cycles;
    for (let c = 0; c < cycles; c++) {
      hits.forEach((beatOffset, i) => {
        const t = humanizeTime(startTime + c * barDur + beatOffset * beatSec, 0.005);
        if (t < startTime + durationSec - 0.05) {
          inst.triggerAttackRelease(
            notes,
            beatSec * 0.85,
            t,
            humanizeVel(i === 0 ? 0.84 : 0.68, 0.05)
          );
        }
      });
    }
    return;
  }

  if (grooveId === 'lofi') {
    notes.forEach((note, idx) => {
      const jitter = idx * 0.026 + (idx % 2 === 0 ? 0.008 : 0.018);
      inst.triggerAttackRelease(
        note,
        Math.max(0.4, durationSec * 0.85),
        startTime + jitter,
        humanizeVel(0.68, 0.05)
      );
    });
    return;
  }

  notes.forEach((note, idx) => {
    inst.triggerAttackRelease(
      note,
      Math.max(0.3, durationSec * 0.92),
      startTime + idx * 0.012,
      humanizeVel(0.76, 0.04)
    );
  });
}

function schedulePadPattern(inst, chord, startTime, durationSec, pattern, intensity, beatSec) {
  if (!inst || !chord?.midiNotes?.length) return;
  const vel = intensity === 'soft' ? 0.42 : intensity === 'full' ? 0.66 : 0.52;
  let notes = chord.notes;

  if (pattern === 'shimmer') {
    notes = chord.midiNotes.map((m) => midiToNoteName(Math.min(84, m + 12)));
  }

  if (pattern === 'pulse_pad') {
    const halfDur = Math.max(0.35, durationSec * 0.48);
    inst.triggerAttackRelease(notes, halfDur, startTime, vel);
    if (durationSec > beatSec * 2) {
      inst.triggerAttackRelease(notes, halfDur, startTime + durationSec * 0.5, vel * 0.9);
    }
    return;
  }

  inst.triggerAttackRelease(notes, Math.max(0.4, durationSec * 0.96), startTime, vel);
}

export async function startPlayback({
  items = [],
  bpm = 110,
  timbre = 'piano',
  groove = 'arpeggio',
  tracks = null,
  rootNote = 'C',
  scaleType = 'minor',
  loop = true,
  metronome = false,
  onStep = null,
  onStop = null
}) {
  if (!items.length) return;
  await initAudio();

  const effectiveTracks = tracks || {
    lead: { enabled: false, solo: false, volume: 0.75, sound: 'warm_voice' },
    guitar: { enabled: false, solo: false, volume: 0.65, sound: 'acoustic_guitar', pattern: 'off' },
    keys: { enabled: true, solo: false, volume: 0.85, sound: timbre, pattern: groove },
    bass: { enabled: true, solo: false, volume: 0.8, sound: 'warm', pattern: 'sustained' },
    pad: { enabled: false, solo: false, volume: 0.5, sound: 'strings', pattern: 'warm_swell' },
    drums: { enabled: false, solo: false, volume: 0.7, sound: 'kit', pattern: 'off' }
  };

  updateMixerGains(effectiveTracks);

  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel(0);
  transport.bpm.value = Math.max(40, Math.min(220, Number(bpm) || 110));

  const beatSec = 60 / transport.bpm.value;
  const barSec = beatSec * 4;
  const eighthSec = beatSec * 0.5;
  const sixteenthSec = beatSec * 0.25;
  let cursorSec = 0;

  items.forEach((item) => {
    const chord = item.chord;
    const bars = chord.durationBars || 1;
    const durationSec = bars * barSec;
    const durationBeats = bars * 4;
    const chordSteps = Math.max(4, Math.round(bars * STEPS_PER_BAR));
    const startStep = item.chordStartStep ?? 0;
    const intensity = item.intensity || 'medium';
    const eventTime = cursorSec;

    transport.schedule((time) => {
      // 1. Guitar
      if (effectiveTracks.guitar?.enabled && effectiveTracks.guitar.pattern !== 'off') {
        const guitarEvents = buildGuitarEventsForChord(
          chord,
          effectiveTracks.guitar.pattern || 'strum_pop',
          durationBeats,
          intensity
        );
        scheduleGuitarEvents(effectiveTracks.guitar.sound, guitarEvents, time, beatSec);
      }

      // 2. Keys
      if (effectiveTracks.keys?.enabled) {
        const keysInst = getKeysInstrument(effectiveTracks.keys.sound || timbre);
        scheduleKeysPattern(
          keysInst,
          chord,
          time,
          durationSec,
          effectiveTracks.keys.pattern || groove,
          beatSec
        );
      }

      // 3. Bass (strictly increasing timestamps for MonoSynth)
      if (effectiveTracks.bass?.enabled) {
        const bassInst = getBassInstrument(effectiveTracks.bass.sound);
        const bassEvents = buildBassEventsForChord(
          chord,
          effectiveTracks.bass.pattern || 'sustained',
          durationBeats,
          rootNote,
          scaleType
        );
        let lastBassT = -1;
        bassEvents.forEach((ev) => {
          const rawT = humanizeTime(time + ev.beatOffset * beatSec, 0.004);
          const safeT = Math.max(rawT, lastBassT + 0.005);
          lastBassT = safeT;
          bassInst?.triggerAttackRelease(
            midiToNoteName(ev.midi),
            Math.max(0.12, ev.durationBeats * beatSec),
            safeT,
            humanizeVel(ev.velocity, 0.04)
          );
        });
      }

      // 4. Pad
      if (effectiveTracks.pad?.enabled) {
        const padInst = getPadInstrument(effectiveTracks.pad.sound);
        schedulePadPattern(
          padInst,
          chord,
          time,
          durationSec,
          effectiveTracks.pad.pattern || 'warm_swell',
          intensity,
          beatSec
        );
      }

      // 5. Drums
      if (effectiveTracks.drums?.enabled && effectiveTracks.drums.pattern !== 'off') {
        const totalSixteenths = Math.round(bars * 16);
        const barRepeats = Math.max(1, Math.ceil(bars));
        for (let b = 0; b < barRepeats; b++) {
          const barEvents = buildDrumEventsForBar(
            effectiveTracks.drums.pattern,
            intensity,
            (item.slotIndex || 0) + b
          );
          barEvents.forEach((ev) => {
            const absSixteenth = b * 16 + ev.step;
            if (absSixteenth < totalSixteenths) {
              const hitT = humanizeTime(
                time + absSixteenth * sixteenthSec + (ev.timingOffset || 0),
                0.004
              );
              triggerDrumPiece(ev.piece, hitT, humanizeVel(ev.velocity, 0.05));
            }
          });
        }
      }

      // 6. Lead Melody (legato & strictly increasing timestamps for MonoSynth)
      if (effectiveTracks.lead?.enabled && Array.isArray(item.sectionMelody)) {
        const leadInst = getLeadInstrument(effectiveTracks.lead.sound);
        const sliceNotes = item.sectionMelody
          .filter((note) => note.step >= startStep && note.step < startStep + chordSteps)
          .sort((a, b) => a.step - b.step);

        let lastLeadT = -1;
        sliceNotes.forEach((note) => {
          const localStep = note.step - startStep;
          const midi = resolveMelodyNoteMidi(note, rootNote, scaleType);
          const rawT = humanizeTime(time + localStep * eighthSec, 0.006);
          const safeT = Math.max(rawT, lastLeadT + 0.008);
          lastLeadT = safeT;
          const noteDur = Math.max(0.14, (note.durationSteps || 1) * eighthSec * 1.02);
          leadInst?.triggerAttackRelease(
            midiToNoteName(midi),
            noteDur,
            safeT,
            humanizeVel(note.velocity ?? 0.85, 0.05)
          );
        });
      }

      if (onStep) {
        Tone.getDraw().schedule(() => {
          onStep({
            sectionId: item.sectionId,
            slotIndex: item.slotIndex,
            chord,
            melodyStep: startStep
          });
        }, time);
      }
    }, eventTime);

    if (onStep) {
      for (let s = 1; s < chordSteps; s++) {
        const stepTime = eventTime + s * eighthSec;
        const absStep = startStep + s;
        transport.schedule((time) => {
          Tone.getDraw().schedule(() => {
            onStep({
              sectionId: item.sectionId,
              slotIndex: item.slotIndex,
              chord,
              melodyStep: absStep
            });
          }, time);
        }, stepTime);
      }
    }

    cursorSec += durationSec;
  });

  const totalDurationSec = cursorSec;

  if (metronome && metroSynth) {
    const totalBeats = Math.round(totalDurationSec / beatSec);
    for (let b = 0; b < totalBeats; b++) {
      const beatTime = b * beatSec;
      const isDownbeat = b % 4 === 0;
      transport.schedule((time) => {
        metroSynth.triggerAttackRelease(
          isDownbeat ? 'C5' : 'G4',
          '32n',
          time,
          isDownbeat ? 0.55 : 0.28
        );
      }, beatTime);
    }
  }

  if (loop) {
    transport.loop = true;
    transport.loopStart = 0;
    transport.loopEnd = totalDurationSec;
  } else {
    transport.loop = false;
    transport.schedule((time) => {
      Tone.getDraw().schedule(() => {
        stopPlayback();
        if (onStop) onStop();
      }, time);
    }, totalDurationSec + 0.05);
  }

  transport.start('+0.04');
}

export function stopPlayback() {
  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel(0);
  transport.loop = false;

  [
    pianoSampler,
    pianoFallback,
    rhodesSynth,
    organSynth,
    pluckSynth,
    cleanElectricSynth,
    rockOverdriveSynth,
    stringsPadSynth,
    synthPadSynth,
    choirPadSynth,
    warmBassSynth,
    electricBassSynth,
    subBassSynth,
    warmVoiceLead,
    guitarLeadSynth,
    bellLeadSynth,
    fluteLeadSynth,
    synthLeadSynth,
    pluckLeadSynth,
    pianoLeadFallback
  ].forEach((inst) => {
    try {
      inst?.releaseAll?.();
    } catch {
      // Ignore release errors when synth hasn't triggered
    }
  });
}

export function playChord(notes) {
  return previewChord({ notes, bassNote: notes?.[0]?.replace(/\d+/, '2') }, 'piano');
}
