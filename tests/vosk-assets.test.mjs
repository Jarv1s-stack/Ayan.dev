import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const voice = new URL('../projects/fluctlight/voice/', import.meta.url);
const models = {
  ru: 'ad7733176ca8556602a8e7bccb1153715ece9362b8401dca615b44aaa66de89b',
  en: '0fa1ad5228e8778d301497a562b393f341b9f78b531561d26913181ce44a201b',
};

for (const [language, checksum] of Object.entries(models)) {
  test(`Vosk ${language} model archive matches its published build`, () => {
    const bytes = readFileSync(new URL(`models/vosk-small-${language}-v1.tar.gz`, voice));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), checksum);
  });
}

test('Vosk runtime uses the application cache without IndexedDB filesystem sync', () => {
  const bundle = readFileSync(new URL('vendor/vosk.js', voice), 'utf8');
  const embeddedWorker = bundle.match(/var WorkerFactory = createBase64WorkerFactory\('([^']+)'/);
  assert.ok(embeddedWorker);
  const worker = Buffer.from(embeddedWorker[1], 'base64').toString();
  assert.ok(!worker.includes('this.Vosk.FS.mount(this.Vosk.IDBFS, {}, storagePath);'));
  assert.ok(!worker.includes('return this.Vosk.syncFilesystem(false);'));
});
