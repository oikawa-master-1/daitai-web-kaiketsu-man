export type StudyChoice = { id: string; text: string; explanation: string; isCorrect: boolean };
export type StudyQuestion = { id: string; category: string; prompt: string; choices: StudyChoice[]; explanation: string; createdAt: string; updatedAt: string };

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
  if (!Array.isArray(item.choices) || item.choices.length < 4 || item.choices.length > 6) throw new Error('選択肢は4〜6件で登録してください。');
  const choices = item.choices.map((value) => {
    const choice = object(value);
    if (typeof choice.isCorrect !== 'boolean') throw new Error('選択肢の正解設定が正しくありません。');
    return { id: text(choice.id, 120, true), text: text(choice.text, 1000, true), explanation: text(choice.explanation, 3000), isCorrect: choice.isCorrect };
  });
  if (new Set(choices.map((choice) => choice.id)).size !== choices.length) throw new Error('選択肢のIDが重複しています。');
  if (!choices.some((choice) => choice.isCorrect)) throw new Error('正解を1件以上選んでください。');
  return { id: text(item.id, 120, true), category: text(item.category, 40, true).trim(), prompt: text(item.prompt, 5000, true), choices, explanation: text(item.explanation, 5000), createdAt: timestamp(item.createdAt), updatedAt: timestamp(item.updatedAt) };
}
export function gradeAnswer(question: StudyQuestion, chosenIds: readonly string[]): boolean {
  const valid = parseStudyQuestion(question);
  if (!Array.isArray(chosenIds) || new Set(chosenIds).size !== chosenIds.length || chosenIds.some((id) => !valid.choices.some((choice) => choice.id === id))) throw new Error('回答の選択肢が正しくありません。');
  const correct = valid.choices.filter((choice) => choice.isCorrect).map((choice) => choice.id);
  return chosenIds.length === correct.length && correct.every((id) => chosenIds.includes(id));
}
export function getStudyCategories(questions: readonly StudyQuestion[]): string[] {
  return [...new Set(questions.map((question) => question.category.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ja'));
}
