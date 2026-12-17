<script>
  import { CHROMATIC_SCALE, emotionPacks, formatNoteDisplay } from './harmony.js';
  import { TIMBRES, GROOVES } from './audioEngine.js';
  import { studio } from './songStore.svelte.js';
  import Icons from './Icons.svelte';

  let { onOpenLibrary = null, onShare = null, onOpenAiBridge = null } = $props();

  let tapTimes = $state([]);

  function handleTapTempo() {
    const now = performance.now();
    const recent = tapTimes.filter((t) => now - t < 2200);
    const next = [...recent, now].slice(-5);
    tapTimes = next;
    if (next.length >= 2) {
      const diffs = [];
      for (let i = 1; i < next.length; i++) {
        diffs.push(next[i] - next[i - 1]);
      }
      const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      const estimatedBpm = Math.round(60000 / avg);
      studio.setBpm(estimatedBpm);
    }
  }
</script>

<header class="transport-bar">
  <div class="transport-inner">
    <div class="brand-group">
      <div class="logo-mark" aria-hidden="true">
        <span></span><span class="accent"></span><span></span>
      </div>
      <div class="title-wrap">
        <span class="brand-name">Acorda</span>
        <input
          type="text"
          class="song-title-input"
          aria-label="Título de la canción"
          bind:value={studio.title}
          maxlength="48"
        />
      </div>
    </div>

    <div class="harmony-group">
      <label class="control-pill">
        <span class="pill-label">Tono</span>
        <select
          aria-label="Tonalidad"
          value={studio.rootNote}
          onchange={(e) => studio.setRoot(e.currentTarget.value)}
        >
          {#each CHROMATIC_SCALE as note}
            <option value={note}>{formatNoteDisplay(note)}</option>
          {/each}
        </select>
      </label>

      <label class="control-pill emotion-pill">
        <span class="emotion-dot" aria-hidden="true"></span>
        <span class="pill-label">Emoción</span>
        <select
          aria-label="Emoción armónica"
          value={studio.emotionId}
          onchange={(e) => studio.setEmotion(e.currentTarget.value)}
        >
          {#each Object.values(emotionPacks) as pack}
            <option value={pack.id}>{pack.name}</option>
          {/each}
        </select>
      </label>
    </div>

    <div class="playback-group">
      <button
        type="button"
        class="btn-play"
        class:playing={studio.isPlaying}
        onclick={() => studio.togglePlay()}
        disabled={!studio.hasAnyChords}
        title="Reproducir o detener (Espacio)"
      >
        <Icons name={studio.isPlaying ? 'stop' : 'play'} size={15} />
        <span>{studio.isPlaying ? 'Detener' : 'Reproducir'}</span>
      </button>

      <button
        type="button"
        class="btn-icon"
        class:active={studio.loop}
        onclick={() => (studio.loop = !studio.loop)}
        aria-label="Alternar bucle"
        aria-pressed={studio.loop}
        title="Bucle continuo"
      >
        <Icons name="repeat" size={16} />
      </button>

      <button
        type="button"
        class="btn-icon"
        class:active={studio.metronome}
        onclick={() => (studio.metronome = !studio.metronome)}
        aria-label="Alternar metrónomo"
        aria-pressed={studio.metronome}
        title="Metrónomo"
      >
        <Icons name="metronome" size={16} />
      </button>

      <div class="bpm-module">
        <input
          type="number"
          min="40"
          max="220"
          aria-label="Tempo BPM"
          class="bpm-input mono"
          value={studio.bpm}
          onchange={(e) => studio.setBpm(e.currentTarget.value)}
        />
        <span class="bpm-unit">BPM</span>
        <button
          type="button"
          class="btn-tap"
          onclick={handleTapTempo}
          title="Pulsa varias veces al ritmo para ajustar el tempo"
        >
          TAP
        </button>
      </div>
    </div>

    <div class="sound-group">
      <label class="control-pill compact">
        <span class="pill-label">Sonido</span>
        <select
          aria-label="Sonido del instrumento"
          value={studio.timbre}
          onchange={(e) => studio.setKeysSound(e.currentTarget.value)}
        >
          {#each TIMBRES as t}
            <option value={t.id}>{t.label}</option>
          {/each}
        </select>
      </label>

      <label class="control-pill compact">
        <span class="pill-label">Ritmo</span>
        <select
          aria-label="Estilo de acompañamiento"
          value={studio.groove}
          onchange={(e) => studio.setKeysPattern(e.currentTarget.value)}
        >
          {#each GROOVES as g}
            <option value={g.id}>{g.label}</option>
          {/each}
        </select>
      </label>
    </div>

    <div class="actions-group">
      <button
        type="button"
        class="btn-theory"
        class:active={studio.showTheory}
        onclick={() => (studio.showTheory = !studio.showTheory)}
        aria-pressed={studio.showTheory}
        title="Mostrar u ocultar términos de teoría musical (grados romanos e inversiones)"
      >
        Teoría
      </button>
      {#if onOpenLibrary}
        <button
          type="button"
          class="btn-icon"
          onclick={onOpenLibrary}
          aria-label="Proyectos guardados"
          title="Proyectos guardados"
        >
          <Icons name="folder" size={16} />
        </button>
      {/if}
      {#if onShare}
        <button
          type="button"
          class="btn-icon"
          onclick={onShare}
          aria-label="Compartir enlace"
          title="Compartir enlace"
        >
          <Icons name="share" size={16} />
        </button>
      {/if}
      {#if onOpenAiBridge}
        <button
          type="button"
          class="btn-ai"
          onclick={onOpenAiBridge}
          disabled={!studio.hasAnyChords}
          title="Exportar maqueta .WAV, prompt y letra para Suno, Udio o ACE-Step"
        >
          <Icons name="sparkles" size={14} />
          <span>Llevar a IA</span>
        </button>
      {/if}

      <button
        type="button"
        class="btn-midi"
        onclick={() => studio.exportMixAudio()}
        disabled={!studio.hasAnyChords || studio.isExportingAudio}
        title="Grabar y descargar la maqueta completa en formato .WAV"
      >
        <Icons name="volume" size={15} />
        <span>{studio.isExportingAudio ? 'Grabando...' : '.WAV'}</span>
      </button>

      <button
        type="button"
        class="btn-midi"
        onclick={() => studio.exportMidi()}
        disabled={!studio.hasAnyChords}
        title="Descargar secuencia en formato MIDI (.mid)"
      >
        <Icons name="download" size={15} />
        <span>MIDI</span>
      </button>
    </div>
  </div>
</header>

<style>
  .transport-bar {
    position: sticky;
    top: 0;
    z-index: 30;
    background: rgba(14, 14, 17, 0.92);
    backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--border-subtle);
  }

  .transport-inner {
    max-width: 1280px;
    margin: 0 auto;
    padding: 0.7rem 1.25rem;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .brand-group {
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }

  .logo-mark {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    width: 34px;
    height: 34px;
    padding: 7px 6px;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 1px solid var(--border-strong);
  }

  .logo-mark span {
    flex: 1;
    height: 55%;
    border-radius: 2px;
    background: var(--text-primary);
  }

  .logo-mark span:last-child {
    height: 75%;
  }

  .logo-mark span.accent {
    height: 100%;
    background: var(--accent);
    transition: background-color var(--transition-smooth);
  }

  .title-wrap {
    display: flex;
    flex-direction: column;
  }

  .brand-name {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--text-muted);
    line-height: 1;
  }

  .song-title-input {
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    padding: 2px 6px 2px 0;
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--text-primary);
    width: 170px;
    transition: border-color var(--transition-fast), background-color var(--transition-fast);
  }

  .song-title-input:hover {
    border-color: var(--border-subtle);
  }

  .song-title-input:focus {
    background: var(--bg-elevated);
    border-color: var(--accent-border);
    padding-left: 6px;
    outline: none;
  }

  .harmony-group,
  .playback-group,
  .sound-group,
  .actions-group {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .control-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-height: 40px;
    padding: 0 0.7rem;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    transition: border-color var(--transition-fast);
  }

  .control-pill:hover {
    border-color: var(--border-strong);
  }

  .pill-label {
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
  }

  .control-pill select {
    background: transparent;
    border: none;
    color: var(--text-primary);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    padding-right: 0.2rem;
  }

  .control-pill select option {
    background: var(--bg-elevated);
    color: var(--text-primary);
  }

  .emotion-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 10px var(--accent);
    flex-shrink: 0;
  }

  .btn-play {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-height: 40px;
    padding: 0 1rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--accent-border);
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 0.875rem;
    font-weight: 700;
    transition: transform var(--transition-fast), filter var(--transition-fast);
  }

  .btn-play:hover:not(:disabled) {
    filter: brightness(1.08);
  }

  .btn-play:active:not(:disabled) {
    transform: scale(0.97);
  }

  .btn-play.playing {
    background: var(--bg-elevated);
    color: var(--accent);
    border-color: var(--accent);
  }

  .btn-play:disabled,
  .btn-midi:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    transition: all var(--transition-fast);
  }

  .btn-icon:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
    border-color: var(--border-strong);
  }

  .btn-icon.active {
    background: var(--accent-soft);
    border-color: var(--accent-border);
    color: var(--accent);
  }

  .bpm-module {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
    padding: 0 0.35rem 0 0.65rem;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    gap: 0.3rem;
  }

  .bpm-input {
    width: 42px;
    background: transparent;
    border: none;
    color: var(--text-primary);
    font-size: 0.9rem;
    font-weight: 700;
    text-align: right;
    -moz-appearance: textfield;
  }

  .bpm-input::-webkit-inner-spin-button,
  .bpm-input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .bpm-unit {
    font-size: 0.7rem;
    font-weight: 700;
    color: var(--text-muted);
    margin-right: 0.25rem;
  }

  .btn-tap {
    padding: 0.28rem 0.5rem;
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.05em;
  }

  .btn-tap:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .btn-midi {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 40px;
    padding: 0 0.85rem;
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    border: 1px solid var(--border-strong);
    color: var(--text-primary);
    font-size: 0.82rem;
    font-weight: 700;
    transition: all var(--transition-fast);
  }

  .btn-midi:hover:not(:disabled) {
    background: var(--bg-hover);
    border-color: var(--accent-border);
  }

  .btn-ai {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 40px;
    padding: 0 0.85rem;
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    color: var(--accent);
    font-size: 0.82rem;
    font-weight: 700;
    transition: all var(--transition-fast);
  }

  .btn-ai:hover:not(:disabled) {
    background: var(--accent);
    color: var(--accent-ink);
  }

  .btn-ai:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-theory {
    min-height: 40px;
    padding: 0 0.75rem;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    color: var(--text-muted);
    font-size: 0.78rem;
    font-weight: 700;
    transition: all var(--transition-fast);
  }

  .btn-theory:hover {
    color: var(--text-primary);
    border-color: var(--border-strong);
  }

  .btn-theory.active {
    background: var(--accent-soft);
    border-color: var(--accent-border);
    color: var(--accent);
  }

  @media (max-width: 1080px) {
    .transport-inner {
      justify-content: flex-start;
    }
  }
</style>
