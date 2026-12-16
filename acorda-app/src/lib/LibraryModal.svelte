<script>
  import { emotionPacks, formatNoteDisplay } from './harmony.js';
  import { studio } from './songStore.svelte.js';
  import {
    serializeSongSnapshot,
    listLibraryProjects,
    saveProjectToLibrary,
    deleteProjectFromLibrary
  } from './persistence.js';
  import Icons from './Icons.svelte';

  let { open = false, onClose } = $props();
  let projects = $state([]);

  $effect(() => {
    if (open) {
      projects = listLibraryProjects();
    }
  });

  function handleSaveCurrent() {
    projects = saveProjectToLibrary(serializeSongSnapshot(studio));
    studio.showToast(`"${studio.title}" guardado en tus proyectos`);
  }

  function handleLoad(entry) {
    studio.loadState(entry.snapshot);
    studio.showToast(`Cargado: ${entry.snapshot.title}`);
    onClose();
  }

  function handleDelete(id) {
    projects = deleteProjectFromLibrary(id);
  }

  function handleNewSong() {
    studio.resetNewSong();
    studio.showToast('Nueva canción creada');
    onClose();
  }

  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  }
</script>

{#if open}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="library-title">
      <div class="modal-header">
        <div>
          <h2 id="library-title">Proyectos de Acorda</h2>
          <p>Guardados localmente en este navegador</p>
        </div>
        <button type="button" class="btn-close" onclick={onClose} aria-label="Cerrar">
          <Icons name="close" size={16} />
        </button>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn-primary" onclick={handleSaveCurrent}>
          Guardar "{studio.title}"
        </button>
        <button type="button" class="btn-secondary" onclick={handleNewSong}>
          <Icons name="plus" size={15} />
          Nueva canción
        </button>
      </div>

      <div class="projects-list">
        {#if projects.length === 0}
          <div class="empty-library">
            Todavía no tienes borradores guardados en la biblioteca. Pulsa "Guardar" para conservar esta idea.
          </div>
        {:else}
          {#each projects as entry (entry.id)}
            {@const pack = emotionPacks[entry.snapshot.emotionId] || emotionPacks.melancholy}
            <div class="project-row">
              <button type="button" class="project-open" onclick={() => handleLoad(entry)}>
                <span class="proj-title">{entry.snapshot.title || 'Sin título'}</span>
                <span class="proj-meta mono">
                  {formatNoteDisplay(entry.snapshot.rootNote || 'C')} · {pack.name} · {entry.snapshot.bpm} BPM · {entry.snapshot.sections?.length || 1} sec.
                </span>
                <span class="proj-date">{formatDate(entry.savedAt)}</span>
              </button>

              <button
                type="button"
                class="proj-delete"
                onclick={() => handleDelete(entry.id)}
                aria-label="Eliminar borrador"
                title="Eliminar borrador"
              >
                <Icons name="trash" size={15} />
              </button>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 70;
    background: rgba(0, 0, 0, 0.72);
    backdrop-filter: blur(6px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }

  .modal-card {
    width: 100%;
    max-width: 520px;
    max-height: 82vh;
    background: var(--bg-surface);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-xl);
    padding: 1.25rem;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }

  .modal-header h2 {
    margin: 0;
    font-size: 1.1rem;
    font-weight: 700;
  }

  .modal-header p {
    margin: 0.2rem 0 0;
    font-size: 0.82rem;
    color: var(--text-muted);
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
  }

  .modal-actions {
    display: flex;
    gap: 0.6rem;
    flex-wrap: wrap;
  }

  .btn-primary {
    flex: 1;
    min-height: 40px;
    padding: 0 0.9rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--accent-border);
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 0.85rem;
    font-weight: 700;
  }

  .btn-secondary {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 40px;
    padding: 0 0.9rem;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-strong);
    background: var(--bg-elevated);
    color: var(--text-primary);
    font-size: 0.85rem;
    font-weight: 600;
  }

  .projects-list {
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .empty-library {
    padding: 1.5rem 1rem;
    text-align: center;
    font-size: 0.86rem;
    color: var(--text-muted);
    background: var(--bg-recessed);
    border: 1px dashed var(--border-subtle);
    border-radius: var(--radius-md);
  }

  .project-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 0.45rem 0.5rem 0.45rem 0.8rem;
  }

  .project-row:hover {
    border-color: var(--border-strong);
  }

  .project-open {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15rem;
    background: transparent;
    border: none;
    text-align: left;
    padding: 0.2rem 0;
  }

  .proj-title {
    font-size: 0.92rem;
    font-weight: 700;
    color: var(--text-primary);
  }

  .proj-meta {
    font-size: 0.74rem;
    color: var(--text-secondary);
  }

  .proj-date {
    font-size: 0.7rem;
    color: var(--text-muted);
  }

  .proj-delete {
    width: 34px;
    height: 34px;
    border-radius: var(--radius-sm);
    background: transparent;
    border: none;
    color: var(--text-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .proj-delete:hover {
    background: var(--danger-soft);
    color: var(--danger);
  }
</style>
