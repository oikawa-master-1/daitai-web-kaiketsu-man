import assert from 'node:assert/strict';
import test from 'node:test';
import { generateUuids, MAX_UUID_COUNT } from '../src/lib/uuid-generator.ts';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test('UUID v4を指定した件数だけ生成する', () => {
  const [uuid] = generateUuids(1);
  assert.match(uuid, UUID_V4);
  const batch = generateUuids(MAX_UUID_COUNT);
  assert.equal(batch.length, MAX_UUID_COUNT);
  assert.equal(new Set(batch).size, MAX_UUID_COUNT);
  assert.ok(batch.every(value => UUID_V4.test(value)));
});

test('範囲外・小数・非数の生成数を拒否する', () => {
  for (const count of [0, -1, 1.5, NaN, Infinity, MAX_UUID_COUNT + 1]) {
    assert.throws(() => generateUuids(count), RangeError);
  }
});
