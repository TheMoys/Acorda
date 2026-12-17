import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAiStylePrompt,
  buildStructuredLyrics,
  buildAceStepLyrics,
  buildAceStepPrompt
} from '../src/lib/aiBridge.js';
import { generateSongBlueprint } from '../src/lib/songGenerator.js';

test('buildAiStylePrompt builds a concise <= 220 char prompt containing BPM and key', () => {
  const bp = generateSongBlueprint({
    emotionId: 'melancholy',
    rootNote: 'A',
    styleId: 'balada',
    structure: 'full'
  });

  const prompt = buildAiStylePrompt({
    emotionId: bp.emotionId,
    styleId: bp.styleId,
    rootNote: bp.rootNote,
    bpm: bp.bpm,
    tracks: bp.tracks
  });

  assert.ok(prompt.length > 20 && prompt.length <= 220);
  assert.ok(prompt.includes(`${bp.bpm} BPM`));
  assert.ok(prompt.includes('A minor'));
});

test('buildStructuredLyrics emits Suno/Udio metatags and preserves Spanish UTF-8 lyrics', () => {
  const bp = generateSongBlueprint({
    emotionId: 'joyful',
    rootNote: 'C',
    styleId: 'pop',
    structure: 'verse_chorus'
  });
  bp.sections[0].lyrics = 'Mañana clara junto al mar\nCorazón listo para cantar';

  const text = buildStructuredLyrics({ title: 'Sol de Mañana', sections: bp.sections });
  assert.ok(text.includes('[Intro]'));
  assert.ok(text.includes('[Verse: Verso]'));
  assert.ok(text.includes('[Chorus: Coro]'));
  assert.ok(text.includes('Mañana clara junto al mar'));
});

test('buildAceStepLyrics emits [instrumental] or real Spanish sample verses when user lyrics are empty', () => {
  const bp = generateSongBlueprint({
    emotionId: 'melancholy',
    rootNote: 'A',
    styleId: 'balada',
    structure: 'verse_chorus'
  });

  const instLyrics = buildAceStepLyrics({ sections: bp.sections, emotionId: 'melancholy', voiceMode: 'instrumental' });
  assert.equal(instLyrics, '[instrumental]');

  const vocalLyrics = buildAceStepLyrics({ sections: bp.sections, emotionId: 'melancholy', voiceMode: 'female' });
  assert.ok(vocalLyrics.includes('[verse]'));
  assert.ok(vocalLyrics.includes('[chorus]'));
  assert.ok(!vocalLyrics.includes('Escribe aquí'));

  const prompt = buildAceStepPrompt({
    emotionId: 'melancholy',
    styleId: 'balada',
    rootNote: 'A',
    bpm: 78,
    tracks: bp.tracks,
    voiceMode: 'female'
  });
  assert.ok(prompt.includes('female vocals'));
  assert.ok(prompt.length <= 220);
});
