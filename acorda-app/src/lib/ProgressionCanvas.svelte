<script>
  import { studio } from './songStore.svelte.js';
  import Icons from './Icons.svelte';

  function formatBarsLabel(bars) {
    if (bars === 0.5) return '½ c.';
    if (bars === 2) return '2 c.';
    return '1 c.';
  }

  function copyProgressionText() {
    const lines = studio.sections
      .filter((s) => s.chords.length > 0)
      .map((s) => {
        const chords = s.chords.map((c) => c.chordName).join(' | ');
        const lyrics = s.lyrics?.trim() ? `\n${s.lyrics.trim()}` : '';
        return `[${s.name}]\n| ${chords} |${lyrics}`;
      });

    if (lines.length === 0) {
      studio.showToast('No hay acordes para copiar');
      return;
    }

    const header = `${studio.title} — ${studio.rootNote} (${studio.activePack.name}) · ${studio.bpm} BPM\n\n`;
    navigator.clipboard?.writeText(header + lines.join('\n\n'));
    studio.showToast('Cifrado copiado al portapapeles');
  }
</script>

<section class="canvas-panel" aria-label="Lienzo de progresión">
  <div class="canvas-header">
    <div class="canvas-meta">
      <h2 class="section-heading">
        {studio.activeSection.name}
        <span class="badge-mode">
          {studio.showTheory ? studio.activePack.tagline : studio.activePack.humanTagline}
        </span>
      </h2>
    </div>

    <div class="canvas-tools">
      <button
        type="button"
        class="tool-btn accent"
        onclick={() => studio.varyActiveSection()}
        title="Probar otra secuencia de acordes en esta sección"
      >
        <Icons name="sparkles" size={14} />
        <span>Variar sección</span>
      </button>

      <div class="slot-toggle" role="group" aria-label="Cantidad de compases">
        <button
          type="button"
          class:active={studio.activeSection.maxSlots === 4}
          onclick={() => studio.setSectionSlots(4)}
        >
          4 compases
        </button>
        <button
          type="button"
          class:active={studio.activeSection.maxSlots === 8}
          onclick={() => studio.setSectionSlots(8)}
        >
          8 compases
        </button>
      </div>

      <button
        type="button"
        class="tool-btn"
        onclick={() => studio.undo()}
        disabled={studio.undoStack.length === 0}
        title="Deshacer (Ctrl+Z)"
      >
        <Icons name="undo" size={14} />
        <span>Deshacer</span>
      </button>

      <button
        type="button"
        class="tool-btn"
        onclick={copyProgressionText}
        disabled={!studio.hasAnyChords}
        title="Copiar cifrado como texto"
      >
        <Icons name="copy" size={14} />
        <span>Copiar</span>
      </button>

      <button
        type="button"
        class="tool-btn danger"
        onclick={() => studio.clearActiveSection()}
        disabled={studio.activeSection.chords.length === 0}
        title="Vaciar compases de esta sección"
      >
        <Icons name="trash" size={14} />
        <span>Limpiar</span>
      </button>
    </div>
  </div>

  <div class="slots-grid" class:eight={studio.activeSection.maxSlots === 8}>
    {#each Array(studio.activeSection.maxSlots) as _, i}
      {@const chord = studio.activeSection.chords[i]}
      {@const isSelected = studio.selectedSlotIndex === i}
      {@const isPlayingThis =
        studio.isPlaying &&
        studio.playingLocation?.sectionId === studio.activeSection.id &&
        studio.playingLocation?.slotIndex === i}
      {@const isNextTarget = !chord && i === studio.activeSection.chords.length && studio.selectedSlotIndex === null}

      {#if chord}
        <div
          class="chord-card"
          class:selected={isSelected}
          class:playing={isPlayingThis}
          data-role={chord.role}
        >
          <div class="card-top">
            <span class="bar-index mono">{i + 1}</span>
            <div class="card-mini-actions">
              <button
                type="button"
                class="mini-btn"
                onclick={(e) => {
                  e.stopPropagation();
                  studio.previewOption(chord);
                }}
                aria-label={`Escuchar ${chord.chordName}`}
                title="Escuchar acorde"
              >
                <Icons name="volume" size={13} />
              </button>
              <button
                type="button"
                class="mini-btn remove"
                onclick={(e) => {
                  e.stopPropagation();
                  studio.removeSlot(i);
                }}
                aria-label={`Quitar ${chord.chordName}`}
                title="Quitar acorde"
              >
                <Icons name="close" size={13} />
              </button>
            </div>
          </div>

          <button
            type="button"
            class="card-body"
            onclick={() => studio.selectSlot(i)}
            aria-pressed={isSelected}
            title="Haz clic para personalizar este acorde"
          >
            <span class="chord-name">{chord.chordName}</span>
            {#if studio.showTheory}
              <span class="chord-numeral mono">
                {chord.numeral}
                {#if chord.inversion > 0}
                  · {chord.inversion}ª inv
                {/if}
              </span>
            {/if}
          </button>

          <div class="card-footer">
            <span class="chord-fn">
              {studio.showTheory ? chord.functionName : chord.humanFunction || chord.functionName}
            </span>
            <span class="chord-dur mono">{formatBarsLabel(chord.durationBars)}</span>
          </div>
          <div class="role-bar" aria-hidden="true"></div>
        </div>
      {:else}
        <div class="empty-slot" class:next-target={isNextTarget}>
          <span class="bar-index mono">{i + 1}</span>
          <span class="empty-hint">
            {isNextTarget ? 'Elige un acorde →' : 'Compás libre'}
          </span>
        </div>
      {/if}
    {/each}
  </div>
</section>

<style>
  .canvas-panel {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    padding: 1.25rem;
    box-shadow: var(--shadow-card);
  }

  .canvas-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .section-heading {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.6rem;
    color: var(--text-primary);
  }

  .badge-mode {
    font-size: 0.72rem;
    font-weight: 500;
    color: var(--text-secondary);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
  }

  .canvas-tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
  }

  .slot-toggle {
    display: inline-flex;
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 2px;
  }

  .slot-toggle button {
    border: none;
    background: transparent;
    color: var(--text-muted);
    font-size: 0.75rem;
    font-weight: 600;
    padding: 0.35rem 0.6rem;
    border-radius: 7px;
    transition: all var(--transition-fast);
  }

  .slot-toggle button.active {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .tool-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 34px;
    padding: 0 0.65rem;
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    font-size: 0.78rem;
    font-weight: 600;
    transition: all var(--transition-fast);
  }

  .tool-btn:hover:not(:disabled) {
    background: var(--bg-hover);
    color: var(--text-primary);
    border-color: var(--border-strong);
  }

  .tool-btn.accent {
    border-color: var(--accent-border);
    background: var(--accent-soft);
    color: var(--accent);
  }

  .tool-btn.accent:hover {
    filter: brightness(1.1);
  }

  .tool-btn.danger:hover:not(:disabled) {
    background: var(--danger-soft);
    border-color: rgba(248, 113, 113, 0.35);
    color: var(--danger);
  }

  .tool-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .slots-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.75rem;
  }

  .chord-card {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 146px;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    overflow: hidden;
    transition: transform var(--transition-fast), border-color var(--transition-fast), box-shadow var(--transition-fast);
  }

  .chord-card:hover {
    transform: translateY(-2px);
    border-color: var(--border-strong);
  }

  .chord-card.selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent), 0 8px 24px rgba(0, 0, 0, 0.4);
  }

  .chord-card.playing {
    border-color: var(--accent);
    background: linear-gradient(180deg, var(--accent-soft) 0%, var(--bg-elevated) 70%);
    box-shadow: 0 0 22px var(--accent-soft);
  }

  .card-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 0.6rem 0;
  }

  .bar-index {
    font-size: 0.7rem;
    font-weight: 700;
    color: var(--text-muted);
  }

  .card-mini-actions {
    display: flex;
    gap: 0.2rem;
    opacity: 0.72;
    transition: opacity var(--transition-fast);
  }

  .chord-card:hover .card-mini-actions,
  .chord-card.selected .card-mini-actions {
    opacity: 1;
  }

  .mini-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border-radius: var(--radius-sm);
    border: none;
    background: transparent;
    color: var(--text-secondary);
  }

  .mini-btn:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .mini-btn.remove:hover {
    background: var(--danger-soft);
    color: var(--danger);
  }

  .card-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 0.25rem;
    background: transparent;
    border: none;
    padding: 0.4rem 0.5rem;
    text-align: center;
  }

  .chord-name {
    font-size: 1.55rem;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: var(--text-primary);
    line-height: 1.1;
  }

  .chord-numeral {
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-secondary);
  }

  .card-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 0.65rem 0.55rem;
    font-size: 0.7rem;
    color: var(--text-muted);
  }

  .chord-fn {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 72%;
  }

  .role-bar {
    height: 3px;
    width: 100%;
    background: var(--role-tonic);
  }

  .chord-card[data-role='subdominant'] .role-bar {
    background: var(--role-subdominant);
  }
  .chord-card[data-role='dominant'] .role-bar {
    background: var(--role-dominant);
  }
  .chord-card[data-role='twist'] .role-bar {
    background: var(--role-twist);
  }

  .empty-slot {
    min-height: 146px;
    border-radius: var(--radius-lg);
    border: 1px dashed var(--border-strong);
    background: var(--bg-recessed);
    padding: 0.6rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: flex-start;
  }

  .empty-slot.next-target {
    border-color: var(--accent-border);
    background: var(--accent-soft);
  }

  .empty-hint {
    align-self: center;
    margin: auto 0;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-muted);
    text-align: center;
  }

  .empty-slot.next-target .empty-hint {
    color: var(--accent);
  }

  @media (max-width: 720px) {
    .slots-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
