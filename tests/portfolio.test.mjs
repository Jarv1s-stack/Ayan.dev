import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import api from '../api/index.mjs';

const root = new URL('../', import.meta.url);
const index = await readFile(new URL('index.html', root), 'utf8');

test('portfolio entries have unique IDs and the initial count matches the cards', () => {
  const ids = [...index.matchAll(/data-project-id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(index, new RegExp(`id="portfolio-entry-count">${ids.length}<`));
  assert.match(index, new RegExp(`id="projects-total-count">${ids.length}<`));
});

test('course certificate count matches the gallery', () => {
  const count = [...index.matchAll(/class="certificate-card"/g)].length;
  assert.match(index, new RegExp(`id="course-cert-count">${count}<`));
});

test('each project card opens a browser page', () => {
  const cards = [...index.matchAll(/<article class="project-card[^\n]*?<\/article>/g)];
  assert.ok(cards.length > 0);
  for (const [card] of cards) {
    const anchor = [...card.matchAll(/<a\b[^>]*>/g)].map(m => m[0]).find(a => /class="project-link"/.test(a));
    const link = anchor?.match(/href="([^"]+)"/);
    assert.ok(link, 'Every card needs a primary link');
    assert.doesNotMatch(link[1], /\.(?:js|mjs|json|tsx|jsx)(?:[?#]|$)/i);
  }
});

test('local portfolio links and styles exist', async () => {
  const links = [...index.matchAll(/(?:href|src)="([^\"]+)"/g)].map(match => match[1]);
  for (const link of links) {
    if (/^(?:https?:|mailto:|#|\/)/.test(link)) continue;
    const path = link.split(/[?#]/)[0];
    if (path) await access(fileURLToPath(new URL(path, root)));
  }
});

test('CV contains source links and certification', async () => {
  const cv = await readFile(new URL('cv.html', root), 'utf8');
  assert.match(cv, /TypeScript/);
  assert.match(cv, /Meta Front-End Developer Professional Certificate/);
  assert.match(cv, /github\.com\/Jarv1s-stack\/hackathon_2026/);
});

test('API rejects unsupported methods and unknown routes', async () => {
  const get = await api.fetch(new Request('https://example.test/api?route=missing'));
  assert.equal(get.status, 405);
  const post = await api.fetch(new Request('https://example.test/api?route=missing', { method: 'POST' }));
  assert.equal(post.status, 404);
});

test('contact rejects invalid input before attempting delivery', async () => {
  const response = await api.fetch(new Request('https://example.test/api?route=contact', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'invalid' })
  }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'required_fields_missing');
});

test('contact rejects requests from a different origin', async () => {
  const response = await api.fetch(new Request('https://example.test/api?route=contact', {
    method: 'POST', headers: { origin: 'https://other.test' }, body: '{}'
  }));
  assert.equal(response.status, 403);
});
