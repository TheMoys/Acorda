<script>
  import { studio } from './songStore.svelte.js';

  let lineCount = $derived(
    studio.activeSection?.lyrics ? studio.activeSection.lyrics.split('\n').length : 0
  );
</script>

{#if studio.showLyrics}
  <section class="lyrics-panel" aria-label="Bloc de letra y notas">
    <div class="lyrics-header">
      <div>
        <h3 class="lyrics-title">Letra &amp; Ideas · {studio.activeSection.name}</h3>
        <div class="chord-ribbon mono" aria-label="Acordes de referencia">
          {#if studio.activeSection.chords.length > 0}
            | {studio.activeSection.chords.map((c) => c.chordName).join(' | ')} |
          {:else}
            Sin acordes en esta sección todavía
          {/if}
        </div>
      </div>

      <span class="line-count mono">{lineCount} {lineCount === 1 ? 'línea' : 'líneas'}</span>
    </div>

    <textarea
      class="lyrics-textarea"
      rows="4"
      placeholder="Escribe aquí la letra, melodía tarareada o notas de arreglo para esta sección..."
      value={studio.activeSection.lyrics}
      oninput={(e) => studio.updateSectionLyrics(e.currentTarget.value)}
    ></textarea>
  </section>
{/if}

<style>
  .lyrics-panel {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    padding: 1rem 1.25rem;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .lyrics-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .lyrics-title {
    margin: 0;
    font-size: 0.92rem;
    font-weight: 700;
    color: var(--text-primary);
  }

  .chord-ribbon {
    margin-top: 0.25rem;
    font-size: 0.78rem;
    color: var(--accent);
    font-weight: 600;
  }

  .line-count {
    font-size: 0.74rem;
    color: var(--text-muted);
  }

  .lyrics-textarea {
    width: 100%;
    resize: vertical;
    min-height: 92px;
    padding: 0.75rem 0.9rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-subtle);
    background: var(--bg-recessed);
    color: var(--text-primary);
    font-size: 0.92rem;
    line-height: 1.55;
  }

  .lyrics-textarea:focus {
    outline: none;
    border-color: var(--accent-border);
  }

  .lyrics-textarea::placeholder {
    color: var(--text-muted);
  }
</style>
