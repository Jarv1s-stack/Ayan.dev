// Run once after replacing vosk.js with the upstream vosk-browser 0.0.8 build.
// The app caches the archive itself. Avoid Vosk's separate IndexedDB filesystem
// sync, which can fail in restricted browser storage contexts.
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, 'vosk.js');
let source = fs.readFileSync(file, 'utf8');
const match = source.match(/var WorkerFactory = createBase64WorkerFactory\('([^']+)'/);
if (!match) throw Error('Unexpected Vosk bundle');
let worker = Buffer.from(match[1], 'base64').toString();
for (const [before, after] of [
  ['this.Vosk.FS.mount(this.Vosk.IDBFS, {}, storagePath);', ''],
  ['return this.Vosk.syncFilesystem(true);', 'return Promise.resolve();'],
  ['return this.Vosk.syncFilesystem(false);', 'return Promise.resolve();'],
]) {
  if (worker.split(before).length !== 2) throw Error('Unexpected Vosk worker');
  worker = worker.replace(before, after);
}
source = source.replace(match[1], Buffer.from(worker).toString('base64'));
fs.writeFileSync(file, source);
