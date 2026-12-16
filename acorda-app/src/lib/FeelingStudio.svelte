<script>
  import { emotionPacks } from './harmony.js';
  import { STYLE_PRESETS, ENERGY_LEVELS, STRUCTURE_PRESETS } from './songGenerator.js';
  import { studio } from './songStore.svelte.js';
  import Icons from './Icons.svelte';

  let currentStyle = $derived(
    STYLE_PRESETS.find((s) => s.id === studio.styleId) || STYLE_PRESETS[0]
  );

  function selectEmotionCard(packId) {
    studio.setEmotion(packId, true);
  }
</script>

{#if studio.creatorExpanded}
  <section class="feeling-studio" aria-label="Crear canción desde un sentimiento">
    <div class="fs-header">
      <div>
        <h2 class="fs-title">Arma tu canción desde un sentimiento</h2>
        <p class="fs-sub">
          Elige cómo quieres que se sienta y nosotros armamos la base. Después podrás editar cada acorde, instrumento y ritmo a tu gusto.
        </p>
      </div>

      {#if studio.hasAnyChords}
        <button
          type="button"
          class="btn-collapse"
          onclick={() => (studio.creatorExpanded = false)}
        >
          Ocultar
        </button>
      {/if}
    </div>

    <div class="feelings-grid" role="radiogroup" aria-label="Sentimiento de la canción">
      {#each Object.values(emotionPacks) as pack}
        {@const isActive = studio.emotionId === pack.id}
        <button
          type="button"
          class="feeling-card"
          class:active={isActive}
          style={`--card-accent:${pack.accent};--card-soft:${pack.accentSoft};--card-border:${pack.accentBorder};`}
          onclick={() => selectEmotionCard(pack.id)}
          role="radio"
          aria-checked={isActive}
        >
          <div class="feeling-top">
            <span class="feeling-dot" aria-hidden="true"></span>
            <span class="feeling-name">{pack.name}</span>
          </div>
          <span class="feeling-desc">{pack.humanTagline}</span>
        </button>
      {/each}
    </div>

    <div class="fs-controls">
      <div class="fs-field">
        <span class="fs-label">Estilo</span>
        <div class="style-pills">
          {#each STYLE_PRESETS as preset}
            <button
              type="button"
              class:active={studio.styleId === preset.id}
              onclick={() => studio.applyStylePreset(preset.id)}
            >
              {preset.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="fs-duo">
        <div class="fs-field">
          <span class="fs-label">Estructura</span>
          <div class="seg-group">
            {#each STRUCTURE_PRESETS as st}
              <button
                type="button"
                class:active={studio.structure === st.id}
                onclick={() => (studio.structure = st.id)}
              >
                <span>{st.label}</span>
              </button>
            {/each}
          </div>
        </div>

        <div class="fs-field">
          <span class="fs-label">Velocidad</span>
          <div class="seg-group">
            {#each ENERGY_LEVELS as lvl}
              <button
                type="button"
                class:active={studio.energy === lvl.id}
                onclick={() => (studio.energy = lvl.id)}
              >
                {lvl.label}
              </button>
            {/each}
          </div>
        </div>
      </div>
    </div>

    <div class="fs-actions">
      <button
        type="button"
        class="btn-compose-play"
        onclick={() => studio.generateSongFromFeeling({ autoPlay: true })}
      >
        <Icons name="sparkles" size={16} />
        <span>Armar y escuchar canción</span>
      </button>

      <button
        type="button"
        class="btn-compose-only"
        onclick={() => studio.generateSongFromFeeling({ autoPlay: false })}
      >
        Solo armar base
      </button>
    </div>
  </section>
{:else}
  <section class="feeling-ribbon" aria-label="Resumen de sentimiento y estilo">
    <div class="ribbon-left">
      <span class="feeling-dot live" aria-hidden="true"></span>
      <span class="ribbon-emotion">{studio.activePack.name}</span>
      <span class="ribbon-sep" aria-hidden="true">·</span>
      <span class="ribbon-tagline">{studio.activePack.humanTagline}</span>
    </div>

    <div class="ribbon-actions">
      <label class="ribbon-style">
        <span class="ribbon-style-label">Estilo</span>
        <select
          aria-label="Cambiar estilo musical"
          value={studio.styleId}
          onchange={(e) => studio.applyStylePreset(e.currentTarget.value)}
        >
          {#each STYLE_PRESETS as preset}
            <option value={preset.id}>{preset.label}</option>
          {/each}
        </select>
      </label>

      <button
        type="button"
        class="ribbon-btn"
        onclick={() => studio.nextVariation(false)}
        title="Generar otra progresión con este sentimiento"
      >
        <Icons name="sparkles" size={14} />
        <span>Otra variación</span>
      </button>

      <button
        type="button"
        class="ribbon-btn primary"
        onclick={() => (studio.creatorExpanded = true)}
      >
        Cambiar sentimiento
      </button>
    </div>
  </section>
{/if}

<style>
  .feeling-studio {
    background: var(--bg-surface);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-xl);
    padding: 1.25rem 1.35rem;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }

  .fs-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  .fs-title {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: var(--text-primary);
  }

  .fs-sub {
    margin: 0.25rem 0 0;
    font-size: 0.86rem;
    color: var(--text-secondary);
  }

  .btn-collapse {
    min-height: 34px;
    padding: 0 0.8rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
    color: var(--text-secondary);
    font-size: 0.78rem;
    font-weight: 600;
    flex-shrink: 0;
  }

  .btn-collapse:hover {
    color: var(--text-primary);
    border-color: var(--border-strong);
  }

  .feelings-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.65rem;
  }

  .feeling-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.3rem;
    text-align: left;
    padding: 0.8rem 0.95rem;
    border-radius: var(--radius-lg);
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    transition: transform var(--transition-fast), border-color var(--transition-fast), background-color var(--transition-fast);
  }

  .feeling-card:hover {
    transform: translateY(-2px);
    border-color: var(--border-strong);
    background: var(--bg-hover);
  }

  .feeling-card.active {
    background: var(--card-soft);
    border-color: var(--card-border);
    box-shadow: 0 0 0 1px var(--card-border);
  }

  .feeling-top {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .feeling-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--card-accent, var(--accent));
    box-shadow: 0 0 8px var(--card-accent, var(--accent));
    flex-shrink: 0;
  }

  .feeling-dot.live {
    background: var(--accent);
    box-shadow: 0 0 10px var(--accent);
  }

  .feeling-name {
    font-size: 0.94rem;
    font-weight: 700;
    color: var(--text-primary);
  }

  .feeling-desc {
    font-size: 0.78rem;
    color: var(--text-secondary);
    line-height: 1.35;
  }

  .fs-controls {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .fs-field {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .fs-label {
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-muted);
  }

  .style-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .style-pills button {
    min-height: 36px;
    padding: 0 0.85rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-subtle);
    background: var(--bg-recessed);
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 600;
    transition: all var(--transition-fast);
  }

  .style-pills button:hover {
    color: var(--text-primary);
    border-color: var(--border-strong);
  }

  .style-pills button.active {
    background: var(--accent-soft);
    border-color: var(--accent-border);
    color: var(--text-primary);
  }

  .fs-duo {
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    gap: 0.85rem;
  }

  .seg-group {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 3px;
    gap: 2px;
  }

  .seg-group button {
    min-height: 34px;
    padding: 0 0.5rem;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.78rem;
    font-weight: 600;
  }

  .seg-group button.active {
    background: var(--bg-elevated);
    color: var(--text-primary);
    box-shadow: inset 0 0 0 1px var(--border-strong);
  }

  .fs-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
  }

  .btn-compose-play {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 44px;
    padding: 0 1.25rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--accent-border);
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 0.9rem;
    font-weight: 800;
    transition: transform var(--transition-fast), filter var(--transition-fast);
  }

  .btn-compose-play:hover {
    filter: brightness(1.08);
  }

  .btn-compose-play:active {
    transform: scale(0.98);
  }

  .btn-compose-only {
    min-height: 44px;
    padding: 0 1rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-strong);
    background: var(--bg-elevated);
    color: var(--text-primary);
    font-size: 0.85rem;
    font-weight: 600;
  }

  .btn-compose-only:hover {
    background: var(--bg-hover);
  }

  /* Collapsed 1-line ribbon */
  .feeling-ribbon {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    padding: 0.55rem 0.9rem;
  }

  .ribbon-left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .ribbon-emotion {
    font-size: 0.88rem;
    font-weight: 700;
    color: var(--text-primary);
  }

  .ribbon-sep {
    color: var(--text-muted);
  }

  .ribbon-tagline {
    font-size: 0.82rem;
    color: var(--text-secondary);
  }

  .ribbon-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
  }

  .ribbon-style {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 34px;
    padding: 0 0.65rem;
    border-radius: var(--radius-md);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
  }

  .ribbon-style-label {
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .ribbon-style select {
    background: transparent;
    border: none;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text-primary);
    cursor: pointer;
  }

  .ribbon-style select option {
    background: var(--bg-elevated);
  }

  .ribbon-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 34px;
    padding: 0 0.75rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
    color: var(--text-primary);
    font-size: 0.78rem;
    font-weight: 600;
  }

  .ribbon-btn:hover {
    background: var(--bg-hover);
    border-color: var(--border-strong);
  }

  .ribbon-btn.primary {
    border-color: var(--accent-border);
    background: var(--accent-soft);
    color: var(--accent);
  }

  @media (max-width: 820px) {
    .feelings-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .fs-duo {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 520px) {
    .feelings-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
