<script>
  import { CHROMATIC_SHARP, formatNoteDisplay } from './harmony.js';
  import { studio } from './songStore.svelte.js';
  import Icons from './Icons.svelte';

  const OCTAVES = [3, 4, 5];

  const QWERTY_BY_NOTE_IN_OCTAVE = {
    'C': 'A',
    'C#': 'W',
    'D': 'S',
    'D#': 'E',
    'E': 'D',
    'F': 'F',
    'F#': 'T',
    'G': 'G',
    'G#': 'Y',
    'A': 'H',
    'A#': 'U',
    'B': 'J'
  };

  let keys = $derived.by(() => {
    const list = [];
    for (const octave of OCTAVES) {
      CHROMATIC_SHARP.forEach((note, pc) => {
        list.push({
          id: `${note}${octave}`,
          note,
          display: formatNoteDisplay(note),
          octave,
          pc,
          isBlack: note.includes('#'),
          qwerty:
            octave === studio.qwertyOctave
              ? QWERTY_BY_NOTE_IN_OCTAVE[note]
              : octave === studio.qwertyOctave + 1 && note === 'C'
                ? 'K'
                : null
        });
      });
    }
    return list;
  });

  let isPointerDown = $state(false);

  function handlePointerDown(noteId) {
    isPointerDown = true;
    studio.triggerUserNote(noteId);
  }

  function handlePointerEnter(noteId) {
    if (isPointerDown) {
      studio.triggerUserNote(noteId);
    }
  }

  function handlePointerUp(noteId) {
    isPointerDown = false;
    studio.releaseUserNote(noteId);
  }
</script>

<svelte:window
  onpointerup={() => {
    isPointerDown = false;
    studio.userPlayedNotes = [];
  }}
/>

<section class="piano-dock" aria-label="Piano interactivo y guía de melodía">
  <div class="piano-header">
    <div class="piano-title-group">
      <h4 class="dock-title">VOICING &amp; MELODÍA</h4>
      <span class="active-notes-readout mono">
        {#if studio.activeNotes.length > 0}
          {studio.activeNotes.map(formatNoteDisplay).join(' · ')}
        {:else}
          Toca las teclas o usa A–K para probar melodías
        {/if}
      </span>
    </div>

    <div class="piano-toggles">
      <button
        type="button"
        class="toggle-chip"
        class:active={studio.showScaleGuide}
        onclick={() => (studio.showScaleGuide = !studio.showScaleGuide)}
        aria-pressed={studio.showScaleGuide}
      >
        <span class="scale-dot-sample" aria-hidden="true"></span>
        Guía de escala ({formatNoteDisplay(studio.rootNote)})
      </button>

      <button
        type="button"
        class="toggle-chip"
        class:active={studio.showKeyHints}
        onclick={() => (studio.showKeyHints = !studio.showKeyHints)}
        aria-pressed={studio.showKeyHints}
      >
        <Icons name="keyboard" size={14} />
        Atajos A–K
      </button>
    </div>
  </div>

  <div class="piano-scroll">
    <div class="piano-keyboard" role="group" aria-label="Teclado de 3 octavas">
      {#each keys as key (key.id)}
        {@const isChordActive = studio.activeNotes.includes(key.id)}
        {@const isUserActive = studio.userPlayedNotes.includes(key.id)}
        {@const isInScale = studio.showScaleGuide && studio.scalePitchClasses.includes(key.pc)}

        <button
          type="button"
          class="key"
          class:black={key.isBlack}
          class:white={!key.isBlack}
          class:chord-active={isChordActive}
          class:user-active={isUserActive}
          class:in-scale={isInScale}
          aria-label={`Nota ${key.display}${key.octave}`}
          onpointerdown={() => handlePointerDown(key.id)}
          onpointerenter={() => handlePointerEnter(key.id)}
          onpointerup={() => handlePointerUp(key.id)}
          onpointerleave={() => studio.releaseUserNote(key.id)}
        >
          {#if isInScale && !isChordActive && !isUserActive}
            <span class="scale-dot" aria-hidden="true"></span>
          {/if}

          {#if isChordActive || isUserActive}
            <span class="note-tag mono">{key.display}{key.octave}</span>
          {:else if studio.showKeyHints && key.qwerty}
            <span class="qwerty-tag mono">{key.qwerty}</span>
          {:else if !key.isBlack && key.note === 'C'}
            <span class="c-marker mono">C{key.octave}</span>
          {/if}
        </button>
      {/each}
    </div>
  </div>
</section>

<style>
  .piano-dock {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    padding: 1rem 1.25rem 1.15rem;
    box-shadow: var(--shadow-card);
  }

  .piano-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.85rem;
  }

  .piano-title-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .dock-title {
    margin: 0;
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 0.12em;
    color: var(--text-muted);
  }

  .active-notes-readout {
    font-size: 0.8rem;
    color: var(--text-secondary);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
  }

  .piano-toggles {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .toggle-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 32px;
    padding: 0 0.65rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
    color: var(--text-secondary);
    font-size: 0.76rem;
    font-weight: 600;
    transition: all var(--transition-fast);
  }

  .toggle-chip:hover {
    color: var(--text-primary);
    border-color: var(--border-strong);
  }

  .toggle-chip.active {
    background: var(--accent-soft);
    border-color: var(--accent-border);
    color: var(--text-primary);
  }

  .scale-dot-sample {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
  }

  .piano-scroll {
    width: 100%;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  .piano-keyboard {
    display: flex;
    position: relative;
    height: 144px;
    min-width: 780px;
    width: 100%;
    background: var(--bg-recessed);
    padding: 6px;
    border-radius: var(--radius-lg);
    border: 1px solid var(--border-subtle);
    user-select: none;
    touch-action: none;
  }

  .key {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    padding: 0 0 8px;
    border-radius: 0 0 6px 6px;
    transition: background-color 80ms ease, transform 60ms ease;
  }

  .key.white {
    flex: 1;
    height: 100%;
    background: linear-gradient(180deg, #e7e7ec 0%, #f8f8fa 100%);
    border: 1px solid #23232a;
    z-index: 1;
  }

  .key.white:hover {
    background: #ffffff;
  }

  .key.black {
    width: 24px;
    height: 62%;
    margin-left: -12px;
    margin-right: -12px;
    z-index: 2;
    background: linear-gradient(180deg, #24242c 0%, #121216 100%);
    border: 1px solid #09090b;
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.55), inset 0 -2px 3px rgba(255, 255, 255, 0.08);
  }

  .key.black:hover {
    background: linear-gradient(180deg, #2f2f39 0%, #18181f 100%);
  }

  .key.white.chord-active {
    background: var(--accent);
    box-shadow: inset 0 -6px 14px rgba(0, 0, 0, 0.2);
  }

  .key.black.chord-active {
    background: var(--accent);
    border-color: var(--accent);
  }

  .key.white.user-active {
    background: #e0f2fe;
    transform: translateY(2px);
  }

  .key.black.user-active {
    background: #38bdf8;
    transform: translateY(2px);
  }

  .scale-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
    opacity: 0.55;
    margin-bottom: 4px;
  }

  .note-tag {
    font-size: 0.65rem;
    font-weight: 700;
    color: var(--accent-ink);
    background: rgba(255, 255, 255, 0.32);
    padding: 1px 4px;
    border-radius: 4px;
  }

  .key.user-active .note-tag {
    color: #0e0e11;
  }

  .qwerty-tag {
    font-size: 0.65rem;
    font-weight: 700;
    color: #52525b;
  }

  .key.black .qwerty-tag {
    color: #a1a1aa;
  }

  .c-marker {
    font-size: 0.64rem;
    font-weight: 600;
    color: #71717a;
  }
</style>
