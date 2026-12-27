import { pipeline, env } from './vendor/transformers.min.js';

const MODEL = 'onnx-community/whisper-small';
const REVISION = '36050c46d777d46dc4b5f43f6d90574fc38f8732';
env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;
// Single-threaded WASM works on static hosting without cross-origin isolation.
env.backends.onnx.wasm.numThreads = 1;

let recognizer;
let loading;
function load() {
  if (!loading) loading = pipeline('automatic-speech-recognition', MODEL, {
    device: 'wasm', dtype: 'q8', revision: REVISION,
    progress_callback: (event) => self.postMessage({ type: 'progress', event }),
  }).then((model) => { recognizer = model; return model; }).catch((error) => { loading = null; throw error; });
  return loading;
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      await load();
      self.postMessage({ type: 'ready' });
    } else if (data.type === 'transcribe') {
      const model = recognizer || await load();
      const options = { task: 'transcribe', chunk_length_s: 20, stride_length_s: 3, max_new_tokens: 256 };
      if (data.language === 'ru' || data.language === 'en') options.language = data.language;
      const result = await model(data.audio, options);
      self.postMessage({ type: 'transcript', text: result.text?.trim() || '' });
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error?.message || error) });
  }
};
