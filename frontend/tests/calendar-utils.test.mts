import test from "node:test";
import assert from "node:assert/strict";

import { parseTimeMinutes, isCalendarDate, validateCalendarTime, validateCalendarDraft, calculateWorkMinutes, formatWorkMinutes, calendarMonthCells, shiftCalendarMonth } from "../src/lib/calendar-utils.ts";
import type { CalendarDraft } from "../src/lib/calendar-utils.ts";
const normal = { start: "09:00", end: "18:00", breakMinutes: 60, nextDay: false };

test("実働は休憩を控除し、翌日指定があれば日付をまたげる", () => {
  assert.equal(calculateWorkMinutes(normal), 480);
  assert.equal(calculateWorkMinutes({ start: "22:30", end: "06:00", breakMinutes: 45, nextDay: true }), 405);
  assert.equal(calculateWorkMinutes({ start: "09:00", end: "09:00", breakMinutes: 0, nextDay: true }), 1440);
  assert.equal(calculateWorkMinutes({ ...normal, breakMinutes: 540 }), 0);
});
test("不正な時刻・片側入力・負数・休憩過多を保存時に拒否し、表示は0", () => {
  const bad = [
    { ...normal, start: "24:00" }, { ...normal, start: "9:00" },
    { ...normal, end: "" }, { ...normal, end: "08:00" },
    { ...normal, breakMinutes: -1 }, { ...normal, breakMinutes: 541 },
    { ...normal, breakMinutes: NaN }, { ...normal, breakMinutes: 0.5 },
    { start: "", end: "", breakMinutes: 10, nextDay: false },
  ];
  for (const value of bad) { assert.ok(validateCalendarTime(value)); assert.equal(calculateWorkMinutes(value), 0); }
  assert.equal(parseTimeMinutes("00:00"), 0);
  assert.equal(parseTimeMinutes("23:59"), 1439);
  assert.equal(parseTimeMinutes(undefined), null);
  assert.equal(formatWorkMinutes(NaN), "0時間00分");
});
test("うるう年と文字数上限を検証し、時間なしの予定は許可する", () => {
  const draft = { title: "予定", note: "", start: "", end: "", breakMinutes: 0, nextDay: false };
  assert.equal(isCalendarDate("2024-02-29"), true);
  assert.equal(isCalendarDate("2025-02-29"), false);
  assert.equal(isCalendarDate("2026-13-01"), false);
  assert.equal(validateCalendarDraft("2026-11-04", draft), null);
  assert.ok(validateCalendarDraft("2026-11-04", { ...draft, title: "a".repeat(121) }));
  assert.ok(validateCalendarDraft("2026-11-04", { ...draft, note: "a".repeat(201) }));
  assert.ok(validateCalendarDraft("2026-11-04", { ...draft, title: "" }));
});
test("月セルは日曜始まりで年末・うるう年・6週の月を欠落させない", () => {
  assert.equal(shiftCalendarMonth("2026-12", 1), "2027-01");
  assert.equal(shiftCalendarMonth("2026-01", -1), "2025-12");
  const leap = calendarMonthCells("2024-02").filter(Boolean);
  assert.equal(leap.length, 29);
  assert.equal(leap.at(-1), "2024-02-29");
  const long = calendarMonthCells("2026-08");
  assert.equal(long.length, 42);
  assert.equal(long.filter(Boolean).length, 31);
});

test("ステッカーだけの日を保存でき、予定や時刻の制約も適用する", () => {
  const empty: CalendarDraft = { title: "", note: "", start: "", end: "", breakMinutes: 0, nextDay: false };
  assert.equal(validateCalendarDraft("2026-11-05", { ...empty, stickers: ["office"] }), null);
  assert.equal(validateCalendarDraft("2026-11-05", { ...empty, stickers: ["office", "meeting", "study"] }), null);
  assert.ok(validateCalendarDraft("2026-11-05", { ...empty, stickers: [] }));
  assert.equal(validateCalendarDraft("2026-11-05", { ...empty, title: "予定", stickers: [] }), null);
  assert.ok(validateCalendarDraft("2026-11-05", { ...empty, stickers: ["rest"], start: "09:00" }));
  assert.ok(validateCalendarDraft("2026-11-05", { ...empty, stickers: ["rest"], breakMinutes: 15 }));
  assert.ok(validateCalendarDraft("2026-11-05", { ...empty, stickers: ["rest"], nextDay: true }));
});

test("不正なステッカーを予定がある日でも拒否する", () => {
  const draft: CalendarDraft = { ...normal, title: "予定", note: "" };
  for (const stickers of [
    ["office", "home", "meeting", "study"], ["office", "office"], ["unknown"],
    ["__proto__"], Array(1), ["rest", null], null, "office",
  ] as unknown[]) {
    assert.match(validateCalendarDraft("2026-11-05", { ...draft, stickers: stickers as CalendarDraft["stickers"] }) ?? "", /ステッカー/);
  }
});
