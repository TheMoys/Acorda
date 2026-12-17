// @ts-check

export const CHROMATIC_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const CHROMATIC_FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
export const CHROMATIC_SCALE = CHROMATIC_SHARP;

export const SCALE_FORMULAS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10]
};

export const COMPLEXITY_OPTIONS = [
  { id: "triad", label: "Tríada", humanLabel: "Puro", hint: "Acorde limpio y directo" },
  { id: "seventh", label: "7ma", humanLabel: "Suave", hint: "Con calidez y nostalgia" },
  { id: "sus2", label: "Sus2", humanLabel: "Abierto", hint: "Espacioso y moderno" },
  { id: "sus4", label: "Sus4", humanLabel: "Suspenso", hint: "Deja el aire en tensión" },
  { id: "add9", label: "Add9", humanLabel: "Brillante", hint: "Toque luminoso y emotivo" }
];

export const emotionPacks = {
  melancholy: {
    id: "melancholy",
    name: "Melancolía",
    tagline: "Menor con dominante armónica íntima",
    humanTagline: "Íntima, nostálgica y con el corazón en la mano",
    type: "minor",
    defaultBpm: 84,
    defaultTimbre: "piano",
    defaultGroove: "arpeggio",
    accent: "#F59E0B",
    accentSoft: "rgba(245, 158, 11, 0.14)",
    accentBorder: "rgba(245, 158, 11, 0.45)",
    accentInk: "#0E0E11"
  },
  epic: {
    id: "epic",
    name: "Épico",
    tagline: "Progresiones amplias de cine y estadio",
    humanTagline: "Grande, cinematográfica y llena de fuerza",
    type: "minor",
    defaultBpm: 122,
    defaultTimbre: "pad",
    defaultGroove: "block",
    accent: "#EF4444",
    accentSoft: "rgba(239, 68, 68, 0.14)",
    accentBorder: "rgba(239, 68, 68, 0.45)",
    accentInk: "#FFFFFF"
  },
  joyful: {
    id: "joyful",
    name: "Alegría Pop",
    tagline: "Brillante, directo y pegadizo",
    humanTagline: "Luminosa, optimista y pegadiza",
    type: "major",
    defaultBpm: 116,
    defaultTimbre: "piano",
    defaultGroove: "pop",
    accent: "#FB7185",
    accentSoft: "rgba(251, 113, 133, 0.14)",
    accentBorder: "rgba(251, 113, 133, 0.45)",
    accentInk: "#0E0E11"
  },
  dreamy: {
    id: "dreamy",
    name: "Fantasía Ghibli",
    tagline: "Lidio luminoso con II mayor flotante",
    humanTagline: "Mágica, soñadora y flotante",
    type: "lydian",
    defaultBpm: 92,
    defaultTimbre: "rhodes",
    defaultGroove: "arpeggio",
    accent: "#34D399",
    accentSoft: "rgba(52, 211, 153, 0.14)",
    accentBorder: "rgba(52, 211, 153, 0.45)",
    accentInk: "#0E0E11"
  },
  nostalgic: {
    id: "nostalgic",
    name: "Noche de Lluvia",
    tagline: "Dórico agridulce con IV mayor cálido",
    humanTagline: "Relajada, agridulce y cálida",
    type: "dorian",
    defaultBpm: 78,
    defaultTimbre: "rhodes",
    defaultGroove: "lofi",
    accent: "#38BDF8",
    accentSoft: "rgba(56, 189, 248, 0.14)",
    accentBorder: "rgba(56, 189, 248, 0.45)",
    accentInk: "#0E0E11"
  },
  dark: {
    id: "dark",
    name: "Tensión Cinematográfica",
    tagline: "Frigio oscuro con ♭II amenazante",
    humanTagline: "Oscura, misteriosa y de película",
    type: "phrygian",
    defaultBpm: 96,
    defaultTimbre: "pad",
    defaultGroove: "ballad",
    accent: "#A855F7",
    accentSoft: "rgba(168, 85, 247, 0.14)",
    accentBorder: "rgba(168, 85, 247, 0.45)",
    accentInk: "#FFFFFF"
  }
};

const FLAT_ROOTS = new Set(["F", "D#", "G#", "A#", "Db", "Eb", "Gb", "Ab", "Bb"]);

export function shouldPreferFlats(rootNote, scaleType) {
  if (scaleType === "phrygian") return true;
  if (FLAT_ROOTS.has(rootNote)) return true;
  return false;
}

export function getNoteIndex(noteName) {
  const clean = noteName.replace("♯", "#").replace("♭", "b");
  let idx = CHROMATIC_SHARP.indexOf(clean);
  if (idx === -1) idx = CHROMATIC_FLAT.indexOf(clean);
  return idx === -1 ? 0 : idx;
}

export function formatNoteDisplay(noteName) {
  return noteName.replace(/#/g, "♯").replace(/b/g, "♭");
}

export function pitchClassToName(pc, preferFlats = false) {
  const norm = ((pc % 12) + 12) % 12;
  return preferFlats ? CHROMATIC_FLAT[norm] : CHROMATIC_SHARP[norm];
}

export function midiToNoteName(midi) {
  const norm = Math.round(midi);
  const pc = ((norm % 12) + 12) % 12;
  const octave = Math.floor(norm / 12) - 1;
  return `${CHROMATIC_SHARP[pc]}${octave}`;
}

export function noteNameToMidi(noteName) {
  const match = /^([A-G](?:#|b)?)(-?\d+)$/.exec(noteName.trim());
  if (!match) return 60;
  const pc = getNoteIndex(match[1]);
  const octave = Number.parseInt(match[2], 10);
  return (octave + 1) * 12 + pc;
}

export function getScalePitchClasses(rootNote, scaleType) {
  const rootPc = getNoteIndex(rootNote);
  const formula = SCALE_FORMULAS[scaleType] || SCALE_FORMULAS.major;
  return formula.map((interval) => (rootPc + interval) % 12);
}

const INTERVAL_MAP = {
  major: {
    triad: [0, 4, 7],
    seventh: (isDom) => [0, 4, 7, isDom ? 10 : 11],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    add9: [0, 4, 7, 14]
  },
  minor: {
    triad: [0, 3, 7],
    seventh: () => [0, 3, 7, 10],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    add9: [0, 3, 7, 14]
  },
  dim: {
    triad: [0, 3, 6],
    seventh: () => [0, 3, 6, 10],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    add9: [0, 3, 6, 14]
  },
  aug: {
    triad: [0, 4, 8],
    seventh: () => [0, 4, 8, 10],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    add9: [0, 4, 8, 14]
  }
};

function getIntervals(quality, complexity, isDominant7) {
  const table = INTERVAL_MAP[quality] || INTERVAL_MAP.major;
  if (complexity === "seventh") {
    return table.seventh(isDominant7);
  }
  return table[complexity] || table.triad;
}

function rotateInversion(sortedMidi, inversionCount) {
  const notes = [...sortedMidi];
  for (let i = 0; i < inversionCount; i++) {
    const lowest = notes.shift();
    if (lowest !== undefined) {
      let raised = lowest + 12;
      const top = notes[notes.length - 1];
      while (top !== undefined && raised <= top) {
        raised += 12;
      }
      notes.push(raised);
    }
  }
  return notes;
}

function fitToRange(midiNotes, minMidi = 48, maxMidi = 83) {
  let notes = [...midiNotes];
  while (notes[0] < minMidi && notes[notes.length - 1] + 12 <= maxMidi) {
    notes = notes.map((n) => n + 12);
  }
  while (notes[notes.length - 1] > maxMidi && notes[0] - 12 >= minMidi) {
    notes = notes.map((n) => n - 12);
  }
  return notes;
}

function avgMidi(notes) {
  if (!notes.length) return 60;
  return notes.reduce((acc, n) => acc + n, 0) / notes.length;
}

function voicingDistance(candidate, reference) {
  if (!reference || !reference.length) return 0;
  let total = 0;
  for (const note of candidate) {
    let best = Infinity;
    for (const ref of reference) {
      const diff = Math.abs(note - ref);
      if (diff < best) best = diff;
    }
    total += best;
  }
  const centerPenalty = Math.abs(avgMidi(candidate) - 63) * 0.35;
  return total / candidate.length + centerPenalty;
}

function applyVoiceLeading(rawMidi, prevMidiNotes, explicitInversion, octaveShift) {
  const shifted = rawMidi.map((n) => n + octaveShift * 12);

  if (explicitInversion > 0 || !prevMidiNotes || prevMidiNotes.length === 0) {
    const rotated = rotateInversion(shifted, explicitInversion % shifted.length);
    return fitToRange(rotated, 48, 83);
  }

  const candidates = [];
  for (let inv = 0; inv < shifted.length; inv++) {
    const rotated = rotateInversion(shifted, inv);
    for (const octOffset of [-12, 0, 12]) {
      const candidate = rotated.map((n) => n + octOffset);
      if (candidate[0] >= 50 && candidate[candidate.length - 1] <= 79) {
        candidates.push(candidate);
      }
    }
  }

  if (candidates.length === 0) {
    return fitToRange(shifted, 48, 83);
  }

  let best = candidates[0];
  let bestScore = voicingDistance(best, prevMidiNotes);
  for (let i = 1; i < candidates.length; i++) {
    const score = voicingDistance(candidates[i], prevMidiNotes);
    if (score < bestScore) {
      bestScore = score;
      best = candidates[i];
    }
  }
  return best;
}

export function formatChordName({
  rootPc,
  quality,
  complexity,
  isDominant7 = false,
  slashBassPc = null,
  preferFlats = false
}) {
  const rootDisplay = formatNoteDisplay(pitchClassToName(rootPc, preferFlats));
  let suffix = "";

  if (complexity === "sus2") {
    suffix = "sus2";
  } else if (complexity === "sus4") {
    suffix = "sus4";
  } else if (complexity === "add9") {
    suffix = quality === "minor" ? "m(add9)" : quality === "dim" ? "°(add9)" : "add9";
  } else if (complexity === "seventh") {
    if (quality === "major") suffix = isDominant7 ? "7" : "maj7";
    else if (quality === "minor") suffix = "m7";
    else if (quality === "dim") suffix = "ø7";
    else if (quality === "aug") suffix = "+7";
  } else {
    if (quality === "minor") suffix = "m";
    else if (quality === "dim") suffix = "°";
    else if (quality === "aug") suffix = "+";
  }

  let name = `${rootDisplay}${suffix}`;
  if (slashBassPc !== null && slashBassPc !== undefined) {
    const normBass = ((slashBassPc % 12) + 12) % 12;
    if (normBass !== ((rootPc % 12) + 12) % 12) {
      const bassDisplay = formatNoteDisplay(pitchClassToName(normBass, preferFlats));
      name = `${name}/${bassDisplay}`;
    }
  }
  return name;
}

let uidCounter = 1;
export function createChordId() {
  uidCounter += 1;
  return `ch_${Date.now().toString(36)}_${uidCounter}`;
}

export function buildChordObject({
  rootPc,
  rootOffset = 0,
  quality = "major",
  complexity = "triad",
  isDominant7 = false,
  inversion = 0,
  slashBassPc = null,
  slashOffset = null,
  octaveShift = 0,
  prevMidiNotes = null,
  preferFlats = false,
  numeral = "I",
  functionName = "Tónica",
  humanFunction = "Base / Casa",
  label = "Empezar en casa",
  role = "tonic",
  isTwist = false,
  degree = 1,
  durationBars = 1,
  id = null
}) {
  const normRootPc = ((rootPc % 12) + 12) % 12;
  const intervals = getIntervals(quality, complexity, isDominant7);
  // Base octave C3 = 48 .. B3 = 59
  const baseMidi = 48 + normRootPc;
  const rawMidi = intervals.map((interval) => baseMidi + interval);
  const midiNotes = applyVoiceLeading(rawMidi, prevMidiNotes, inversion, octaveShift);
  const notes = midiNotes.map(midiToNoteName);

  const effectiveBassPc =
    slashBassPc !== null && slashBassPc !== undefined
      ? ((slashBassPc % 12) + 12) % 12
      : normRootPc;
  // Bass always in C2..B2 (36..47)
  const bassMidi = 36 + effectiveBassPc;
  const bassNote = midiToNoteName(bassMidi);

  const chordName = formatChordName({
    rootPc: normRootPc,
    quality,
    complexity,
    isDominant7,
    slashBassPc: slashBassPc !== null && slashBassPc !== undefined ? effectiveBassPc : null,
    preferFlats
  });

  return {
    id: id || createChordId(),
    chordName,
    numeral,
    functionName,
    humanFunction,
    label,
    role,
    isTwist,
    degree,
    quality,
    complexity,
    isDominant7,
    inversion,
    octaveShift,
    durationBars,
    rootPc: normRootPc,
    rootOffset: ((rootOffset % 12) + 12) % 12,
    slashBassPc: slashBassPc !== null && slashBassPc !== undefined ? effectiveBassPc : null,
    slashOffset:
      slashOffset !== null && slashOffset !== undefined
        ? ((slashOffset % 12) + 12) % 12
        : null,
    preferFlats,
    midiNotes,
    notes,
    bassMidi,
    bassNote
  };
}

// Catalog of degrees per emotion pack with accurate qualities, numerals & human-friendly feelings
const PACK_VOCABULARY = {
  joyful: {
    I: { offset: 0, quality: "major", isDom7: false, numeral: "I", fn: "Tónica", humanFn: "Base / Casa", role: "tonic" },
    ii: { offset: 2, quality: "minor", isDom7: false, numeral: "ii", fn: "Supertónica", humanFn: "Paso suave", role: "subdominant" },
    iii: { offset: 4, quality: "minor", isDom7: false, numeral: "iii", fn: "Mediante", humanFn: "Dulce y ligero", role: "tonic" },
    IV: { offset: 5, quality: "major", isDom7: false, numeral: "IV", fn: "Subdominante", humanFn: "Abierto", role: "subdominant" },
    V: { offset: 7, quality: "major", isDom7: true, numeral: "V", fn: "Dominante", humanFn: "Pide volver", role: "dominant" },
    vi: { offset: 9, quality: "minor", isDom7: false, numeral: "vi", fn: "Relativo Menor", humanFn: "Nostálgico", role: "tonic" },
    iv_borrow: { offset: 5, quality: "minor", isDom7: false, numeral: "iv", fn: "Préstamo Menor", humanFn: "Giro nostálgico", role: "twist", twist: true },
    bVI_borrow: { offset: 8, quality: "major", isDom7: false, numeral: "♭VI", fn: "Épico Prestado", humanFn: "Giro épico", role: "twist", twist: true },
    V_of_vi: { offset: 4, quality: "major", isDom7: true, numeral: "V/vi", fn: "Dominante Sec.", humanFn: "Empuje emotivo", role: "twist", twist: true }
  },
  melancholy: {
    i: { offset: 0, quality: "minor", isDom7: false, numeral: "i", fn: "Tónica", humanFn: "Base / Casa", role: "tonic" },
    iio: { offset: 2, quality: "dim", isDom7: false, numeral: "ii°", fn: "Semidisminuido", humanFn: "Agridulce", role: "subdominant" },
    III: { offset: 3, quality: "major", isDom7: false, numeral: "♭III", fn: "Relativo Mayor", humanFn: "Rayo de luz", role: "tonic" },
    iv: { offset: 5, quality: "minor", isDom7: false, numeral: "iv", fn: "Subdominante", humanFn: "Más profundo", role: "subdominant" },
    V: { offset: 7, quality: "major", isDom7: true, numeral: "V", fn: "Dominante Armónica", humanFn: "Pide volver", role: "dominant" },
    VI: { offset: 8, quality: "major", isDom7: false, numeral: "♭VI", fn: "Respiro Cálido", humanFn: "Cálido", role: "subdominant" },
    VII: { offset: 10, quality: "major", isDom7: false, numeral: "♭VII", fn: "Subtónica", humanFn: "Con impulso", role: "dominant" },
    IV_dorian: { offset: 5, quality: "major", isDom7: false, numeral: "IV", fn: "Brillo Dórico", humanFn: "Esperanza", role: "twist", twist: true },
    bII_neap: { offset: 1, quality: "major", isDom7: false, numeral: "♭II", fn: "Napolitano", humanFn: "Giro dramático", role: "twist", twist: true }
  },
  epic: {
    i: { offset: 0, quality: "minor", isDom7: false, numeral: "i", fn: "Tónica", humanFn: "Base / Casa", role: "tonic" },
    III: { offset: 3, quality: "major", isDom7: false, numeral: "♭III", fn: "Horizonte", humanFn: "Luminoso", role: "tonic" },
    iv: { offset: 5, quality: "minor", isDom7: false, numeral: "iv", fn: "Profundidad", humanFn: "Peso grave", role: "subdominant" },
    v: { offset: 7, quality: "minor", isDom7: false, numeral: "v", fn: "Tensión Modal", humanFn: "Sombrío", role: "dominant" },
    V: { offset: 7, quality: "major", isDom7: true, numeral: "V", fn: "Clímax", humanFn: "Clímax", role: "dominant" },
    VI: { offset: 8, quality: "major", isDom7: false, numeral: "♭VI", fn: "Elevación Épica", humanFn: "Épico", role: "subdominant" },
    VII: { offset: 10, quality: "major", isDom7: false, numeral: "♭VII", fn: "Impulso Final", humanFn: "Con fuerza", role: "dominant" },
    IV_heroic: { offset: 5, quality: "major", isDom7: false, numeral: "IV", fn: "Acorde Heroico", humanFn: "Heroico", role: "twist", twist: true },
    I_picardy: { offset: 0, quality: "major", isDom7: false, numeral: "I", fn: "Tercera Picarda", humanFn: "Final triunfal", role: "twist", twist: true }
  },
  dreamy: {
    I: { offset: 0, quality: "major", isDom7: false, numeral: "I", fn: "Tónica", humanFn: "Base / Casa", role: "tonic" },
    II: { offset: 2, quality: "major", isDom7: false, numeral: "II", fn: "Brillo Lidio", humanFn: "Flotante", role: "subdominant" },
    iii: { offset: 4, quality: "minor", isDom7: false, numeral: "iii", fn: "Brisa Suave", humanFn: "Suave", role: "tonic" },
    sivo: { offset: 6, quality: "dim", isDom7: false, numeral: "♯iv°", fn: "Tensión Etérea", humanFn: "Misterioso", role: "dominant" },
    V: { offset: 7, quality: "major", isDom7: true, numeral: "V", fn: "Suspensión", humanFn: "En el aire", role: "dominant" },
    vi: { offset: 9, quality: "minor", isDom7: false, numeral: "vi", fn: "Nostalgia", humanFn: "Emotivo", role: "tonic" },
    iv_dream: { offset: 5, quality: "minor", isDom7: false, numeral: "iv", fn: "Sombra Dulce", humanFn: "Sombra dulce", role: "twist", twist: true },
    bVII_float: { offset: 10, quality: "major", isDom7: false, numeral: "♭VII", fn: "Vuelo Abierto", humanFn: "Cielo abierto", role: "twist", twist: true }
  },
  nostalgic: {
    i: { offset: 0, quality: "minor", isDom7: false, numeral: "i", fn: "Tónica", humanFn: "Base / Casa", role: "tonic" },
    ii: { offset: 2, quality: "minor", isDom7: false, numeral: "ii", fn: "Lluvia Suave", humanFn: "Tranquilo", role: "subdominant" },
    III: { offset: 3, quality: "major", isDom7: false, numeral: "♭III", fn: "Reflejo", humanFn: "Claro", role: "tonic" },
    IV: { offset: 5, quality: "major", isDom7: false, numeral: "IV", fn: "Calidez Dórica", humanFn: "Tibio y cálido", role: "subdominant" },
    v: { offset: 7, quality: "minor", isDom7: false, numeral: "v", fn: "Penumbra", humanFn: "Suave y oscuro", role: "dominant" },
    VII: { offset: 10, quality: "major", isDom7: false, numeral: "♭VII", fn: "Paso Urbano", humanFn: "Fluido", role: "dominant" },
    V_turn: { offset: 7, quality: "major", isDom7: true, numeral: "V7", fn: "Giro Jazz", humanFn: "Toque jazz", role: "twist", twist: true },
    bVI_cinematic: { offset: 8, quality: "major", isDom7: false, numeral: "♭VI", fn: "Suspiro", humanFn: "Suspiro", role: "twist", twist: true }
  },
  dark: {
    i: { offset: 0, quality: "minor", isDom7: false, numeral: "i", fn: "Tónica", humanFn: "Base / Casa", role: "tonic" },
    bII: { offset: 1, quality: "major", isDom7: false, numeral: "♭II", fn: "Tensión Frigia", humanFn: "Suspenso", role: "dominant" },
    III: { offset: 3, quality: "major", isDom7: false, numeral: "♭III", fn: "Respiro Breve", humanFn: "Respiro breve", role: "tonic" },
    iv: { offset: 5, quality: "minor", isDom7: false, numeral: "iv", fn: "Gravedad", humanFn: "Profundo", role: "subdominant" },
    bVI: { offset: 8, quality: "major", isDom7: false, numeral: "♭VI", fn: "Sombra Amplia", humanFn: "Sombra amplia", role: "subdominant" },
    bvii: { offset: 10, quality: "minor", isDom7: false, numeral: "♭vii", fn: "Arrastre Oscuro", humanFn: "Oscuro", role: "dominant" },
    V_dom: { offset: 7, quality: "major", isDom7: true, numeral: "V", fn: "Tensión Clásica", humanFn: "Pide resolver", role: "twist", twist: true },
    io_dim: { offset: 11, quality: "dim", isDom7: false, numeral: "vii°", fn: "Disonancia", humanFn: "Choque tenso", role: "twist", twist: true }
  }
};

function pickTransitions(emotionId, prevDegree, positionIndex, totalSlots) {
  const isStart = positionIndex === 0;
  const isEnd = positionIndex >= totalSlots - 1;

  if (emotionId === "joyful") {
    if (isStart) return [
      ["I", "Empezar en casa"],
      ["vi", "Empezar emotivo"],
      ["IV", "Empezar abierto"],
      ["ii", "Entrada suave"]
    ];
    if (isEnd) return [
      ["V", "Pedir volver al inicio"],
      ["IV", "Cierre suave"],
      ["ii", "Preparar la vuelta"],
      ["vi", "Final con nostalgia"]
    ];
    if (prevDegree === "I") return [
      ["V", "Subir la energía"],
      ["vi", "Toque nostálgico"],
      ["IV", "Abrir el sonido"],
      ["iii", "Paso ligero"]
    ];
    if (prevDegree === "vi") return [
      ["IV", "Levantar el ánimo"],
      ["ii", "Transición dulce"],
      ["V", "Dar impulso"],
      ["I", "Volver a casa"]
    ];
    if (prevDegree === "IV") return [
      ["V", "Preparar el subidón"],
      ["I", "Descansar en casa"],
      ["ii", "Mantener calma"],
      ["vi", "Lado emotivo"]
    ];
    return [
      ["I", "Volver a casa"],
      ["IV", "Abrir espacio"],
      ["vi", "Color emotivo"],
      ["V", "Empujar adelante"]
    ];
  }

  if (emotionId === "melancholy") {
    if (isStart) return [
      ["i", "Empezar en casa"],
      ["VI", "Empezar cálido"],
      ["iv", "Arranque profundo"],
      ["III", "Luz suave"]
    ];
    if (isEnd) return [
      ["V", "Pide volver al inicio"],
      ["VII", "Impulso para repetir"],
      ["iv", "Dejar aire triste"],
      ["i", "Descansar en casa"]
    ];
    if (prevDegree === "i") return [
      ["VI", "Respiro cálido"],
      ["iv", "Hacerlo más íntimo"],
      ["VII", "Caminar adelante"],
      ["V", "Crear expectativa"]
    ];
    if (prevDegree === "VI") return [
      ["III", "Ir hacia la luz"],
      ["VII", "Subir intensidad"],
      ["iv", "Bajar con peso"],
      ["V", "Preparar la vuelta"]
    ];
    if (prevDegree === "iv") return [
      ["V", "Pide volver a casa"],
      ["i", "Volver al centro"],
      ["VI", "Abrir el paisaje"],
      ["iio", "Matiz agridulce"]
    ];
    return [
      ["i", "Volver a casa"],
      ["VI", "Suavizar el paso"],
      ["iv", "Ir más hondo"],
      ["V", "Mantener suspenso"]
    ];
  }

  if (emotionId === "epic") {
    if (isStart) return [
      ["i", "Base de película"],
      ["VI", "Inicio grandioso"],
      ["iv", "Pulso grave"],
      ["III", "Apertura amplia"]
    ];
    if (isEnd) return [
      ["VII", "Impulso de estadio"],
      ["V", "Clímax dramático"],
      ["VI", "Suspensión heroica"],
      ["v", "Cierre sombrío"]
    ];
    if (prevDegree === "i") return [
      ["VI", "Elevar la escena"],
      ["VII", "Avance con fuerza"],
      ["III", "Abrir el horizonte"],
      ["iv", "Peso dramático"]
    ];
    if (prevDegree === "VI") return [
      ["III", "Expandir con fuerza"],
      ["VII", "Subir intensidad"],
      ["iv", "Giro oscuro"],
      ["V", "Romper en clímax"]
    ];
    return [
      ["i", "Impacto en casa"],
      ["VI", "Mantener grandeza"],
      ["VII", "Empujar el pulso"],
      ["III", "Aire luminoso"]
    ];
  }

  if (emotionId === "dreamy") {
    if (isStart) return [
      ["I", "Empezar soñador"],
      ["II", "Flotar desde el inicio"],
      ["vi", "Inicio contemplativo"],
      ["iii", "Brisa ligera"]
    ];
    if (isEnd) return [
      ["V", "Dejar en el aire"],
      ["II", "Toque mágico de vuelta"],
      ["iii", "Desvanecer suave"],
      ["sivo", "Brillo misterioso"]
    ];
    if (prevDegree === "I") return [
      ["II", "Despegar suave"],
      ["iii", "Flujo tranquilo"],
      ["vi", "Matiz emotivo"],
      ["V", "Suspender el tiempo"]
    ];
    if (prevDegree === "II") return [
      ["iii", "Seguir flotando"],
      ["V", "Brillo suspendido"],
      ["I", "Aterrizar suave"],
      ["vi", "Girar a nostalgia"]
    ];
    return [
      ["I", "Volver a la calma"],
      ["II", "Color fantástico"],
      ["vi", "Tinte íntimo"],
      ["V", "Abrir horizonte"]
    ];
  }

  if (emotionId === "nostalgic") {
    if (isStart) return [
      ["i", "Lluvia en la ventana"],
      ["IV", "Rayo tibio"],
      ["ii", "Paseo tranquilo"],
      ["VII", "Entrada urbana"]
    ];
    if (isEnd) return [
      ["VII", "Vuelta relajada"],
      ["v", "Final en penumbra"],
      ["IV", "Dejar tibieza"],
      ["ii", "Preparar retorno"]
    ];
    if (prevDegree === "i") return [
      ["IV", "Destello cálido"],
      ["VII", "Movimiento relajado"],
      ["ii", "Sabor suave"],
      ["III", "Claridad breve"]
    ];
    if (prevDegree === "IV") return [
      ["VII", "Deslizar suave"],
      ["i", "Volver a la lluvia"],
      ["ii", "Mantener calma"],
      ["v", "Bajar la luz"]
    ];
    return [
      ["i", "Regresar al centro"],
      ["IV", "Abrir con calidez"],
      ["VII", "Paso fluido"],
      ["III", "Respiro suave"]
    ];
  }

  // dark (phrygian)
  if (isStart) return [
    ["i", "Pulso oscuro"],
    ["bII", "Entrada de suspenso"],
    ["bVI", "Sombra amplia"],
    ["iv", "Misterio contenido"]
  ];
  if (isEnd) return [
    ["bII", "Cierre con suspenso"],
    ["bvii", "Arrastre al inicio"],
    ["bVI", "Corte dramático"],
    ["iv", "Presión grave"]
  ];
  if (prevDegree === "i") return [
    ["bII", "Subir la intriga"],
    ["bVI", "Expandir la sombra"],
    ["bvii", "Movimiento oscuro"],
    ["iv", "Ir más profundo"]
  ];
  return [
    ["i", "Caer en la base"],
    ["bII", "Aumentar suspenso"],
    ["bVI", "Respiro sombrío"],
    ["III", "Destello frío"]
  ];
}

function getPackTwists(emotionId) {
  switch (emotionId) {
    case "joyful":
      return [
        ["iv_borrow", "Giro nostálgico inesperado"],
        ["bVI_borrow", "Giro épico sorpresa"]
      ];
    case "melancholy":
      return [
        ["IV_dorian", "Rayo de esperanza"],
        ["bII_neap", "Giro dramático"]
      ];
    case "epic":
      return [
        ["IV_heroic", "Ascenso heroico"],
        ["I_picardy", "Final luminoso"]
      ];
    case "dreamy":
      return [
        ["iv_dream", "Nostalgia súbita"],
        ["bVII_float", "Horizonte abierto"]
      ];
    case "nostalgic":
      return [
        ["V_turn", "Toque clásico de vuelta"],
        ["bVI_cinematic", "Suspiro de película"]
      ];
    case "dark":
    default:
      return [
        ["V_dom", "Pide resolver con fuerza"],
        ["io_dim", "Choque de suspenso"]
      ];
  }
}

export function buildChordFromVocabKey(
  emotionId,
  rootNote,
  degKey,
  { complexity = "triad", slashOffset = null, prevMidiNotes = null, durationBars = 1, label = null } = {}
) {
  const pack = emotionPacks[emotionId] || emotionPacks.melancholy;
  const vocab = PACK_VOCABULARY[pack.id] || PACK_VOCABULARY.melancholy;
  const def = vocab[degKey] || Object.values(vocab)[0];
  const rootPc = getNoteIndex(rootNote);
  const preferFlats = shouldPreferFlats(rootNote, pack.type);
  const chordRootPc = (rootPc + def.offset) % 12;
  const resolvedSlashPc =
    slashOffset !== null && slashOffset !== undefined
      ? (rootPc + slashOffset + 12) % 12
      : null;

  return buildChordObject({
    rootPc: chordRootPc,
    rootOffset: def.offset,
    quality: def.quality,
    complexity,
    isDominant7: Boolean(def.isDom7),
    slashBassPc: resolvedSlashPc,
    slashOffset: slashOffset !== null && slashOffset !== undefined ? ((slashOffset % 12) + 12) % 12 : null,
    prevMidiNotes,
    preferFlats,
    numeral: def.numeral,
    functionName: def.fn,
    humanFunction: def.humanFn,
    label: label || def.humanFn,
    role: def.role,
    isTwist: Boolean(def.twist),
    degree: degKey,
    durationBars
  });
}

export function getContextualOptions({
  emotionId = "melancholy",
  rootNote = "C",
  progression = [],
  targetIndex = null,
  complexity = "triad"
}) {
  const pack = emotionPacks[emotionId] || emotionPacks.melancholy;
  const vocab = PACK_VOCABULARY[pack.id] || PACK_VOCABULARY.melancholy;
  const rootPc = getNoteIndex(rootNote);
  const preferFlats = shouldPreferFlats(rootNote, pack.type);

  const effectiveIndex =
    targetIndex !== null && targetIndex !== undefined ? targetIndex : progression.length;
  const prevChord = effectiveIndex > 0 ? progression[effectiveIndex - 1] : null;
  const prevMidiNotes = prevChord ? prevChord.midiNotes : null;
  const totalSlots = Math.max(4, progression.length || 4);

  const mainSpecs = pickTransitions(pack.id, prevChord?.degree, effectiveIndex, totalSlots);
  const twistSpecs = getPackTwists(pack.id);

  const buildFromKey = ([degKey, intentLabel]) => {
    const def = vocab[degKey] || Object.values(vocab)[0];
    return buildChordObject({
      rootPc: (rootPc + def.offset) % 12,
      rootOffset: def.offset,
      quality: def.quality,
      complexity,
      isDominant7: Boolean(def.isDom7),
      prevMidiNotes,
      preferFlats,
      numeral: def.numeral,
      functionName: def.fn,
      humanFunction: def.humanFn,
      label: intentLabel,
      role: def.role,
      isTwist: Boolean(def.twist),
      degree: degKey
    });
  };

  return {
    main: mainSpecs.map(buildFromKey),
    twists: twistSpecs.map(buildFromKey)
  };
}

// Backward-compatible signature
export function getDynamicOptions(emotionId, currentProgressionLength, rootNote, complexity = "triad") {
  return getContextualOptions({
    emotionId,
    rootNote,
    progression: Array(currentProgressionLength).fill(null),
    targetIndex: currentProgressionLength,
    complexity
  }).main;
}

export function transposeChord(chord, newRootNote, emotionId, prevMidiNotes = null) {
  const pack = emotionPacks[emotionId] || emotionPacks.melancholy;
  const newRootPc = getNoteIndex(newRootNote);
  const preferFlats = shouldPreferFlats(newRootNote, pack.type);
  const targetRootPc = (newRootPc + (chord.rootOffset ?? 0)) % 12;
  const targetSlashPc =
    chord.slashOffset !== null && chord.slashOffset !== undefined
      ? (newRootPc + chord.slashOffset) % 12
      : chord.slashBassPc !== null && chord.slashBassPc !== undefined
        ? (newRootPc + ((chord.slashBassPc - chord.rootPc + (chord.rootOffset ?? 0) + 24) % 12)) % 12
        : null;

  return buildChordObject({
    id: chord.id,
    rootPc: targetRootPc,
    rootOffset: chord.rootOffset ?? 0,
    quality: chord.quality,
    complexity: chord.complexity,
    isDominant7: chord.isDominant7,
    inversion: chord.inversion || 0,
    slashBassPc: targetSlashPc,
    slashOffset:
      targetSlashPc !== null ? ((targetSlashPc - newRootPc + 12) % 12) : null,
    octaveShift: chord.octaveShift || 0,
    prevMidiNotes,
    preferFlats,
    numeral: chord.numeral,
    functionName: chord.functionName,
    humanFunction: chord.humanFunction,
    label: chord.label,
    role: chord.role,
    isTwist: chord.isTwist,
    degree: chord.degree,
    durationBars: chord.durationBars || 1
  });
}

export function rebuildChordWithParams(chord, rootNote, emotionId, overrides = {}, prevMidiNotes = null) {
  const pack = emotionPacks[emotionId] || emotionPacks.melancholy;
  const tonicPc = getNoteIndex(rootNote);
  const preferFlats = shouldPreferFlats(rootNote, pack.type);
  const nextSlashBassPc =
    overrides.slashBassPc !== undefined ? overrides.slashBassPc : chord.slashBassPc;

  return buildChordObject({
    id: chord.id,
    rootPc: chord.rootPc,
    rootOffset: chord.rootOffset ?? ((chord.rootPc - tonicPc + 12) % 12),
    quality: overrides.quality ?? chord.quality,
    complexity: overrides.complexity ?? chord.complexity,
    isDominant7: overrides.isDominant7 ?? chord.isDominant7,
    inversion: overrides.inversion ?? chord.inversion ?? 0,
    slashBassPc: nextSlashBassPc,
    slashOffset:
      nextSlashBassPc !== null && nextSlashBassPc !== undefined
        ? ((nextSlashBassPc - tonicPc + 12) % 12)
        : null,
    octaveShift: overrides.octaveShift ?? chord.octaveShift ?? 0,
    prevMidiNotes,
    preferFlats,
    numeral: chord.numeral,
    functionName: chord.functionName,
    humanFunction: chord.humanFunction,
    label: chord.label,
    role: chord.role,
    isTwist: chord.isTwist,
    degree: chord.degree,
    durationBars: overrides.durationBars ?? chord.durationBars ?? 1
  });
}
