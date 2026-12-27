# Voice mode

Voice mode uses [Vosk](https://alphacephei.com/vosk/) through vosk-browser 0.0.8. Recognition runs in WebAssembly inside a browser worker. Microphone audio stays on the device. The transcript is sent to the existing chat endpoint to generate a reply.

Russian and English use separate small models from the [official model list](https://alphacephei.com/vosk/models). Select RU or EN before starting. The selected model is served from this site and cached in browser storage when available. The first download is approximately 45 MB for Russian or 40 MB for English.

Microphone capture starts after permission and audio setup. Completed utterances are kept in memory while the model loads and processed in order when ready. The queue holds up to four utterances. Stopping voice mode discards pending recordings. Microphone access requires HTTPS or localhost.

Replies use an installed local system voice when available. Otherwise the reply remains visible as text. Recognition and local speech synthesis require no paid API. The existing chat service has its own usage limits and costs. Recognition accuracy varies with the microphone, noise, and pronunciation. Vosk's small models may omit punctuation or misrecognize names.

The models are repackaged from `vosk-model-small-ru-0.22.zip` and `vosk-model-small-en-us-0.15.zip` as gzipped tar archives, preserving their model files. Vosk and these models are Apache 2.0 licensed. The runtime license is in `vendor/`.

The vendored vosk-browser bundle is adjusted to skip its IndexedDB filesystem sync. The application caches the compressed model itself, and the extracted filesystem stays in memory. After replacing the upstream 0.0.8 bundle, run `node vendor/patch-vosk.cjs` from this directory to reapply the adjustment.
