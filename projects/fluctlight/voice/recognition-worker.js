import './vendor/vosk.js';

const MODEL_URLS = {
  ru: new URL('./models/vosk-small-ru-v1.tar.gz', import.meta.url).href,
  en: new URL('./models/vosk-small-en-v1.tar.gz', import.meta.url).href,
};
let model;
let loading;

async function loadModel(language) {
  const url = MODEL_URLS[language] || MODEL_URLS.ru;
  let cache;
  try { cache = await caches.open('fluctlight-vosk-v1'); } catch { /* HTTP cache remains available. */ }
  let response = await cache?.match(url);
  if (!response) response = await fetch(url);
  if (!response.ok) throw new Error('Model download failed');
  const total = Number(response.headers.get('content-length')) || 0;
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0, lastPercent = -1;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    const percent = total ? Math.min(100, Math.round(loaded / total * 100)) : -1;
    if (percent >= 0 && percent !== lastPercent) {
      lastPercent = percent;
      self.postMessage({ type: 'progress', percent });
    }
  }
  const blob = new Blob(chunks, { type: 'application/gzip' });
  if (cache && !await cache.match(url)) {
    try { await cache.put(url, new Response(blob, { headers: { 'content-type': 'application/gzip' } })); } catch { /* Storage may be full. */ }
  }
  const modelUrl = URL.createObjectURL(blob);
  try {
    model = new globalThis.Vosk.Model(modelUrl, -2);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Model initialization timed out')), 90000);
      model.addEventListener('load', event => {
        clearTimeout(timer);
        if (event.detail.result) resolve();
        else reject(new Error('Model initialization failed'));
      }, { once: true });
      model.addEventListener('error', () => {
        clearTimeout(timer);
        reject(new Error('Model initialization failed'));
      }, { once: true });
    });
  } finally {
    URL.revokeObjectURL(modelUrl);
  }
}

function transcribe(audio) {
  return new Promise((resolve, reject) => {
    const recognizer = new model.KaldiRecognizer(16000);
    const parts = [];
    let offset = 0, final = false;
    const timer = setTimeout(() => finish(new Error('Recognition timed out')), 60000);
    function finish(error) {
      clearTimeout(timer);
      recognizer.remove();
      if (error) reject(error);
      else resolve(parts.join(' ').trim());
    }
    function next() {
      if (offset < audio.length) {
        const chunk = audio.subarray(offset, offset + 4096);
        offset += chunk.length;
        recognizer.acceptWaveformFloat(chunk, 16000);
      } else {
        final = true;
        recognizer.retrieveFinalResult();
      }
    }
    recognizer.on('partialresult', next);
    recognizer.on('result', message => {
      if (message.result?.text) parts.push(message.result.text);
      if (final) finish();
      else next();
    });
    recognizer.on('error', () => finish(new Error('Recognition failed')));
    next();
  });
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      loading ||= loadModel(data.language);
      await loading;
      self.postMessage({ type: 'ready' });
    } else if (data.type === 'transcribe') {
      if (!model?.ready) throw new Error('Model is not ready');
      self.postMessage({ type: 'transcript', text: await transcribe(data.audio) });
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error?.message || error) });
  }
};
