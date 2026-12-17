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
  { id: 'piano', label: 'Piano de Cola' },
  { id: 'rhodes', label: 'Rhodes Eléctrico' },
  { id: 'organ', label: 'Órgano Hammond' },
  { id: 'nylon_keys', label: 'Guitarra Nylon' },
  { id: 'pad', label: 'Orquesta / Pad' },
  { id: 'pluck', label: 'Celesta / Arpa' }
];

export const GROOVES = [
  { id: 'arpeggio', label: 'Arpegio Suave' },
  { id: 'block', label: 'Acordes en Bloque' },
  { id: 'ballad', label: 'Balada Pulso' },
  { id: 'pop', label: 'Pop Sincopado' },
  { id: 'lofi', label: 'Lo-Fi Chill' }
];

const MUSYNG_BASE = 'https://gleitz.github.io/midi-js-soundfonts/MusyngKite/';
const DRUM_KIT_BASE = 'https://tonejs.github.io/audio/drum-samples/acoustic-kit/';

const SOUNDFONT_MAP = {
  // Lead
  voice_oohs: { folder: 'voice_oohs-mp3', range: 'mid', volume: -1 },
  choir_aahs: { folder: 'choir_aahs-mp3', range: 'mid', volume: -2 },
  violin: { folder: 'violin-mp3', range: 'mid', volume: -3 },
  saxophone: { folder: 'alto_sax-mp3', range: 'mid', volume: -2 },
  flute_lead: { folder: 'flute-mp3', range: 'mid', volume: -2 },
  guitar_lead: { folder: 'overdriven_guitar-mp3', range: 'mid', volume: -3 },
  bell_lead: { folder: 'celesta-mp3', range: 'mid', volume: -2 },
  // Guitar
  acoustic_guitar: { folder: 'acoustic_guitar_steel-mp3', range: 'guitar', volume: -2 },
  nylon_guitar: { folder: 'acoustic_guitar_nylon-mp3', range: 'guitar', volume: -2 },
  clean_electric: { folder: 'electric_guitar_clean-mp3', range: 'guitar', volume: -2 },
  rock_overdrive: { folder: 'overdriven_guitar-mp3', range: 'guitar', volume: -3 },
  rock_distortion: { folder: 'distortion_guitar-mp3', range: 'guitar', volume: -4 },
  // Keys
  rhodes: { folder: 'electric_piano_1-mp3', range: 'mid', volume: -2 },
  organ: { folder: 'drawbar_organ-mp3', range: 'mid', volume: -4 },
  nylon_keys: { folder: 'acoustic_guitar_nylon-mp3', range: 'mid', volume: -2 },
  pluck: { folder: 'celesta-mp3', range: 'mid', volume: -2 },
  // Bass
  electric: { folder: 'electric_bass_finger-mp3', range: 'bass', volume: -1 },
  acoustic_bass: { folder: 'acoustic_bass-mp3', range: 'bass', volume: 0 },
  // Pad
  strings: { folder: 'string_ensemble_1-mp3', range: 'mid', volume: -5 },
  choir_pad: { folder: 'choir_aahs-mp3', range: 'mid', volume: -5 },
  voice_pad: { folder: 'voice_oohs-mp3', range: 'mid', volume: -4 }
};

const RANGE_URLS = {
  mid: {
    C3: 'C3.mp3',
    G3: 'G3.mp3',
    C4: 'C4.mp3',
    G4: 'G4.mp3',
    C5: 'C5.mp3'
  },
  guitar: {
    E2: 'E2.mp3',
    C3: 'C3.mp3',
    G3: 'G3.mp3',
    C4: 'C4.mp3',
    G4: 'G4.mp3'
  },
  bass: {
    C2: 'C2.mp3',
    E2: 'E2.mp3',
    G2: 'G2.mp3',
    C3: 'C3.mp3'
  }
};

let masterComp = null;
let masterEq = null;
let limiter = null;
let reverb = null;
let masterRecorder = null;

// 7 independent mixer buses
let leadBus = null;
let guitarBus = null;
let keysBus = null;
let bassBus = null;
let padBus = null;
let drumsBus = null;
let vocalBus = null;

// Dynamic real sampler cache: key = `${busName}:${soundId}` -> { sampler, ready }
const realSamplers = new Map();
const samplerLoadPromises = new Map();

// Piano Salamander (Keys + Lead)
let pianoSampler = null;
let pianoReady = false;
let pianoFallback = null;

// Fallback synths when offline or synth-specific sounds
let rhodesSynth = null;
let organSynth = null;
let pluckSynth = null;
let acousticStrings = [];
let acousticStringIdx = 0;
let cleanElectricSynth = null;
let rockOverdriveSynth = null;
let warmBassSynth = null;
let electricBassSynth = null;
let subBassSynth = null;
let stringsPadSynth = null;
let synthPadSynth = null;
let choirPadSynth = null;
let warmVoiceLead = null;
let guitarLeadSynth = null;
let bellLeadSynth = null;
let fluteLeadSynth = null;
let synthLeadSynth = null;
let pluckLeadSynth = null;
let pianoLeadFallback = null;

// Drums (real acoustic samples + synth fallback)
let acousticDrumPlayers = null;
let drumsReady = false;
let kickSynth = null;
let snareNoise = null;
let snareBody = null;
let hatNoise = null;
let openHatNoise = null;
let crashNoise = null;
let rimSynth = null;
let tomSynth = null;

// Vocal chain
let vocalPlayer = null;
let vocalReverbSend = null;
let vocalReverb = null;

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

function getBusByName(busName) {
  if (busName === 'lead') return leadBus;
  if (busName === 'guitar') return guitarBus;
  if (busName === 'keys') return keysBus;
  if (busName === 'bass') return bassBus;
  if (busName === 'pad') return padBus;
  return keysBus;
}

function loadSamplerOnBus(busName, soundId) {
  const spec = SOUNDFONT_MAP[soundId];
  if (!spec) return Promise.resolve(false);
  const key = `${busName}:${soundId}`;
  if (realSamplers.get(key)?.ready) return Promise.resolve(true);
  if (samplerLoadPromises.has(key)) return samplerLoadPromises.get(key);

  const bus = getBusByName(busName);
  if (!bus) return Promise.resolve(false);

  const promise = new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };

    const timer = setTimeout(() => finish(false), 4500);

    try {
      const sampler = new Tone.Sampler({
        urls: RANGE_URLS[spec.range] || RANGE_URLS.mid,
        baseUrl: `${MUSYNG_BASE}${spec.folder}/`,
        onload: () => {
          clearTimeout(timer);
          realSamplers.set(key, { sampler, ready: true });
          finish(true);
        },
        onerror: () => {
          clearTimeout(timer);
          finish(false);
        }
      }).connect(bus);
      sampler.volume.value = spec.volume;
      realSamplers.set(key, { sampler, ready: false });
    } catch {
      clearTimeout(timer);
      finish(false);
    }
  });

  samplerLoadPromises.set(key, promise);
  return promise;
}

export async function ensureTrackSamplers(tracks) {
  await initAudio();
  if (!tracks) return;

  const jobs = [];
  if (tracks.lead?.enabled && SOUNDFONT_MAP[tracks.lead.sound]) {
    jobs.push(loadSamplerOnBus('lead', tracks.lead.sound));
  }
  if (tracks.guitar?.enabled && tracks.guitar.pattern !== 'off' && SOUNDFONT_MAP[tracks.guitar.sound]) {
    jobs.push(loadSamplerOnBus('guitar', tracks.guitar.sound));
  }
  if (tracks.keys?.enabled && SOUNDFONT_MAP[tracks.keys.sound]) {
    jobs.push(loadSamplerOnBus('keys', tracks.keys.sound));
  }
  if (tracks.bass?.enabled && SOUNDFONT_MAP[tracks.bass.sound]) {
    jobs.push(loadSamplerOnBus('bass', tracks.bass.sound));
  }
  if (tracks.pad?.enabled && SOUNDFONT_MAP[tracks.pad.sound]) {
    jobs.push(loadSamplerOnBus('pad', tracks.pad.sound));
  }

  if (jobs.length > 0) {
    await Promise.all(jobs);
  }
}

export async function initAudio() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await Tone.start();

    limiter = new Tone.Limiter(-1).toDestination();
    masterRecorder = new Tone.Recorder();
    limiter.connect(masterRecorder);

    masterEq = new Tone.EQ3({ low: 1.5, mid: 0, high: 1.2 }).connect(limiter);
    masterComp = new Tone.Compressor({
      threshold: -16,
      ratio: 2.8,
      attack: 0.015,
      release: 0.18
    }).connect(masterEq);

    reverb = new Tone.Reverb({ decay: 2.3, wet: 0.24 }).connect(masterComp);

    // 7 Buses
    leadBus = new Tone.Gain(0.8);
    const leadDelay = new Tone.FeedbackDelay({ delayTime: '8n.', feedback: 0.18, wet: 0.12 });
    leadBus.chain(leadDelay, reverb);

    guitarBus = new Tone.Gain(0.72).connect(reverb);
    keysBus = new Tone.Gain(0.85).connect(reverb);
    bassBus = new Tone.Gain(0.8).connect(masterComp);
    padBus = new Tone.Gain(0.55).connect(reverb);
    drumsBus = new Tone.Gain(0.75).connect(masterComp);

    // Vocal bus with compressor + presence EQ + space reverb
    vocalBus = new Tone.Gain(0.9).connect(masterComp);
    vocalReverb = new Tone.Reverb({ decay: 2.1, wet: 1 }).connect(masterComp);
    vocalReverbSend = new Tone.Gain(0.22).connect(vocalReverb);
    vocalBus.connect(vocalReverbSend);

    // Acoustic 6-string physical model fallback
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

    const rockDist = new Tone.Distortion({ distortion: 0.52, oversample: '2x' });
    const rockCabFilter = new Tone.Filter(2500, 'lowpass');
    const rockEq = new Tone.EQ3({ low: 2, mid: 3, high: -1.8 }).connect(guitarBus);
    rockDist.chain(rockCabFilter, rockEq);
    rockOverdriveSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsawtooth', count: 2, spread: 14 },
      envelope: { attack: 0.008, decay: 0.35, sustain: 0.58, release: 0.38 }
    }).connect(rockDist);
    rockOverdriveSynth.volume.value = -10;

    // Keys fallbacks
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

    // Pads fallbacks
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

    // Bass fallbacks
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

    // Lead fallbacks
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

    // Drums room + real kit + synth fallback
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

    tomSynth = new Tone.MembraneSynth({
      pitchDecay: 0.06,
      octaves: 3.5,
      envelope: { attack: 0.002, decay: 0.24, sustain: 0, release: 0.15 }
    }).connect(drumsBus);
    tomSynth.volume.value = -6;

    // Load real acoustic drum kit
    try {
      acousticDrumPlayers = new Tone.Players(
        {
          kick: `${DRUM_KIT_BASE}kick.mp3`,
          snare: `${DRUM_KIT_BASE}snare.mp3`,
          hihat: `${DRUM_KIT_BASE}hihat.mp3`,
          tom1: `${DRUM_KIT_BASE}tom1.mp3`,
          tom2: `${DRUM_KIT_BASE}tom2.mp3`,
          tom3: `${DRUM_KIT_BASE}tom3.mp3`
        },
        () => {
          drumsReady = true;
        }
      ).connect(drumsBus);
      acousticDrumPlayers.volume.value = -2;
    } catch {
      drumsReady = false;
    }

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

    // Salamander Grand Piano
    try {
      pianoSampler = new Tone.Sampler({
        urls: { C3: 'C3.mp3', C4: 'C4.mp3', C5: 'C5.mp3' },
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
        new Promise((resolve) => setTimeout(resolve, 3200))
      ]);
      if (pianoSampler.loaded) pianoReady = true;
    } catch {
      pianoReady = false;
    }
  })();

  return initPromise;
}

function getRealSampler(busName, soundId) {
  const entry = realSamplers.get(`${busName}:${soundId}`);
  return entry?.ready ? entry.sampler : null;
}

function getKeysInstrument(soundId) {
  const real = getRealSampler('keys', soundId);
  if (real) return real;

  if (soundId === 'rhodes' && rhodesSynth) return rhodesSynth;
  if (soundId === 'organ' && organSynth) return organSynth;
  if (soundId === 'pluck' && pluckSynth) return pluckSynth;
  if (soundId === 'pad' && synthPadSynth) return synthPadSynth;
  if (pianoReady && pianoSampler) return pianoSampler;
  return pianoFallback;
}

function getBassInstrument(soundId) {
  const real = getRealSampler('bass', soundId);
  if (real) return { inst: real, isSampler: true };

  if (soundId === 'electric' && electricBassSynth) return { inst: electricBassSynth, isSampler: false };
  if (soundId === 'sub' && subBassSynth) return { inst: subBassSynth, isSampler: false };
  return { inst: warmBassSynth, isSampler: false };
}

function getPadInstrument(soundId) {
  const real = getRealSampler('pad', soundId);
  if (real) return real;

  if (soundId === 'synth_pad' && synthPadSynth) return synthPadSynth;
  if (soundId === 'choir_pad' && choirPadSynth) return choirPadSynth;
  return stringsPadSynth;
}

function getLeadInstrument(soundId) {
  const real = getRealSampler('lead', soundId);
  if (real) return { inst: real, isMono: false };

  if (soundId === 'warm_voice' && warmVoiceLead) return { inst: warmVoiceLead, isMono: true };
  if (soundId === 'guitar_lead' && guitarLeadSynth) return { inst: guitarLeadSynth, isMono: true };
  if (soundId === 'bell_lead' && bellLeadSynth) return { inst: bellLeadSynth, isMono: false };
  if (soundId === 'flute_lead' && fluteLeadSynth) return { inst: fluteLeadSynth, isMono: false };
  if (soundId === 'synth_lead' && synthLeadSynth) return { inst: synthLeadSynth, isMono: false };
  if (soundId === 'pluck_lead' && pluckLeadSynth) return { inst: pluckLeadSynth, isMono: false };
  if (pianoReady && pianoSampler) return { inst: pianoSampler, isMono: false };
  return { inst: pianoLeadFallback, isMono: false };
}

export async function loadVocalTake(url) {
  await initAudio();
  clearVocalTake();
  if (!url) return false;

  const vocalComp = new Tone.Compressor({ threshold: -18, ratio: 3.2, attack: 0.01, release: 0.16 });
  const vocalEq = new Tone.EQ3({ low: -2.5, mid: 2.2, high: 2.4 }).connect(vocalBus);
  vocalComp.connect(vocalEq);

  return new Promise((resolve) => {
    try {
      vocalPlayer = new Tone.Player({
        url,
        onload: () => resolve(true),
        onerror: () => resolve(false)
      }).connect(vocalComp);
    } catch {
      resolve(false);
    }
  });
}

export function clearVocalTake() {
  if (vocalPlayer) {
    try {
      vocalPlayer.stop();
      vocalPlayer.dispose();
    } catch {
      // Ignore dispose errors
    }
    vocalPlayer = null;
  }
}

export function setVocalSpace(space = 'studio') {
  if (!vocalReverbSend) return;
  const wet = space === 'dry' ? 0.04 : space === 'hall' ? 0.45 : 0.22;
  vocalReverbSend.gain.rampTo(wet, 0.08);
}

export async function playCountIn(bpm = 110, onBeat = null) {
  await initAudio();
  const beatMs = (60 / Math.max(40, Math.min(220, bpm))) * 1000;
  for (let b = 1; b <= 4; b++) {
    if (onBeat) onBeat(b);
    metroSynth?.triggerAttackRelease(b === 1 ? 'C5' : 'G4', '32n', Tone.now() + 0.005, b === 1 ? 0.85 : 0.55);
    await new Promise((resolve) => setTimeout(resolve, beatMs));
  }
  if (onBeat) onBeat(0);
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
  if (vocalBus) vocalBus.gain.rampTo(resolveGain(tracks.vocal), 0.05);
  if (tracks.vocal?.pattern) setVocalSpace(tracks.vocal.pattern);
}

export function setTempo(bpm) {
  const safe = Math.max(40, Math.min(220, Number(bpm) || 110));
  Tone.getTransport().bpm.value = safe;
}

export async function previewChord(chord, timbreId = 'piano') {
  if (!chord || !chord.notes?.length) return;
  await initAudio();
  if (SOUNDFONT_MAP[timbreId]) {
    await loadSamplerOnBus('keys', timbreId);
  }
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

export async function previewLeadNote(noteName, leadSound = 'voice_oohs') {
  if (!noteName) return;
  await initAudio();
  if (SOUNDFONT_MAP[leadSound]) {
    await loadSamplerOnBus('lead', leadSound);
  }
  const { inst } = getLeadInstrument(leadSound);
  if (!inst) return;
  inst.triggerAttackRelease(noteName, '4n', Tone.now() + 0.005, 0.88);
}

export async function previewDrumHit(piece = 'kick') {
  await initAudio();
  triggerDrumPiece(piece, Tone.now() + 0.005, 0.85);
}

function triggerDrumPiece(piece, time, velocity) {
  const useReal = drumsReady && acousticDrumPlayers?.loaded;
  if (useReal && ['kick', 'snare', 'hat', 'tom1', 'tom2', 'tom3'].includes(piece)) {
    const playerKey = piece === 'hat' ? 'hihat' : piece;
    try {
      const player = acousticDrumPlayers.player(playerKey);
      player.volume.value = Tone.gainToDb(Math.max(0.15, velocity));
      player.start(time);
      return;
    } catch {
      // Fallback to synth below
    }
  }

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
  } else if (piece === 'tom1' && tomSynth) {
    tomSynth.triggerAttackRelease('D3', '8n', time, velocity);
  } else if (piece === 'tom2' && tomSynth) {
    tomSynth.triggerAttackRelease('A2', '8n', time, velocity);
  } else if (piece === 'tom3' && tomSynth) {
    tomSynth.triggerAttackRelease('F2', '8n', time, velocity);
  }
}

function triggerAcousticStrum(midiNotes, baseTime, direction = 'down') {
  if (!acousticStrings.length || !midiNotes.length) return;
  const ordered = direction === 'up' ? [...midiNotes].reverse() : midiNotes;
  const stepSec = direction === 'up' ? 0.017 : 0.022;
  ordered.forEach((m, idx) => {
    const str = acousticStrings[acousticStringIdx % acousticStrings.length];
    acousticStringIdx += 1;
    str.triggerAttack(midiToNoteName(m), baseTime + idx * stepSec);
  });
}

export function getDynamicBarProfile({
  sectionKind = 'verse',
  intensity = 'medium',
  slotIndex = 0,
  sectionLength = 4,
  autoDynamics = true,
  anySolo = false
}) {
  if (!autoDynamics || anySolo) {
    return {
      drumsMult: 1,
      padMult: 1,
      guitarMult: 1,
      bassMult: 1,
      keysMult: 1,
      cutoffBeats: null
    };
  }

  const isFirstHalf = slotIndex < Math.ceil(sectionLength / 2);
  const isLastBar = slotIndex >= sectionLength - 1;

  if (sectionKind === 'verse' || intensity === 'soft') {
    // Intimate opening bars: drop drums & pad completely so voice/piano/guitar breathe
    return {
      drumsMult: isFirstHalf ? 0 : 0.55,
      padMult: isFirstHalf ? 0 : 0.38,
      guitarMult: isFirstHalf ? 0.35 : 0.65,
      bassMult: isFirstHalf ? 0.68 : 0.85,
      keysMult: 0.92,
      cutoffBeats: null
    };
  }

  if (sectionKind === 'prechorus') {
    const progress = sectionLength > 1 ? slotIndex / (sectionLength - 1) : 1;
    const ramp = 0.72 + progress * 0.28;
    return {
      drumsMult: ramp,
      padMult: 0.65 + progress * 0.35,
      guitarMult: ramp,
      bassMult: 0.88 + progress * 0.12,
      keysMult: 0.95,
      // Dramatic beat-4 pause before chorus explosion
      cutoffBeats: isLastBar ? 3 : null
    };
  }

  if (sectionKind === 'bridge') {
    return {
      drumsMult: isFirstHalf ? 0 : 0.72,
      padMult: 0.82,
      guitarMult: isFirstHalf ? 0.55 : 0.82,
      bassMult: isFirstHalf ? 0.62 : 0.88,
      keysMult: 0.94,
      cutoffBeats: isLastBar ? 3.5 : null
    };
  }

  // Chorus / Outro / full
  return {
    drumsMult: 1,
    padMult: 1,
    guitarMult: 1,
    bassMult: 1,
    keysMult: 1,
    cutoffBeats: null
  };
}

function scheduleGuitarEvents(soundId, events, startTime, beatSec, velMult = 1) {
  if (!events.length || velMult <= 0.02) return;

  const realSampler = getRealSampler('guitar', soundId);
  if (realSampler) {
    events.forEach((ev) => {
      const baseT = humanizeTime(startTime + ev.beatOffset * beatSec, 0.006);
      const durSec = Math.max(0.1, ev.durationBeats * beatSec * (ev.palmMute ? 0.5 : 0.92));
      const ordered = ev.direction === 'up' ? [...ev.midiNotes].reverse() : ev.midiNotes;
      const strumGap = soundId === 'rock_overdrive' || soundId === 'rock_distortion' ? 0.009 : 0.017;
      ordered.forEach((m, idx) => {
        realSampler.triggerAttackRelease(
          midiToNoteName(m),
          durSec,
          baseT + idx * strumGap,
          humanizeVel(ev.velocity * velMult, 0.05)
        );
      });
    });
    return;
  }

  if (soundId === 'acoustic_guitar' || soundId === 'nylon_guitar') {
    events.forEach((ev) => {
      const t = humanizeTime(startTime + ev.beatOffset * beatSec, 0.006);
      triggerAcousticStrum(ev.midiNotes, t, ev.direction);
    });
    return;
  }

  const synth =
    soundId === 'rock_overdrive' || soundId === 'rock_distortion'
      ? rockOverdriveSynth
      : cleanElectricSynth;
  if (!synth) return;

  events.forEach((ev) => {
    const baseT = humanizeTime(startTime + ev.beatOffset * beatSec, 0.006);
    const durSec = Math.max(0.09, ev.durationBeats * beatSec * (ev.palmMute ? 0.55 : 0.9));
    const ordered = ev.direction === 'up' ? [...ev.midiNotes].reverse() : ev.midiNotes;
    const strumGap = soundId === 'rock_overdrive' || soundId === 'rock_distortion' ? 0.007 : 0.014;
    ordered.forEach((m, idx) => {
      synth.triggerAttackRelease(
        midiToNoteName(m),
        durSec,
        baseT + idx * strumGap,
        humanizeVel(ev.velocity * velMult, 0.05)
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

function schedulePadPattern(inst, chord, startTime, durationSec, pattern, intensity, beatSec, velMult = 1) {
  if (!inst || !chord?.midiNotes?.length || velMult <= 0.02) return;
  const baseVel = intensity === 'soft' ? 0.42 : intensity === 'full' ? 0.66 : 0.52;
  const vel = baseVel * velMult;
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
  autoDynamics = true,
  loop = true,
  metronome = false,
  onStep = null,
  onStop = null
}) {
  if (!items.length) return;
  await initAudio();

  const effectiveTracks = tracks || {
    lead: { enabled: false, solo: false, volume: 0.75, sound: 'voice_oohs' },
    guitar: { enabled: false, solo: false, volume: 0.65, sound: 'acoustic_guitar', pattern: 'off' },
    keys: { enabled: true, solo: false, volume: 0.85, sound: timbre, pattern: groove },
    bass: { enabled: true, solo: false, volume: 0.8, sound: 'electric', pattern: 'sustained' },
    pad: { enabled: false, solo: false, volume: 0.5, sound: 'strings', pattern: 'warm_swell' },
    drums: { enabled: false, solo: false, volume: 0.7, sound: 'kit', pattern: 'off' },
    vocal: { enabled: true, solo: false, volume: 0.9, sound: 'mic', pattern: 'studio' }
  };

  await ensureTrackSamplers(effectiveTracks);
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

  if (vocalPlayer?.loaded && effectiveTracks.vocal?.enabled) {
    transport.schedule((time) => {
      try {
        vocalPlayer?.start(time, 0);
      } catch {
        // Ignore player start errors
      }
    }, 0);
  }

  const anySolo = Object.values(effectiveTracks).some((t) => t?.solo);

  items.forEach((item) => {
    const chord = item.chord;
    const bars = chord.durationBars || 1;
    const durationSec = bars * barSec;
    const durationBeats = bars * 4;
    const chordSteps = Math.max(4, Math.round(bars * STEPS_PER_BAR));
    const startStep = item.chordStartStep ?? 0;
    const intensity = item.intensity || 'medium';
    const sectionKind = item.sectionKind || 'verse';
    const sectionLength = item.sectionLength || 4;
    const dyn = getDynamicBarProfile({
      sectionKind,
      intensity,
      slotIndex: item.slotIndex || 0,
      sectionLength,
      autoDynamics,
      anySolo
    });
    const activeBeats = dyn.cutoffBeats ? Math.min(durationBeats, dyn.cutoffBeats) : durationBeats;
    const activeDurSec = activeBeats * beatSec;
    const eventTime = cursorSec;

    transport.schedule((time) => {
      // 1. Guitar
      if (effectiveTracks.guitar?.enabled && effectiveTracks.guitar.pattern !== 'off' && dyn.guitarMult > 0.02) {
        const guitarEvents = buildGuitarEventsForChord(
          chord,
          effectiveTracks.guitar.pattern || 'strum_pop',
          durationBeats,
          intensity
        ).filter((ev) => ev.beatOffset < activeBeats - 0.05);
        scheduleGuitarEvents(effectiveTracks.guitar.sound, guitarEvents, time, beatSec, dyn.guitarMult);
      }

      // 2. Keys
      if (effectiveTracks.keys?.enabled && dyn.keysMult > 0.02) {
        const keysInst = getKeysInstrument(effectiveTracks.keys.sound || timbre);
        scheduleKeysPattern(
          keysInst,
          chord,
          time,
          activeDurSec,
          effectiveTracks.keys.pattern || groove,
          beatSec
        );
      }

      // 3. Bass
      if (effectiveTracks.bass?.enabled && dyn.bassMult > 0.02) {
        const { inst: bassInst, isSampler } = getBassInstrument(effectiveTracks.bass.sound);
        const bassEvents = buildBassEventsForChord(
          chord,
          effectiveTracks.bass.pattern || 'sustained',
          durationBeats,
          rootNote,
          scaleType
        ).filter((ev) => ev.beatOffset < activeBeats - 0.05);
        let lastBassT = -1;
        bassEvents.forEach((ev) => {
          const rawT = humanizeTime(time + ev.beatOffset * beatSec, 0.004);
          const safeT = isSampler ? rawT : Math.max(rawT, lastBassT + 0.005);
          lastBassT = safeT;
          const clippedDur = Math.min(ev.durationBeats, Math.max(0.15, activeBeats - ev.beatOffset));
          bassInst?.triggerAttackRelease(
            midiToNoteName(ev.midi),
            Math.max(0.12, clippedDur * beatSec),
            safeT,
            humanizeVel(ev.velocity * dyn.bassMult, 0.04)
          );
        });
      }

      // 4. Pad
      if (effectiveTracks.pad?.enabled && dyn.padMult > 0.02) {
        const padInst = getPadInstrument(effectiveTracks.pad.sound);
        schedulePadPattern(
          padInst,
          chord,
          time,
          activeDurSec,
          effectiveTracks.pad.pattern || 'warm_swell',
          intensity,
          beatSec,
          dyn.padMult
        );
      }

      // 5. Drums
      if (effectiveTracks.drums?.enabled && effectiveTracks.drums.pattern !== 'off' && dyn.drumsMult > 0.02) {
        const totalSixteenths = Math.round(activeBeats * 4);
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
              triggerDrumPiece(ev.piece, hitT, humanizeVel(ev.velocity * dyn.drumsMult, 0.05));
            }
          });
        }
      }

      // 6. Lead Melody
      if (effectiveTracks.lead?.enabled && Array.isArray(item.sectionMelody)) {
        const { inst: leadInst, isMono } = getLeadInstrument(effectiveTracks.lead.sound);
        const sliceNotes = item.sectionMelody
          .filter((note) => note.step >= startStep && note.step < startStep + chordSteps)
          .sort((a, b) => a.step - b.step);

        let lastLeadT = -1;
        sliceNotes.forEach((note) => {
          const localStep = note.step - startStep;
          const midi = resolveMelodyNoteMidi(note, rootNote, scaleType);
          const rawT = humanizeTime(time + localStep * eighthSec, 0.006);
          const safeT = isMono ? Math.max(rawT, lastLeadT + 0.008) : rawT;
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
    }, totalDurationSec + 0.08);
  }

  transport.start('+0.04');
}

export async function recordFullAudioMix(playbackOptions) {
  await initAudio();
  if (!masterRecorder) throw new Error('Recorder unavailable');

  await masterRecorder.start();

  return new Promise((resolve) => {
    startPlayback({
      ...playbackOptions,
      loop: false,
      onStop: async () => {
        if (playbackOptions.onStop) playbackOptions.onStop();
        setTimeout(async () => {
          const recording = await masterRecorder.stop();
          resolve(recording);
        }, 350);
      }
    });
  });
}

export function stopPlayback() {
  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel(0);
  transport.loop = false;

  try {
    vocalPlayer?.stop();
  } catch {
    // Ignore stop errors
  }

  for (const entry of realSamplers.values()) {
    try {
      entry.sampler?.releaseAll?.();
    } catch {
      // Ignore release errors
    }
  }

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
      // Ignore release errors
    }
  });
}

export function playChord(notes) {
  return previewChord({ notes, bassNote: notes?.[0]?.replace(/\d+/, '2') }, 'piano');
}
