import { isCalendarStickerSelection, type CalendarStickerId } from "./calendar-stickers.ts";

export type CalendarTimeInput = { start: string; end: string; breakMinutes: number; nextDay: boolean };
export type CalendarDraft = CalendarTimeInput & { title: string; note: string; stickers?: CalendarStickerId[] };

export function parseTimeMinutes(value: unknown): number | null {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function validateCalendarTime(input: CalendarTimeInput): string | null {
  if (!Number.isInteger(input.breakMinutes) || input.breakMinutes < 0) return "休憩は0以上の整数（分）で入力してください。";
  if (typeof input.nextDay !== "boolean") return "翌日終了の指定を確認してください。";
  if (!input.start && !input.end) {
    return input.breakMinutes !== 0 || input.nextDay ? "休憩や翌日終了を指定する場合は、開始と終了を入力してください。" : null;
  }
  const start = parseTimeMinutes(input.start);
  const end = parseTimeMinutes(input.end);
  if (start === null || end === null) return "開始と終了の両方を、00:00〜23:59の形式で入力してください。";
  const elapsed = end + (input.nextDay ? 1440 : 0) - start;
  if (elapsed < 0) return "終了が開始より前です。日をまたぐ場合は「翌日終了」を選んでください。";
  if (input.breakMinutes > elapsed) return "休憩時間が、開始から終了までの時間を超えています。";
  return null;
}

export function validateCalendarDraft(date: string, draft: CalendarDraft): string | null {
  if (!isCalendarDate(date)) return "正しい日付を選択してください。";
  if (draft.title.length > 120) return "予定名は120文字以内で入力してください。";
  if (draft.note.length > 200) return "メモは200文字以内で入力してください。";
  if (draft.stickers !== undefined && !isCalendarStickerSelection(draft.stickers)) return "ステッカーは異なる種類を3枚まで選んでください。";
  const timeError = validateCalendarTime(draft);
  if (timeError) return timeError;
  if (!draft.title.trim() && !draft.note.trim() && !draft.start && !draft.end && !draft.stickers?.length) return "予定名・時間・メモ・ステッカーのいずれかを入力してください。";
  return null;
}

export function calculateWorkMinutes(input: CalendarTimeInput): number {
  if (validateCalendarTime(input)) return 0;
  const start = parseTimeMinutes(input.start);
  const end = parseTimeMinutes(input.end);
  if (start === null || end === null) return 0;
  return end + (input.nextDay ? 1440 : 0) - start - input.breakMinutes;
}

export function formatWorkMinutes(value: number): string {
  const minutes = Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
  return `${Math.floor(minutes / 60)}時間${String(minutes % 60).padStart(2, "0")}分`;
}

export function formatDateKey(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function shiftCalendarMonth(month: string, amount: number): string {
  const [year, value] = month.split("-").map(Number);
  const date = new Date(0);
  date.setFullYear(year, value - 1 + amount, 1);
  return formatDateKey(date).slice(0, 7);
}

export function calendarMonthCells(month: string): (string | null)[] {
  const [year, value] = month.split("-").map(Number);
  const first = new Date(0);
  first.setFullYear(year, value - 1, 1);
  first.setHours(12, 0, 0, 0);
  const last = new Date(0);
  last.setFullYear(year, value, 0);
  last.setHours(12, 0, 0, 0);
  const days = last.getDate();
  const length = Math.ceil((first.getDay() + days) / 7) * 7;
  return Array.from({ length }, (_, index) => {
    const day = index - first.getDay() + 1;
    return day > 0 && day <= days ? `${month}-${String(day).padStart(2, "0")}` : null;
  });
}
