# Voice mode

Voice mode uses multilingual Whisper Small via Transformers.js 3.8.1 and ONNX Runtime Web. Recognition runs in a browser worker using quantized WebAssembly. Microphone audio stays on the device. The resulting text is sent to the existing chat endpoint to generate a reply.

The model is pinned to revision `36050c46d777d46dc4b5f43f6d90574fc38f8732` on [Hugging Face](https://huggingface.co/onnx-community/whisper-small). The first use downloads roughly 250 MB of model files. Browser caching can reduce subsequent downloads. Network access is required for the initial download and chat replies. Microphone access requires HTTPS or localhost.

Microphone capture starts as soon as permission and the audio worklet are ready. While the model loads, completed utterances are kept in memory and processed in order when it is ready. The queue holds up to four utterances. Stopping voice mode discards any pending recordings.

Replies use an installed local system voice when available. If no matching local voice is installed, the reply remains visible as text. Voice recognition and local speech synthesis require no paid API. The existing chat service has its own usage limits and costs.

The vendored runtime licenses are in `vendor/`. Supported language choices are Russian, English, and automatic detection. Recognition can vary with microphone quality, background noise, and pronunciation.

The vendored Transformers.js build is adjusted to skip WebGPU detection because this mode always uses WASM. Its informational warning for responses without a visible Content-Length is removed, as the upstream code already handles streaming without that header. After replacing the upstream 3.8.1 build, run `node vendor/patch-runtime.cjs` from this directory to reapply the adjustments.
