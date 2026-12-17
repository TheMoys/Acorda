import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAceStepV15Payload,
  parseGradioQueueSse,
  formatFriendlyHfError
} from '../server/aceStepProxy.js';

test('buildAceStepV15Payload builds the 54-item schema for text2music and cover modes', () => {
  const textOnly = buildAceStepV15Payload(undefined, {
    prompt: 'indie rock ballad',
    lyrics: '[verse]\nHola mundo',
    bpm: 92,
    keySignature: 'A minor',
    vocalLanguage: 'es',
    durationSec: 45
  });
  assert.equal(textOnly.length, 54);
  assert.equal(textOnly[0], 'acestep-v15-xl-turbo');
  assert.equal(textOnly[4], 'indie rock ballad');
  assert.equal(textOnly[6], 92);
  assert.equal(textOnly[7], 'A minor');
  assert.equal(textOnly[9], 'es');
  assert.equal(textOnly[15], 45);
  assert.equal(textOnly[16], 1);
  assert.equal(textOnly[17], null);
  assert.equal(textOnly[23], 'text2music');

  const fileObj = { path: '/tmp/gradio/demo.wav', orig_name: 'demo.wav' };
  const cover = buildAceStepV15Payload(undefined, {
    prompt: 'acoustic ballad',
    lyrics: '[chorus]\nCanta fuerte',
    bpm: 84,
    keySignature: 'C major',
    vocalLanguage: 'es',
    durationSec: 30,
    refFileData: fileObj,
    refAudioStrength: 0.65
  });
  assert.equal(cover.length, 54);
  assert.deepEqual(cover[17], fileObj);
  assert.equal(cover[22], 0.65);
  assert.equal(cover[23], 'cover');
});

test('parseGradioQueueSse parses process_completed success and error events', () => {
  const okStream = [
    'data: {"msg":"estimation","rank":0}',
    'data: {"msg":"process_starts"}',
    'data: {"msg":"process_completed","success":true,"output":{"data":[{"path":"/tmp/out.mp3","url":"https://example.com/out.mp3"}]}}'
  ].join('\n');

  const ok = parseGradioQueueSse(okStream);
  assert.equal(ok.ok, true);
  assert.equal(ok.data[0].url, 'https://example.com/out.mp3');

  const errStream = [
    'data: {"msg":"process_starts"}',
    'data: {"msg":"process_completed","success":false,"output":{"error":"You have exceeded your ZeroGPU quota"},"title":"ZeroGPU quota exceeded"}'
  ].join('\n');

  const err = parseGradioQueueSse(errStream);
  assert.equal(err.ok, false);
  assert.ok(err.error.includes('ZeroGPU quota'));
});

test('formatFriendlyHfError detects ZeroGPU quota and flags needsToken', () => {
  const quota = formatFriendlyHfError('You have exceeded your ZeroGPU quota');
  assert.equal(quota.needsToken, true);
  assert.ok(quota.message.includes('HF_TOKEN'));

  const queue = formatFriendlyHfError('503 queue is busy');
  assert.equal(queue.needsToken, false);
  assert.ok(queue.message.includes('saturada'));
});
