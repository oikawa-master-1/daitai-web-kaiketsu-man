import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_GROUPS, DEFAULT_PASSWORD_OPTIONS, generatePasswords } from '../src/lib/password-generator.ts';

test('初期設定は24文字を1件生成し、選んだ文字種をすべて含む', () => {
  assert.equal(DEFAULT_PASSWORD_OPTIONS.groups.symbol, false);
  assert.equal(DEFAULT_PASSWORD_OPTIONS.symbols, '');
  assert.equal(DEFAULT_PASSWORD_OPTIONS.excludeAmbiguous, false);
  const [value, extra] = generatePasswords(DEFAULT_PASSWORD_OPTIONS);
  assert.equal(extra, undefined);
  assert.match(value, /^[A-Za-z0-9]{24}$/);
  for (const required of [/[A-Z]/, /[a-z]/, /[0-9]/]) assert.match(value, required);
});

test('指定範囲内で最大50件を生成し、選択した文字だけを使う', () => {
  const groups = Object.freeze({ upper: false, lower: false, number: false, symbol: true });
  const options = Object.freeze({ ...DEFAULT_PASSWORD_OPTIONS, min: 8, max: 16, count: 50, groups, symbols: CHARACTER_GROUPS.symbol });
  const passwords = generatePasswords(options);
  assert.equal(passwords.length, 50);
  for (const value of passwords) {
    assert.ok(value.length >= 8 && value.length <= 16);
    assert.ok([...value].every(char => CHARACTER_GROUPS.symbol.includes(char)));
  }
  const [long] = generatePasswords({ ...DEFAULT_PASSWORD_OPTIONS, min: 128, max: 128 });
  assert.equal(long.length, 128);
});

test('個別指定した記号だけを使い、記号を有効にすると毎回含める', () => {
  const groups = Object.freeze({ ...DEFAULT_PASSWORD_OPTIONS.groups, symbol: true });
  const options = Object.freeze({ ...DEFAULT_PASSWORD_OPTIONS, min: 8, max: 8, count: 20, groups, symbols: '_' });
  for (const value of generatePasswords(options)) {
    assert.match(value, /^[A-Za-z0-9_]{8}$/);
    assert.ok([/[A-Z]/, /[a-z]/, /[0-9]/, /_/].every(pattern => pattern.test(value)));
  }
  for (const symbols of ['', '_/', '__']) {
    assert.throws(() => generatePasswords({ ...options, symbols }), RangeError);
  }
  assert.match(generatePasswords({ ...DEFAULT_PASSWORD_OPTIONS, symbols: '' })[0], /^[A-Za-z0-9]{24}$/);
});

test('範囲外・前後が逆の文字数、無効な件数、文字種なしを拒否する', () => {
  for (const update of [
    { min: 7 }, { max: 129 }, { min: 25 }, { min: NaN },
    { count: 0 }, { count: 51 }, { count: 1.5 },
    { groups: { upper: false, lower: false, number: false, symbol: false } },
  ]) {
    assert.throws(() => generatePasswords({ ...DEFAULT_PASSWORD_OPTIONS, ...update }), RangeError);
  }
});

test('見分けづらい英数字を除外しても選んだ文字種と記号を含む', () => {
  const groups = Object.freeze({ ...DEFAULT_PASSWORD_OPTIONS.groups, symbol: true });
  const options = Object.freeze({
    ...DEFAULT_PASSWORD_OPTIONS, min: 8, max: 8, count: 50, groups, symbols: '_', excludeAmbiguous: true,
  });
  const passwords = generatePasswords(options);
  assert.equal(passwords.length, 50);
  for (const value of passwords) {
    assert.match(value, /^[A-HJ-NP-Za-km-np-z2-9_]{8}$/);
    for (const required of [/[A-Z]/, /[a-z]/, /[2-9]/, /_/]) assert.match(value, required);
  }
  const symbolOnly = { upper: false, lower: false, number: false, symbol: true };
  assert.deepEqual(generatePasswords({ ...options, count: 1, groups: symbolOnly }), ['________']);
  assert.equal(CHARACTER_GROUPS.number, '0123456789');
});
