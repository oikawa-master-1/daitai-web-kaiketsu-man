import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_JSON_BYTES, MAX_JSON_DEPTH, assertJsonSize, formatJson, jsonByteLength, minifyJson, validateJson } from '../src/lib/json-utils.ts';

test('objects, arrays and empty containers are formatted with the chosen indentation', () => {
  assert.equal(formatJson('{"a":[1,{},[]]}'), '{\n  "a": [\n    1,\n    {},\n    []\n  ]\n}');
  assert.equal(formatJson('{"a":1}', '4'), '{\n    "a": 1\n}');
  assert.equal(formatJson('[1,2]', 'tab'), '[\n\t1,\n\t2\n]');
  assert.equal(formatJson('{}'), '{}');
  assert.equal(formatJson(' true '), 'true');
});
test('strings retain whitespace, brackets, escaped quotes and Unicode escapes', () => {
  const input = String.raw` { "text" : "a { [ , : } ] b", "escaped": "quote: \" slash: \\ \u0061" } `;
  const expected = String.raw`{"text":"a { [ , : } ] b","escaped":"quote: \" slash: \\ \u0061"}`;
  assert.equal(minifyJson(input), expected);
  assert.equal(minifyJson(formatJson(input)), expected);
});
test('numeric lexemes, precision, duplicate keys and source key order are unchanged', () => {
  const input = '{ "10": 900719925474099312345, "2": 0.1234567890123456789012345, "10": -0, "exp": 1e+004, "huge": 1e400 }';
  const expected = '{"10":900719925474099312345,"2":0.1234567890123456789012345,"10":-0,"exp":1e+004,"huge":1e400}';
  assert.equal(minifyJson(input), expected);
  assert.equal(minifyJson(formatJson(input, '4')), expected);
  assert.equal(formatJson('{"x":1,"x":2}'), '{\n  "x": 1,\n  "x": 2\n}');
});
test('invalid JSON is rejected, including comments, bad escapes and trailing commas', () => {
  for (const input of ['', ' ', '{"a":}', '[1,]', '{/* comment */}', '{"a":01}', String.raw`{"x":"\q"}`, '{"x":"line\nbreak"}']) {
    assert.throws(() => formatJson(input), /JSON/);
  }
});
test('the depth guard ignores brackets inside strings and accepts its exact boundary', () => {
  assert.deepEqual(validateJson('"' + '['.repeat(MAX_JSON_DEPTH + 5) + '"'), { bytes: MAX_JSON_DEPTH + 7, depth: 0 });
  assert.doesNotThrow(() => formatJson('['.repeat(MAX_JSON_DEPTH) + '0' + ']'.repeat(MAX_JSON_DEPTH)));
  assert.throws(() => minifyJson('['.repeat(MAX_JSON_DEPTH + 1) + '0' + ']'.repeat(MAX_JSON_DEPTH + 1)), /64階層/);
});
test('size is UTF-8 bytes, with exact 1 MiB boundary and clear errors', () => {
  assert.equal(jsonByteLength('"あ😀"'), 9);
  const boundary = '"' + 'a'.repeat(MAX_JSON_BYTES - 2) + '"';
  assert.equal(validateJson(boundary).bytes, MAX_JSON_BYTES);
  assert.throws(() => assertJsonSize(boundary + ' '), /1MB/);
  assert.throws(() => assertJsonSize('あ'.repeat(Math.ceil(MAX_JSON_BYTES / 3))), /1MB/);
});
test('output expansion is limited before a deep wide array creates a huge string', () => {
  const input = '['.repeat(MAX_JSON_DEPTH) + '0,'.repeat(20_000) + '0' + ']'.repeat(MAX_JSON_DEPTH);
  assert.throws(() => formatJson(input, '4'), /大きくなりすぎ/);
  assert.equal(minifyJson(input), input);
});
