export type StudyChoice = { [key: string]: unknown; id: string; text: string; explanation: string; isCorrect: boolean };
export type StudyQuestion = { [key: string]: unknown; id: string; category: string; prompt: string; choices: StudyChoice[]; explanation: string; createdAt: string; updatedAt: string };

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('問題の形式が正しくありません。');
  return value as Record<string, unknown>;
}
function text(value: unknown, limit: number, required = false): string {
  if (typeof value !== 'string' || value.length > limit || (required && !value.trim())) throw new Error(`入力内容と文字数を確認してください（${limit}文字まで）。`);
  return value;
}
function timestamp(value: unknown): string {
  const result = text(value, 40, true);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(result) || !Number.isFinite(Date.parse(result))) throw new Error('保存日時が正しくありません。');
  return result;
}
export function parseStudyQuestion(value: unknown): StudyQuestion {
  const item = object(value);
  if (!Array.isArray(item.choices) || item.choices.length < 2 || item.choices.length > 10) throw new Error('選択肢は2〜10件で登録してください。');
  const choices = item.choices.map((value) => {
    const choice = object(value);
    if (typeof choice.isCorrect !== 'boolean') throw new Error('選択肢の正解設定が正しくありません。');
    return { ...choice, id: text(choice.id, 120, true), text: text(choice.text, 1000, true), explanation: text(choice.explanation ?? '', 3000), isCorrect: choice.isCorrect };
  });
  if (new Set(choices.map((choice) => choice.id)).size !== choices.length) throw new Error('選択肢のIDが重複しています。');
  if (!choices.some((choice) => choice.isCorrect)) throw new Error('正解を1件以上選んでください。');
  return { ...item, id: text(item.id, 120, true), category: text(item.category, 40, true).trim(), prompt: text(item.prompt, 5000, true), choices, explanation: text(item.explanation ?? '', 5000), createdAt: timestamp(item.createdAt), updatedAt: timestamp(item.updatedAt) };
}
export function gradeAnswer(question: StudyQuestion, chosenIds: readonly string[]): boolean {
  const valid = parseStudyQuestion(question);
  if (!Array.isArray(chosenIds) || new Set(chosenIds).size !== chosenIds.length || chosenIds.some((id) => !valid.choices.some((choice) => choice.id === id))) throw new Error('回答の選択肢が正しくありません。');
  const correct = valid.choices.filter((choice) => choice.isCorrect).map((choice) => choice.id);
  return chosenIds.length === correct.length && correct.every((id) => chosenIds.includes(id));
}
export function getStudyCategories(questions: readonly StudyQuestion[], categories: readonly StudyCategoryRecord[] = []): string[] {
  return [...new Set([...questions.map((question) => question.category.trim()), ...categories.map(category => category.name.trim())].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ja'));
}


export type StudyCategoryRecord = { id: string; name: string };
export type StudyReviewRecord = { id: string; updatedAt: string };
export const UNCATEGORIZED_STUDY = '未分類';

export function normalizeStudyCategory(value: string): string {
  return value.trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase('ja');
}

export function validateStudyCategoryName(value: string, existing: readonly string[], original?: string): string {
  const name = text(value, 40, true).trim();
  const normalized = normalizeStudyCategory(name);
  if (existing.some(item => item !== original && normalizeStudyCategory(item) === normalized)) throw new Error('同じ名前のカテゴリがあります。');
  return name;
}

export function parseStudyCategory(value: unknown): StudyCategoryRecord {
  const item = object(value);
  return { id: text(item.id, 120, true), name: text(item.name, 40, true).trim() };
}

export function parseStudyReview(value: unknown): StudyReviewRecord {
  const item = object(value);
  return { id: text(item.id, 120, true), updatedAt: timestamp(item.updatedAt) };
}

export function selectStudyQuestions(questions: readonly StudyQuestion[], count: number | 'all', random: boolean, randomFn = Math.random): StudyQuestion[] {
  const selected = [...questions].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));
  if (random) {
    for (let index = selected.length - 1; index > 0; index--) {
      const value = randomFn();
      if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error('乱数の値が正しくありません。');
      const position = Math.floor(value * (index + 1));
      [selected[index], selected[position]] = [selected[position], selected[index]];
    }
  }
  if (count !== 'all' && (!Number.isSafeInteger(count) || count < 1)) throw new Error('出題数が正しくありません。');
  return selected.slice(0, count === 'all' ? selected.length : count);
}
