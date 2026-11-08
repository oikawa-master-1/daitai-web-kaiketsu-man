import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ROULETTE_CANDIDATES, ROULETTE_COLORS, readRouletteCandidates, rouletteTargetAngle } from '../src/lib/roulette-utils.ts';

test('末尾の空欄と前後の空白を除き、元の入力と候補の順を保つ', () => {
  const fields = Object.freeze(['  カレー', ' そば ', '　', '']);
  assert.deepEqual(readRouletteCandidates(fields), {
    candidates: ['カレー', 'そば'], error: null,
  });
  assert.deepEqual(fields, ['  カレー', ' そば ', '　', '']);
});

test('候補1からの入力を要求し、前後の空白を除いた同名候補を拒否する', () => {
  assert.match(readRouletteCandidates(['', 'そば', '', '']).error ?? '', /候補1を先に/);
  assert.match(readRouletteCandidates(['カレー', '　', '', 'そば']).error ?? '', /候補2を先に/);
  assert.match(readRouletteCandidates(['カレー', ' カレー　', '', '']).error ?? '', /同じ名前/);
});

test('候補は2〜12件、1件につき100文字まで', () => {
  assert.ok(readRouletteCandidates(['', '', '', '']).error);
  assert.ok(readRouletteCandidates(['1件', '', '', '']).error);
  assert.equal(readRouletteCandidates(['A', 'B', '', '']).error, null);
  assert.equal(readRouletteCandidates(Array.from({ length: 12 }, (_, i) => `候補${i}`)).error, null);
  assert.ok(readRouletteCandidates(Array.from({ length: 13 }, (_, i) => `候補${i}`)).error);
  assert.equal(readRouletteCandidates(['😀'.repeat(100), 'B']).error, null);
  assert.ok(readRouletteCandidates(['😀'.repeat(101), 'B']).error);
});

test('固定の10色を再利用しても全候補数で円周上の隣が同色にならない', () => {
  assert.equal(ROULETTE_COLORS.length, MAX_ROULETTE_CANDIDATES);
  assert.equal(new Set(ROULETTE_COLORS).size, 10);
  for (let count = 2; count <= MAX_ROULETTE_CANDIDATES; count++) {
    for (let index = 0; index < count; index++) {
      assert.notEqual(ROULETTE_COLORS[index], ROULETTE_COLORS[(index + 1) % count]);
    }
  }
});

test('連続で回しても選んだ区画の中央が上の針に合う', () => {
  let angle = 0;
  for (let count = 2; count <= 12; count++) {
    for (let winner = 0; winner < count; winner++) {
      const next = rouletteTargetAngle(angle, count, winner);
      assert.ok(next - angle >= 1440 && next - angle < 1800);
      const remainder = (next + (winner + 0.5) * 360 / count) % 360;
      assert.ok(Math.min(remainder, 360 - remainder) < 1e-7);
      angle = next;
    }
  }
});
