// @ts-check
import {
  emotionPacks,
  getContextualOptions,
  getScalePitchClasses,
  transposeChord,
  rebuildChordWithParams,
  createChordId,
  midiToNoteName
} from './harmony.js';
import {
  initAudio,
  ensureTrackSamplers,
  previewChord,
  previewLeadNote,
  updateMixerGains,
  startPlayback,
  stopPlayback,
  setTempo,
  playMelodyNote,
  loadVocalTake,
  clearVocalTake,
  playCountIn,
  recordFullAudioMix
} from './audioEngine.js';
import { isMicSupported, startMicCapture } from './vocalRecorder.js';
import { downloadMidi } from './midiExport.js';
import { convertAudioBlobToWav } from './wavEncoder.js';
import {
  STYLE_PRESETS,
  createDefaultTracksForStyle,
  getDefaultStyleForEmotion,
  generateSongBlueprint,
  generateSectionVariation
} from './songGenerator.js';
import {
  STEPS_PER_BAR,
  createMelodyNoteId,
  generateSectionMelody,
  resolveMelodyNoteMidi,
  getTotalStepsForChords
} from './melodyGenerator.js';

function makeSection(
  name,
  kind = 'verse',
  maxSlots = 4,
  chords = [],
  lyrics = '',
  melody = [],
  intensity = 'medium'
) {
  return {
    id: `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    kind,
    intensity,
    maxSlots,
    chords,
    melody,
    lyrics
  };
}

function createInitialSection() {
  const starter = getContextualOptions({
    emotionId: 'melancholy',
    rootNote: 'C',
    progression: [],
    targetIndex: 0,
    complexity: 'triad'
  }).main[0];

  return makeSection('Verso', 'verse', 4, starter ? [starter] : [], '', [], 'soft');
}

class SongStudio {
  title = $state('Idea sin título');
  rootNote = $state('C');
  emotionId = $state('melancholy');
  bpm = $state(84);
  timbre = $state('piano');
  groove = $state('arpeggio');
  complexity = $state('triad');
  loop = $state(true);
  metronome = $state(false);
  playbackScope = $state('section'); // 'section' | 'song'

  activeTab = $state('chords'); // 'chords' | 'band' | 'melody'
  tracks = $state(createDefaultTracksForStyle('intimo'));
  melodyDrawDuration = $state(2); // 1 (short), 2 (medium), 4 (long)

  sections = $state([createInitialSection()]);
  activeSectionIndex = $state(0);
  selectedSlotIndex = $state(null);

  isPlaying = $state(false);
  playingLocation = $state(null); // { sectionId, slotIndex }
  playingMelodyStep = $state(null);
  activeNotes = $state([]);
  userPlayedNotes = $state([]);
  showScaleGuide = $state(true);
  showKeyHints = $state(false);
  qwertyOctave = $state(4);
  showLyrics = $state(false);
  showTheory = $state(false);
  styleId = $state('intimo');
  structure = $state('full');
  energy = $state('medium');
  variationCounter = $state(0);
  creatorExpanded = $state(true);
  audioReady = $state(false);
  samplesLoading = $state(false);

  vocalUrl = $state(null);
  vocalDurationSec = $state(0);
  isRecordingVocal = $state(false);
  recordingElapsedSec = $state(0);
  countInBeat = $state(0);
  countInEnabled = $state(true);
  autoDynamics = $state(true);
  isExportingAudio = $state(false);

  #micSession = null;
  #recTimer = null;
  #lastDemoWav = null;
  #lastDemoSignature = '';

  undoStack = $state([]);
  toastMessage = $state('');
  #toastTimer = null;

  activePack = $derived(emotionPacks[this.emotionId] || emotionPacks.melancholy);
  activeSection = $derived(this.sections[this.activeSectionIndex] || this.sections[0]);
  scalePitchClasses = $derived(getScalePitchClasses(this.rootNote, this.activePack.type));

  contextualOptions = $derived.by(() => {
    const sec = this.activeSection;
    if (!sec) return { main: [], twists: [] };
    const targetIdx =
      this.selectedSlotIndex !== null ? this.selectedSlotIndex : sec.chords.length;
    return getContextualOptions({
      emotionId: this.emotionId,
      rootNote: this.rootNote,
      progression: sec.chords,
      targetIndex: targetIdx,
      complexity: this.complexity
    });
  });

  selectedChord = $derived.by(() => {
    const sec = this.activeSection;
    if (!sec || this.selectedSlotIndex === null) return null;
    return sec.chords[this.selectedSlotIndex] || null;
  });

  hasAnyChords = $derived(this.sections.some((s) => s.chords.length > 0));

  showToast(msg) {
    this.toastMessage = msg;
    if (this.#toastTimer) clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => {
      this.toastMessage = '';
    }, 2600);
  }

  pushUndo() {
    const snapshot = JSON.stringify({
      rootNote: this.rootNote,
      emotionId: this.emotionId,
      tracks: this.tracks,
      sections: this.sections,
      activeSectionIndex: this.activeSectionIndex
    });
    this.undoStack = [...this.undoStack.slice(-24), snapshot];
  }

  undo() {
    if (this.undoStack.length === 0) return;
    const raw = this.undoStack[this.undoStack.length - 1];
    this.undoStack = this.undoStack.slice(0, -1);
    const parsed = JSON.parse(raw);
    this.rootNote = parsed.rootNote;
    this.emotionId = parsed.emotionId;
    if (parsed.tracks) {
      this.tracks = parsed.tracks;
      updateMixerGains(this.tracks);
    }
    this.sections = parsed.sections;
    this.activeSectionIndex = Math.min(parsed.activeSectionIndex, this.sections.length - 1);
    this.selectedSlotIndex = null;
    const currentLast = this.activeSection?.chords?.[this.activeSection.chords.length - 1];
    this.activeNotes = currentLast ? currentLast.notes : [];
    if (currentLast) previewChord(currentLast, this.timbre);
  }

  async ensureAudio() {
    await initAudio();
    this.audioReady = true;
  }

  setBpm(newBpm) {
    const clamped = Math.max(40, Math.min(220, Math.round(Number(newBpm) || 110)));
    this.bpm = clamped;
    setTempo(clamped);
  }

  setKeysSound(soundId) {
    this.timbre = soundId;
    this.tracks = { ...this.tracks, keys: { ...this.tracks.keys, sound: soundId } };
  }

  setKeysPattern(patternId) {
    this.groove = patternId;
    this.tracks = { ...this.tracks, keys: { ...this.tracks.keys, pattern: patternId } };
  }

  setRoot(newRoot) {
    if (newRoot === this.rootNote) return;
    this.pushUndo();
    this.rootNote = newRoot;
    this.sections = this.sections.map((sec) => {
      let prevMidi = null;
      const transposed = sec.chords.map((ch) => {
        const next = transposeChord(ch, newRoot, this.emotionId, prevMidi);
        prevMidi = next.midiNotes;
        return next;
      });
      return { ...sec, chords: transposed };
    });
    const last = this.activeSection?.chords?.[this.activeSection.chords.length - 1];
    if (last) {
      this.activeNotes = last.notes;
      previewChord(last, this.timbre);
    }
    this.showToast(`Transpuesto a ${newRoot}`);
  }

  setEmotion(newEmotionId, applyFeelDefaults = true) {
    if (!emotionPacks[newEmotionId]) return;
    this.emotionId = newEmotionId;
    const pack = emotionPacks[newEmotionId];
    if (applyFeelDefaults) {
      this.styleId = getDefaultStyleForEmotion(newEmotionId);
      const style = STYLE_PRESETS.find((s) => s.id === this.styleId);
      this.setBpm(pack.defaultBpm + (style?.bpmDelta || 0));
      this.timbre = style?.timbre || pack.defaultTimbre;
      this.groove = style?.groove || pack.defaultGroove;
      this.tracks = createDefaultTracksForStyle(this.styleId);
      updateMixerGains(this.tracks);
    }
    this.showToast(`Sentimiento: ${pack.name}`);
  }

  applyStylePreset(newStyleId) {
    const style = STYLE_PRESETS.find((s) => s.id === newStyleId);
    if (!style) return;
    this.styleId = style.id;
    this.timbre = style.timbre;
    this.groove = style.groove;
    this.tracks = createDefaultTracksForStyle(style.id);
    updateMixerGains(this.tracks);
    const nextBpm = Math.max(55, Math.min(175, this.activePack.defaultBpm + style.bpmDelta));
    this.setBpm(nextBpm);
    if (this.isPlaying) {
      this.restartPlayback();
    }
    this.showToast(`Estilo: ${style.label}`);
  }

  async generateSongFromFeeling({
    emotionId = this.emotionId,
    rootNote = this.rootNote,
    styleId = this.styleId,
    structure = this.structure,
    energy = this.energy,
    variationIndex = this.variationCounter,
    autoPlay = false
  } = {}) {
    this.stop();
    this.pushUndo();

    const blueprint = generateSongBlueprint({
      emotionId,
      rootNote,
      styleId,
      structure,
      energy,
      variationIndex
    });

    this.title = blueprint.title;
    this.rootNote = blueprint.rootNote;
    this.emotionId = blueprint.emotionId;
    this.styleId = blueprint.styleId;
    this.structure = blueprint.structure;
    this.energy = blueprint.energy;
    this.setBpm(blueprint.bpm);
    this.timbre = blueprint.timbre;
    this.groove = blueprint.groove;
    this.complexity = blueprint.complexity;
    this.tracks = blueprint.tracks;
    updateMixerGains(this.tracks);
    this.sections = blueprint.sections;
    this.activeSectionIndex = 0;
    this.selectedSlotIndex = null;
    this.playbackScope = blueprint.sections.length > 1 ? 'song' : 'section';
    this.creatorExpanded = false;

    const firstChord = blueprint.sections[0]?.chords?.[0];
    this.activeNotes = firstChord ? firstChord.notes : [];

    this.showToast(`Canción lista: ${blueprint.title}`);

    if (autoPlay) {
      await this.togglePlay();
    } else if (firstChord) {
      await previewChord(firstChord, this.timbre);
    }
  }

  async nextVariation(autoPlay = false) {
    this.variationCounter += 1;
    await this.generateSongFromFeeling({
      emotionId: this.emotionId,
      rootNote: this.rootNote,
      styleId: this.styleId,
      structure: this.structure,
      energy: this.energy,
      variationIndex: this.variationCounter,
      autoPlay
    });
  }

  varyActiveSection() {
    const sec = this.activeSection;
    if (!sec) return;
    this.stop();
    this.pushUndo();
    this.variationCounter += 1;
    const nextChords = generateSectionVariation({
      emotionId: this.emotionId,
      rootNote: this.rootNote,
      sectionKind: sec.kind || 'verse',
      maxSlots: sec.maxSlots,
      variationIndex: this.variationCounter
    });
    const nextMelody = generateSectionMelody({
      chords: nextChords,
      rootNote: this.rootNote,
      scaleType: this.activePack.type,
      sectionKind: sec.kind || 'verse',
      variationIndex: this.variationCounter
    });
    this.#updateSection(sec.id, { chords: nextChords, melody: nextMelody });
    this.selectedSlotIndex = null;
    const first = nextChords[0];
    this.activeNotes = first ? first.notes : [];
    if (first) previewChord(first, this.timbre);
    this.showToast(`Nueva variación para ${sec.name}`);
  }

  // Track mixer actions
  toggleTrackEnabled(trackId) {
    const t = this.tracks[trackId];
    if (!t) return;
    this.tracks = { ...this.tracks, [trackId]: { ...t, enabled: !t.enabled } };
    updateMixerGains(this.tracks);
  }

  toggleTrackSolo(trackId) {
    const t = this.tracks[trackId];
    if (!t) return;
    this.tracks = { ...this.tracks, [trackId]: { ...t, solo: !t.solo } };
    updateMixerGains(this.tracks);
  }

  setTrackVolume(trackId, volume) {
    const t = this.tracks[trackId];
    if (!t) return;
    const clamped = Math.max(0, Math.min(1, Number(volume)));
    this.tracks = { ...this.tracks, [trackId]: { ...t, volume: clamped } };
    updateMixerGains(this.tracks);
  }

  setTrackSound(trackId, sound) {
    const t = this.tracks[trackId];
    if (!t) return;
    this.tracks = { ...this.tracks, [trackId]: { ...t, sound } };
    if (trackId === 'keys') {
      this.timbre = sound;
    }
    if (this.isPlaying) {
      this.restartPlayback();
    }
  }

  setTrackPattern(trackId, pattern) {
    const t = this.tracks[trackId];
    if (!t) return;
    this.tracks = { ...this.tracks, [trackId]: { ...t, pattern } };
    if (trackId === 'keys') {
      this.groove = pattern;
    }
    if (this.isPlaying) {
      this.restartPlayback();
    }
  }

  setSectionIntensity(intensity) {
    const sec = this.activeSection;
    if (!sec) return;
    this.#updateSection(sec.id, { intensity });
    if (this.isPlaying) {
      this.restartPlayback();
    }
  }

  // Melody editor actions
  toggleMelodyCell(step, degreeIdx) {
    const sec = this.activeSection;
    if (!sec) return;
    const melody = Array.isArray(sec.melody) ? sec.melody : [];
    const existing = melody.find(
      (n) => n.degreeIdx === degreeIdx && step >= n.step && step < n.step + (n.durationSteps || 1)
    );

    if (existing) {
      this.#updateSection(sec.id, {
        melody: melody.filter((n) => n.id !== existing.id)
      });
      return;
    }

    const totalSteps = getTotalStepsForChords(sec.chords);
    const cleaned = melody.filter((n) => n.step !== step);
    const nextNote = cleaned
      .filter((n) => n.step > step)
      .sort((a, b) => a.step - b.step)[0];
    const maxFree = nextNote ? nextNote.step - step : totalSteps - step;
    const dur = Math.max(1, Math.min(this.melodyDrawDuration || 2, maxFree));

    const newNote = {
      id: createMelodyNoteId(),
      step,
      degreeIdx,
      octaveOffset: 0,
      durationSteps: dur,
      velocity: 0.86
    };
    this.#updateSection(sec.id, { melody: [...cleaned, newNote] });

    const midi = resolveMelodyNoteMidi(newNote, this.rootNote, this.activePack.type);
    previewLeadNote(midiToNoteName(midi), this.tracks.lead?.sound || 'warm_voice');
  }

  regenerateActiveMelody() {
    const sec = this.activeSection;
    if (!sec || !sec.chords.length) {
      this.showToast('Añade acordes primero para generar melodía');
      return;
    }
    this.pushUndo();
    this.variationCounter += 1;
    const nextMelody = generateSectionMelody({
      chords: sec.chords,
      rootNote: this.rootNote,
      scaleType: this.activePack.type,
      sectionKind: sec.kind || 'verse',
      variationIndex: this.variationCounter
    });
    this.#updateSection(sec.id, { melody: nextMelody });
    this.showToast(`Nueva melodía para ${sec.name}`);
  }

  clearActiveMelody() {
    const sec = this.activeSection;
    if (!sec) return;
    this.pushUndo();
    this.#updateSection(sec.id, { melody: [] });
  }

  shiftMelodyOctave(delta) {
    const sec = this.activeSection;
    if (!sec || !sec.melody?.length) return;
    this.pushUndo();
    const updated = sec.melody.map((n) => ({
      ...n,
      octaveOffset: Math.max(-1, Math.min(1, (n.octaveOffset || 0) + delta))
    }));
    this.#updateSection(sec.id, { melody: updated });
  }

  selectSlot(index) {
    const sec = this.activeSection;
    if (!sec || !sec.chords[index]) return;
    if (this.selectedSlotIndex === index) {
      this.selectedSlotIndex = null;
      return;
    }
    this.selectedSlotIndex = index;
    const ch = sec.chords[index];
    this.activeNotes = ch.notes;
    previewChord(ch, this.timbre);
  }

  clearSelection() {
    this.selectedSlotIndex = null;
  }

  async previewOption(chord) {
    this.activeNotes = chord.notes;
    await previewChord(chord, this.timbre);
  }

  async applyChordOption(option) {
    const sec = this.activeSection;
    if (!sec) return;
    this.pushUndo();

    const clone = { ...option, id: createChordId() };

    if (this.selectedSlotIndex !== null && sec.chords[this.selectedSlotIndex]) {
      const nextChords = [...sec.chords];
      nextChords[this.selectedSlotIndex] = {
        ...clone,
        durationBars: sec.chords[this.selectedSlotIndex].durationBars || 1
      };
      this.#updateSection(sec.id, { chords: nextChords });
      this.activeNotes = clone.notes;
      await previewChord(clone, this.timbre);
      return;
    }

    if (sec.chords.length >= sec.maxSlots) {
      this.showToast('Sección completa. Selecciona un compás para reemplazarlo o amplía a 8.');
      return;
    }

    const nextChords = [...sec.chords, clone];
    this.#updateSection(sec.id, { chords: nextChords });
    this.activeNotes = clone.notes;
    await previewChord(clone, this.timbre);
  }

  updateSelectedChord(overrides) {
    const sec = this.activeSection;
    const idx = this.selectedSlotIndex;
    if (!sec || idx === null || !sec.chords[idx]) return;
    this.pushUndo();

    const prevMidi = idx > 0 ? sec.chords[idx - 1].midiNotes : null;
    const updated = rebuildChordWithParams(
      sec.chords[idx],
      this.rootNote,
      this.emotionId,
      overrides,
      prevMidi
    );
    const nextChords = [...sec.chords];
    nextChords[idx] = updated;
    this.#updateSection(sec.id, { chords: nextChords });
    this.activeNotes = updated.notes;
    previewChord(updated, this.timbre);
  }

  moveSlot(index, direction) {
    const sec = this.activeSection;
    if (!sec) return;
    const target = index + direction;
    if (target < 0 || target >= sec.chords.length) return;
    this.pushUndo();
    const nextChords = [...sec.chords];
    const [item] = nextChords.splice(index, 1);
    nextChords.splice(target, 0, item);
    this.#updateSection(sec.id, { chords: nextChords });
    if (this.selectedSlotIndex === index) {
      this.selectedSlotIndex = target;
    }
  }

  duplicateSlot(index) {
    const sec = this.activeSection;
    if (!sec || !sec.chords[index]) return;
    if (sec.chords.length >= sec.maxSlots) {
      if (sec.maxSlots < 8) {
        this.#updateSection(sec.id, { maxSlots: 8 });
      } else {
        this.showToast('La sección ya tiene el máximo de 8 compases');
        return;
      }
    }
    this.pushUndo();
    const copy = { ...sec.chords[index], id: createChordId() };
    const nextChords = [...sec.chords];
    nextChords.splice(index + 1, 0, copy);
    this.#updateSection(sec.id, { chords: nextChords });
    this.selectedSlotIndex = index + 1;
    previewChord(copy, this.timbre);
  }

  removeSlot(index) {
    const sec = this.activeSection;
    if (!sec || !sec.chords[index]) return;
    this.pushUndo();
    const nextChords = sec.chords.filter((_, i) => i !== index);
    this.#updateSection(sec.id, { chords: nextChords });
    if (this.selectedSlotIndex === index) {
      this.selectedSlotIndex = null;
    } else if (this.selectedSlotIndex !== null && this.selectedSlotIndex > index) {
      this.selectedSlotIndex -= 1;
    }
    const last = nextChords[nextChords.length - 1];
    this.activeNotes = last ? last.notes : [];
  }

  clearActiveSection() {
    const sec = this.activeSection;
    if (!sec || sec.chords.length === 0) return;
    this.stop();
    this.pushUndo();
    this.#updateSection(sec.id, { chords: [], melody: [] });
    this.selectedSlotIndex = null;
    this.activeNotes = [];
  }

  setSectionSlots(count) {
    const sec = this.activeSection;
    if (!sec) return;
    const nextCount = count === 8 ? 8 : 4;
    if (sec.chords.length > nextCount) {
      this.pushUndo();
      const nextChords = sec.chords.slice(0, nextCount);
      const maxStep = getTotalStepsForChords(nextChords);
      this.#updateSection(sec.id, {
        maxSlots: nextCount,
        chords: nextChords,
        melody: (sec.melody || []).filter((n) => n.step < maxStep)
      });
      if (this.selectedSlotIndex !== null && this.selectedSlotIndex >= nextCount) {
        this.selectedSlotIndex = null;
      }
    } else {
      this.#updateSection(sec.id, { maxSlots: nextCount });
    }
  }

  selectSection(index) {
    if (index < 0 || index >= this.sections.length) return;
    this.activeSectionIndex = index;
    this.selectedSlotIndex = null;
    const last = this.sections[index].chords[this.sections[index].chords.length - 1];
    this.activeNotes = last ? last.notes : [];
  }

  addSection(kind = 'chorus', presetName = null) {
    this.pushUndo();
    const names = {
      verse: 'Verso',
      prechorus: 'Pre-coro',
      chorus: 'Coro',
      bridge: 'Puente',
      outro: 'Outro'
    };
    const base = presetName || names[kind] || 'Sección';
    const sameCount = this.sections.filter((s) => s.kind === kind).length;
    const label = sameCount > 0 ? `${base} ${sameCount + 1}` : base;
    const intensity = kind === 'chorus' ? 'full' : kind === 'verse' ? 'soft' : 'medium';
    const newSec = makeSection(label, kind, 4, [], '', [], intensity);
    this.sections = [...this.sections, newSec];
    this.activeSectionIndex = this.sections.length - 1;
    this.selectedSlotIndex = null;
    this.activeNotes = [];
  }

  duplicateSection(index) {
    const src = this.sections[index];
    if (!src) return;
    this.pushUndo();
    const clonedChords = src.chords.map((c) => ({ ...c, id: createChordId() }));
    const clonedMelody = (src.melody || []).map((m) => ({ ...m, id: createMelodyNoteId() }));
    const copy = makeSection(
      `${src.name} (copia)`,
      src.kind,
      src.maxSlots,
      clonedChords,
      src.lyrics,
      clonedMelody,
      src.intensity || 'medium'
    );
    const next = [...this.sections];
    next.splice(index + 1, 0, copy);
    this.sections = next;
    this.activeSectionIndex = index + 1;
    this.selectedSlotIndex = null;
  }

  renameSection(index, name) {
    const sec = this.sections[index];
    if (!sec) return;
    const clean = name.trim() || sec.name;
    this.#updateSection(sec.id, { name: clean });
  }

  removeSection(index) {
    if (this.sections.length <= 1) return;
    this.stop();
    this.pushUndo();
    this.sections = this.sections.filter((_, i) => i !== index);
    this.activeSectionIndex = Math.min(this.activeSectionIndex, this.sections.length - 1);
    this.selectedSlotIndex = null;
  }

  updateSectionLyrics(lyrics) {
    const sec = this.activeSection;
    if (!sec) return;
    this.#updateSection(sec.id, { lyrics });
  }

  #buildPlaybackItems() {
    const items = [];
    const targetSections =
      this.playbackScope === 'song' ? this.sections : [this.activeSection].filter(Boolean);

    for (const sec of targetSections) {
      let stepCursor = 0;
      sec.chords.forEach((chord, slotIndex) => {
        const chordSteps = Math.max(4, Math.round((chord.durationBars || 1) * STEPS_PER_BAR));
        items.push({
          sectionId: sec.id,
          slotIndex,
          chord,
          intensity: sec.intensity || 'medium',
          sectionKind: sec.kind || 'verse',
          sectionLength: sec.chords.length,
          sectionMelody: sec.melody || [],
          chordStartStep: stepCursor
        });
        stepCursor += chordSteps;
      });
    }
    return items;
  }

  async restartPlayback() {
    const items = this.#buildPlaybackItems();
    if (!items.length) return;
    this.samplesLoading = true;
    try {
      await ensureTrackSamplers(this.tracks);
    } finally {
      this.samplesLoading = false;
    }
    this.isPlaying = true;
    await startPlayback({
      items,
      bpm: this.bpm,
      timbre: this.timbre,
      groove: this.groove,
      tracks: this.tracks,
      rootNote: this.rootNote,
      scaleType: this.activePack.type,
      autoDynamics: this.autoDynamics,
      loop: this.loop,
      metronome: this.metronome,
      onStep: ({ sectionId, slotIndex, chord, melodyStep }) => {
        this.playingLocation = { sectionId, slotIndex };
        this.playingMelodyStep = melodyStep ?? null;
        this.activeNotes = chord.notes;
        const secIdx = this.sections.findIndex((s) => s.id === sectionId);
        if (secIdx !== -1 && secIdx !== this.activeSectionIndex && this.playbackScope === 'song') {
          this.activeSectionIndex = secIdx;
        }
      },
      onStop: () => {
        this.isPlaying = false;
        this.playingLocation = null;
        this.playingMelodyStep = null;
        this.activeNotes = [];
        if (this.isRecordingVocal) {
          this.stopVocalRecording();
        }
      }
    });
  }

  async startVocalRecording() {
    if (this.isRecordingVocal) return;
    if (!isMicSupported()) {
      this.showToast('Este navegador no permite grabar micrófono');
      return;
    }
    if (!this.hasAnyChords) {
      this.showToast('Arma o añade acordes antes de grabar tu voz');
      return;
    }

    this.stop();
    this.samplesLoading = true;
    try {
      await ensureTrackSamplers(this.tracks);
    } finally {
      this.samplesLoading = false;
    }

    try {
      const session = await startMicCapture();
      this.#micSession = session;

      if (this.countInEnabled) {
        await playCountIn(this.bpm, (b) => {
          this.countInBeat = b;
        });
      }

      this.isRecordingVocal = true;
      this.recordingElapsedSec = 0;
      const started = performance.now();
      this.#recTimer = setInterval(() => {
        this.recordingElapsedSec = (performance.now() - started) / 1000;
      }, 100);

      // Play once cleanly alongside mic recording without overwriting take on loop
      const prevLoop = this.loop;
      this.loop = false;
      await this.restartPlayback();
      this.loop = prevLoop;
    } catch (err) {
      this.countInBeat = 0;
      this.isRecordingVocal = false;
      this.showToast(err?.message || 'No se pudo acceder al micrófono');
    }
  }

  async stopVocalRecording() {
    if (!this.isRecordingVocal && !this.#micSession) return;
    if (this.#recTimer) {
      clearInterval(this.#recTimer);
      this.#recTimer = null;
    }
    this.isRecordingVocal = false;
    this.stop();

    if (this.#micSession) {
      const { url, durationSec } = await this.#micSession.stop();
      this.#micSession = null;
      if (this.vocalUrl) {
        URL.revokeObjectURL(this.vocalUrl);
      }
      this.vocalUrl = url;
      this.vocalDurationSec = durationSec;
      await loadVocalTake(url);
      this.tracks = { ...this.tracks, vocal: { ...this.tracks.vocal, enabled: true } };
      updateMixerGains(this.tracks);
      this.showToast('Toma vocal lista y sincronizada con la banda');
    }
  }

  clearVocalRecording() {
    clearVocalTake();
    if (this.vocalUrl) {
      URL.revokeObjectURL(this.vocalUrl);
    }
    this.vocalUrl = null;
    this.vocalDurationSec = 0;
    this.showToast('Toma vocal eliminada');
  }

  downloadVocalTake() {
    if (!this.vocalUrl) return;
    const link = document.createElement('a');
    link.href = this.vocalUrl;
    const slug = (this.title || 'acorda-voz').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `${slug}-voz.webm`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  #getSongAudioSignature() {
    return JSON.stringify({
      rootNote: this.rootNote,
      emotionId: this.emotionId,
      bpm: this.bpm,
      tracks: this.tracks,
      autoDynamics: this.autoDynamics,
      playbackScope: this.playbackScope,
      vocalUrl: this.vocalUrl,
      sections: this.sections.map((s) => ({
        id: s.id,
        intensity: s.intensity,
        chords: s.chords.map((c) => [c.chordName, c.durationBars, c.inversion, c.bassMidi]),
        melody: s.melody
      }))
    });
  }

  async captureMixWavBlob() {
    const items = this.#buildPlaybackItems();
    if (!items.length) {
      throw new Error('Añade acordes antes de generar la maqueta');
    }

    const sig = this.#getSongAudioSignature();
    if (this.#lastDemoWav && this.#lastDemoSignature === sig) {
      return this.#lastDemoWav;
    }

    this.stop();
    this.isExportingAudio = true;
    this.samplesLoading = true;
    try {
      await ensureTrackSamplers(this.tracks);
      this.samplesLoading = false;
      this.isPlaying = true;

      const rawBlob = await recordFullAudioMix({
        items,
        bpm: this.bpm,
        timbre: this.timbre,
        groove: this.groove,
        tracks: this.tracks,
        rootNote: this.rootNote,
        scaleType: this.activePack.type,
        autoDynamics: this.autoDynamics,
        metronome: false,
        onStep: ({ sectionId, slotIndex, chord, melodyStep }) => {
          this.playingLocation = { sectionId, slotIndex };
          this.playingMelodyStep = melodyStep ?? null;
          this.activeNotes = chord.notes;
        },
        onStop: () => {
          this.isPlaying = false;
          this.playingLocation = null;
          this.playingMelodyStep = null;
          this.activeNotes = [];
        }
      });

      const converted = await convertAudioBlobToWav(rawBlob);
      this.#lastDemoWav = converted;
      this.#lastDemoSignature = sig;
      return converted;
    } finally {
      this.samplesLoading = false;
      this.isExportingAudio = false;
    }
  }

  async exportMixAudio() {
    if (this.isExportingAudio) return;
    if (!this.#buildPlaybackItems().length) {
      this.showToast('Añade acordes antes de exportar el audio');
      return;
    }

    try {
      this.showToast('Grabando mezcla completa en audio...');
      const { blob, extension } = await this.captureMixWavBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const slug = (this.title || 'acorda').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      link.download = `${slug}-maqueta.${extension}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.showToast(`Maqueta .${extension.toUpperCase()} descargada`);
    } catch {
      this.showToast('No se pudo exportar el audio');
    }
  }

  async togglePlay() {
    if (this.isPlaying) {
      this.stop();
      return;
    }

    const items = this.#buildPlaybackItems();
    if (items.length === 0) {
      this.showToast('Añade al menos un acorde para reproducir');
      return;
    }

    await this.restartPlayback();
  }

  stop() {
    stopPlayback();
    this.isPlaying = false;
    this.playingLocation = null;
    this.playingMelodyStep = null;
  }

  exportMidi() {
    const targetSections =
      this.playbackScope === 'song' ? this.sections : [this.activeSection].filter(Boolean);
    const chords = targetSections.flatMap((s) => s.chords);
    if (!chords.length) {
      this.showToast('No hay acordes para exportar');
      return;
    }
    const slug = (this.title || 'acorda')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadMidi({
      chords,
      sections: targetSections,
      tracks: this.tracks,
      rootNote: this.rootNote,
      scaleType: this.activePack.type,
      bpm: this.bpm,
      groove: this.groove,
      filename: `${slug || 'acorda'}-${this.rootNote}.mid`,
      title: this.title || 'Acorda Cancion'
    });
    this.showToast('Archivo MIDI multipista descargado');
  }

  async triggerUserNote(noteName) {
    if (!this.userPlayedNotes.includes(noteName)) {
      this.userPlayedNotes = [...this.userPlayedNotes, noteName];
    }
    await playMelodyNote(noteName, '4n');
  }

  releaseUserNote(noteName) {
    this.userPlayedNotes = this.userPlayedNotes.filter((n) => n !== noteName);
  }

  loadState(data) {
    if (!data || !Array.isArray(data.sections) || data.sections.length === 0) return;
    this.stop();
    this.title = data.title || 'Idea sin título';
    this.rootNote = data.rootNote || 'C';
    this.emotionId = emotionPacks[data.emotionId] ? data.emotionId : 'melancholy';
    this.bpm = Number(data.bpm) || 110;
    this.timbre = data.timbre || 'piano';
    this.groove = data.groove || 'arpeggio';
    this.complexity = data.complexity || 'triad';
    this.styleId = data.styleId || getDefaultStyleForEmotion(this.emotionId);
    this.structure = data.structure || (data.sections.length > 1 ? 'full' : 'quick');
    this.energy = data.energy || 'medium';
    const defaultTracks = createDefaultTracksForStyle(this.styleId);
    this.tracks = data.tracks
      ? {
          ...defaultTracks,
          ...data.tracks,
          guitar: data.tracks.guitar || defaultTracks.guitar,
          vocal: data.tracks.vocal || defaultTracks.vocal
        }
      : defaultTracks;
    updateMixerGains(this.tracks);
    this.sections = data.sections.map((s) => ({
      ...s,
      intensity: s.intensity || (s.kind === 'chorus' ? 'full' : s.kind === 'verse' ? 'soft' : 'medium'),
      melody: Array.isArray(s.melody) ? s.melody : []
    }));
    this.activeSectionIndex = 0;
    this.selectedSlotIndex = null;
    this.creatorExpanded = false;
    this.undoStack = [];
    const firstChord = this.sections[0]?.chords?.[0];
    this.activeNotes = firstChord ? firstChord.notes : [];
  }

  resetNewSong() {
    this.stop();
    this.title = 'Nueva Canción';
    this.rootNote = 'C';
    this.emotionId = 'melancholy';
    this.styleId = 'intimo';
    this.bpm = emotionPacks.melancholy.defaultBpm;
    this.timbre = emotionPacks.melancholy.defaultTimbre;
    this.groove = emotionPacks.melancholy.defaultGroove;
    this.tracks = createDefaultTracksForStyle('intimo');
    updateMixerGains(this.tracks);
    this.sections = [createInitialSection()];
    this.activeSectionIndex = 0;
    this.selectedSlotIndex = null;
    this.creatorExpanded = true;
    this.undoStack = [];
    const firstChord = this.sections[0]?.chords?.[0];
    this.activeNotes = firstChord ? firstChord.notes : [];
  }

  #updateSection(sectionId, patch) {
    this.sections = this.sections.map((s) => (s.id === sectionId ? { ...s, ...patch } : s));
  }
}

export const studio = new SongStudio();
