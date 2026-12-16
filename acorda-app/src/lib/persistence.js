// @ts-check

const AUTOSAVE_KEY = 'acorda:v2:autosave';
const LIBRARY_KEY = 'acorda:v2:library';

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64) {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function serializeSongSnapshot(studio) {
  return {
    v: 2,
    title: studio.title,
    rootNote: studio.rootNote,
    emotionId: studio.emotionId,
    bpm: studio.bpm,
    timbre: studio.timbre,
    groove: studio.groove,
    complexity: studio.complexity,
    styleId: studio.styleId,
    structure: studio.structure,
    energy: studio.energy,
    tracks: studio.tracks,
    sections: studio.sections.map((s) => ({
      id: s.id,
      name: s.name,
      kind: s.kind,
      intensity: s.intensity || 'medium',
      maxSlots: s.maxSlots,
      lyrics: s.lyrics || '',
      melody: s.melody || [],
      chords: s.chords
    }))
  };
}

export function encodeSongToHash(snapshot) {
  const json = JSON.stringify(snapshot);
  const bytes = new TextEncoder().encode(json);
  return `#song=${bytesToBase64Url(bytes)}`;
}

export function decodeSongFromHash(hash) {
  if (!hash || !hash.includes('song=')) return null;
  try {
    const raw = hash.replace(/^#/, '');
    const part = raw.split('&').find((p) => p.startsWith('song='));
    if (!part) return null;
    const encoded = part.slice(5);
    const bytes = base64UrlToBytes(encoded);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || !Array.isArray(parsed.sections) || parsed.sections.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAutosave(snapshot) {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAutosave() {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.sections) || parsed.sections.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function listLibraryProjects() {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjectToLibrary(snapshot) {
  const projects = listLibraryProjects();
  const entry = {
    id: `proj_${Date.now().toString(36)}`,
    savedAt: new Date().toISOString(),
    snapshot
  };
  const next = [entry, ...projects].slice(0, 30);
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function deleteProjectFromLibrary(projectId) {
  const next = listLibraryProjects().filter((p) => p.id !== projectId);
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
