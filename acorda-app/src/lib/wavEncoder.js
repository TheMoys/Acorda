// @ts-check

function writeAscii(view, offset, str) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i) & 0x7f);
  }
}

export function encodePcm16Wav(channelsFloat32, sampleRate = 44100) {
  const numChannels = Math.max(1, channelsFloat32.length);
  const frameCount = channelsFloat32[0]?.length || 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = frameCount * blockAlign;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');

  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // Bits per sample

  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channelsFloat32[ch]?.[i] || 0));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

export function audioBufferToWavBlob(audioBuffer) {
  const channels = [];
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }
  const wavBytes = encodePcm16Wav(channels, audioBuffer.sampleRate);
  return new Blob([wavBytes], { type: 'audio/wav' });
}

export async function convertAudioBlobToWav(blob) {
  if (typeof window === 'undefined') return { blob, extension: 'webm' };
  const AudioCtx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  if (!AudioCtx) return { blob, extension: 'webm' };

  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const wavBlob = audioBufferToWavBlob(audioBuffer);
    return { blob: wavBlob, extension: 'wav' };
  } catch {
    return { blob, extension: 'webm' };
  } finally {
    try {
      await ctx.close();
    } catch {
      // Ignore close errors
    }
  }
}
