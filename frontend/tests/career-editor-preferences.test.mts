import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAREER_EDITOR_PREFERENCES_KEY, CAREER_RESIZABLE_FIELDS,
  parseCareerEditorPreferences, serializeCareerEditorPreferences,
  type CareerEditorPreferences,
} from '../src/lib/career-editor-preferences.ts';
import { CAREER_STORAGE_KEY } from '../src/lib/career-history.ts';

test('7項目の表示サイズをschemaVersion付きで往復でき、経歴本体の保存キーとは分離する', () => {
  const sizes: CareerEditorPreferences = { overview: 'normal', responsibilities: 'wide', achievements: 'full', innovations: 'wide', challenges: 'normal', learnings: 'full', notes: 'wide' };
  assert.deepEqual(Object.keys(sizes), [...CAREER_RESIZABLE_FIELDS]);
  const raw = serializeCareerEditorPreferences(sizes);
  assert.deepEqual(JSON.parse(raw), { schemaVersion: 1, sizes });
  assert.deepEqual(parseCareerEditorPreferences(raw), sizes);
  assert.notEqual(CAREER_EDITOR_PREFERENCES_KEY, CAREER_STORAGE_KEY);
});

test('欠落した項目は通常表示となり、設定済みの別項目を補完・上書きしない', () => {
  const parsed = parseCareerEditorPreferences('{"schemaVersion":1,"sizes":{"notes":"full"}}');
  assert.deepEqual(parsed, { notes: 'full' });
  assert.equal(parsed.overview ?? 'normal', 'normal');
  assert.equal(parsed.notes, 'full');
  assert.deepEqual(parseCareerEditorPreferences(serializeCareerEditorPreferences({})), {});
});

test('未設定・壊れたJSON・不正スキーマ・不正サイズ入れ物を安全な既定値に戻す', () => {
  for (const raw of [null, '', '{', 'null', '[]', '1', '{}',
    '{"schemaVersion":2,"sizes":{"notes":"full"}}',
    '{"schemaVersion":"1","sizes":{"notes":"full"}}',
    '{"schemaVersion":1}', '{"schemaVersion":1,"sizes":null}',
    '{"schemaVersion":1,"sizes":["full"]}',
    '{"schemaVersion":1,"sizes":"full"}', ' '.repeat(4097),
  ]) assert.deepEqual(parseCareerEditorPreferences(raw), {});
});

test('未知キー・不正enumを除外し、正常な項目だけ保持する', () => {
  const raw = '{"schemaVersion":1,"sizes":{"overview":"huge","responsibilities":null,"achievements":3,"innovations":true,"challenges":[],"learnings":"full","notes":"wide","unknown":"full","__proto__":{"notes":"full"}}}';
  const parsed = parseCareerEditorPreferences(raw);
  assert.deepEqual(parsed, { learnings: 'full', notes: 'wide' });
  assert.equal(parsed.overview ?? 'normal', 'normal');
  assert.equal(Object.hasOwn(parsed, 'unknown'), false);
  assert.equal(Object.hasOwn(parsed, '__proto__'), false);
  assert.equal(Object.getPrototypeOf(parsed), Object.prototype);
});

test('serializerは経歴本文や未定義キーを保存せず、入力設定を変更しない', () => {
  const input = Object.freeze({ notes: 'wide', overview: 'invalid', secretCareerText: '入力本文はここに保存しない' });
  const before = JSON.stringify(input);
  const raw = serializeCareerEditorPreferences(input as unknown as CareerEditorPreferences);
  assert.deepEqual(JSON.parse(raw), { schemaVersion: 1, sizes: { notes: 'wide' } });
  assert.equal(raw.includes('入力本文'), false);
  assert.equal(JSON.stringify(input), before);
  const first = parseCareerEditorPreferences(raw);
  first.notes = 'full';
  assert.deepEqual(parseCareerEditorPreferences(raw), { notes: 'wide' });
  assert.deepEqual(serializeCareerEditorPreferences(Object.create({ notes: 'full' })), '{"schemaVersion":1,"sizes":{}}');
});
