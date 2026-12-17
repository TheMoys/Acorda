<script>
  import { GROOVES } from './audioEngine.js';
  import {
    TRACK_SOUNDS,
    GUITAR_PATTERNS,
    BASS_PATTERNS,
    PAD_PATTERNS,
    DRUM_PATTERNS
  } from './melodyGenerator.js';
  import { STYLE_PRESETS } from './songGenerator.js';
  import { studio } from './songStore.svelte.js';

  const INTENSITIES = [
    { id: 'soft', label: 'Suave (Verso)' },
    { id: 'medium', label: 'Normal' },
    { id: 'full', label: 'Explosivo (Coro)' }
  ];

  const VOCAL_SPACES = [
    { id: 'dry', label: 'Seco (Cerca)' },
    { id: 'studio', label: 'Estudio (Cálido)' },
    { id: 'hall', label: 'Concierto (Amplio)' }
  ];

  const CHANNEL_META = [
    {
      id: 'vocal',
      name: 'Tu Voz (Mic)',
      desc: 'Grabación vocal sincronizada',
      color: '#EC4899',
      sounds: TRACK_SOUNDS.vocal,
      patterns: VOCAL_SPACES
    },
    {
      id: 'lead',
      name: 'Melodía / Guía Vocal',
      desc: 'Voz humana o instrumento guía',
      color: '#F59E0B',
      sounds: TRACK_SOUNDS.lead,
      patterns: null
    },
    {
      id: 'guitar',
      name: 'Guitarra',
      desc: 'Acústica, limpia o rock',
      color: '#F97316',
      sounds: TRACK_SOUNDS.guitar,
      patterns: GUITAR_PATTERNS
    },
    {
      id: 'keys',
      name: 'Teclas / Acordes',
      desc: 'Armonía y base rítmica',
      color: '#38BDF8',
      sounds: TRACK_SOUNDS.keys,
      patterns: GROOVES
    },
    {
      id: 'bass',
      name: 'Bajo',
      desc: 'Cuerpo y peso grave',
      color: '#34D399',
      sounds: TRACK_SOUNDS.bass,
      patterns: BASS_PATTERNS
    },
    {
      id: 'pad',
      name: 'Pad / Cuerdas',
      desc: 'Atmósfera envolvente',
      color: '#C084FC',
      sounds: TRACK_SOUNDS.pad,
      patterns: PAD_PATTERNS
    },
    {
      id: 'drums',
      name: 'Batería',
      desc: 'Bombo, caja y platillos',
      color: '#FB7185',
      sounds: TRACK_SOUNDS.drums,
      patterns: DRUM_PATTERNS
    }
  ];

  let anySolo = $derived(Object.values(studio.tracks).some((t) => t?.solo));
</script>

<section class="mixer-panel" aria-label="Mezclador de banda multipista">
  <div class="mixer-header">
    <div>
      <h3 class="mixer-title">
        Banda y Mezcla en Vivo
        {#if studio.samplesLoading}
          <span class="loading-pill">Cargando instrumentos reales...</span>
        {/if}
      </h3>
      <p class="mixer-sub">
        Instrumentos grabados reales + tu propia voz. Ajusta volúmenes o cambia timbres mientras suena.
      </p>
    </div>

    <div class="mixer-top-controls">
      <label class="dyn-toggle" title="Desnuda el Verso, crece en el Pre-coro y explota en el Coro">
        <input
          type="checkbox"
          checked={studio.autoDynamics}
          onchange={(e) => {
            studio.autoDynamics = e.currentTarget.checked;
            if (studio.isPlaying) studio.restartPlayback();
          }}
        />
        <span>Dinámica automática</span>
      </label>

      <label class="top-select">
        <span class="top-label">Preset de banda</span>
        <select
          value={studio.styleId}
          onchange={(e) => studio.applyStylePreset(e.currentTarget.value)}
        >
          {#each STYLE_PRESETS as preset}
            <option value={preset.id}>{preset.label}</option>
          {/each}
        </select>
      </label>

      <div class="intensity-group">
        <span class="top-label">Energía en {studio.activeSection.name}</span>
        <div class="seg-mini" role="group" aria-label="Energía de la sección">
          {#each INTENSITIES as lvl}
            <button
              type="button"
              class:active={(studio.activeSection.intensity || 'medium') === lvl.id}
              onclick={() => studio.setSectionIntensity(lvl.id)}
            >
              {lvl.label}
            </button>
          {/each}
        </div>
      </div>
    </div>
  </div>

  <div class="channels-list">
    {#each CHANNEL_META as ch (ch.id)}
      {@const track = studio.tracks[ch.id]}
      {@const isMutedBySolo = anySolo && !track?.solo}
      {@const isActive = track?.enabled && !isMutedBySolo && !(ch.id === 'drums' && track?.pattern === 'off')}

      <div class="channel-row" class:muted={!isActive}>
        <div class="ch-identity">
          <span class="ch-led" class:on={isActive} style={`--led:${ch.color}`}></span>
          <div>
            <div class="ch-name">{ch.name}</div>
            <div class="ch-desc">{ch.desc}</div>
          </div>
        </div>

        <div class="ch-toggles">
          <button
            type="button"
            class="ch-btn"
            class:on={track?.enabled}
            onclick={() => studio.toggleTrackEnabled(ch.id)}
            aria-pressed={track?.enabled}
            title={track?.enabled ? 'Silenciar pista' : 'Activar pista'}
          >
            {track?.enabled ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            class="ch-btn solo"
            class:active={track?.solo}
            onclick={() => studio.toggleTrackSolo(ch.id)}
            aria-pressed={track?.solo}
            title="Escuchar solo esta pista"
          >
            S
          </button>
        </div>

        <div class="ch-volume">
          <input
            type="range"
            min="0"
            max="1"
            step="0.02"
            aria-label={`Volumen de ${ch.name}`}
            value={track?.volume ?? 0.8}
            oninput={(e) => studio.setTrackVolume(ch.id, e.currentTarget.value)}
            style={`--slider-color:${ch.color}`}
          />
          <span class="vol-pct mono">{Math.round((track?.volume ?? 0.8) * 100)}%</span>
        </div>

        <div class="ch-selectors">
          <label class="ch-select-field">
            <span class="sel-lbl">Sonido</span>
            <select
              aria-label={`Sonido de ${ch.name}`}
              value={track?.sound}
              onchange={(e) => studio.setTrackSound(ch.id, e.currentTarget.value)}
            >
              {#each ch.sounds as s}
                <option value={s.id}>{s.label}</option>
              {/each}
            </select>
          </label>

          {#if ch.id === 'vocal' && !studio.vocalUrl}
            <div class="melody-jump">
              <button
                type="button"
                class="btn-edit-melody"
                onclick={() => (studio.activeTab = 'vocal')}
              >
                Ir a grabar mi voz
              </button>
            </div>
          {:else if ch.patterns}
            <label class="ch-select-field">
              <span class="sel-lbl">{ch.id === 'vocal' ? 'Ambiente' : 'Patrón'}</span>
              <select
                aria-label={`Patrón de ${ch.name}`}
                value={track?.pattern}
                onchange={(e) => studio.setTrackPattern(ch.id, e.currentTarget.value)}
              >
                {#each ch.patterns as p}
                  <option value={p.id}>{p.label}</option>
                {/each}
              </select>
            </label>
          {:else}
            <div class="melody-jump">
              <button
                type="button"
                class="btn-edit-melody"
                onclick={() => (studio.activeTab = 'melody')}
              >
                Editar notas ({studio.activeSection.melody?.length || 0})
              </button>
            </div>
          {/if}
        </div>
      </div>
    {/each}
  </div>
</section>

<style>
  .mixer-panel {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-xl);
    padding: 1.25rem;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }

  .mixer-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
  }

  .mixer-title {
    margin: 0;
    font-size: 1.08rem;
    font-weight: 700;
    color: var(--text-primary);
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  .loading-pill {
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--accent);
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
  }

  .mixer-sub {
    margin: 0.2rem 0 0;
    font-size: 0.84rem;
    color: var(--text-secondary);
  }

  .mixer-top-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 0.75rem;
  }

  .dyn-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-height: 36px;
    padding: 0 0.75rem;
    border-radius: var(--radius-md);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .dyn-toggle input {
    accent-color: var(--accent);
  }

  .top-select,
  .intensity-group {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .top-label {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-muted);
  }

  .top-select select {
    min-height: 36px;
    padding: 0 0.7rem;
    border-radius: var(--radius-md);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    font-size: 0.82rem;
    font-weight: 600;
  }

  .top-select select option {
    background: var(--bg-elevated);
  }

  .seg-mini {
    display: inline-flex;
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 2px;
    gap: 2px;
  }

  .seg-mini button {
    min-height: 32px;
    padding: 0 0.65rem;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.76rem;
    font-weight: 600;
  }

  .seg-mini button.active {
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 700;
  }

  .channels-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .channel-row {
    display: grid;
    grid-template-columns: 190px 102px 1fr 2fr;
    align-items: center;
    gap: 0.9rem;
    padding: 0.75rem 0.95rem;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    transition: opacity var(--transition-fast), border-color var(--transition-fast);
  }

  .channel-row:hover {
    border-color: var(--border-strong);
  }

  .channel-row.muted {
    opacity: 0.56;
  }

  .ch-identity {
    display: flex;
    align-items: center;
    gap: 0.65rem;
  }

  .ch-led {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--bg-recessed);
    border: 1px solid var(--border-strong);
    flex-shrink: 0;
  }

  .ch-led.on {
    background: var(--led);
    border-color: var(--led);
    box-shadow: 0 0 10px var(--led);
  }

  .ch-name {
    font-size: 0.9rem;
    font-weight: 700;
    color: var(--text-primary);
  }

  .ch-desc {
    font-size: 0.74rem;
    color: var(--text-muted);
  }

  .ch-toggles {
    display: flex;
    gap: 0.35rem;
  }

  .ch-btn {
    min-width: 44px;
    height: 34px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-subtle);
    background: var(--bg-recessed);
    color: var(--text-muted);
    font-size: 0.72rem;
    font-weight: 800;
  }

  .ch-btn.on {
    background: rgba(52, 211, 153, 0.14);
    border-color: rgba(52, 211, 153, 0.45);
    color: #34d399;
  }

  .ch-btn.solo {
    min-width: 34px;
  }

  .ch-btn.solo.active {
    background: rgba(245, 158, 11, 0.18);
    border-color: rgba(245, 158, 11, 0.55);
    color: #f59e0b;
  }

  .ch-volume {
    display: flex;
    align-items: center;
    gap: 0.55rem;
  }

  .ch-volume input[type='range'] {
    flex: 1;
    accent-color: var(--slider-color, var(--accent));
    cursor: pointer;
  }

  .vol-pct {
    width: 38px;
    text-align: right;
    font-size: 0.76rem;
    color: var(--text-secondary);
  }

  .ch-selectors {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.55rem;
    align-items: end;
  }

  .ch-select-field {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .sel-lbl {
    font-size: 0.65rem;
    font-weight: 700;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .ch-select-field select {
    min-height: 34px;
    padding: 0 0.5rem;
    border-radius: var(--radius-sm);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    font-size: 0.78rem;
    font-weight: 600;
  }

  .ch-select-field select option {
    background: var(--bg-elevated);
  }

  .melody-jump {
    display: flex;
    align-items: flex-end;
  }

  .btn-edit-melody {
    width: 100%;
    min-height: 34px;
    padding: 0 0.65rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--accent-border);
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 0.78rem;
    font-weight: 700;
  }

  @media (max-width: 980px) {
    .channel-row {
      grid-template-columns: 1fr;
      gap: 0.6rem;
    }
  }
</style>
