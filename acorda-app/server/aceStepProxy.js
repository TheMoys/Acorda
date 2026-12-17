// @ts-check

export const ACE_STEP_HOST = 'https://ace-music-ace-step-v1-5.hf.space';

const FALLBACK_V15_DEFAULTS = [
  'acestep-v15-xl-turbo', // 0: models
  'custom', // 1: generation_mode
  null, // 2: simple_query_input
  'unknown', // 3: simple_vocal_language
  '', // 4: prompt
  '', // 5: lyrics
  0, // 6: bpm
  '', // 7: key_scale
  '', // 8: time_sig
  'unknown', // 9: vocal_language
  8, // 10: inference_steps
  7, // 11: guidance_scale
  true, // 12: random_seed
  '-1', // 13: seed
  null, // 14: reference_audio
  -1, // 15: duration
  2, // 16: batch_size
  null, // 17: source_audio
  null, // 18: audio_codes
  0, // 19: start_sec
  -1, // 20: end_sec
  'Fill the audio semantic mask based on the given conditions:', // 21
  1, // 22: audio_cover_strength
  'text2music', // 23: task_type
  false, // 24
  0, // 25
  1, // 26
  3, // 27: shift
  'ode', // 28: inference_method
  '', // 29: custom_timesteps
  'mp3', // 30: audio_format
  0.85, // 31: lm_temperature
  true, // 32: thinking
  2, // 33: lm_cfg_scale
  0, // 34: lm_top_k
  0.9, // 35: lm_top_p
  'NO USER INPUT', // 36: lm_negative_prompt
  true, // 37
  true, // 38
  true, // 39
  null, // 40
  false, // 41
  true, // 42
  false, // 43: get_scores
  false, // 44: get_lrc
  0.5, // 45
  8, // 46
  null, // 47
  [], // 48
  false, // 49
  null, // 50
  null, // 51
  null, // 52
  null // 53
];

export function buildAceStepV15Payload(
  defaultsArray = FALLBACK_V15_DEFAULTS,
  {
    prompt = '',
    lyrics = '',
    bpm = 0,
    keySignature = '',
    vocalLanguage = 'es',
    durationSec = 30,
    refFileData = null,
    refAudioStrength = 0.55
  } = {}
) {
  const payload =
    Array.isArray(defaultsArray) && defaultsArray.length >= 40
      ? [...defaultsArray]
      : [...FALLBACK_V15_DEFAULTS];

  const safeDuration = Math.max(15, Math.min(90, Math.round(Number(durationSec) || 30)));
  const safeStrength = Math.max(0.2, Math.min(0.85, Number(refAudioStrength) || 0.55));
  const safeBpm = Number(bpm) > 0 ? Math.round(Number(bpm)) : 0;

  payload[0] = 'acestep-v15-xl-turbo';
  payload[1] = 'custom';
  payload[4] = String(prompt || '');
  payload[5] = String(lyrics || '[instrumental]');
  payload[6] = safeBpm;
  payload[7] = String(keySignature || '');
  payload[8] = '4';
  payload[9] = vocalLanguage || 'es';
  payload[10] = 8; // DiT Inference Steps (XL Turbo)
  payload[12] = true; // Random Seed
  payload[13] = '-1';
  payload[15] = safeDuration;
  payload[16] = 1; // batch size = 1 for faster generation and lower quota

  if (refFileData) {
    payload[17] = refFileData;
    payload[22] = safeStrength;
    payload[23] = 'cover';
  } else {
    payload[17] = null;
    payload[23] = 'text2music';
  }

  payload[30] = 'mp3';
  return payload;
}

export function parseGradioQueueSse(sseText) {
  if (!sseText || typeof sseText !== 'string') {
    return { ok: false, error: 'Respuesta vacía de Hugging Face ZeroGPU' };
  }

  const lines = sseText.split(/\r?\n/);
  let lastCompleted = null;

  for (const line of lines) {
    if (!line.startsWith('data:')) continue;
    const raw = line.slice(5).trim();
    if (!raw) continue;
    try {
      const ev = JSON.parse(raw);
      if (ev?.msg === 'process_completed') {
        lastCompleted = ev;
      }
    } catch {
      // Ignore partial or non-JSON lines
    }
  }

  if (!lastCompleted) {
    return { ok: false, error: 'La generación se cortó antes de terminar en la cola de GPU' };
  }

  if (lastCompleted.success) {
    return { ok: true, data: lastCompleted.output?.data || [] };
  }

  const rawErr =
    lastCompleted.output?.error || lastCompleted.title || 'Error interno en ACE-Step v1.5';
  return { ok: false, error: String(rawErr) };
}

export function formatFriendlyHfError(rawMsg) {
  const msg = String(rawMsg || 'Error desconocido');
  const lower = msg.toLowerCase();

  if (lower.includes('zerogpu') || lower.includes('quota') || lower.includes('exceeded')) {
    return {
      needsToken: true,
      message:
        'Hugging Face ZeroGPU agotó la cuota gratuita anónima para tu IP. Pega un HF_TOKEN gratuito (se crea en 10 s en huggingface.co/settings/tokens) para tener cuota propia.'
    };
  }
  if (lower.includes('401') || lower.includes('unauthorized') || lower.includes('invalid token')) {
    return {
      needsToken: true,
      message: 'El HF_TOKEN ingresado no es válido o expiró. Revísalo en huggingface.co/settings/tokens.'
    };
  }
  if (lower.includes('queue') || lower.includes('busy') || lower.includes('503')) {
    return {
      needsToken: false,
      message: 'La GPU gratuita de Hugging Face está saturada ahora mismo. Intenta de nuevo en unos segundos.'
    };
  }
  if (lower.includes('abort') || lower.includes('timeout')) {
    return {
      needsToken: false,
      message: 'La generación tardó más de lo esperado en la cola. Prueba con 30 s o pega tu HF_TOKEN gratuito.'
    };
  }
  return { needsToken: false, message: msg };
}

let cachedWrapperConfig = null;
let cachedAt = 0;

async function getGenerationWrapperConfig(headers) {
  const now = Date.now();
  if (cachedWrapperConfig && now - cachedAt < 5 * 60 * 1000) {
    return cachedWrapperConfig;
  }

  const res = await fetch(`${ACE_STEP_HOST}/config`, { headers });
  if (!res.ok) {
    throw new Error(`No se pudo leer /config de ACE-Step v1.5 (${res.status})`);
  }
  const cfg = await res.json();
  const dep = (cfg.dependencies || []).find((d) => d.api_name === 'generation_wrapper');
  if (!dep) {
    throw new Error('No se encontró generation_wrapper en ACE-Step v1.5');
  }
  const compMap = new Map((cfg.components || []).map((c) => [c.id, c]));
  const defaults = dep.inputs.map((id) => compMap.get(id)?.props?.value ?? null);

  cachedWrapperConfig = { fnIndex: dep.id, defaults };
  cachedAt = now;
  return cachedWrapperConfig;
}

function readJsonBody(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('La maqueta supera el límite de 25 MB'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function uploadWavToGradio(wavBuffer, headers) {
  const form = new FormData();
  const blob = new Blob([wavBuffer], { type: 'audio/wav' });
  form.append('files', blob, 'acorda-demo.wav');

  const res = await fetch(`${ACE_STEP_HOST}/gradio_api/upload`, {
    method: 'POST',
    headers,
    body: form
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Upload falló (${res.status}): ${text.slice(0, 140)}`);
  }
  const uploaded = await res.json();
  const remotePath = Array.isArray(uploaded) ? uploaded[0] : null;
  if (!remotePath) {
    throw new Error('Hugging Face no devolvió ruta de archivo');
  }
  return {
    path: remotePath,
    orig_name: 'acorda-demo.wav',
    mime_type: 'audio/wav',
    meta: { _type: 'gradio.FileData' }
  };
}

async function readQueueStreamUntilComplete(url, headers, timeoutMs = 180_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Queue stream HTTP ${res.status}`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let collected = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      collected += chunk;
      if (chunk.includes('"process_completed"')) {
        break;
      }
    }
    return collected;
  } finally {
    clearTimeout(timer);
  }
}

export function createAceStepMiddleware(envToken = '') {
  return async function aceStepMiddleware(req, res, next) {
    if (req.url === '/api/ai/status' && req.method === 'GET') {
      const hasEnvToken = Boolean(envToken || process.env.HF_TOKEN);
      sendJson(res, 200, {
        ok: true,
        provider: 'ACE-Step v1.5 XL Turbo (Hugging Face ZeroGPU)',
        host: ACE_STEP_HOST,
        hasEnvToken
      });
      return;
    }

    if (req.url !== '/api/ai/produce' || req.method !== 'POST') {
      next();
      return;
    }

    try {
      const body = await readJsonBody(req);
      const token = (body.hfToken || envToken || process.env.HF_TOKEN || '').trim();
      const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

      let refFileData = null;
      if (body.useAudio2Audio && body.audioBase64) {
        const wavBuffer = Buffer.from(body.audioBase64, 'base64');
        refFileData = await uploadWavToGradio(wavBuffer, authHeaders);
      }

      const { fnIndex, defaults } = await getGenerationWrapperConfig(authHeaders);
      const payload = buildAceStepV15Payload(defaults, {
        prompt: body.prompt,
        lyrics: body.lyrics,
        bpm: body.bpm,
        keySignature: body.keySignature,
        vocalLanguage: body.vocalLanguage || 'es',
        durationSec: body.durationSec,
        refFileData,
        refAudioStrength: body.refAudioStrength
      });

      const sessionHash = `acorda_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

      const joinRes = await fetch(`${ACE_STEP_HOST}/gradio_api/queue/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders
        },
        body: JSON.stringify({
          data: payload,
          fn_index: fnIndex,
          session_hash: sessionHash
        })
      });

      if (!joinRes.ok) {
        const errText = await joinRes.text().catch(() => '');
        throw new Error(`HTTP ${joinRes.status}: ${errText.slice(0, 180)}`);
      }

      const sseText = await readQueueStreamUntilComplete(
        `${ACE_STEP_HOST}/gradio_api/queue/data?session_hash=${sessionHash}`,
        authHeaders
      );

      const parsed = parseGradioQueueSse(sseText);
      if (!parsed.ok) {
        throw new Error(parsed.error);
      }

      const audioObj = Array.isArray(parsed.data) ? parsed.data[0] : null;
      const fileUrl =
        audioObj?.url ||
        (audioObj?.path ? `${ACE_STEP_HOST}/gradio_api/file=${audioObj.path}` : null);

      if (!fileUrl) {
        throw new Error('ACE-Step v1.5 terminó pero no devolvió archivo de audio');
      }

      const audioRes = await fetch(fileUrl, { headers: authHeaders });
      if (!audioRes.ok) {
        throw new Error(`No se pudo descargar el audio generado (${audioRes.status})`);
      }

      const audioBuf = Buffer.from(await audioRes.arrayBuffer());
      const mimeType = audioObj?.mime_type || audioRes.headers.get('content-type') || 'audio/mpeg';

      sendJson(res, 200, {
        ok: true,
        audioBase64: audioBuf.toString('base64'),
        mimeType
      });
    } catch (err) {
      const friendly = formatFriendlyHfError(err?.message || err);
      sendJson(res, friendly.needsToken ? 429 : 502, {
        ok: false,
        needsToken: friendly.needsToken,
        error: friendly.message
      });
    }
  };
}
