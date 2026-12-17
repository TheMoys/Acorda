<script>
  import { studio } from './songStore.svelte.js';
  import { buildAceStepPrompt, buildAceStepLyrics } from './aiBridge.js';
  import Icons from './Icons.svelte';

  let { open = false, onClose } = $props();

  const VOICE_MODES = [
    { id: 'female', label: 'Voz femenina' },
    { id: 'male', label: 'Voz masculina' },
    { id: 'duet', label: 'Dúo' },
    { id: 'instrumental', label: 'Instrumental' }
  ];

  const DURATIONS = [30, 45, 60];

  let voiceMode = $state('female');
  let durationSec = $state(30);
  let useAudio2Audio = $state(true);
  let refStrength = $state(0.55);
  let hfToken = $state(
    typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('acorda:hf_token') || '' : ''
  );
  let showTokenField = $state(false);
  let hasEnvToken = $state(false);

  let promptText = $state('');
  let lyricsText = $state('');

  let isProducing = $state(false);
  let produceStage = $state('');
  let produceError = $state('');
  let generatedAudioUrl = $state('');
  let generatedMimeType = $state('audio/wav');

  function syncDraftFields() {
    promptText = buildAceStepPrompt({
      emotionId: studio.emotionId,
      styleId: studio.styleId,
      rootNote: studio.rootNote,
      bpm: studio.bpm,
      tracks: studio.tracks,
      voiceMode
    });
    lyricsText = buildAceStepLyrics({
      sections: studio.sections,
      emotionId: studio.emotionId,
      voiceMode
    });
  }

  $effect(() => {
    if (open) {
      syncDraftFields();
      produceError = '';
      fetch('/api/ai/status')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.hasEnvToken) hasEnvToken = true;
        })
        .catch(() => {});
    }
  });

  function handleVoiceChange(nextVoice) {
    voiceMode = nextVoice;
    syncDraftFields();
  }

  function saveToken(val) {
    hfToken = val;
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('acorda:hf_token', val);
    }
  }

  async function blobToBase64(blob) {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function base64ToObjectUrl(base64, mimeType) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
    return URL.createObjectURL(blob);
  }

  async function handleProduceWithAi() {
    if (isProducing) return;
    produceError = '';
    isProducing = true;

    try {
      let audioBase64 = null;
      if (useAudio2Audio) {
        produceStage = '1/2 Capturando tu maqueta .WAV (escucharás una pasada rápida)...';
        const { blob } = await studio.captureMixWavBlob();
        audioBase64 = await blobToBase64(blob);
      }

      produceStage = '2/2 Produciendo versión de estudio con ACE-Step v1.5 en GPU gratis (20–60 s)...';
      const modeWord =
        studio.activePack.type === 'major' || studio.activePack.type === 'lydian' ? 'major' : 'minor';
      const keySignature = `${studio.rootNote} ${modeWord}`;
      const res = await fetch('/api/ai/produce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          lyrics: lyricsText,
          bpm: studio.bpm,
          keySignature,
          vocalLanguage: voiceMode === 'instrumental' ? 'unknown' : 'es',
          durationSec,
          useAudio2Audio,
          refAudioStrength: refStrength,
          audioBase64,
          hfToken
        })
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.needsToken) {
          showTokenField = true;
        }
        throw new Error(data.error || 'No se pudo generar la canción en ACE-Step v1.5');
      }

      if (generatedAudioUrl) {
        URL.revokeObjectURL(generatedAudioUrl);
      }
      generatedMimeType = data.mimeType || 'audio/wav';
      generatedAudioUrl = base64ToObjectUrl(data.audioBase64, generatedMimeType);
      studio.showToast('Versión de estudio lista');
    } catch (err) {
      produceError = err?.message || 'Error al conectar con ACE-Step';
    } finally {
      isProducing = false;
      produceStage = '';
    }
  }

  function downloadGeneratedAudio() {
    if (!generatedAudioUrl) return;
    const ext = generatedMimeType.includes('mpeg') || generatedMimeType.includes('mp3') ? 'mp3' : 'wav';
    const slug = (studio.title || 'acorda-ia').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const link = document.createElement('a');
    link.href = generatedAudioUrl;
    link.download = `${slug}-estudio-ia.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      studio.showToast(`${label} copiado al portapapeles`);
    } catch {
      studio.showToast('Selecciona el texto y copia con Ctrl+C');
    }
  }
</script>

{#if open}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget && !isProducing) onClose();
    }}
  >
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="ai-bridge-title">
      <div class="modal-header">
        <div>
          <h2 id="ai-bridge-title">Producir Canción con IA (ACE-Step v1.5 · Gratis con cuenta HF)</h2>
          <p>Convierte tu maqueta de Acorda en una canción cantada con sonido de estudio sin salir de la app.</p>
        </div>
        <button
          type="button"
          class="btn-close"
          onclick={onClose}
          disabled={isProducing}
          aria-label="Cerrar"
        >
          <Icons name="close" size={16} />
        </button>
      </div>

      <div class="ai-studio-box">
        <div class="controls-grid">
          <div class="ctrl-group">
            <span class="ctrl-label">Voz deseada</span>
            <div class="pill-seg">
              {#each VOICE_MODES as vm}
                <button
                  type="button"
                  class:active={voiceMode === vm.id}
                  onclick={() => handleVoiceChange(vm.id)}
                  disabled={isProducing}
                >
                  {vm.label}
                </button>
              {/each}
            </div>
          </div>

          <div class="ctrl-group">
            <span class="ctrl-label">Duración</span>
            <div class="pill-seg">
              {#each DURATIONS as d}
                <button
                  type="button"
                  class:active={durationSec === d}
                  onclick={() => (durationSec = d)}
                  disabled={isProducing}
                >
                  {d} s
                </button>
              {/each}
            </div>
          </div>
        </div>

        <div class="ref-row">
          <label class="ref-check">
            <input type="checkbox" bind:checked={useAudio2Audio} disabled={isProducing} />
            <span>Guiar con mi maqueta de Acorda (Audio-to-Audio)</span>
          </label>

          {#if useAudio2Audio}
            <label class="strength-slider">
              <span>Fidelidad a mi maqueta</span>
              <input
                type="range"
                min="0.25"
                max="0.85"
                step="0.05"
                bind:value={refStrength}
                disabled={isProducing}
              />
              <span class="mono">{Math.round(refStrength * 100)}%</span>
            </label>
          {/if}
        </div>

        <div class="produce-actions">
          <button
            type="button"
            class="btn-produce"
            onclick={handleProduceWithAi}
            disabled={isProducing || !studio.hasAnyChords}
          >
            <Icons name="sparkles" size={16} />
            <span>{isProducing ? 'Produciendo...' : 'Producir versión de estudio (Gratis)'}</span>
          </button>

          <button
            type="button"
            class="btn-token-toggle"
            onclick={() => (showTokenField = !showTokenField)}
          >
            {hasEnvToken ? 'HF_TOKEN activo (.env)' : 'Token HF opcional'}
          </button>
        </div>

        {#if showTokenField}
          <div class="token-box">
            <label for="hf-token-input">
              HF_TOKEN gratuito · créalo en 10 s (tipo Read) en
              <a href="https://huggingface.co/settings/tokens" target="_blank" rel="noreferrer">
                huggingface.co/settings/tokens
              </a>
            </label>
            <input
              id="hf-token-input"
              type="password"
              placeholder="hf_..."
              value={hfToken}
              oninput={(e) => saveToken(e.currentTarget.value)}
            />
          </div>
        {/if}

        {#if isProducing && produceStage}
          <div class="status-box" role="status">
            <span class="pulse-dot"></span>
            <span>{produceStage}</span>
          </div>
        {/if}

        {#if produceError}
          <div class="error-box" role="alert">
            {produceError}
          </div>
        {/if}

        {#if generatedAudioUrl}
          <div class="result-player">
            <div class="result-head">
              <strong>Resultado de Estudio (ACE-Step)</strong>
              <div class="result-btns">
                <button type="button" class="btn-copy" onclick={downloadGeneratedAudio}>
                  <Icons name="download" size={13} />
                  <span>Descargar canción IA</span>
                </button>
                <button
                  type="button"
                  class="btn-copy"
                  onclick={handleProduceWithAi}
                  disabled={isProducing}
                >
                  Otra toma
                </button>
              </div>
            </div>
            <audio controls src={generatedAudioUrl} class="audio-el"></audio>
          </div>
        {/if}
      </div>

      <div class="divider-label">Prompt, Letra y Exportación Manual (también compatible con Suno / Udio)</div>

      <div class="field-block">
        <div class="field-head">
          <label for="ai-prompt">Prompt de Estilo</label>
          <div class="head-right">
            <span class="char-count mono">{promptText.length}/220</span>
            <button type="button" class="btn-copy" onclick={() => copyText(promptText, 'Prompt')}>
              <Icons name="copy" size={13} />
              <span>Copiar</span>
            </button>
          </div>
        </div>
        <textarea id="ai-prompt" rows="2" bind:value={promptText}></textarea>
      </div>

      <div class="field-block">
        <div class="field-head">
          <label for="ai-lyrics">Letra que cantará la IA</label>
          <div class="head-right">
            <button type="button" class="btn-copy" onclick={syncDraftFields}>
              Restaurar sugerida
            </button>
            <button type="button" class="btn-copy" onclick={() => copyText(lyricsText, 'Letra')}>
              <Icons name="copy" size={13} />
              <span>Copiar</span>
            </button>
          </div>
        </div>
        <textarea id="ai-lyrics" rows="5" bind:value={lyricsText}></textarea>
      </div>

      <div class="manual-downloads">
        <button
          type="button"
          class="btn-mid"
          onclick={() => studio.exportMixAudio()}
          disabled={!studio.hasAnyChords || studio.isExportingAudio}
        >
          <Icons name="volume" size={15} />
          <span>{studio.isExportingAudio ? 'Renderizando...' : 'Descargar Maqueta .WAV'}</span>
        </button>

        <button
          type="button"
          class="btn-mid"
          onclick={() => studio.exportMidi()}
          disabled={!studio.hasAnyChords}
        >
          <Icons name="download" size={15} />
          <span>Descargar MIDI</span>
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 75;
    background: rgba(0, 0, 0, 0.76);
    backdrop-filter: blur(6px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }

  .modal-card {
    width: 100%;
    max-width: 720px;
    max-height: 90vh;
    overflow-y: auto;
    background: var(--bg-surface);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-xl);
    padding: 1.35rem;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72);
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  .modal-header h2 {
    margin: 0;
    font-size: 1.12rem;
    font-weight: 800;
  }

  .modal-header p {
    margin: 0.22rem 0 0;
    font-size: 0.84rem;
    color: var(--text-secondary);
  }

  .btn-close {
    width: 34px;
    height: 34px;
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .ai-studio-box {
    background: var(--bg-elevated);
    border: 1px solid var(--accent-border);
    border-radius: var(--radius-lg);
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .controls-grid {
    display: grid;
    grid-template-columns: 1.5fr 1fr;
    gap: 0.75rem;
  }

  .ctrl-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .ctrl-label {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-muted);
  }

  .pill-seg {
    display: flex;
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 2px;
    gap: 2px;
  }

  .pill-seg button {
    flex: 1;
    min-height: 32px;
    padding: 0 0.45rem;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.75rem;
    font-weight: 600;
  }

  .pill-seg button.active {
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 700;
  }

  .ref-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding: 0.55rem 0.75rem;
    border-radius: var(--radius-md);
    background: var(--bg-recessed);
    border: 1px solid var(--border-subtle);
  }

  .ref-check {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text-primary);
    cursor: pointer;
  }

  .ref-check input {
    accent-color: var(--accent);
  }

  .strength-slider {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.76rem;
    color: var(--text-secondary);
  }

  .strength-slider input {
    width: 110px;
    accent-color: var(--accent);
  }

  .produce-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    align-items: center;
  }

  .btn-produce {
    flex: 1;
    min-width: 240px;
    min-height: 46px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0 1.2rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--accent-border);
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 0.9rem;
    font-weight: 800;
  }

  .btn-produce:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-token-toggle {
    min-height: 46px;
    padding: 0 0.85rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-strong);
    background: var(--bg-surface);
    color: var(--text-secondary);
    font-size: 0.76rem;
    font-weight: 600;
  }

  .token-box {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .token-box label {
    font-size: 0.74rem;
    color: var(--text-muted);
  }

  .token-box a {
    color: var(--accent);
    text-decoration: underline;
  }

  .token-box input {
    min-height: 36px;
    padding: 0 0.7rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg-recessed);
    font-size: 0.84rem;
  }

  .status-box {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.65rem 0.85rem;
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    color: var(--text-primary);
    font-size: 0.82rem;
    font-weight: 600;
  }

  .pulse-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--accent);
    animation: blink 1s infinite ease-in-out;
    flex-shrink: 0;
  }

  @keyframes blink {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.3; }
  }

  .error-box {
    padding: 0.7rem 0.9rem;
    border-radius: var(--radius-md);
    background: var(--danger-soft);
    border: 1px solid rgba(248, 113, 113, 0.4);
    color: var(--danger);
    font-size: 0.82rem;
    line-height: 1.45;
  }

  .result-player {
    background: var(--bg-recessed);
    border: 1px solid rgba(52, 211, 153, 0.45);
    border-radius: var(--radius-md);
    padding: 0.8rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .result-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.86rem;
    color: #34d399;
  }

  .result-btns {
    display: flex;
    gap: 0.4rem;
  }

  .audio-el {
    width: 100%;
    height: 38px;
  }

  .divider-label {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-muted);
    padding-top: 0.25rem;
  }

  .field-block {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .field-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .field-head label {
    font-size: 0.76rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
  }

  .head-right {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }

  .char-count {
    font-size: 0.74rem;
    color: var(--text-muted);
  }

  .btn-copy {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 28px;
    padding: 0 0.6rem;
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    border: 1px solid var(--border-strong);
    color: var(--text-primary);
    font-size: 0.74rem;
    font-weight: 600;
  }

  .btn-copy:hover {
    border-color: var(--accent-border);
    color: var(--accent);
  }

  textarea {
    width: 100%;
    padding: 0.7rem 0.85rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-subtle);
    background: var(--bg-recessed);
    color: var(--text-primary);
    font-size: 0.84rem;
    line-height: 1.48;
    resize: vertical;
  }

  textarea:focus {
    outline: none;
    border-color: var(--accent-border);
  }

  .manual-downloads {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  .btn-mid {
    min-height: 38px;
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0 0.9rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-strong);
    background: var(--bg-elevated);
    color: var(--text-primary);
    font-size: 0.8rem;
    font-weight: 600;
  }

  .btn-mid:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  @media (max-width: 700px) {
    .controls-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
