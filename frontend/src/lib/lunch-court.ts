export const MAX_LUNCH_NAME = 40;
export const MAX_LUNCH_REASON = 120;

export type LunchCandidate = Readonly<{ name: string; reason: string }>;
export type LunchCase = readonly [LunchCandidate, LunchCandidate];

export function lunchCaseError(candidates: LunchCase): string | null {
  const [first, second] = candidates;
  const firstName = first.name.trim();
  const secondName = second.name.trim();
  if (!firstName || !secondName) return '候補名を2つ入力してください。';
  if (candidates.some(candidate => candidate.name.length > MAX_LUNCH_NAME || candidate.reason.length > MAX_LUNCH_REASON)) {
    return '候補名は40文字、推しポイントは120文字までです。';
  }
  if (firstName.normalize('NFKC').toLowerCase() === secondName.normalize('NFKC').toLowerCase()) {
    return '異なる候補を入力してください。';
  }
  return null;
}

export function decideLunch(candidates: LunchCase, random: () => number = Math.random): LunchCandidate {
  const error = lunchCaseError(candidates);
  if (error) throw new RangeError(error);
  const winner = candidates[random() < 0.5 ? 0 : 1];
  return { name: winner.name.trim(), reason: winner.reason.trim() };
}
