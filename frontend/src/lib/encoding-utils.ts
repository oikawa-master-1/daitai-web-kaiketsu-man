import { formatJson } from './json-utils.ts';

export const MAX_BASE64_BYTES = 1024 * 1024;
export const MAX_BASE64_INPUT_LENGTH = 4 * Math.ceil(MAX_BASE64_BYTES / 3);
export const MAX_JWT_LENGTH = 64 * 1024;

export type Base64Format = 'standard' | 'url';

export function encodeBase64(input: string, format: Base64Format): string {
  if (input.length > MAX_BASE64_BYTES) throw new RangeError('入力はUTF-8で1MiB以内にしてください。');
  const bytes = new TextEncoder().encode(input);
  if (bytes.length > MAX_BASE64_BYTES) throw new RangeError('入力はUTF-8で1MiB以内にしてください。');

  let binary = '';
  for (let start = 0; start < bytes.length; start += 8192) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  }
  const encoded = btoa(binary);
  return format === 'url' ? encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : encoded;
}

function decodeBinary(value: string, format: Base64Format): string {
  const alphabet = format === 'url' ? /^[A-Za-z0-9_-]*={0,2}$/ : /^[A-Za-z0-9+/]*={0,2}$/;
  if (!alphabet.test(value) || (value.includes('=') && value.length % 4 !== 0)) {
    throw new Error('選択した形式に合うBase64を入力してください。');
  }
  const standard = value.replace(/-/g, '+').replace(/_/g, '/');
  try {
    const binary = atob(standard);
    if (btoa(binary).replace(/=+$/, '') === standard.replace(/=+$/, '')) return binary;
  } catch {
    // Invalid Base64 is reported with the same message as noncanonical padding.
  }
  throw new Error('Base64の長さまたは末尾の文字が正しくありません。');
}

function decodeUtf8(binary: string): string {
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new Error('デコード結果をUTF-8のテキストとして読み取れませんでした。');
  }
}

export function decodeBase64(input: string, format: Base64Format): string {
  if (input.length > MAX_BASE64_INPUT_LENGTH) throw new RangeError('Base64入力が上限を超えています。');
  const binary = decodeBinary(input.replace(/[\t\n\f\r ]/g, ''), format);
  if (binary.length > MAX_BASE64_BYTES) throw new RangeError('デコード結果は1MiB以内にしてください。');
  return decodeUtf8(binary);
}

function readJwtPart(value: string, label: string): string {
  try {
    const json = decodeUtf8(decodeBinary(value, 'url'));
    if (!json.trimStart().startsWith('{')) throw new Error('Expected an object');
    return formatJson(json);
  } catch {
    throw new Error(`${label}をUTF-8のJSONオブジェクトとして読み取れませんでした。`);
  }
}

export function decodeJwt(input: string): { header: string; payload: string } {
  if (input.length > MAX_JWT_LENGTH) throw new RangeError('JWTは64KiB以内にしてください。');
  const parts = input.trim().split('.');
  if (parts.length === 5) throw new Error('暗号化されたJWT（JWE）のデコードには対応していません。');
  if (parts.length !== 3 || !parts[0] || !parts[1] || parts.some(part => /[^A-Za-z0-9_-]/.test(part))) {
    throw new Error('ピリオドで区切られた3つの部分を持つJWTを入力してください。');
  }
  const [header, payload] = parts;
  return { header: readJwtPart(header, 'ヘッダー'), payload: readJwtPart(payload, 'ペイロード') };
}
