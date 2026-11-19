import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyticsPage, analyticsReferrer, canMeasure } from '../src/lib/analytics.ts';
import { TOOLS } from '../src/lib/site-data.ts';

const origin = 'https://d25k9wkwlac715.cloudfront.net';
test('GA4 is enabled only with a valid ID on the production public origin', () => {
  assert.equal(canMeasure('G-L0BGP0NKP3', origin, origin, true), true);
  for (const id of [undefined, '', 'G-"<script>', '16371134211']) {
    assert.equal(canMeasure(id, origin, origin, true), false);
  }
  assert.equal(canMeasure('G-L0BGP0NKP3', origin, origin, false), false);
  for (const local of ['http://localhost:3000', 'http://127.0.0.1:4173', 'http://[::1]:3000']) {
    assert.equal(canMeasure('G-L0BGP0NKP3', origin, local, true), false);
    assert.equal(canMeasure('G-L0BGP0NKP3', local, local, true), false);
  }
  assert.equal(canMeasure('G-L0BGP0NKP3', undefined, origin, true), false);
  assert.equal(canMeasure('G-L0BGP0NKP3', 'invalid', origin, true), false);
  assert.equal(canMeasure('G-L0BGP0NKP3', origin, 'https://preview.example.com', true), false);
});

test('all tools are measurable without collecting query, hash, or private IDs', () => {
  for (const tool of TOOLS) {
    const path = `/tools/${tool.slug}/`;
    assert.deepEqual(analyticsPage(`${path}?q=秘密#memo=private-id`, origin), {
      page_location: origin + path, page_path: path, page_title: tool.name,
    });
  }
  assert.ok(analyticsPage('/', origin));
  assert.equal(analyticsPage('/private-user-data/', origin), undefined);
});

test('referrers never retain searches, credentials, IDs or non-web URLs', () => {
  assert.equal(analyticsReferrer('https://user:pass@example.com/private?q=秘密#memo=id'), 'https://example.com/');
  for (const raw of ['', 'broken', 'javascript:alert(1)', 'file:///private/memo']) {
    assert.equal(analyticsReferrer(raw), '');
  }
});
