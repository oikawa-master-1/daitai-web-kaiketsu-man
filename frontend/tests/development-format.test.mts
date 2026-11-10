import assert from 'node:assert/strict';
import test from 'node:test';
import { formatSql, type SqlDialect } from '../src/lib/sql-format.ts';
import { processYaml } from '../src/lib/yaml-format.ts';
import { MAX_FORMATTER_INPUT_LENGTH } from '../src/lib/formatter-limits.ts';

test('SQLを整形してもリテラルやコメントの内容を保つ', () => {
  const input = "select id,name from users where status='from  a'; -- where";
  const formatted = formatSql(input, 'sql');

  assert.match(formatted, /^SELECT\n {2}id,\n {2}name\nFROM\n {2}users\nWHERE/);
  assert.match(formatted, /'from  a'/);
  assert.match(formatted, /-- where/);
  assert.equal(formatSql(formatted, 'sql'), formatted);
});

test('選択したSQL方言に合わせてパラメータや演算子を整形する', () => {
  const formatted = formatSql("select payload->>'name' from events where id=$1;", 'postgresql');
  assert.match(formatted, /->> 'name'/);
  assert.match(formatted, /\$1/);
  assert.match(formatSql('select `display name` from people;', 'mysql'), /`display name`/);
});

test('SQLの空入力、整形不能な構文、上限超過、不明な方言を拒否する', () => {
  assert.throws(() => formatSql('  ', 'sql'), /入力してください/);
  assert.throws(() => formatSql("select 'unfinished", 'sql'), /整形できません/);
  assert.throws(() => formatSql('x'.repeat(MAX_FORMATTER_INPUT_LENGTH + 1), 'sql'), RangeError);
  assert.throws(() => formatSql('select 1', 'unknown' as SqlDialect), /種類を選んで/);
  assert.ok(formatSql('--' + 'x'.repeat(MAX_FORMATTER_INPUT_LENGTH - 2), 'sql'));
});

test('YAMLのコメント、アンカー、複数文書、数値の精度を保つ', () => {
  const input = '# 設定\napp: &app\n  count: 123456789012345678901234567890\n  ratio: 1.234567890123456789\n---\napp: &next { enabled: true }\nuse: *next\n...\n';
  const { formatted, warnings } = processYaml(input, 4);

  assert.equal(formatted, '# 設定\napp: &app\n    count: 123456789012345678901234567890\n    ratio: 1.234567890123456789\n---\napp: &next { enabled: true }\nuse: *next\n...\n');
  assert.deepEqual(warnings, []);
  assert.deepEqual(processYaml(formatted, 4), { formatted, warnings });
});

test('YAMLのエラーには位置を含め、タグの警告を構文エラーと区別する', () => {
  assert.throws(() => processYaml('good: 1\ngood: 2'), /2行目/);
  assert.throws(() => processYaml('a: *missing'), /アンカー/);
  assert.throws(() => processYaml('a: [1, 2'), /1行目/);

  const { formatted, warnings } = processYaml('a: !Custom value');
  assert.match(formatted, /!Custom value/);
  assert.match(warnings[0], /1行目/);
});

test('YAMLは入力上限まで受理し、超過と空入力を拒否する', () => {
  const input = '# ' + 'x'.repeat(MAX_FORMATTER_INPUT_LENGTH - 2);
  assert.ok(processYaml(input).formatted.includes(input));
  assert.throws(() => processYaml(input + 'x'), RangeError);
  assert.throws(() => processYaml('  \n'), /入力してください/);
});
