<script>
  import { COMPLEXITY_OPTIONS } from './harmony.js';
  import { studio } from './songStore.svelte.js';
  import Icons from './Icons.svelte';

  let isReplacing = $derived(studio.selectedSlotIndex !== null);
</script>

<aside class="palette-panel" aria-label="Paleta armónica inteligente">
  <div class="palette-top">
    <div>
      <h3 class="palette-title">Personalizar acordes</h3>
      <p class="palette-sub">
        {#if isReplacing}
          Cambiando <strong>compás {(studio.selectedSlotIndex ?? 0) + 1}</strong>
        {:else if studio.activeSection.chords.length >= studio.activeSection.maxSlots}
          Sección completa · haz clic en cualquier acorde para ajustarlo
        {:else}
          Opciones para el <strong>compás {studio.activeSection.chords.length + 1}</strong>
        {/if}
      </p>
    </div>

    {#if isReplacing}
      <button type="button" class="btn-cancel-edit" onclick={() => studio.clearSelection()}>
        Listo
      </button>
    {/if}
  </div>

  <div class="complexity-block">
    <span class="block-label">Sensación del acorde</span>
    <div class="segmented" role="group" aria-label="Sensación del acorde">
      {#each COMPLEXITY_OPTIONS as opt}
        <button
          type="button"
          class:active={studio.complexity === opt.id}
          onclick={() => (studio.complexity = opt.id)}
          title={opt.hint}
        >
          {studio.showTheory ? opt.label : opt.humanLabel}
        </button>
      {/each}
    </div>
  </div>

  <div class="suggestions-block">
    <div class="block-header">
      <span class="block-label">Siguientes pasos</span>
      <span class="kbd-hint mono">Teclas 1–4</span>
    </div>

    <div class="options-grid">
      {#each studio.contextualOptions.main as option, idx}
        <div class="option-card" data-role={option.role}>
          <button
            type="button"
            class="option-main"
            onclick={() => studio.applyChordOption(option)}
          >
            <div class="option-top">
              <span class="option-intent">{option.label}</span>
              <span class="option-key mono">{idx + 1}</span>
            </div>
            <div class="option-chord">{option.chordName}</div>
            <div class="option-fn">
              {#if studio.showTheory}
                {option.functionName} · <span class="mono">{option.numeral}</span>
              {:else}
                {option.humanFunction || option.functionName}
              {/if}
            </div>
          </button>

          <button
            type="button"
            class="option-preview"
            onclick={() => studio.previewOption(option)}
            aria-label={`Escuchar ${option.chordName}`}
            title="Escuchar sin añadir"
          >
            <Icons name="play" size={12} />
          </button>
        </div>
      {/each}
    </div>
  </div>

  <div class="twists-block">
    <div class="block-header">
      <span class="block-label twist-label">
        <Icons name="sparkles" size={13} />
        Giros sorpresa
      </span>
      <span class="twist-sub">
        {studio.showTheory ? 'Intercambio modal' : 'Sorpresa creativa'}
      </span>
    </div>

    <div class="twists-grid">
      {#each studio.contextualOptions.twists as twist}
        <div class="option-card twist" data-role="twist">
          <button
            type="button"
            class="option-main"
            onclick={() => studio.applyChordOption(twist)}
          >
            <div class="option-top">
              <span class="option-intent twist">{twist.label}</span>
            </div>
            <div class="option-chord">{twist.chordName}</div>
            <div class="option-fn">
              {#if studio.showTheory}
                {twist.functionName} · <span class="mono">{twist.numeral}</span>
              {:else}
                {twist.humanFunction || twist.functionName}
              {/if}
            </div>
          </button>

          <button
            type="button"
            class="option-preview"
            onclick={() => studio.previewOption(twist)}
            aria-label={`Escuchar ${twist.chordName}`}
            title="Escuchar sin añadir"
          >
            <Icons name="play" size={12} />
          </button>
        </div>
      {/each}
    </div>
  </div>
</aside>

<style>
  .palette-panel {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    padding: 1.25rem;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
  }

  .palette-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .palette-title {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    color: var(--text-primary);
  }

  .palette-sub {
    margin: 0.2rem 0 0;
    font-size: 0.82rem;
    color: var(--text-secondary);
  }

  .palette-sub strong {
    color: var(--accent);
  }

  .btn-cancel-edit {
    min-height: 32px;
    padding: 0 0.75rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--accent-border);
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 0.78rem;
    font-weight: 700;
  }

  .block-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.55rem;
  }

  .block-label {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-muted);
  }

  .twist-label {
    color: var(--role-twist);
  }

  .kbd-hint,
  .twist-sub {
    font-size: 0.7rem;
    color: var(--text-muted);
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 3px;
    gap: 2px;
    margin-top: 0.45rem;
  }

  .segmented button {
    min-height: 34px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.76rem;
    font-weight: 600;
    transition: all var(--transition-fast);
  }

  .segmented button:hover {
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.04);
  }

  .segmented button.active {
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 700;
  }

  .options-grid,
  .twists-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.65rem;
  }

  .option-card {
    position: relative;
    display: flex;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    overflow: hidden;
    transition: transform var(--transition-fast), border-color var(--transition-fast), background-color var(--transition-fast);
  }

  .option-card:hover {
    transform: translateY(-2px);
    border-color: var(--border-strong);
    background: var(--bg-hover);
  }

  .option-card.twist {
    border-color: rgba(192, 132, 252, 0.24);
  }

  .option-card.twist:hover {
    border-color: rgba(192, 132, 252, 0.55);
  }

  .option-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    text-align: left;
    background: transparent;
    border: none;
    padding: 0.75rem 2.2rem 0.75rem 0.85rem;
    min-height: 86px;
    gap: 0.15rem;
  }

  .option-top {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
  }

  .option-intent {
    font-size: 0.7rem;
    font-weight: 700;
    color: var(--accent);
    line-height: 1.25;
  }

  .option-intent.twist {
    color: var(--role-twist);
  }

  .option-key {
    font-size: 0.66rem;
    color: var(--text-muted);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    padding: 0 5px;
    border-radius: 4px;
  }

  .option-chord {
    font-size: 1.28rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: var(--text-primary);
    margin-top: 0.15rem;
  }

  .option-fn {
    font-size: 0.72rem;
    color: var(--text-secondary);
  }

  .option-preview {
    position: absolute;
    right: 6px;
    bottom: 6px;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 1px solid var(--border-subtle);
    background: var(--bg-recessed);
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: all var(--transition-fast);
  }

  .option-preview:hover {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
  }

  @media (max-width: 560px) {
    .options-grid,
    .twists-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
