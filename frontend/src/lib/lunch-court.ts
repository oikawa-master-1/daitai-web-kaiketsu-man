export const MIN_LUNCH_CANDIDATES = 2;
export const MAX_LUNCH_CANDIDATES = 5;
export const MAX_LUNCH_NAME = 40;
export const MAX_LUNCH_REASON = 120;

export type LunchCandidate = Readonly<{ name: string; reason: string }>;
export type LunchCase = readonly LunchCandidate[];

export function lunchCaseError(candidates: LunchCase): string | null {
  if (candidates.length < MIN_LUNCH_CANDIDATES || candidates.length > MAX_LUNCH_CANDIDATES) {
    return '候補は2〜5件で入力してください。';
  }
  const names = candidates.map(({ name }) => name.trim().normalize('NFKC').toLowerCase());
  if (names.some(name => !name)) return 'すべての候補名を入力してください。';
  if (candidates.some(candidate => candidate.name.length > MAX_LUNCH_NAME || candidate.reason.length > MAX_LUNCH_REASON)) {
    return '候補名は40文字、推しポイントは120文字までです。';
  }
  if (new Set(names).size !== candidates.length) {
    return '異なる候補を入力してください。';
  }
  return null;
}

export function decideLunch(candidates: LunchCase, random: () => number = Math.random): LunchCandidate {
  const error = lunchCaseError(candidates);
  if (error) throw new RangeError(error);
  const winner = candidates[Math.floor(random() * candidates.length)];
  return { name: winner.name.trim(), reason: winner.reason.trim() };
}
