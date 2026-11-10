export const MAX_DIFF_TEXT_LENGTH = 100_000;
export const MAX_DIFF_LINES = 1_000;
const MAX_INLINE_COMPARISONS = 4_096;

type LineEnding = '' | '\n' | '\r\n' | '\r';

export type DiffSegment = { text: string; changed: boolean };
export type DiffLine = { number: number; text: string; segments: DiffSegment[]; ending: LineEnding };
export type DiffRow = {
  kind: 'equal' | 'added' | 'removed' | 'changed';
  before: DiffLine | null;
  after: DiffLine | null;
};

function splitLines(text: string): string[] {
  if (text.length > MAX_DIFF_TEXT_LENGTH) {
    throw new RangeError(`片側の入力を${MAX_DIFF_TEXT_LENGTH.toLocaleString('ja-JP')}文字以内にしてください。`);
  }
  const lines = text.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g) ?? [];
  if (lines.length > MAX_DIFF_LINES) {
    throw new RangeError(`片側の入力を${MAX_DIFF_LINES.toLocaleString('ja-JP')}行以内にしてください。`);
  }
  return lines;
}

// Find a longest common subsequence. Callers bound the table size.
function commonMatches(before: string[], after: string[]): [number, number][] {
  if (!before.length || !after.length) return [];
  const width = after.length + 1;
  const lengths = new Uint16Array((before.length + 1) * width);
  for (let left = before.length - 1; left >= 0; left--) {
    for (let right = after.length - 1; right >= 0; right--) {
      const index = left * width + right;
      lengths[index] = before[left] === after[right]
        ? lengths[index + width + 1] + 1
        : Math.max(lengths[index + width], lengths[index + 1]);
    }
  }
  const matches: [number, number][] = [];
  let left = 0;
  let right = 0;
  while (left < before.length && right < after.length) {
    const index = left * width + right;
    if (before[left] === after[right]) {
      matches.push([left++, right++]);
    } else if (lengths[index + width] >= lengths[index + 1]) {
      left++;
    } else {
      right++;
    }
  }
  return matches;
}

function readLine(raw: string, index: number): DiffLine {
  const ending = (raw.match(/(?:\r\n|\r|\n)$/)?.[0] ?? '') as LineEnding;
  const text = raw.slice(0, raw.length - ending.length);
  return { number: index + 1, text, segments: text ? [{ text, changed: false }] : [], ending };
}

function addSegment(segments: DiffSegment[], text: string, changed: boolean) {
  if (!text) return;
  const last = segments.at(-1);
  if (last?.changed === changed) last.text += text;
  else segments.push({ text, changed });
}

function highlightChangedLines(before: DiffLine, after: DiffLine) {
  if (before.text === after.text) return;
  const left = Array.from(before.text);
  const right = Array.from(after.text);
  let prefix = 0;
  while (prefix < left.length && prefix < right.length && left[prefix] === right[prefix]) prefix++;
  let leftEnd = left.length;
  let rightEnd = right.length;
  while (leftEnd > prefix && rightEnd > prefix && left[leftEnd - 1] === right[rightEnd - 1]) {
    leftEnd--;
    rightEnd--;
  }
  const leftMiddle = left.slice(prefix, leftEnd);
  const rightMiddle = right.slice(prefix, rightEnd);
  // Long unrelated middle sections are shown as one changed span to bound work.
  const matches = leftMiddle.length * rightMiddle.length <= MAX_INLINE_COMPARISONS
    ? commonMatches(leftMiddle, rightMiddle)
    : [];
  const leftSegments: DiffSegment[] = [];
  const rightSegments: DiffSegment[] = [];
  const sharedPrefix = left.slice(0, prefix).join('');
  addSegment(leftSegments, sharedPrefix, false);
  addSegment(rightSegments, sharedPrefix, false);
  let leftOffset = 0;
  let rightOffset = 0;
  for (const [leftMatch, rightMatch] of matches) {
    addSegment(leftSegments, leftMiddle.slice(leftOffset, leftMatch).join(''), true);
    addSegment(rightSegments, rightMiddle.slice(rightOffset, rightMatch).join(''), true);
    addSegment(leftSegments, leftMiddle[leftMatch], false);
    addSegment(rightSegments, rightMiddle[rightMatch], false);
    leftOffset = leftMatch + 1;
    rightOffset = rightMatch + 1;
  }
  addSegment(leftSegments, leftMiddle.slice(leftOffset).join(''), true);
  addSegment(rightSegments, rightMiddle.slice(rightOffset).join(''), true);
  const sharedSuffix = left.slice(leftEnd).join('');
  addSegment(leftSegments, sharedSuffix, false);
  addSegment(rightSegments, sharedSuffix, false);
  before.segments = leftSegments;
  after.segments = rightSegments;
}

export function compareTextFiles(before: string, after: string): DiffRow[] {
  const beforeLines = splitLines(before).map((line, index) => readLine(line, index));
  const afterLines = splitLines(after).map((line, index) => readLine(line, index));
  const matches = commonMatches(beforeLines.map(line => line.text), afterLines.map(line => line.text));
  const rows: DiffRow[] = [];
  let left = 0;
  let right = 0;
  for (const [leftMatch, rightMatch] of [...matches, [beforeLines.length, afterLines.length]]) {
    while (left < leftMatch && right < rightMatch) {
      const beforeLine = beforeLines[left];
      const afterLine = afterLines[right];
      highlightChangedLines(beforeLine, afterLine);
      rows.push({ kind: 'changed', before: beforeLine, after: afterLine });
      left++;
      right++;
    }
    while (left < leftMatch) {
      rows.push({ kind: 'removed', before: beforeLines[left], after: null });
      left++;
    }
    while (right < rightMatch) {
      rows.push({ kind: 'added', before: null, after: afterLines[right] });
      right++;
    }
    if (left < beforeLines.length) {
      const beforeLine = beforeLines[left];
      const afterLine = afterLines[right];
      const kind = beforeLine.ending === afterLine.ending ? 'equal' : 'changed';
      rows.push({ kind, before: beforeLine, after: afterLine });
      left++;
      right++;
    }
  }
  return rows;
}
