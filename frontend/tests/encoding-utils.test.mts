import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeBase64, decodeJwt, encodeBase64, MAX_BASE64_BYTES, MAX_BASE64_INPUT_LENGTH, MAX_JWT_LENGTH,
} from '../src/lib/encoding-utils.ts';

test('Base64とBase64URLでUTF-8の日本語、絵文字、BOM、前後の空白を往復できる', () => {
  const input = '\uFEFF  こんにちは 🐈\n';
  assert.equal(encodeBase64('foobar', 'standard'), 'Zm9vYmFy');
  assert.equal(encodeBase64('࠾', 'standard'), '4KC+');
  assert.equal(encodeBase64('࠾', 'url'), '4KC-');
  for (const format of ['standard', 'url'] as const) {
    const encoded = encodeBase64(input, format);
    assert.equal(encoded, Buffer.from(input).toString(format === 'standard' ? 'base64' : 'base64url'));
    assert.equal(decodeBase64(encoded, format), input);
    assert.equal(decodeBase64('', format), '');
  }
  assert.equal(decodeBase64(' Z g\n==\r\n', 'standard'), 'f');
});

test('Base64は文字・パディング・UTF-8と入力サイズを検証する', () => {
  for (const malformed of ['Z===', 'Zg=', 'Zg==.', 'Z', 'Zh==', '_w', '/w==']) {
    assert.throws(() => decodeBase64(malformed, 'standard'));
  }
  assert.throws(() => decodeBase64('4KC+', 'url'));
  const input = 'a'.repeat(MAX_BASE64_BYTES);
  assert.equal(decodeBase64(encodeBase64(input, 'standard'), 'standard'), input);
  assert.throws(() => encodeBase64('é'.repeat(MAX_BASE64_BYTES / 2 + 1), 'standard'), RangeError);
  assert.throws(() => decodeBase64('A'.repeat(MAX_BASE64_INPUT_LENGTH), 'standard'), RangeError);
});

test('JWTはJSONの文字、数値リテラル、クレーム名を保持する', () => {
  const header = encodeBase64('{"alg":"HS256"}', 'url');
  const payload = encodeBase64('{"sub":"利用者","number":12345678901234567890}', 'url');
  const token = ` ${header}.${payload}.c2ln\n`;
  const result = decodeJwt(token);
  assert.equal(result.header, '{\n  "alg": "HS256"\n}');
  assert.equal(result.payload, '{\n  "sub": "利用者",\n  "number": 12345678901234567890\n}');
  assert.deepEqual(decodeJwt(`${encodeBase64('{"alg":"none"}', 'url')}.${payload}.`).payload, result.payload);
});

test('JWTは暗号化形式、区切りや文字の異常、非オブジェクト、上限超過を拒否する', () => {
  const object = encodeBase64('{}', 'url');
  const array = encodeBase64('[]', 'url');
  for (const malformed of ['a.b', 'a.b.c.d.e', `.${object}.c2ln`, `${object}.${array}.c2ln`, `${object}.${object}.+`, `${object}=.${object}.c2ln`]) {
    assert.throws(() => decodeJwt(malformed));
  }
  assert.throws(() => decodeJwt('a'.repeat(MAX_JWT_LENGTH + 1)), RangeError);
});
