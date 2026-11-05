import test from "node:test";
import assert from "node:assert/strict";
import {
  getJapaneseHoliday,
  JAPANESE_HOLIDAY_END_YEAR,
  JAPANESE_HOLIDAY_START_YEAR,
} from "../src/lib/japanese-holidays.ts";

test("内閣府の一覧にある祝日・振替による休日・祝日に挟まれた休日を引ける", () => {
  assert.equal(getJapaneseHoliday("2026-11-03"), "文化の日");
  assert.equal(getJapaneseHoliday("2026-05-06"), "休日");
  assert.equal(getJapaneseHoliday("2026-09-22"), "休日");
  assert.equal(getJapaneseHoliday("2026-09-24"), undefined);
});

test("臨時の休日や移動した祝日も当年の公表日付に従う", () => {
  assert.equal(getJapaneseHoliday("2019-05-01"), "休日（祝日扱い）");
  assert.equal(getJapaneseHoliday("2020-07-24"), "スポーツの日");
  assert.equal(getJapaneseHoliday("2020-10-12"), undefined);
});

test("収録範囲の境界を表示し、範囲外や不正なキーには祝日名を返さない", () => {
  assert.equal(getJapaneseHoliday(`${JAPANESE_HOLIDAY_START_YEAR}-01-01`), "元日");
  assert.equal(getJapaneseHoliday(`${JAPANESE_HOLIDAY_END_YEAR}-11-23`), "勤労感謝の日");
  assert.equal(getJapaneseHoliday(`${JAPANESE_HOLIDAY_START_YEAR - 1}-11-23`), undefined);
  assert.equal(getJapaneseHoliday(`${JAPANESE_HOLIDAY_END_YEAR + 1}-01-01`), undefined);
  assert.equal(getJapaneseHoliday("2026-2-11"), undefined);
  assert.equal(getJapaneseHoliday("2026-02-29"), undefined);
  assert.equal(getJapaneseHoliday("__proto__"), undefined);
});
