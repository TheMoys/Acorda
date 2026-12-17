// @ts-check
import { emotionPacks, formatNoteDisplay } from './harmony.js';

const EMOTION_AI_DESC = {
  melancholy: 'melancholic, intimate, emotional, heartfelt',
  epic: 'cinematic, epic, dramatic, anthemic',
  joyful: 'uplifting, bright, warm pop, feel-good',
  dreamy: 'dreamy, ethereal, whimsical Studio Ghibli vibe, lush',
  nostalgic: 'nostalgic, bittersweet, rainy-night chill, warm',
  dark: 'dark, tense, moody, suspenseful cinematic'
};

const STYLE_AI_DESC = {
  balada: 'emotional piano ballad',
  intimo: 'intimate acoustic & piano ballad',
  rock: 'indie rock with overdriven guitars and live drums',
  lofi: 'warm lo-fi chillhop with Rhodes and sax',
  pop: 'modern emotional pop',
  cine: 'orchestral soundtrack score',
  acustico: 'organic acoustic folk-pop'
};

const SECTION_TAG_MAP = {
  verse: { tag: 'Verse', ace: 'verse', cue: 'Sparse, intimate arrangement, soft vocal delivery' },
  prechorus: { tag: 'Pre-Chorus', ace: 'verse', cue: 'Rising tension, swelling instruments, brief pause before drop' },
  chorus: { tag: 'Chorus', ace: 'chorus', cue: 'Full band explosion, soaring emotional vocals' },
  bridge: { tag: 'Bridge', ace: 'bridge', cue: 'Stripped-back emotional break, building back up' },
  outro: { tag: 'Outro', ace: 'outro', cue: 'Gentle fade out' }
};

export const SAMPLE_SPANISH_LYRICS = {
  melancholy: {
    verse: 'Cae la tarde en el cristal\nY tu nombre vuelve sin avisar\nGuardo el eco de tu voz\nEn las cuerdas de esta canción',
    prechorus: 'Cada paso pesa un poco más\nSi te busco y ya no estás',
    chorus: 'Y aunque el tiempo intente borrar\nLo que un día supimos jurar\nSigo cantando en la oscuridad\nEsperando volverte a encontrar',
    bridge: 'Si el invierno nos vuelve a cruzar\nNo habrá miedo, sabremos hablar'
  },
  epic: {
    verse: 'Se levanta el viento sobre el mar\nNo hay camino atrás que mirar\nEn el pecho arde la verdad\nQue nos llama a despertar',
    prechorus: 'Sube el pulso, tiembla el cielo gris\nHoy nacemos para resistir',
    chorus: 'Vamos más allá del horizonte\nCon el fuego dentro del corazón\nNada apaga esta canción\nQue retumba como un trueno hoy',
    bridge: 'Aunque caiga la noche sobre mí\nVolveremos más fuertes desde aquí'
  },
  joyful: {
    verse: 'Entra el sol por el balcón\nSe despierta la ciudad con color\nHoy dejamos el miedo atrás\nY salimos a respirar',
    prechorus: 'Siento el ritmo que empieza a subir\nEsta noche es para vivir',
    chorus: 'Vamos a bailar bajo la luz\nSin mirar el reloj nunca más\nQue la vida suena mejor\nCuando cantas a todo pulmón',
    bridge: 'Ríe fuerte, no pares de soñar\nLo mejor apenas va a empezar'
  },
  dreamy: {
    verse: 'Flotan nubes de papel\nSobre un bosque que no sabe volver\nUn reloj de arena y sal\nDibuja estrellas en el ventanal',
    prechorus: 'Si me das la mano al caminar\nPodemos aprender a volar',
    chorus: 'En un tren hacia la inmensidad\nDonde el cielo sabe escuchar\nBrilla suave la eternidad\nComo un cuento que vuelve a empezar',
    bridge: 'Cierra los ojos, escucha el viento\nTodo vive en este momento'
  },
  nostalgic: {
    verse: 'Llueve lento en el café\nEl vinilo gira otra vez\nLuces tibias en la ciudad\nMe recuerdan dónde solías estar',
    prechorus: 'Un suspiro en el aire frío\nY tu recuerdo sigue conmigo',
    chorus: 'Noche de lluvia, calma y cristal\nSuena despacio nuestra señal\nAunque cambie la estación\nSigues viviendo en esta canción',
    bridge: 'Guardo en calma lo que nos quedó\nComo un rayo suave de sol'
  },
  dark: {
    verse: 'Cruza una sombra por el corredor\nCada silencio guarda un temor\nLate despacio el corazón\nTras la puerta de la habitación',
    prechorus: 'Sube la niebla sin hacer ruido\nNadie responde en lo escondido',
    chorus: 'Bajo la luna de acero y sal\nDespierta el pulso en la oscuridad\nNo hay salida si miras atrás\nSolo el eco de la verdad',
    bridge: 'Un segundo antes de caer\nTodo vuelve a oscurecer'
  }
};

function describeInstruments(tracks) {
  if (!tracks) return 'piano, acoustic guitar, bass, drums';
  const parts = [];
  if (tracks.guitar?.enabled && tracks.guitar.pattern !== 'off') {
    if (tracks.guitar.sound === 'rock_overdrive' || tracks.guitar.sound === 'rock_distortion') {
      parts.push('overdriven electric guitar');
    } else if (tracks.guitar.sound === 'nylon_guitar') {
      parts.push('nylon acoustic guitar');
    } else if (tracks.guitar.sound === 'clean_electric') {
      parts.push('clean electric guitar');
    } else {
      parts.push('steel acoustic guitar');
    }
  }
  if (tracks.keys?.enabled) {
    if (tracks.keys.sound === 'rhodes') parts.push('warm Rhodes');
    else if (tracks.keys.sound === 'organ') parts.push('Hammond organ');
    else parts.push('grand piano');
  }
  if (tracks.bass?.enabled) {
    parts.push(tracks.bass.sound === 'acoustic_bass' ? 'upright bass' : 'electric bass');
  }
  if (tracks.pad?.enabled) {
    if (tracks.pad.sound === 'choir_pad') parts.push('lush choir');
    else if (tracks.pad.sound === 'strings') parts.push('string ensemble');
  }
  if (tracks.drums?.enabled && tracks.drums.pattern !== 'off') {
    parts.push('organic live drums');
  }
  return parts.join(', ') || 'piano, acoustic guitar';
}

export function buildAiStylePrompt({
  emotionId = 'melancholy',
  styleId = 'intimo',
  rootNote = 'C',
  bpm = 90,
  tracks = null
}) {
  const pack = emotionPacks[emotionId] || emotionPacks.melancholy;
  const mood = EMOTION_AI_DESC[emotionId] || 'emotional, expressive';
  const genre = STYLE_AI_DESC[styleId] || 'emotional modern song';
  const modeWord = pack.type === 'major' || pack.type === 'lydian' ? 'major' : 'minor';
  const inst = describeInstruments(tracks);

  const keyStr = `${formatNoteDisplay(rootNote)} ${modeWord}`;
  const full = `${genre}, ${mood}, ${bpm} BPM, key of ${keyStr}, ${inst}, expressive human vocals, dynamic quiet verse to explosive chorus, warm studio mix`;
  if (full.length <= 220) return full;

  const compact = `${genre}, ${mood.split(',')[0]}, ${bpm} BPM, ${keyStr}, ${inst}, expressive vocals, quiet verse to big chorus`;
  if (compact.length <= 220) return compact;

  return `${genre}, ${bpm} BPM, ${keyStr}, ${inst}, expressive vocals`.slice(0, 220);
}

export function buildAceStepPrompt({
  emotionId = 'melancholy',
  styleId = 'intimo',
  rootNote = 'C',
  bpm = 90,
  tracks = null,
  voiceMode = 'female'
}) {
  const pack = emotionPacks[emotionId] || emotionPacks.melancholy;
  const mood = EMOTION_AI_DESC[emotionId] || 'emotional, expressive';
  const genre = STYLE_AI_DESC[styleId] || 'emotional modern song';
  const modeWord = pack.type === 'major' || pack.type === 'lydian' ? 'major' : 'minor';
  const inst = describeInstruments(tracks);
  const voiceTag =
    voiceMode === 'instrumental'
      ? 'instrumental only, no vocals'
      : voiceMode === 'male'
        ? 'male vocals, Spanish singing, emotional voice'
        : voiceMode === 'duet'
          ? 'male and female duet vocals, Spanish singing'
          : 'female vocals, Spanish singing, emotional voice';

  const result = `${genre}, ${mood}, ${voiceTag}, ${bpm} BPM, ${formatNoteDisplay(rootNote)} ${modeWord}, ${inst}, warm studio mix`;
  return result.slice(0, 220);
}

export function buildAceStepLyrics({
  sections = [],
  emotionId = 'melancholy',
  voiceMode = 'female'
}) {
  if (voiceMode === 'instrumental') {
    return '[instrumental]';
  }

  const fallbackPack = SAMPLE_SPANISH_LYRICS[emotionId] || SAMPLE_SPANISH_LYRICS.melancholy;
  const blocks = [];

  for (const sec of sections) {
    const meta = SECTION_TAG_MAP[sec.kind] || SECTION_TAG_MAP.verse;
    const text = sec.lyrics?.trim()
      ? sec.lyrics.trim()
      : fallbackPack[sec.kind] || fallbackPack.verse;
    blocks.push(`[${meta.ace}]\n${text}`);
  }

  if (blocks.length === 0) {
    return `[verse]\n${fallbackPack.verse}\n\n[chorus]\n${fallbackPack.chorus}`;
  }

  return blocks.join('\n\n');
}

export function buildStructuredLyrics({ title = 'Mi Canción', sections = [] }) {
  const blocks = ['[Intro]\n[Soft instrumental opening matching the main chords]'];

  for (const sec of sections) {
    const meta = SECTION_TAG_MAP[sec.kind] || SECTION_TAG_MAP.verse;
    const chordLine =
      sec.chords?.length > 0
        ? `Chords: ${sec.chords.map((c) => c.chordName).join(' - ')}`
        : '';
    const cueLine = `[${meta.cue}${chordLine ? ` | ${chordLine}` : ''}]`;
    const body = sec.lyrics?.trim()
      ? sec.lyrics.trim()
      : '(Escribe aquí tu letra o deja que la IA improvise sobre estos acordes)';

    blocks.push(`[${meta.tag}: ${sec.name}]\n${cueLine}\n${body}`);
  }

  return `${title}\n\n${blocks.join('\n\n')}`;
}
