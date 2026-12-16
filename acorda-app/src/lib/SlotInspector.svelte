<script>
  import { COMPLEXITY_OPTIONS, CHROMATIC_SHARP, formatNoteDisplay } from './harmony.js';
  import { studio } from './songStore.svelte.js';
  import Icons from './Icons.svelte';

  const DURATIONS = [
    { value: 0.5, label: 'Rápido (½)' },
    { value: 1, label: 'Normal (1)' },
    { value: 2, label: 'Largo (2)' }
  ];

  const OCTAVES = [
    { shift: -1, label: 'Grave' },
    { shift: 0, label: 'Normal' },
    { shift: 1, label: 'Agudo' }
  ];

  const INVERSIONS = [
    { value: 0, label: 'Fund.' },
    { value: 1, label: '1ª inv' },
    { value: 2, label: '2ª inv' }
  ];

  let showAdvanced = $state(false);
  let chord = $derived(studio.selectedChord);
  let idx = $derived(studio.selectedSlotIndex);
</script>

{#if chord && idx !== null}
  <section class="inspector-panel" aria-label="Editor del acorde seleccionado">
    <div class="inspector-head">
      <div class="inspector-title">
        <span class="slot-pill mono">Compás {idx + 1}</span>
        <strong>{chord.chordName}</strong>
        {#if studio.showTheory}
          <span class="notes-hint mono">{chord.notes.map(formatNoteDisplay).join(' · ')}</span>
        {:else}
          <span class="notes-hint">{chord.humanFunction || chord.functionName}</span>
        {/if}
      </div>

      <div class="inspector-order-actions">
        <button
          type="button"
          class="order-btn"
          onclick={() => studio.moveSlot(idx, -1)}
          disabled={idx === 0}
          aria-label="Mover acorde a la izquierda"
          title="Mover a la izquierda"
        >
          <Icons name="chevronLeft" size={14} />
        </button>
        <button
          type="button"
          class="order-btn"
          onclick={() => studio.moveSlot(idx, 1)}
          disabled={idx >= studio.activeSection.chords.length - 1}
          aria-label="Mover acorde a la derecha"
          title="Mover a la derecha"
        >
          <Icons name="chevronRight" size={14} />
        </button>
        <button
          type="button"
          class="order-btn"
          onclick={() => studio.duplicateSlot(idx)}
          title="Duplicar acorde"
        >
          <Icons name="copy" size={13} />
          <span>Duplicar</span>
        </button>
        <button
          type="button"
          class="order-btn close"
          onclick={() => studio.clearSelection()}
        >
          Listo
        </button>
      </div>
    </div>

    <div class="inspector-grid">
      <div class="insp-group full">
        <span class="insp-label">Carácter</span>
        <div class="mini-seg">
          {#each COMPLEXITY_OPTIONS as opt}
            <button
              type="button"
              class:active={chord.complexity === opt.id}
              onclick={() => studio.updateSelectedChord({ complexity: opt.id })}
              title={opt.hint}
            >
              {studio.showTheory ? opt.label : opt.humanLabel}
            </button>
          {/each}
        </div>
      </div>

      <div class="insp-group">
        <span class="insp-label">Duración</span>
        <div class="mini-seg">
          {#each DURATIONS as dur}
            <button
              type="button"
              class:active={(chord.durationBars || 1) === dur.value}
              onclick={() => studio.updateSelectedChord({ durationBars: dur.value })}
            >
              {dur.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="insp-group">
        <span class="insp-label">Altura</span>
        <div class="mini-seg">
          {#each OCTAVES as oct}
            <button
              type="button"
              class:active={(chord.octaveShift || 0) === oct.shift}
              onclick={() => studio.updateSelectedChord({ octaveShift: oct.shift })}
            >
              {oct.label}
            </button>
          {/each}
        </div>
      </div>
    </div>

    <div class="advanced-toggle-row">
      <button
        type="button"
        class="btn-advanced"
        onclick={() => (showAdvanced = !showAdvanced)}
        aria-expanded={showAdvanced || studio.showTheory}
      >
        <Icons name="sliders" size={13} />
        <span>
          {showAdvanced || studio.showTheory
            ? 'Ocultar ajustes avanzados'
            : 'Ajustes avanzados (inversión y bajo)'}
        </span>
      </button>
    </div>

    {#if showAdvanced || studio.showTheory}
      <div class="inspector-grid advanced-box">
        <div class="insp-group">
          <span class="insp-label">Inversión</span>
          <div class="mini-seg">
            {#each INVERSIONS as inv}
              <button
                type="button"
                class:active={(chord.inversion || 0) === inv.value}
                onclick={() => studio.updateSelectedChord({ inversion: inv.value })}
              >
                {inv.label}
              </button>
            {/each}
          </div>
        </div>

        <label class="slash-field">
          <span class="insp-label">Nota más grave (Bajo)</span>
          <select
            value={chord.slashBassPc === null ? 'auto' : String(chord.slashBassPc)}
            onchange={(e) => {
              const v = e.currentTarget.value;
              studio.updateSelectedChord({ slashBassPc: v === 'auto' ? null : Number(v) });
            }}
          >
            <option value="auto">
              Automática ({formatNoteDisplay(CHROMATIC_SHARP[chord.rootPc])})
            </option>
            {#each CHROMATIC_SHARP as noteName, pc}
              <option value={String(pc)}>{formatNoteDisplay(noteName)}</option>
            {/each}
          </select>
        </label>
      </div>
    {/if}
  </section>
{/if}

<style>
  .inspector-panel {
    background: var(--bg-surface);
    border: 1px solid var(--accent-border);
    border-radius: var(--radius-xl);
    padding: 1rem 1.25rem;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .inspector-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.65rem;
  }

  .inspector-title {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.55rem;
  }

  .slot-pill {
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--accent-ink);
    background: var(--accent);
    padding: 0.18rem 0.5rem;
    border-radius: 999px;
  }

  .notes-hint {
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .inspector-order-actions {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }

  .order-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    min-height: 30px;
    padding: 0 0.55rem;
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    font-size: 0.74rem;
    font-weight: 600;
  }

  .order-btn:hover:not(:disabled) {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .order-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .order-btn.close {
    color: var(--text-primary);
    border-color: var(--border-strong);
  }

  .inspector-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem 1rem;
  }

  .insp-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .insp-group.full {
    grid-column: 1 / -1;
  }

  .slash-field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .slash-field select {
    min-height: 32px;
    padding: 0 0.55rem;
    border-radius: var(--radius-sm);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    font-size: 0.78rem;
    font-weight: 600;
  }

  .slash-field select option {
    background: var(--bg-elevated);
  }

  .insp-label {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-muted);
  }

  .mini-seg {
    display: flex;
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    padding: 2px;
    gap: 2px;
  }

  .mini-seg button {
    flex: 1;
    min-height: 30px;
    padding: 0 0.45rem;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.74rem;
    font-weight: 600;
  }

  .mini-seg button.active {
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 700;
  }

  .advanced-toggle-row {
    display: flex;
    justify-content: flex-start;
  }

  .btn-advanced {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: transparent;
    border: none;
    padding: 0.2rem 0;
    font-size: 0.76rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .btn-advanced:hover {
    color: var(--text-primary);
  }

  .advanced-box {
    padding-top: 0.65rem;
    border-top: 1px dashed var(--border-subtle);
  }

  @media (max-width: 720px) {
    .inspector-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
