// @ts-check
import { emotionPacks, buildChordFromVocabKey } from './harmony.js';
import { generateSectionMelody } from './melodyGenerator.js';

export const STYLE_PRESETS = [
  {
    id: 'balada',
    label: 'Balada Piano',
    timbre: 'piano',
    groove: 'ballad',
    bpmDelta: -6,
    band: {
      lead: { sound: 'voice_oohs', volume: 0.78 },
      guitar: { sound: 'nylon_guitar', pattern: 'arpeggio_pick', volume: 0.48 },
      keys: { sound: 'piano', pattern: 'ballad', volume: 0.86 },
      bass: { sound: 'acoustic_bass', pattern: 'sustained', volume: 0.80 },
      pad: { sound: 'strings', pattern: 'warm_swell', volume: 0.48 },
      drums: { sound: 'kit', pattern: 'soft', volume: 0.64 }
    }
  },
  {
    id: 'intimo',
    label: 'Arpegio Íntimo',
    timbre: 'piano',
    groove: 'arpeggio',
    bpmDelta: -4,
    band: {
      lead: { sound: 'voice_oohs', volume: 0.78 },
      guitar: { sound: 'nylon_guitar', pattern: 'strum_pop', volume: 0.45 },
      keys: { sound: 'piano', pattern: 'arpeggio', volume: 0.85 },
      bass: { sound: 'acoustic_bass', pattern: 'sustained', volume: 0.78 },
      pad: { sound: 'strings', pattern: 'warm_swell', volume: 0.44 },
      drums: { sound: 'kit', pattern: 'soft', volume: 0.56 }
    }
  },
  {
    id: 'rock',
    label: 'Rock / Indie',
    timbre: 'organ',
    groove: 'block',
    bpmDelta: 12,
    band: {
      lead: { sound: 'guitar_lead', volume: 0.80 },
      guitar: { sound: 'rock_overdrive', pattern: 'rock_drive', volume: 0.88 },
      keys: { sound: 'organ', pattern: 'block', volume: 0.42 },
      bass: { sound: 'electric', pattern: 'pulse', volume: 0.86 },
      pad: { sound: 'strings', pattern: 'warm_swell', volume: 0.28 },
      drums: { sound: 'kit', pattern: 'rock', volume: 0.88 }
    }
  },
  {
    id: 'lofi',
    label: 'Lo-Fi Chill',
    timbre: 'rhodes',
    groove: 'lofi',
    bpmDelta: -8,
    band: {
      lead: { sound: 'saxophone', volume: 0.74 },
      guitar: { sound: 'clean_electric', pattern: 'indie_clean', volume: 0.56 },
      keys: { sound: 'rhodes', pattern: 'lofi', volume: 0.84 },
      bass: { sound: 'electric', pattern: 'syncopated', volume: 0.80 },
      pad: { sound: 'voice_pad', pattern: 'warm_swell', volume: 0.46 },
      drums: { sound: 'kit', pattern: 'lofi', volume: 0.76 }
    }
  },
  {
    id: 'pop',
    label: 'Pop Moderno',
    timbre: 'piano',
    groove: 'pop',
    bpmDelta: 8,
    band: {
      lead: { sound: 'voice_oohs', volume: 0.78 },
      guitar: { sound: 'acoustic_guitar', pattern: 'strum_pop', volume: 0.74 },
      keys: { sound: 'piano', pattern: 'pop', volume: 0.78 },
      bass: { sound: 'electric', pattern: 'octave', volume: 0.84 },
      pad: { sound: 'strings', pattern: 'pulse_pad', volume: 0.48 },
      drums: { sound: 'kit', pattern: 'pop', volume: 0.84 }
    }
  },
  {
    id: 'cine',
    label: 'Cine / Banda Sonora',
    timbre: 'pad',
    groove: 'block',
    bpmDelta: 0,
    band: {
      lead: { sound: 'violin', volume: 0.78 },
      guitar: { sound: 'clean_electric', pattern: 'off', volume: 0.45 },
      keys: { sound: 'piano', pattern: 'block', volume: 0.80 },
      bass: { sound: 'sub', pattern: 'sustained', volume: 0.84 },
      pad: { sound: 'choir_pad', pattern: 'shimmer', volume: 0.72 },
      drums: { sound: 'kit', pattern: 'cinematic', volume: 0.78 }
    }
  },
  {
    id: 'acustico',
    label: 'Acústico Suave',
    timbre: 'pluck',
    groove: 'block',
    bpmDelta: 2,
    band: {
      lead: { sound: 'flute_lead', volume: 0.76 },
      guitar: { sound: 'acoustic_guitar', pattern: 'strum_pop', volume: 0.88 },
      keys: { sound: 'piano', pattern: 'block', volume: 0.46 },
      bass: { sound: 'acoustic_bass', pattern: 'walking', volume: 0.78 },
      pad: { sound: 'voice_pad', pattern: 'warm_swell', volume: 0.38 },
      drums: { sound: 'kit', pattern: 'soft', volume: 0.62 }
    }
  }
];

export function createDefaultTracksForStyle(styleId = 'intimo') {
  const style = STYLE_PRESETS.find((s) => s.id === styleId) || STYLE_PRESETS[1];
  const b = style.band;
  return {
    lead: { enabled: true, solo: false, volume: b.lead.volume, sound: b.lead.sound, pattern: 'melody' },
    guitar: {
      enabled: b.guitar.pattern !== 'off',
      solo: false,
      volume: b.guitar.volume,
      sound: b.guitar.sound,
      pattern: b.guitar.pattern
    },
    keys: { enabled: true, solo: false, volume: b.keys.volume, sound: b.keys.sound, pattern: b.keys.pattern },
    bass: { enabled: true, solo: false, volume: b.bass.volume, sound: b.bass.sound, pattern: b.bass.pattern },
    pad: { enabled: true, solo: false, volume: b.pad.volume, sound: b.pad.sound, pattern: b.pad.pattern },
    drums: { enabled: true, solo: false, volume: b.drums.volume, sound: b.drums.sound, pattern: b.drums.pattern },
    vocal: { enabled: true, solo: false, volume: 0.9, sound: 'mic', pattern: 'studio' }
  };
}

export const ENERGY_LEVELS = [
  { id: 'slow', label: 'Lenta', bpmDelta: -14 },
  { id: 'medium', label: 'Media', bpmDelta: 0 },
  { id: 'fast', label: 'Rápida', bpmDelta: 16 }
];

export const STRUCTURE_PRESETS = [
  { id: 'quick', label: 'Idea rápida', description: '4 compases' },
  { id: 'verse_chorus', label: 'Verso + Coro', description: '2 secciones' },
  { id: 'full', label: 'Canción completa', description: '4 secciones' }
];

const SUGGESTED_TITLES = {
  melancholy: ['Cartas de Invierno', 'Luces en la Niebla', 'Eco en el Pasillo'],
  epic: ['Horizonte de Fuego', 'Último Despegue', 'Estandarte del Norte'],
  joyful: ['Mañana de Sol', 'Viento a Favor', 'Brisa de Verano'],
  dreamy: ['Jardín en las Nubes', 'Reloj de Papel', 'Tren de Medianoche'],
  nostalgic: ['Café bajo la Lluvia', 'Neón Mojado', 'Vinilo de Domingo'],
  dark: ['Sombra en el Espejo', 'Umbral de Hierro', 'Pulso Subterráneo']
};

const FEELING_RECIPES = {
  melancholy: [
    {
      verse: [
        { key: 'i', complexity: 'add9' },
        { key: 'i', complexity: 'triad', slashOffset: 10 }, // Am -> Am/G walking bass
        { key: 'VI', complexity: 'seventh' },
        { key: 'V', complexity: 'seventh' }
      ],
      prechorus: [
        { key: 'iv', complexity: 'seventh' },
        { key: 'i', complexity: 'triad', slashOffset: 3 }, // Am/C
        { key: 'VI', complexity: 'seventh' },
        { key: 'V', complexity: 'sus4' }
      ],
      chorus: [
        { key: 'VI', complexity: 'add9' },
        { key: 'III', complexity: 'add9' },
        { key: 'i', complexity: 'seventh' },
        { key: 'VII', complexity: 'sus2' }
      ],
      bridge: [
        { key: 'IV_dorian', complexity: 'triad' },
        { key: 'iv', complexity: 'seventh' },
        { key: 'VI', complexity: 'seventh' },
        { key: 'V', complexity: 'seventh' }
      ]
    },
    {
      verse: [
        { key: 'i', complexity: 'sus2' },
        { key: 'VII', complexity: 'triad' },
        { key: 'VI', complexity: 'seventh' },
        { key: 'iv', complexity: 'seventh' }
      ],
      prechorus: [
        { key: 'iio', complexity: 'seventh' },
        { key: 'V', complexity: 'seventh' },
        { key: 'VI', complexity: 'seventh' },
        { key: 'V', complexity: 'sus4' }
      ],
      chorus: [
        { key: 'i', complexity: 'triad' },
        { key: 'VI', complexity: 'add9' },
        { key: 'III', complexity: 'add9' },
        { key: 'V', complexity: 'seventh' }
      ],
      bridge: [
        { key: 'bII_neap', complexity: 'triad' },
        { key: 'V', complexity: 'seventh' },
        { key: 'i', complexity: 'seventh' },
        { key: 'iv', complexity: 'seventh' }
      ]
    },
    {
      verse: [
        { key: 'VI', complexity: 'seventh' },
        { key: 'iv', complexity: 'seventh' },
        { key: 'i', complexity: 'add9' },
        { key: 'i', complexity: 'triad', slashOffset: 10 }
      ],
      prechorus: [
        { key: 'III', complexity: 'seventh' },
        { key: 'VII', complexity: 'triad' },
        { key: 'iv', complexity: 'seventh' },
        { key: 'V', complexity: 'seventh' }
      ],
      chorus: [
        { key: 'i', complexity: 'add9' },
        { key: 'III', complexity: 'add9' },
        { key: 'VI', complexity: 'seventh' },
        { key: 'iv', complexity: 'seventh' }
      ],
      bridge: [
        { key: 'IV_dorian', complexity: 'seventh' },
        { key: 'VII', complexity: 'triad' },
        { key: 'VI', complexity: 'add9' },
        { key: 'V', complexity: 'seventh' }
      ]
    }
  ],
  epic: [
    {
      verse: [
        { key: 'i', complexity: 'sus2' },
        { key: 'i', complexity: 'triad', slashOffset: 10 },
        { key: 'VI', complexity: 'add9' },
        { key: 'VII', complexity: 'triad' }
      ],
      prechorus: [
        { key: 'iv', complexity: 'triad' },
        { key: 'VI', complexity: 'triad' },
        { key: 'VII', complexity: 'sus4' },
        { key: 'V', complexity: 'triad' }
      ],
      chorus: [
        { key: 'VI', complexity: 'add9' },
        { key: 'VII', complexity: 'triad' },
        { key: 'i', complexity: 'triad' },
        { key: 'III', complexity: 'add9' }
      ],
      bridge: [
        { key: 'IV_heroic', complexity: 'triad' },
        { key: 'VI', complexity: 'triad' },
        { key: 'VII', complexity: 'triad' },
        { key: 'I_picardy', complexity: 'add9' }
      ]
    },
    {
      verse: [
        { key: 'i', complexity: 'sus2' },
        { key: 'iv', complexity: 'triad' },
        { key: 'VI', complexity: 'triad' },
        { key: 'v', complexity: 'triad' }
      ],
      prechorus: [
        { key: 'III', complexity: 'triad' },
        { key: 'VII', complexity: 'triad' },
        { key: 'iv', complexity: 'triad' },
        { key: 'V', complexity: 'triad' }
      ],
      chorus: [
        { key: 'i', complexity: 'triad' },
        { key: 'III', complexity: 'triad' },
        { key: 'VII', complexity: 'triad' },
        { key: 'VI', complexity: 'add9' }
      ],
      bridge: [
        { key: 'iv', complexity: 'triad' },
        { key: 'IV_heroic', complexity: 'triad' },
        { key: 'VI', complexity: 'add9' },
        { key: 'V', complexity: 'triad' }
      ]
    },
    {
      verse: [
        { key: 'VI', complexity: 'triad' },
        { key: 'VII', complexity: 'triad' },
        { key: 'i', complexity: 'sus2' },
        { key: 'i', complexity: 'triad' }
      ],
      prechorus: [
        { key: 'iv', complexity: 'triad' },
        { key: 'III', complexity: 'triad' },
        { key: 'VI', complexity: 'triad' },
        { key: 'V', complexity: 'triad' }
      ],
      chorus: [
        { key: 'i', complexity: 'triad' },
        { key: 'VI', complexity: 'triad' },
        { key: 'VII', complexity: 'triad' },
        { key: 'IV_heroic', complexity: 'triad' }
      ],
      bridge: [
        { key: 'III', complexity: 'add9' },
        { key: 'VII', complexity: 'triad' },
        { key: 'iv', complexity: 'triad' },
        { key: 'I_picardy', complexity: 'triad' }
      ]
    }
  ],
  joyful: [
    {
      verse: [
        { key: 'I', complexity: 'add9' },
        { key: 'V', complexity: 'triad', slashOffset: 11 }, // C -> G/B -> Am7 -> Fmaj7
        { key: 'vi', complexity: 'seventh' },
        { key: 'IV', complexity: 'seventh' }
      ],
      prechorus: [
        { key: 'ii', complexity: 'seventh' },
        { key: 'I', complexity: 'triad', slashOffset: 4 }, // C/E
        { key: 'IV', complexity: 'add9' },
        { key: 'V', complexity: 'sus4' }
      ],
      chorus: [
        { key: 'I', complexity: 'add9' },
        { key: 'V', complexity: 'triad' },
        { key: 'vi', complexity: 'seventh' },
        { key: 'IV', complexity: 'add9' }
      ],
      bridge: [
        { key: 'IV', complexity: 'seventh' },
        { key: 'iv_borrow', complexity: 'triad' }, // F -> Fm heart-tug
        { key: 'I', complexity: 'add9' },
        { key: 'V', complexity: 'sus4' }
      ]
    },
    {
      verse: [
        { key: 'I', complexity: 'add9' },
        { key: 'iii', complexity: 'seventh' },
        { key: 'IV', complexity: 'triad' },
        { key: 'V', complexity: 'triad' }
      ],
      prechorus: [
        { key: 'vi', complexity: 'triad' },
        { key: 'V', complexity: 'triad' },
        { key: 'IV', complexity: 'add9' },
        { key: 'V', complexity: 'sus4' }
      ],
      chorus: [
        { key: 'I', complexity: 'triad' },
        { key: 'IV', complexity: 'triad' },
        { key: 'vi', complexity: 'triad' },
        { key: 'V', complexity: 'triad' }
      ],
      bridge: [
        { key: 'bVI_borrow', complexity: 'triad' },
        { key: 'IV', complexity: 'triad' },
        { key: 'ii', complexity: 'seventh' },
        { key: 'V', complexity: 'triad' }
      ]
    },
    {
      verse: [
        { key: 'vi', complexity: 'seventh' },
        { key: 'IV', complexity: 'add9' },
        { key: 'I', complexity: 'triad' },
        { key: 'V', complexity: 'triad' }
      ],
      prechorus: [
        { key: 'ii', complexity: 'seventh' },
        { key: 'iii', complexity: 'seventh' },
        { key: 'IV', complexity: 'add9' },
        { key: 'V', complexity: 'triad' }
      ],
      chorus: [
        { key: 'I', complexity: 'add9' },
        { key: 'V', complexity: 'triad' },
        { key: 'IV', complexity: 'add9' },
        { key: 'IV', complexity: 'triad' }
      ],
      bridge: [
        { key: 'V_of_vi', complexity: 'seventh' },
        { key: 'vi', complexity: 'seventh' },
        { key: 'iv_borrow', complexity: 'triad' },
        { key: 'V', complexity: 'triad' }
      ]
    }
  ],
  dreamy: [
    {
      verse: [
        { key: 'I', complexity: 'seventh' },
        { key: 'II', complexity: 'triad' },
        { key: 'iii', complexity: 'seventh' },
        { key: 'vi', complexity: 'seventh' }
      ],
      prechorus: [
        { key: 'II', complexity: 'triad' },
        { key: 'iii', complexity: 'seventh' },
        { key: 'vi', complexity: 'seventh' },
        { key: 'V', complexity: 'sus2' }
      ],
      chorus: [
        { key: 'I', complexity: 'add9' },
        { key: 'II', complexity: 'triad' },
        { key: 'V', complexity: 'triad' },
        { key: 'vi', complexity: 'seventh' }
      ],
      bridge: [
        { key: 'iv_dream', complexity: 'seventh' },
        { key: 'I', complexity: 'seventh' },
        { key: 'bVII_float', complexity: 'add9' },
        { key: 'II', complexity: 'triad' }
      ]
    },
    {
      verse: [
        { key: 'I', complexity: 'sus2' },
        { key: 'V', complexity: 'sus2' },
        { key: 'II', complexity: 'triad' },
        { key: 'I', complexity: 'seventh' }
      ],
      prechorus: [
        { key: 'vi', complexity: 'seventh' },
        { key: 'II', complexity: 'triad' },
        { key: 'iii', complexity: 'seventh' },
        { key: 'sivo', complexity: 'seventh' }
      ],
      chorus: [
        { key: 'II', complexity: 'triad' },
        { key: 'iii', complexity: 'seventh' },
        { key: 'I', complexity: 'seventh' },
        { key: 'V', complexity: 'add9' }
      ],
      bridge: [
        { key: 'bVII_float', complexity: 'triad' },
        { key: 'iv_dream', complexity: 'triad' },
        { key: 'II', complexity: 'triad' },
        { key: 'V', complexity: 'sus4' }
      ]
    },
    {
      verse: [
        { key: 'vi', complexity: 'seventh' },
        { key: 'II', complexity: 'triad' },
        { key: 'I', complexity: 'seventh' },
        { key: 'iii', complexity: 'seventh' }
      ],
      prechorus: [
        { key: 'sivo', complexity: 'seventh' },
        { key: 'II', complexity: 'triad' },
        { key: 'vi', complexity: 'seventh' },
        { key: 'V', complexity: 'triad' }
      ],
      chorus: [
        { key: 'I', complexity: 'seventh' },
        { key: 'V', complexity: 'add9' },
        { key: 'II', complexity: 'triad' },
        { key: 'iii', complexity: 'seventh' }
      ],
      bridge: [
        { key: 'iv_dream', complexity: 'seventh' },
        { key: 'bVII_float', complexity: 'add9' },
        { key: 'I', complexity: 'add9' },
        { key: 'II', complexity: 'triad' }
      ]
    }
  ],
  nostalgic: [
    {
      verse: [
        { key: 'i', complexity: 'seventh' },
        { key: 'IV', complexity: 'seventh' },
        { key: 'ii', complexity: 'seventh' },
        { key: 'VII', complexity: 'add9' }
      ],
      prechorus: [
        { key: 'III', complexity: 'seventh' },
        { key: 'IV', complexity: 'seventh' },
        { key: 'ii', complexity: 'seventh' },
        { key: 'v', complexity: 'seventh' }
      ],
      chorus: [
        { key: 'i', complexity: 'seventh' },
        { key: 'III', complexity: 'seventh' },
        { key: 'IV', complexity: 'triad' },
        { key: 'VII', complexity: 'triad' }
      ],
      bridge: [
        { key: 'bVI_cinematic', complexity: 'seventh' },
        { key: 'IV', complexity: 'seventh' },
        { key: 'ii', complexity: 'seventh' },
        { key: 'V_turn', complexity: 'seventh' }
      ]
    },
    {
      verse: [
        { key: 'ii', complexity: 'seventh' },
        { key: 'v', complexity: 'seventh' },
        { key: 'i', complexity: 'seventh' },
        { key: 'IV', complexity: 'seventh' }
      ],
      prechorus: [
        { key: 'VII', complexity: 'triad' },
        { key: 'III', complexity: 'seventh' },
        { key: 'ii', complexity: 'seventh' },
        { key: 'V_turn', complexity: 'seventh' }
      ],
      chorus: [
        { key: 'IV', complexity: 'seventh' },
        { key: 'VII', complexity: 'triad' },
        { key: 'i', complexity: 'seventh' },
        { key: 'III', complexity: 'add9' }
      ],
      bridge: [
        { key: 'bVI_cinematic', complexity: 'add9' },
        { key: 'v', complexity: 'seventh' },
        { key: 'IV', complexity: 'triad' },
        { key: 'V_turn', complexity: 'seventh' }
      ]
    },
    {
      verse: [
        { key: 'i', complexity: 'seventh' },
        { key: 'VII', complexity: 'add9' },
        { key: 'IV', complexity: 'seventh' },
        { key: 'i', complexity: 'seventh' }
      ],
      prechorus: [
        { key: 'ii', complexity: 'seventh' },
        { key: 'III', complexity: 'seventh' },
        { key: 'IV', complexity: 'triad' },
        { key: 'v', complexity: 'seventh' }
      ],
      chorus: [
        { key: 'III', complexity: 'seventh' },
        { key: 'IV', complexity: 'add9' },
        { key: 'i', complexity: 'seventh' },
        { key: 'VII', complexity: 'triad' }
      ],
      bridge: [
        { key: 'bVI_cinematic', complexity: 'seventh' },
        { key: 'VII', complexity: 'triad' },
        { key: 'IV', complexity: 'seventh' },
        { key: 'V_turn', complexity: 'seventh' }
      ]
    }
  ],
  dark: [
    {
      verse: [
        { key: 'i', complexity: 'triad' },
        { key: 'bII', complexity: 'triad' },
        { key: 'i', complexity: 'sus2' },
        { key: 'bvii', complexity: 'triad' }
      ],
      prechorus: [
        { key: 'bVI', complexity: 'triad' },
        { key: 'iv', complexity: 'seventh' },
        { key: 'bII', complexity: 'seventh' },
        { key: 'V_dom', complexity: 'seventh' }
      ],
      chorus: [
        { key: 'i', complexity: 'triad' },
        { key: 'bVI', complexity: 'triad' },
        { key: 'bII', complexity: 'triad' },
        { key: 'bvii', complexity: 'triad' }
      ],
      bridge: [
        { key: 'III', complexity: 'triad' },
        { key: 'iv', complexity: 'triad' },
        { key: 'io_dim', complexity: 'triad' },
        { key: 'V_dom', complexity: 'seventh' }
      ]
    },
    {
      verse: [
        { key: 'i', complexity: 'seventh' },
        { key: 'bVI', complexity: 'seventh' },
        { key: 'bII', complexity: 'seventh' },
        { key: 'i', complexity: 'triad' }
      ],
      prechorus: [
        { key: 'iv', complexity: 'triad' },
        { key: 'bvii', complexity: 'triad' },
        { key: 'bVI', complexity: 'triad' },
        { key: 'bII', complexity: 'triad' }
      ],
      chorus: [
        { key: 'bII', complexity: 'triad' },
        { key: 'i', complexity: 'triad' },
        { key: 'bVI', complexity: 'add9' },
        { key: 'V_dom', complexity: 'seventh' }
      ],
      bridge: [
        { key: 'III', complexity: 'add9' },
        { key: 'bvii', complexity: 'triad' },
        { key: 'bII', complexity: 'triad' },
        { key: 'io_dim', complexity: 'seventh' }
      ]
    },
    {
      verse: [
        { key: 'i', complexity: 'sus4' },
        { key: 'iv', complexity: 'triad' },
        { key: 'bII', complexity: 'triad' },
        { key: 'bVI', complexity: 'triad' }
      ],
      prechorus: [
        { key: 'bvii', complexity: 'triad' },
        { key: 'bVI', complexity: 'triad' },
        { key: 'iv', complexity: 'seventh' },
        { key: 'V_dom', complexity: 'seventh' }
      ],
      chorus: [
        { key: 'i', complexity: 'triad' },
        { key: 'III', complexity: 'triad' },
        { key: 'bVI', complexity: 'triad' },
        { key: 'bII', complexity: 'triad' }
      ],
      bridge: [
        { key: 'io_dim', complexity: 'triad' },
        { key: 'bII', complexity: 'seventh' },
        { key: 'iv', complexity: 'triad' },
        { key: 'V_dom', complexity: 'seventh' }
      ]
    }
  ]
};

export function getDefaultStyleForEmotion(emotionId) {
  switch (emotionId) {
    case 'epic':
    case 'dark':
      return 'cine';
    case 'joyful':
      return 'pop';
    case 'nostalgic':
      return 'lofi';
    case 'dreamy':
    case 'melancholy':
    default:
      return 'intimo';
  }
}

function buildChordsForSteps(emotionId, rootNote, steps) {
  const chords = [];
  let prevMidiNotes = null;
  for (const step of steps) {
    const chord = buildChordFromVocabKey(emotionId, rootNote, step.key, {
      complexity: step.complexity || 'triad',
      slashOffset: step.slashOffset ?? null,
      prevMidiNotes,
      durationBars: step.durationBars || 1
    });
    prevMidiNotes = chord.midiNotes;
    chords.push(chord);
  }
  return chords;
}

export function generateSectionVariation({
  emotionId = 'melancholy',
  rootNote = 'C',
  sectionKind = 'verse',
  maxSlots = 4,
  variationIndex = 0
}) {
  const recipes = FEELING_RECIPES[emotionId] || FEELING_RECIPES.melancholy;
  const recipe = recipes[Math.abs(variationIndex) % recipes.length];
  const baseSteps = recipe[sectionKind] || recipe.verse;

  let steps = [...baseSteps];
  if (maxSlots === 8) {
    const altRecipe = recipes[(Math.abs(variationIndex) + 1) % recipes.length];
    const secondHalf = altRecipe[sectionKind] || altRecipe.verse;
    steps = [...baseSteps, ...secondHalf];
  }

  return buildChordsForSteps(emotionId, rootNote, steps.slice(0, maxSlots));
}

export function generateSongBlueprint({
  emotionId = 'melancholy',
  rootNote = 'C',
  styleId = 'intimo',
  structure = 'full',
  energy = 'medium',
  variationIndex = 0
}) {
  const pack = emotionPacks[emotionId] || emotionPacks.melancholy;
  const style = STYLE_PRESETS.find((s) => s.id === styleId) || STYLE_PRESETS[1];
  const energyObj = ENERGY_LEVELS.find((e) => e.id === energy) || ENERGY_LEVELS[1];

  const bpm = Math.max(55, Math.min(175, pack.defaultBpm + style.bpmDelta + energyObj.bpmDelta));

  const sectionDefs =
    structure === 'quick'
      ? [{ name: 'Verso', kind: 'verse', intensity: 'medium' }]
      : structure === 'verse_chorus'
        ? [
            { name: 'Verso', kind: 'verse', intensity: 'soft' },
            { name: 'Coro', kind: 'chorus', intensity: 'full' }
          ]
        : [
            { name: 'Verso', kind: 'verse', intensity: 'soft' },
            { name: 'Pre-coro', kind: 'prechorus', intensity: 'medium' },
            { name: 'Coro', kind: 'chorus', intensity: 'full' },
            { name: 'Puente', kind: 'bridge', intensity: 'medium' }
          ];

  const sections = sectionDefs.map((def, idx) => {
    const chords = generateSectionVariation({
      emotionId: pack.id,
      rootNote,
      sectionKind: def.kind,
      maxSlots: 4,
      variationIndex
    });
    const melody = generateSectionMelody({
      chords,
      rootNote,
      scaleType: pack.type,
      sectionKind: def.kind,
      variationIndex
    });
    return {
      id: `sec_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      name: def.name,
      kind: def.kind,
      intensity: def.intensity,
      maxSlots: 4,
      chords,
      melody,
      lyrics: ''
    };
  });

  const titles = SUGGESTED_TITLES[pack.id] || SUGGESTED_TITLES.melancholy;
  const title = titles[Math.abs(variationIndex) % titles.length];

  return {
    title,
    rootNote,
    emotionId: pack.id,
    styleId: style.id,
    structure,
    energy,
    bpm,
    timbre: style.timbre,
    groove: style.groove,
    complexity: sections[0]?.chords?.[0]?.complexity || 'triad',
    tracks: createDefaultTracksForStyle(style.id),
    sections
  };
}
