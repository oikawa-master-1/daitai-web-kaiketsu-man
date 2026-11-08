export const MIN_ROULETTE_CANDIDATES = 2;
export const DEFAULT_ROULETTE_FIELDS = 4;
export const MAX_ROULETTE_CANDIDATES = 12;
export const MAX_ROULETTE_LABEL_LENGTH = 100;

const PALETTE = ['#deecfd', '#f8e7b8', '#d9ede3', '#f8dedb', '#e6e2f7', '#d3edf2', '#fae1ce', '#e5ebc4', '#f5d8ea', '#d6dfee'] as const;
// 11枠目と12枠目は、円の端で1枠目の色と隣り合っても重複しない順番で再利用する。
export const ROULETTE_COLORS = [...PALETTE, PALETTE[1], PALETTE[2]] as const;

export function readRouletteCandidates(fields: readonly string[]) {
  const values = fields.map(field => field.trim());
  const candidates = values.filter(Boolean);
  const firstEmpty = values.indexOf('');
  if (firstEmpty >= 0 && firstEmpty < candidates.length) {
    return { candidates, error: `候補${firstEmpty + 1}を先に入力してください。` };
  }
  if (new Set(candidates).size < candidates.length) {
    return { candidates, error: '同じ名前の候補が複数あります。候補名を変更してください。' };
  }
  if (candidates.length < MIN_ROULETTE_CANDIDATES || candidates.length > MAX_ROULETTE_CANDIDATES) {
    return { candidates, error: `候補は${MIN_ROULETTE_CANDIDATES}〜${MAX_ROULETTE_CANDIDATES}件入力してください。` };
  }
  if (candidates.some(candidate => Array.from(candidate).length > MAX_ROULETTE_LABEL_LENGTH)) {
    return { candidates, error: `候補は1件につき${MAX_ROULETTE_LABEL_LENGTH}文字まで入力できます。` };
  }
  return { candidates, error: null };
}

export function rouletteTargetAngle(currentAngle: number, candidateCount: number, winnerIndex: number) {
  const sectorCenter = (winnerIndex + 0.5) * 360 / candidateCount;
  const clockwiseOffset = (720 - sectorCenter - currentAngle % 360) % 360;
  return currentAngle + 4 * 360 + clockwiseOffset;
}
