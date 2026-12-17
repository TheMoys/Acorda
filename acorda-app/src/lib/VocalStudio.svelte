<script>
  import { studio } from './songStore.svelte.js';
  import { isMicSupported } from './vocalRecorder.js';
  import Icons from './Icons.svelte';

  const VOCAL_SPACES = [
    { id: 'dry', label: 'Seco' },
    { id: 'studio', label: 'Estudio' },
    { id: 'hall', label: 'Concierto' }
  ];

  let micAvailable = $derived(isMicSupported());

  let currentSlotIndex = $derived(
    studio.isPlaying && studio.playingLocation?.sectionId === studio.activeSection.id
      ? studio.playingLocation.slotIndex
      : 0
  );

  let currentChord = $derived(studio.activeSection.chords[currentSlotIndex] || null);
  let nextChord = $derived(studio.activeSection.chords[currentSlotIndex + 1] || studio.activeSection.chords[0] || null);

  let vocalTrack = $derived(studio.tracks.vocal);

  function formatSec(sec) {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }
</script>

<section class="vocal-studio" aria-label="Estudio vocal para cantar y grabar">
  <div class="vocal-top-grid">
    <div class="booth-card">
      <div class="booth-header">
        <div>
          <h3 class="booth-title">Estudio Vocal</h3>
          <p class="booth-sub">
            Canta encima de tu banda y graba tu voz sincronizada.
          </p>
        </div>

        <label class="countin-toggle">
          <input type="checkbox" bind:checked={studio.countInEnabled} />
          <span>Cuenta atrás 1-2-3-4</span>
        </label>
      </div>

      {#if studio.countInBeat > 0}
        <div class="countin-banner mono" role="status">
          Prepárate... <span>{studio.countInBeat}</span>
        </div>
      {/if}

      <div class="record-controls">
        {#if studio.isRecordingVocal}
          <button
            type="button"
            class="btn-record recording"
            onclick={() => studio.stopVocalRecording()}
          >
            <Icons name="stop" size={16} />
            <span>Detener grabación ({formatSec(studio.recordingElapsedSec)})</span>
          </button>
        {:else}
          <button
            type="button"
            class="btn-record"
            onclick={() => studio.startVocalRecording()}
            disabled={!micAvailable || !studio.hasAnyChords}
          >
            <Icons name="mic" size={16} />
            <span>{studio.vocalUrl ? 'Grabar nueva toma' : 'Grabar mi voz'}</span>
          </button>
        {/if}

        <button
          type="button"
          class="btn-rehearse"
          onclick={() => studio.togglePlay()}
          disabled={!studio.hasAnyChords || studio.isRecordingVocal}
        >
          <Icons name={studio.isPlaying ? 'stop' : 'play'} size={15} />
          <span>{studio.isPlaying ? 'Detener banda' : 'Ensayar con banda'}</span>
        </button>
      </div>

      <p class="mic-tip">
        {#if !micAvailable}
          El micrófono no está disponible en este contexto (requiere HTTPS o localhost).
        {:else}
          Tip: usa audífonos para que la banda no se cuele por el micrófono. Si quieres una guía cantada sin grabar todavía, elige <strong>Voz Humana 'Oohs'</strong> en la pista Melodía.
        {/if}
      </p>

      {#if studio.vocalUrl}
        <div class="take-panel">
          <div class="take-meta">
            <span class="take-badge">Toma lista · {formatSec(studio.vocalDurationSec)}</span>
            <div class="take-actions">
              <button
                type="button"
                class="mini-action"
                onclick={() => studio.downloadVocalTake()}
                title="Descargar solo tu pista de voz"
              >
                <Icons name="download" size={13} />
                <span>Descargar voz</span>
              </button>
              <button
                type="button"
                class="mini-action danger"
                onclick={() => studio.clearVocalRecording()}
                title="Borrar grabación vocal"
              >
                <Icons name="trash" size={13} />
                <span>Borrar</span>
              </button>
            </div>
          </div>

          <div class="take-mix-row">
            <label class="take-slider">
              <span>Volumen voz</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.02"
                value={vocalTrack?.volume ?? 0.9}
                oninput={(e) => studio.setTrackVolume('vocal', e.currentTarget.value)}
              />
              <span class="mono">{Math.round((vocalTrack?.volume ?? 0.9) * 100)}%</span>
            </label>

            <div class="space-pills" role="group" aria-label="Ambiente de la voz">
              {#each VOCAL_SPACES as sp}
                <button
                  type="button"
                  class:active={(vocalTrack?.pattern || 'studio') === sp.id}
                  onclick={() => studio.setTrackPattern('vocal', sp.id)}
                >
                  {sp.label}
                </button>
              {/each}
            </div>
          </div>
        </div>
      {/if}
    </div>

    <div class="teleprompter-card">
      <div class="tp-header">
        <span class="tp-label">Teleprompter en vivo · {studio.activeSection.name}</span>
        <span class="tp-chords-line mono">
          {#if studio.activeSection.chords.length > 0}
            | {studio.activeSection.chords.map((c) => c.chordName).join(' | ')} |
          {:else}
            Sin acordes todavía
          {/if}
        </span>
      </div>

      <div class="tp-stage">
        <div class="tp-now">
          <span class="tp-tag">Ahora</span>
          <span class="tp-chord">{currentChord ? currentChord.chordName : '—'}</span>
        </div>
        <div class="tp-next">
          <span class="tp-tag">Siguiente</span>
          <span class="tp-chord-next">{nextChord ? nextChord.chordName : '—'}</span>
        </div>
      </div>

      <textarea
        class="tp-lyrics"
        rows="6"
        placeholder="Escribe aquí la letra de esta sección para cantarla siguiendo los acordes..."
        value={studio.activeSection.lyrics}
        oninput={(e) => studio.updateSectionLyrics(e.currentTarget.value)}
      ></textarea>
    </div>
  </div>
</section>

<style>
  .vocal-studio {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .vocal-top-grid {
    display: grid;
    grid-template-columns: 1fr 1.15fr;
    gap: 1rem;
    align-items: start;
  }

  .booth-card,
  .teleprompter-card {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    padding: 1.25rem;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 0.95rem;
  }

  .booth-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.6rem;
  }

  .booth-title {
    margin: 0;
    font-size: 1.08rem;
    font-weight: 700;
    color: var(--text-primary);
  }

  .booth-sub {
    margin: 0.2rem 0 0;
    font-size: 0.84rem;
    color: var(--text-secondary);
  }

  .countin-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .countin-banner {
    padding: 0.7rem 1rem;
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    color: var(--accent);
    font-weight: 700;
    font-size: 1rem;
    text-align: center;
  }

  .countin-banner span {
    font-size: 1.4rem;
    margin-left: 0.4rem;
  }

  .record-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
  }

  .btn-record {
    flex: 1;
    min-width: 190px;
    min-height: 46px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0 1.1rem;
    border-radius: var(--radius-md);
    border: 1px solid rgba(236, 72, 153, 0.55);
    background: #ec4899;
    color: #ffffff;
    font-size: 0.9rem;
    font-weight: 800;
  }

  .btn-record.recording {
    background: #ef4444;
    border-color: #f87171;
    animation: pulseRec 1.2s infinite ease-in-out;
  }

  .btn-record:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  @keyframes pulseRec {
    0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
    50% { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
  }

  .btn-rehearse {
    min-height: 46px;
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0 1rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-strong);
    background: var(--bg-elevated);
    color: var(--text-primary);
    font-size: 0.85rem;
    font-weight: 600;
  }

  .mic-tip {
    margin: 0;
    font-size: 0.78rem;
    color: var(--text-muted);
    line-height: 1.45;
  }

  .take-panel {
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    padding: 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }

  .take-meta {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .take-badge {
    font-size: 0.76rem;
    font-weight: 700;
    color: #34d399;
  }

  .take-actions {
    display: flex;
    gap: 0.4rem;
  }

  .mini-action {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    min-height: 30px;
    padding: 0 0.6rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
    color: var(--text-secondary);
    font-size: 0.74rem;
    font-weight: 600;
  }

  .mini-action.danger:hover {
    background: var(--danger-soft);
    color: var(--danger);
    border-color: rgba(248, 113, 113, 0.35);
  }

  .take-mix-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem;
  }

  .take-slider {
    flex: 1;
    min-width: 170px;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.76rem;
    color: var(--text-secondary);
  }

  .take-slider input {
    flex: 1;
    accent-color: #ec4899;
  }

  .space-pills {
    display: inline-flex;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    padding: 2px;
  }

  .space-pills button {
    min-height: 28px;
    padding: 0 0.55rem;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--text-muted);
    font-size: 0.74rem;
    font-weight: 600;
  }

  .space-pills button.active {
    background: var(--accent);
    color: var(--accent-ink);
  }

  .tp-header {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .tp-label {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-muted);
  }

  .tp-chords-line {
    font-size: 0.8rem;
    color: var(--accent);
    font-weight: 600;
  }

  .tp-stage {
    display: grid;
    grid-template-columns: 1.3fr 1fr;
    gap: 0.65rem;
  }

  .tp-now,
  .tp-next {
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    padding: 0.75rem 0.9rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .tp-now {
    border-color: var(--accent-border);
    background: var(--accent-soft);
  }

  .tp-tag {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .tp-chord {
    font-size: 1.75rem;
    font-weight: 800;
    color: var(--text-primary);
    line-height: 1.1;
  }

  .tp-chord-next {
    font-size: 1.25rem;
    font-weight: 700;
    color: var(--text-secondary);
    line-height: 1.2;
  }

  .tp-lyrics {
    width: 100%;
    min-height: 150px;
    resize: vertical;
    padding: 0.85rem 1rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-subtle);
    background: var(--bg-recessed);
    color: var(--text-primary);
    font-size: 1rem;
    line-height: 1.65;
  }

  .tp-lyrics:focus {
    outline: none;
    border-color: var(--accent-border);
  }

  @media (max-width: 900px) {
    .vocal-top-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
