<script>
  import {
    TRACK_SOUNDS,
    getScaleLadder,
    getChordTimelineRanges,
    getTotalStepsForChords
  } from './melodyGenerator.js';
  import { studio } from './songStore.svelte.js';
  import Icons from './Icons.svelte';

  let ladder = $derived(getScaleLadder(studio.rootNote, studio.activePack.type));
  let chordRanges = $derived(getChordTimelineRanges(studio.activeSection.chords));
  let totalSteps = $derived(getTotalStepsForChords(studio.activeSection.chords));

  function getChordForStep(step) {
    return chordRanges.find((r) => step >= r.startStep && step < r.endStep)?.chord || null;
  }

  function isChordTone(step, rowMidi) {
    const ch = getChordForStep(step);
    if (!ch) return false;
    const rowPc = ((rowMidi % 12) + 12) % 12;
    return ch.midiNotes.some((m) => ((m % 12) + 12) % 12 === rowPc);
  }

  const DRAW_DURATIONS = [
    { steps: 1, label: 'Corta' },
    { steps: 2, label: 'Media' },
    { steps: 4, label: 'Larga' }
  ];

  function getCellState(step, degreeIdx) {
    const note = (studio.activeSection.melody || []).find(
      (n) => n.degreeIdx === degreeIdx && step >= n.step && step < n.step + (n.durationSteps || 1)
    );
    if (!note) return null;
    if (note.step === step) return 'start';
    if (step === note.step + (note.durationSteps || 1) - 1) return 'tail-end';
    return 'sustain';
  }
</script>

<section class="melody-panel" aria-label="Editor visual de melodía">
  <div class="melody-header">
    <div>
      <h3 class="melody-title">Melodía · {studio.activeSection.name}</h3>
      <p class="melody-sub">
        Todas las filas están afinadas con la canción: haz clic en cualquier casilla y siempre sonará bien.
      </p>
    </div>

    <div class="melody-tools">
      <label class="lead-sound-pick">
        <span>Sonido</span>
        <select
          value={studio.tracks.lead?.sound || 'warm_voice'}
          onchange={(e) => studio.setTrackSound('lead', e.currentTarget.value)}
        >
          {#each TRACK_SOUNDS.lead as s}
            <option value={s.id}>{s.label}</option>
          {/each}
        </select>
      </label>

      <div class="oct-group" role="group" aria-label="Duración al dibujar nota">
        {#each DRAW_DURATIONS as d}
          <button
            type="button"
            class:active={studio.melodyDrawDuration === d.steps}
            onclick={() => (studio.melodyDrawDuration = d.steps)}
            title={`Notas de ${d.steps} pasos`}
          >
            {d.label}
          </button>
        {/each}
      </div>

      <div class="oct-group" role="group" aria-label="Octava de la melodía">
        <button type="button" onclick={() => studio.shiftMelodyOctave(-1)} title="Más grave">
          - Oct
        </button>
        <button type="button" onclick={() => studio.shiftMelodyOctave(1)} title="Más agudo">
          + Oct
        </button>
      </div>

      <button
        type="button"
        class="tool-btn accent"
        onclick={() => studio.regenerateActiveMelody()}
      >
        <Icons name="sparkles" size={14} />
        <span>Generar otra melodía</span>
      </button>

      <button
        type="button"
        class="tool-btn danger"
        onclick={() => studio.clearActiveMelody()}
        disabled={!studio.activeSection.melody?.length}
      >
        <Icons name="trash" size={14} />
        <span>Limpiar</span>
      </button>
    </div>
  </div>

  {#if totalSteps === 0}
    <div class="empty-melody">
      Esta sección no tiene acordes todavía. Añade al menos un acorde en la pestaña <strong>Acordes</strong> para dibujar su melodía.
    </div>
  {:else}
    <div class="grid-scroll">
      <div class="timeline-chords" style={`--steps:${totalSteps}`}>
        <div class="corner-label mono">Nota</div>
        <div class="chord-strip" style={`grid-template-columns: repeat(${totalSteps}, minmax(26px, 1fr))`}>
          {#each chordRanges as range (range.chord.id)}
            <div
              class="chord-span"
              style={`grid-column: ${range.startStep + 1} / span ${range.steps}`}
            >
              <strong>{range.chord.chordName}</strong>
              <span class="mono">{range.chord.durationBars || 1}c</span>
            </div>
          {/each}
        </div>
      </div>

      <div class="roll-rows">
        {#each ladder as row (row.degreeIdx)}
          <div class="roll-row">
            <div class="row-label mono" title={`Grado ${row.degreeIdx + 1}`}>
              {row.display}
            </div>
            <div class="row-cells" style={`grid-template-columns: repeat(${totalSteps}, minmax(26px, 1fr))`}>
              {#each Array(totalSteps) as _, step}
                {@const cellState = getCellState(step, row.degreeIdx)}
                {@const chordMatch = isChordTone(step, row.midi)}
                {@const isBarStart = step % 8 === 0}
                {@const isPlayhead =
                  studio.isPlaying &&
                  studio.playingLocation?.sectionId === studio.activeSection.id &&
                  studio.playingMelodyStep === step}

                <button
                  type="button"
                  class="cell"
                  class:active={cellState === 'start'}
                  class:sustain={cellState === 'sustain' || cellState === 'tail-end'}
                  class:tail-end={cellState === 'tail-end'}
                  class:chord-match={chordMatch}
                  class:bar-start={isBarStart}
                  class:playhead={isPlayhead}
                  aria-label={`Paso ${step + 1}, nota ${row.display}`}
                  aria-pressed={Boolean(cellState)}
                  onclick={() => studio.toggleMelodyCell(step, row.degreeIdx)}
                >
                  {#if cellState === 'start'}
                    <span class="note-pip"></span>
                  {/if}
                </button>
              {/each}
            </div>
          </div>
        {/each}
      </div>
    </div>
  {/if}
</section>

<style>
  .melody-panel {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    padding: 1.25rem;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .melody-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-end;
    gap: 0.9rem;
  }

  .melody-title {
    margin: 0;
    font-size: 1.08rem;
    font-weight: 700;
    color: var(--text-primary);
  }

  .melody-sub {
    margin: 0.2rem 0 0;
    font-size: 0.84rem;
    color: var(--text-secondary);
  }

  .melody-tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
  }

  .lead-sound-pick {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 34px;
    padding: 0 0.65rem;
    border-radius: var(--radius-md);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    font-size: 0.76rem;
    font-weight: 600;
  }

  .lead-sound-pick span {
    color: var(--text-muted);
  }

  .lead-sound-pick select {
    background: transparent;
    border: none;
    color: var(--text-primary);
    font-weight: 600;
    cursor: pointer;
  }

  .lead-sound-pick select option {
    background: var(--bg-elevated);
  }

  .oct-group {
    display: inline-flex;
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 2px;
  }

  .oct-group button {
    min-height: 30px;
    padding: 0 0.55rem;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.75rem;
    font-weight: 700;
  }

  .oct-group button:hover {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .oct-group button.active {
    background: var(--accent);
    color: var(--accent-ink);
  }

  .tool-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 34px;
    padding: 0 0.75rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
    color: var(--text-secondary);
    font-size: 0.78rem;
    font-weight: 600;
  }

  .tool-btn.accent {
    border-color: var(--accent-border);
    background: var(--accent-soft);
    color: var(--accent);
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

  .empty-melody {
    padding: 2rem 1rem;
    text-align: center;
    font-size: 0.88rem;
    color: var(--text-muted);
    background: var(--bg-recessed);
    border: 1px dashed var(--border-subtle);
    border-radius: var(--radius-lg);
  }

  .grid-scroll {
    width: 100%;
    overflow-x: auto;
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    padding: 0.65rem;
  }

  .timeline-chords,
  .roll-row {
    display: grid;
    grid-template-columns: 54px 1fr;
    gap: 0.4rem;
    align-items: center;
  }

  .timeline-chords {
    margin-bottom: 0.45rem;
  }

  .corner-label {
    font-size: 0.7rem;
    color: var(--text-muted);
    text-align: center;
  }

  .chord-strip {
    display: grid;
    gap: 3px;
  }

  .chord-span {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.28rem 0.5rem;
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    font-size: 0.78rem;
  }

  .chord-span span {
    font-size: 0.68rem;
    color: var(--text-muted);
  }

  .roll-rows {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .row-label {
    font-size: 0.76rem;
    font-weight: 700;
    color: var(--text-secondary);
    text-align: right;
    padding-right: 0.35rem;
  }

  .row-cells {
    display: grid;
    gap: 3px;
  }

  .cell {
    height: 30px;
    border-radius: 4px;
    border: 1px solid rgba(255, 255, 255, 0.05);
    background: var(--bg-surface);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    transition: background-color 80ms ease, border-color 80ms ease;
  }

  .cell.bar-start {
    border-left: 2px solid rgba(255, 255, 255, 0.16);
  }

  .cell.chord-match {
    background: rgba(255, 255, 255, 0.045);
  }

  .cell:hover {
    border-color: var(--accent-border);
    background: var(--bg-hover);
  }

  .cell.playhead {
    box-shadow: inset 0 0 0 1px var(--accent);
    background: var(--accent-soft);
  }

  .cell.active {
    background: var(--accent);
    border-color: var(--accent);
  }

  .cell.sustain {
    background: var(--accent-soft);
    border-color: var(--accent-border);
    border-left-color: transparent;
  }

  .note-pip {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent-ink);
  }
</style>
