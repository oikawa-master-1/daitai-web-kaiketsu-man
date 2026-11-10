export const MAX_TEXT_CHARACTERS = 100_000;
export type TextStats = { codePoints: number; withoutWhitespace: number; lines: number };
export type TextTransformOptions = { normalizeNewlines: boolean; toHalfWidth: boolean; trimEdges: boolean; removeEmptyLines: boolean; removeDuplicateLines: boolean };

export function countText(input: string): TextStats {
  let codePoints = 0;
  let withoutWhitespace = 0;
  for (const character of input) { codePoints++; if (!/\s/u.test(character)) withoutWhitespace++; }
  return { codePoints, withoutWhitespace, lines: input.length ? input.split(/\r\n|\r|\n/).length : 0 };
}
export function assertTextSize(input: string): void {
  if (input.length > MAX_TEXT_CHARACTERS * 2) throw new Error('入力は100,000文字以内にしてください。');
  let count = 0;
  for (const _ of input) { if (++count > MAX_TEXT_CHARACTERS) throw new Error('入力は100,000文字以内にしてください。'); }
}
export function normalizeLineEndings(input: string): string { return input.replace(/\r\n?/g, '\n'); }
export function toHalfWidthAlphanumeric(input: string): string {
  return input.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (character) => String.fromCharCode(character.charCodeAt(0) - 0xfee0)).replace(/\u3000/g, ' ');
}
function filterLines(input: string, keep: (line: string) => boolean): string {
  const parts = input.split(/(\r\n|\r|\n)/);
  const kept: { text: string; separator: string }[] = [];
  for (let index = 0; index < parts.length; index += 2) {
    if (keep(parts[index])) kept.push({ text: parts[index], separator: parts[index + 1] ?? '' });
  }
  return kept.map((line, index) => line.text + (index < kept.length - 1 ? line.separator || '\n' : '')).join('');
}
export function removeEmptyLines(input: string): string { return filterLines(input, (line) => line.trim().length > 0); }
export function removeDuplicateLines(input: string): string {
  const seen = new Set<string>();
  return filterLines(input, (line) => { if (seen.has(line)) return false; seen.add(line); return true; });
}
export function transformText(input: string, options: TextTransformOptions): string {
  assertTextSize(input);
  let output = input;
  if (options.normalizeNewlines) output = normalizeLineEndings(output);
  if (options.toHalfWidth) output = toHalfWidthAlphanumeric(output);
  if (options.trimEdges) output = output.trim();
  if (options.removeEmptyLines) output = removeEmptyLines(output);
  if (options.removeDuplicateLines) output = removeDuplicateLines(output);
  return output;
}
