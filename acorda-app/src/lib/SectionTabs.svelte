<script>
  import { studio } from './songStore.svelte.js';
  import Icons from './Icons.svelte';

  const SECTION_PRESETS = [
    { kind: 'verse', label: 'Verso' },
    { kind: 'prechorus', label: 'Pre-coro' },
    { kind: 'chorus', label: 'Coro' },
    { kind: 'bridge', label: 'Puente' },
    { kind: 'outro', label: 'Outro' }
  ];

  let showPresetMenu = $state(false);
  let editingIndex = $state(null);
  let editingValue = $state('');

  function startRename(index, currentName) {
    editingIndex = index;
    editingValue = currentName;
  }

  function commitRename() {
    if (editingIndex !== null) {
      studio.renameSection(editingIndex, editingValue);
      editingIndex = null;
    }
  }
</script>

<nav class="sections-bar" aria-label="Secciones de la canción">
  <div class="tabs-scroll">
    {#each studio.sections as sec, i (sec.id)}
      {@const isActive = i === studio.activeSectionIndex}
      {@const isPlayingHere = studio.isPlaying && studio.playingLocation?.sectionId === sec.id}

      <div class="tab-pill" class:active={isActive} class:playing={isPlayingHere}>
        {#if editingIndex === i}
          <input
            type="text"
            class="rename-input"
            bind:value={editingValue}
            onblur={commitRename}
            onkeydown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') editingIndex = null;
            }}
            maxlength="24"
          />
        {:else}
          <button
            type="button"
            class="tab-btn"
            onclick={() => studio.selectSection(i)}
            ondblclick={() => startRename(i, sec.name)}
            title="Clic para abrir · Doble clic para renombrar"
          >
            <span class="tab-name">{sec.name}</span>
            <span class="tab-count mono">{sec.chords.length}/{sec.maxSlots}</span>
          </button>
        {/if}

        {#if isActive && studio.sections.length > 1}
          <button
            type="button"
            class="tab-close"
            onclick={() => studio.removeSection(i)}
            aria-label={`Eliminar sección ${sec.name}`}
            title="Eliminar sección"
          >
            <Icons name="close" size={12} />
          </button>
        {/if}
      </div>
    {/each}

    <div class="add-wrap">
      <button
        type="button"
        class="btn-add-section"
        onclick={() => (showPresetMenu = !showPresetMenu)}
        aria-expanded={showPresetMenu}
      >
        <Icons name="plus" size={14} />
        <span>Sección</span>
      </button>

      {#if showPresetMenu}
        <div class="preset-menu" role="menu">
          {#each SECTION_PRESETS as preset}
            <button
              type="button"
              role="menuitem"
              onclick={() => {
                studio.addSection(preset.kind, preset.label);
                showPresetMenu = false;
              }}
            >
              + {preset.label}
            </button>
          {/each}
          <div class="menu-divider"></div>
          <button
            type="button"
            role="menuitem"
            onclick={() => {
              studio.duplicateSection(studio.activeSectionIndex);
              showPresetMenu = false;
            }}
          >
            Duplicar sección actual
          </button>
        </div>
      {/if}
    </div>
  </div>

  <div class="bar-right">
    <div class="scope-switch" role="group" aria-label="Alcance de reproducción y exportación">
      <button
        type="button"
        class:active={studio.playbackScope === 'section'}
        onclick={() => (studio.playbackScope = 'section')}
      >
        Sección
      </button>
      <button
        type="button"
        class:active={studio.playbackScope === 'song'}
        onclick={() => (studio.playbackScope = 'song')}
      >
        Canción completa
      </button>
    </div>

    <button
      type="button"
      class="btn-lyrics"
      class:active={studio.showLyrics}
      onclick={() => (studio.showLyrics = !studio.showLyrics)}
      aria-pressed={studio.showLyrics}
    >
      <Icons name="lyrics" size={14} />
      <span>Letra</span>
    </button>
  </div>
</nav>

<style>
  .sections-bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    padding: 0.5rem 0.75rem;
  }

  .tabs-scroll {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }

  .tab-pill {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    border-radius: var(--radius-md);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    transition: all var(--transition-fast);
  }

  .tab-pill.active {
    background: var(--bg-elevated);
    border-color: var(--accent-border);
  }

  .tab-pill.playing {
    box-shadow: 0 0 0 1px var(--accent);
  }

  .tab-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    background: transparent;
    border: none;
    padding: 0.35rem 0.7rem;
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--text-secondary);
  }

  .tab-pill.active .tab-btn {
    color: var(--text-primary);
  }

  .tab-count {
    font-size: 0.7rem;
    color: var(--text-muted);
    background: rgba(255, 255, 255, 0.05);
    padding: 1px 5px;
    border-radius: 4px;
  }

  .tab-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    margin-right: 4px;
    border-radius: var(--radius-sm);
    border: none;
    background: transparent;
    color: var(--text-muted);
  }

  .tab-close:hover {
    background: var(--danger-soft);
    color: var(--danger);
  }

  .rename-input {
    width: 110px;
    margin: 2px 6px;
    padding: 2px 6px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--accent-border);
    background: var(--bg-canvas);
    font-size: 0.82rem;
    font-weight: 600;
  }

  .add-wrap {
    position: relative;
  }

  .btn-add-section {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 36px;
    padding: 0 0.7rem;
    border-radius: var(--radius-md);
    border: 1px dashed var(--border-strong);
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 600;
  }

  .btn-add-section:hover {
    border-color: var(--accent-border);
    color: var(--text-primary);
    background: var(--accent-soft);
  }

  .preset-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 40;
    min-width: 175px;
    background: var(--bg-elevated);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-md);
    padding: 0.35rem;
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .preset-menu button {
    text-align: left;
    background: transparent;
    border: none;
    border-radius: var(--radius-sm);
    padding: 0.45rem 0.6rem;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text-secondary);
  }

  .preset-menu button:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .menu-divider {
    height: 1px;
    background: var(--border-subtle);
    margin: 4px 0;
  }

  .bar-right {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .scope-switch {
    display: inline-flex;
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 2px;
  }

  .scope-switch button {
    border: none;
    background: transparent;
    color: var(--text-muted);
    font-size: 0.76rem;
    font-weight: 600;
    padding: 0.35rem 0.65rem;
    border-radius: 7px;
  }

  .scope-switch button.active {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .btn-lyrics {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 36px;
    padding: 0 0.75rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 600;
  }

  .btn-lyrics:hover {
    border-color: var(--border-strong);
    color: var(--text-primary);
  }

  .btn-lyrics.active {
    background: var(--accent-soft);
    border-color: var(--accent-border);
    color: var(--accent);
  }
</style>
