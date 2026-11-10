export const MAX_JSON_BYTES = 1024 * 1024;
export const MAX_JSON_DEPTH = 64;
export const MAX_JSON_OUTPUT_LENGTH = 4 * 1024 * 1024;
export type JsonIndent = '2' | '4' | 'tab';

export class JsonToolError extends Error {
  readonly detail: string;
  constructor(message: string, detail = '') { super(message); this.name = 'JsonToolError'; this.detail = detail; }
}
export function jsonByteLength(input: string): number { return new TextEncoder().encode(input).byteLength; }
export function assertJsonSize(input: string): number {
  if (input.length > MAX_JSON_BYTES) throw new JsonToolError('入力は1MB（1,048,576バイト）以内にしてください。');
  const bytes = jsonByteLength(input);
  if (bytes > MAX_JSON_BYTES) throw new JsonToolError('入力は1MB（1,048,576バイト）以内にしてください。');
  return bytes;
}
export function validateJson(input: string): { bytes: number; depth: number } {
  const bytes = assertJsonSize(input);
  if (!input.trim()) throw new JsonToolError('JSONを入力してください。');
  let inString = false;
  let escaped = false;
  let depth = 0;
  let maximumDepth = 0;
  for (let index = 0; index < input.length; index++) {
    const character = input[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') inString = false;
    } else if (character === '"') inString = true;
    else if (character === '{' || character === '[') {
      depth++;
      maximumDepth = Math.max(maximumDepth, depth);
      if (depth > MAX_JSON_DEPTH) throw new JsonToolError('入れ子は64階層以内にしてください。');
    } else if (character === '}' || character === ']') depth = Math.max(0, depth - 1);
  }
  try { JSON.parse(input); }
  catch (error) { throw new JsonToolError('JSONの構文が正しくありません。括弧・引用符・カンマなどを確認してください。', error instanceof Error ? error.message.slice(0, 500) : 'JSONとして読み取れませんでした。'); }
  return { bytes, depth: maximumDepth };
}

// Validation uses JSON.parse, but output never serializes its rounded numbers or
// collapsed object keys. Each original token is copied verbatim, in source order.
function tokens(input: string): string[] {
  const result: string[] = [];
  let index = 0;
  while (index < input.length) {
    const character = input[index];
    if (/[ \t\r\n]/.test(character)) { index++; continue; }
    const start = index++;
    if (character === '"') {
      while (index < input.length) {
        const next = input[index++];
        if (next === '\\') index++;
        else if (next === '"') break;
      }
    } else if (!'{}[],:'.includes(character)) {
      while (index < input.length && !/[ \t\r\n{}\[\],:]/.test(input[index])) index++;
    }
    result.push(input.slice(start, index));
  }
  return result;
}
export function minifyJson(input: string): string { validateJson(input); return tokens(input).join(''); }
export function formatJson(input: string, indent: JsonIndent = '2'): string {
  validateJson(input);
  if (!['2', '4', 'tab'].includes(indent)) throw new JsonToolError('字下げは2文字・4文字・タブから選んでください。');
  const source = tokens(input);
  const unit = indent === 'tab' ? '\t' : indent === '4' ? '    ' : '  ';
  const padding = Array.from({ length: MAX_JSON_DEPTH + 1 }, (_, depth) => unit.repeat(depth));
  const output: string[] = [];
  let length = 0;
  let depth = 0;
  const append = (value: string) => {
    length += value.length;
    if (length > MAX_JSON_OUTPUT_LENGTH) throw new JsonToolError('整形結果が大きくなりすぎます。入力を小分けにするか、圧縮を利用してください。');
    output.push(value);
  };
  for (let index = 0; index < source.length; index++) {
    const token = source[index];
    if (token === '{' || token === '[') {
      append(token); depth++;
      if (source[index + 1] !== '}' && source[index + 1] !== ']') append(`\n${padding[depth]}`);
    } else if (token === '}' || token === ']') {
      depth--;
      if (source[index - 1] !== '{' && source[index - 1] !== '[') append(`\n${padding[depth]}`);
      append(token);
    } else if (token === ',') append(`,\n${padding[depth]}`);
    else if (token === ':') append(': ');
    else append(token);
  }
  return output.join('');
}
