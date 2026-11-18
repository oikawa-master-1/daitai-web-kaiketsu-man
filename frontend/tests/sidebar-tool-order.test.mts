import assert from 'node:assert/strict';
import { test } from 'node:test';
import { restoreSidebarToolOrder } from '../src/lib/sidebar-tool-order.ts';

const defaults = ['memo', 'new-tool', 'calendar', 'expense'] as const;

test('keeps the saved order, skips deleted and duplicate IDs, and appends new tools', () => {
  const saved = JSON.stringify(['expense', 'deleted', 'calendar', 'expense', 'memo']);
  assert.deepEqual(restoreSidebarToolOrder(saved, defaults), ['expense', 'calendar', 'memo', 'new-tool']);
  assert.deepEqual(defaults, ['memo', 'new-tool', 'calendar', 'expense']);
});

test('uses a fresh default order for missing, malformed or invalid data', () => {
  for (const saved of [null, '{', 'null', '{}', '["expense",3]', '[]']) {
    const order = restoreSidebarToolOrder(saved, defaults);
    assert.deepEqual(order, defaults);
    assert.notEqual(order, defaults);
  }
});
