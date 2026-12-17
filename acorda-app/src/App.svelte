<script>
  import './app.css';
  import { onMount } from 'svelte';
  import { studio } from './lib/songStore.svelte.js';
  import {
    serializeSongSnapshot,
    encodeSongToHash,
    decodeSongFromHash,
    saveAutosave,
    loadAutosave
  } from './lib/persistence.js';
  import TransportBar from './lib/TransportBar.svelte';
  import FeelingStudio from './lib/FeelingStudio.svelte';
  import SectionTabs from './lib/SectionTabs.svelte';
  import ProgressionCanvas from './lib/ProgressionCanvas.svelte';
  import SlotInspector from './lib/SlotInspector.svelte';
  import SmartPalette from './lib/SmartPalette.svelte';
  import LyricsPad from './lib/LyricsPad.svelte';
  import BandMixer from './lib/BandMixer.svelte';
  import MelodyEditor from './lib/MelodyEditor.svelte';
  import VocalStudio from './lib/VocalStudio.svelte';
  import Piano from './lib/Piano.svelte';
  import LibraryModal from './lib/LibraryModal.svelte';
  import AiBridgeModal from './lib/AiBridgeModal.svelte';

  const QWERTY_OFFSETS = {
    a: ['C', 0],
    w: ['C#', 0],
    s: ['D', 0],
    e: ['D#', 0],
    d: ['E', 0],
    f: ['F', 0],
    t: ['F#', 0],
    g: ['G', 0],
    y: ['G#', 0],
    h: ['A', 0],
    u: ['A#', 0],
    j: ['B', 0],
    k: ['C', 1]
  };

  let libraryOpen = $state(false);
  let aiModalOpen = $state(false);
  let hydrated = $state(false);

  let activePackStyle = $derived(
    `--accent:${studio.activePack.accent};--accent-soft:${studio.activePack.accentSoft};--accent-border:${studio.activePack.accentBorder};--accent-ink:${studio.activePack.accentInk};`
  );

  onMount(() => {
    const fromHash = decodeSongFromHash(window.location.hash);
    if (fromHash) {
      studio.loadState(fromHash);
      studio.showToast('Canción cargada desde enlace compartido');
    } else {
      const saved = loadAutosave();
      if (saved) {
        studio.loadState(saved);
      }
    }
    hydrated = true;
  });

  $effect(() => {
    if (!hydrated) return;
    const snapshot = serializeSongSnapshot(studio);
    saveAutosave(snapshot);
  });

  async function handleShare() {
    const snapshot = serializeSongSnapshot(studio);
    const hash = encodeSongToHash(snapshot);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(fullUrl);
      studio.showToast('Enlace de la canción copiado al portapapeles');
    } catch {
      studio.showToast('Enlace actualizado en la barra de dirección');
    }
  }

  function isEditableTarget(target) {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  function resolveQwertyNote(key) {
    const entry = QWERTY_OFFSETS[key.toLowerCase()];
    if (!entry) return null;
    const [noteName, octAdd] = entry;
    const oct = Math.min(5, Math.max(3, studio.qwertyOctave + octAdd));
    return `${noteName}${oct}`;
  }

  function handleKeydown(event) {
    if (isEditableTarget(event.target)) return;

    if (event.key === 'Escape' && (libraryOpen || aiModalOpen)) {
      libraryOpen = false;
      aiModalOpen = false;
      return;
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      studio.undo();
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();
      studio.togglePlay();
      return;
    }

    if (['1', '2', '3', '4'].includes(event.key) && !event.metaKey && !event.ctrlKey) {
      const idx = Number(event.key) - 1;
      const opt = studio.contextualOptions.main[idx];
      if (opt) {
        event.preventDefault();
        studio.applyChordOption(opt);
      }
      return;
    }

    if (event.key.toLowerCase() === 'z' && !event.metaKey && !event.ctrlKey) {
      studio.qwertyOctave = Math.max(3, studio.qwertyOctave - 1);
      studio.showToast(`Teclado en octava C${studio.qwertyOctave}`);
      return;
    }

    if (event.key.toLowerCase() === 'x' && !event.metaKey && !event.ctrlKey) {
      studio.qwertyOctave = Math.min(5, studio.qwertyOctave + 1);
      studio.showToast(`Teclado en octava C${studio.qwertyOctave}`);
      return;
    }

    const mappedNote = resolveQwertyNote(event.key);
    if (mappedNote && !event.repeat && !event.metaKey && !event.ctrlKey) {
      studio.triggerUserNote(mappedNote);
    }
  }

  function handleKeyup(event) {
    const mappedNote = resolveQwertyNote(event.key);
    if (mappedNote) {
      studio.releaseUserNote(mappedNote);
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} onkeyup={handleKeyup} />

<div class="studio-root" style={activePackStyle}>
  <TransportBar
    onOpenLibrary={() => (libraryOpen = true)}
    onShare={handleShare}
    onOpenAiBridge={() => (aiModalOpen = true)}
  />

  <main class="workspace">
    <FeelingStudio />
    <SectionTabs />

    <div class="studio-tabs" role="tablist" aria-label="Vistas del estudio">
      <button
        type="button"
        role="tab"
        aria-selected={studio.activeTab === 'chords'}
        class:active={studio.activeTab === 'chords'}
        onclick={() => (studio.activeTab = 'chords')}
      >
        Acordes y Estructura
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={studio.activeTab === 'band'}
        class:active={studio.activeTab === 'band'}
        onclick={() => (studio.activeTab = 'band')}
      >
        Banda y Mezcla (6 pistas)
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={studio.activeTab === 'melody'}
        class:active={studio.activeTab === 'melody'}
        onclick={() => (studio.activeTab = 'melody')}
      >
        Melodía editable ({studio.activeSection.melody?.length || 0})
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={studio.activeTab === 'vocal'}
        class:active={studio.activeTab === 'vocal'}
        onclick={() => (studio.activeTab = 'vocal')}
      >
        Voz y Letra {studio.isRecordingVocal ? '●' : studio.vocalUrl ? '✓' : ''}
      </button>
    </div>

    {#if studio.activeTab === 'chords'}
      <div class="top-grid">
        <div class="canvas-column">
          <ProgressionCanvas />
          <SlotInspector />
          <LyricsPad />
        </div>
        <div class="palette-column">
          <SmartPalette />
        </div>
      </div>
    {:else if studio.activeTab === 'band'}
      <BandMixer />
    {:else if studio.activeTab === 'melody'}
      <MelodyEditor />
    {:else}
      <VocalStudio />
    {/if}

    <Piano />
  </main>

  <LibraryModal open={libraryOpen} onClose={() => (libraryOpen = false)} />
  <AiBridgeModal open={aiModalOpen} onClose={() => (aiModalOpen = false)} />

  {#if studio.toastMessage}
    <div class="toast" role="status" aria-live="polite">
      {studio.toastMessage}
    </div>
  {/if}
</div>

<style>
  .studio-root {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background:
      radial-gradient(900px 420px at 15% -10%, var(--accent-soft), transparent 65%),
      var(--bg-canvas);
  }

  .workspace {
    width: 100%;
    max-width: 1280px;
    margin: 0 auto;
    padding: 1.15rem 1.25rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .top-grid {
    display: grid;
    grid-template-columns: 1.25fr 1fr;
    gap: 1.1rem;
    align-items: start;
  }

  .canvas-column {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .studio-tabs {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    padding: 4px;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    align-self: flex-start;
  }

  .studio-tabs button {
    min-height: 38px;
    padding: 0 1rem;
    border: none;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.84rem;
    font-weight: 700;
    transition: all var(--transition-fast);
  }

  .studio-tabs button:hover {
    color: var(--text-primary);
  }

  .studio-tabs button.active {
    background: var(--accent);
    color: var(--accent-ink);
  }

  .toast {
    position: fixed;
    right: 1.25rem;
    bottom: 1.25rem;
    z-index: 80;
    background: var(--bg-elevated);
    border: 1px solid var(--accent-border);
    color: var(--text-primary);
    padding: 0.65rem 1rem;
    border-radius: var(--radius-md);
    font-size: 0.85rem;
    font-weight: 600;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
  }

  @media (max-width: 980px) {
    .top-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
