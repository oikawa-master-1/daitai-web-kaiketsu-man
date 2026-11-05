"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRecords } from "@/lib/use-records";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { validDate, type CalendarRecord } from "@/lib/tool-models";
import { CalendarSticker, CalendarStickerPicker } from "@/components/tools/calendar-sticker-picker";
import { CALENDAR_STICKERS } from "@/lib/calendar-stickers";
import { ToolBackup } from "@/components/tools/tool-backup";
import { calendarMonthCells, calculateWorkMinutes, formatDateKey, formatWorkMinutes, shiftCalendarMonth, validateCalendarDraft, type CalendarDraft } from "@/lib/calendar-utils";
import { getJapaneseHoliday, JAPANESE_HOLIDAY_START_YEAR, JAPANESE_HOLIDAY_END_YEAR } from "@/lib/japanese-holidays";
import styles from "./calendar-tool.module.css";

const AUTOSAVE_INTERVAL_MS = 10 * 60 * 1000;

const emptyDraft = (): CalendarDraft => ({ title: "", start: "", end: "", breakMinutes: 0, nextDay: false, note: "", stickers: [] });
const recordDraft = (record?: CalendarRecord): CalendarDraft => record ? { title: record.title, start: record.start, end: record.end, breakMinutes: record.breakMinutes, nextDay: record.nextDay, note: record.note, stickers: record.stickers ?? [] } : emptyDraft();
const serialize = (draft: CalendarDraft) => JSON.stringify(draft);
const recordVersion = (record?: CalendarRecord) => record ? JSON.stringify([record.updatedAt, record.title, record.start, record.end, record.breakMinutes, record.nextDay, record.note, record.stickers ?? []]) : null;

const hasDetails = (record: CalendarDraft) => Boolean(record.title.trim() || record.note.trim() || record.start || record.end);

export function CalendarTool() {
  const calendar = useRecords<CalendarRecord>("calendar");
  const { records, loading, saving, error } = calendar;
  const [today, setToday] = useState("");
  const [month, setMonth] = useState("");
  const [selected, setSelected] = useState("");
  const [draft, setDraft] = useState<CalendarDraft>(emptyDraft);
  const [baseline, setBaseline] = useState(() => serialize(emptyDraft()));
  const [baselineRecordVersion, setBaselineRecordVersion] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [backupBusy, setBackupBusy] = useState(false);
  const [validation, setValidation] = useState("");
  const editor = useRef<HTMLDialogElement>(null);
  const breakInput = useRef<HTMLInputElement>(null);
  const autosave = useRef<() => void>(() => {});
  const dirty = serialize(draft) !== baseline;
  useUnsavedChanges(dirty);
  const unavailable = loading || saving || backupBusy || Boolean(error);
  const byDate = useMemo(() => new Map(records.map((record) => [record.id, record])), [records]);
  const selectedRecord = byDate.get(selected);
  const conflict = dirty && !loading && !error && recordVersion(selectedRecord) !== baselineRecordVersion;
  const monthMinutes = useMemo(() => records.filter((record) => record.id.startsWith(`${month}-`)).reduce((sum, record) => sum + calculateWorkMinutes(record), 0), [records, month]);
  const cells = useMemo(() => month ? calendarMonthCells(month) : [], [month]);

  useEffect(() => {
    const current = formatDateKey(new Date());
    const requested = new URLSearchParams(window.location.hash.slice(1)).get('date') ?? '';
    const date = validDate(requested) ? requested : current;
    setToday(current); setMonth(date.slice(0, 7));
    if (validDate(requested)) setSelected(requested);
  }, []);

  useEffect(() => {
    if (!selected || loading || error || dirty) return;
    const next = recordDraft(byDate.get(selected));
    const text = serialize(next);
    setDraft((current) => serialize(current) === text ? current : next);
    setBaseline((current) => current === text ? current : text);
    setBaselineRecordVersion(recordVersion(byDate.get(selected)));
  }, [selected, loading, error, dirty, byDate]);

  useEffect(() => {
    const dialog = editor.current;
    if (!dialog) return;
    if (selected && !dialog.open) dialog.showModal();
    if (!selected && dialog.open) dialog.close();
  }, [selected]);

  useEffect(() => {
    autosave.current = () => {
      if (dirty) void saveDraft("periodic");
    };
  });
  useEffect(() => {
    const timer = window.setInterval(() => autosave.current(), AUTOSAVE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const discardConfirmed = () => !dirty || window.confirm("保存していない変更を破棄しますか？");
  const selectDate = (date: string) => {
    if (unavailable) return;
    const record = byDate.get(date);
    const next = recordDraft(record);
    setDraft(next);
    setBaseline(serialize(next));
    setBaselineRecordVersion(recordVersion(record));
    setMessage("");
    setValidation("");
    setSelected(date);
  };
  const dismissEditor = () => {
    setSelected("");
    setBaseline(serialize(draft));
    setValidation("");
    setMessage("");
  };
  const closeEditor = () => {
    if (saving) return;
    if (dirty) void saveDraft("close");
    else dismissEditor();
  };
  const moveMonth = (amount: number) => setMonth(shiftCalendarMonth(month, amount));
  const update = <K extends keyof CalendarDraft>(key: K, value: CalendarDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setMessage(""); setValidation("");
  };
  const stepBreak = (direction: -1 | 1) => {
    const input = breakInput.current;
    if (!input || unavailable) return;
    if (input.value === "") input.value = "0";
    if (direction === 1) input.stepUp();
    else input.stepDown();
    update("breakMinutes", input.valueAsNumber);
  };
  async function saveDraft(mode: "manual" | "close" | "periodic") {
    if (!selected || unavailable || conflict) return;
    const clearStickerOnlyDay = Boolean(
      selectedRecord?.stickers?.length && !hasDetails(selectedRecord) &&
      !draft.stickers?.length && !hasDetails(draft) && draft.breakMinutes === 0 && !draft.nextDay
    );
    const problem = validateCalendarDraft(selected, draft);
    if (problem && !clearStickerOnlyDay) {
      if (mode !== "periodic") setValidation(problem);
      return;
    }
    const snapshot = { ...draft, title: draft.title.trim() };
    const record: CalendarRecord = { ...snapshot, id: selected, updatedAt: new Date().toISOString() };
    const saved = clearStickerOnlyDay ? await calendar.remove(selected) : await calendar.save(record);
    if (saved) {
      setDraft(snapshot);
      setBaseline(serialize(snapshot));
      setBaselineRecordVersion(clearStickerOnlyDay ? null : recordVersion(record));
      setValidation("");
      if (mode !== "periodic") setSelected("");
      setMessage(mode === "manual" ? `${selectedLabel}の記録を保存しました。` : `${selectedLabel}の記録を自動保存しました。`);
    }
  }
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void saveDraft("manual");
  };
  const remove = async () => {
    if (unavailable || conflict || !selectedRecord) return;
    if (!window.confirm(`${selected}の保存済み記録を削除しますか？${dirty ? "編集中の変更も破棄されます。" : ""}`)) return;
    if (await calendar.remove(selected)) {
      setBaseline(serialize(draft));
      setSelected("");
      setValidation("");
      setMessage(`${selectedLabel}の記録を削除しました。`);
    }
  };

  const readLatest = () => {
    if (unavailable || !discardConfirmed()) return;
    const latest = byDate.get(selected);
    const next = recordDraft(latest);
    setDraft(next); setBaseline(serialize(next)); setBaselineRecordVersion(recordVersion(latest));
    setValidation(""); setMessage(latest ? "保存済みの最新内容を表示しました。" : "保存済みの記録は削除されています。新たに入力できます。");
  };

  if (!month) return <p role="status">カレンダーを準備しています…</p>;
  const [year, monthNumber] = month.split("-").map(Number);
  const selectedLabel = `${Number(selected.slice(0, 4))}年${Number(selected.slice(5, 7))}月${Number(selected.slice(8, 10))}日`;
  const selectedHoliday = selected ? getJapaneseHoliday(selected) : undefined;
  const storageError = error && <div className={styles.error} role="alert"><p>{error}</p><p>入力内容は画面に残しています。再試行してから保存してください。</p><button type="button" onClick={() => void calendar.reload()} disabled={saving || backupBusy}>保存先を再確認</button></div>;
  const timePreview = validateCalendarDraft(selected, draft) && (draft.start || draft.end || draft.breakMinutes) ? "時間の入力を確認してください" : formatWorkMinutes(calculateWorkMinutes(draft));

  return (
    <div className={styles.root}>
      <p className={styles.storageNote}>このブラウザに保存されます。ほかの端末とは同期されません。大切な記録はJSONで書き出してください。</p>
      {loading && <p role="status">保存済みの記録を読み込んでいます…</p>}
      {!selected && storageError}
      <section aria-labelledby="calendar-month-heading">
        <div className={styles.toolbar}>
          <h2 id="calendar-month-heading">{year}年{monthNumber}月</h2>
          <div className={styles.navigation}>
            <button type="button" onClick={() => moveMonth(-1)} disabled={loading || saving || backupBusy} aria-label="前の月">前月</button>
            <button type="button" onClick={() => { const current = formatDateKey(new Date()); setToday(current); setMonth(current.slice(0, 7)); }} disabled={loading || saving || backupBusy}>今日</button>
            <button type="button" onClick={() => moveMonth(1)} disabled={loading || saving || backupBusy} aria-label="次の月">翌月</button>
          </div>
        </div>
        <p className={styles.monthTotal}>月の実働合計 <strong>{formatWorkMinutes(monthMinutes)}</strong></p>
        <p className={styles.calendarHelp}>日付を選ぶと編集画面が開きます。実働は時間:分で表示します。</p>
        <table className={styles.calendar}>
          <caption className={styles.srOnly}>{year}年{monthNumber}月のカレンダー</caption>
          <thead><tr>{["日", "月", "火", "水", "木", "金", "土"].map((day, index) => <th key={day} scope="col" className={index === 0 ? styles.sunday : index === 6 ? styles.saturday : undefined}>{day}</th>)}</tr></thead>
          <tbody>{Array.from({ length: cells.length / 7 }, (_, week) => <tr key={week}>{cells.slice(week * 7, week * 7 + 7).map((date, index) => {
            const record = date ? byDate.get(date) : undefined;
            const holiday = date ? getJapaneseHoliday(date) : undefined;
            const minutes = record ? calculateWorkMinutes(record) : 0;
            const stickers = record?.stickers ?? [];
            const stickerNames = stickers.map(id => CALENDAR_STICKERS[id].label).join("、");
            return <td key={date || `blank-${index}`} className={holiday ? styles.holiday : index === 0 ? styles.sunday : index === 6 ? styles.saturday : undefined}>{date ? <button type="button" className={`${styles.day} ${date === selected ? styles.selected : ""} ${date === today ? styles.today : ""}`} onClick={() => selectDate(date)} disabled={unavailable} aria-haspopup="dialog" aria-current={date === today ? "date" : undefined} aria-label={`${date}${date === today ? " 今日" : ""}${holiday ? ` ${holiday}` : ""}${record ? ` ${record.title || "記録あり"} 実働${formatWorkMinutes(minutes)}` : " 記録なし"}${stickerNames ? ` ステッカー ${stickerNames}` : ""}`}>
              <span className={styles.dayNumber}>{Number(date.slice(-2))}</span>
              {record && hasDetails(record) && <><span className={styles.cellTitle}>{record.title || "記録あり"}</span><span className={styles.cellNote}>{record.note || " "}</span><span className={styles.cellTime}>{Math.floor(minutes / 60)}:{String(minutes % 60).padStart(2, "0")}</span></>}
              {(holiday || stickers.length > 0) && (
                <span className={styles.dayFooter}>
                  {holiday && <span className={styles.holidayName}>{holiday}</span>}
                  {stickers.length > 0 && <span className={styles.dayStickers} title={stickerNames}>
                    {stickers.map(id => <CalendarSticker key={id} id={id} size={16} />)}
                  </span>}
                </span>
              )}
            </button> : <span className={styles.blank} />}</td>;
          })}</tr>)}</tbody>
        </table>
        <div className={styles.legend}><span className={styles.todayKey} />今日 <a href="https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html">祝日データの出典（内閣府）</a></div>
        {(year < JAPANESE_HOLIDAY_START_YEAR || year > JAPANESE_HOLIDAY_END_YEAR) && <p className={styles.calendarHelp}>祝日データは{JAPANESE_HOLIDAY_START_YEAR}〜{JAPANESE_HOLIDAY_END_YEAR}年を収録しています。</p>}
      </section>
      {!selected && message && <p role="status" className={styles.message}>{message}</p>}
      <dialog ref={editor} className={styles.editor} aria-labelledby="calendar-edit-heading" onCancel={(event) => { event.preventDefault(); closeEditor(); }}>
        <div className={styles.editorHeading}><h2 id="calendar-edit-heading">{selectedLabel}の記録</h2>{dirty && <span className={styles.unsaved}>未保存</span>}<button type="button" className={styles.closeEditor} onClick={closeEditor} disabled={saving}>閉じる</button></div>
        {selectedHoliday && <p className={styles.editorHoliday}>{selectedHoliday}</p>}
        <p className={styles.calendarHelp}>変更は10分ごとと、編集画面を閉じるときに保存します。</p>
        {storageError}
        {conflict && <div className={styles.error} role="alert"><strong>この日の記録は、ほかの画面で更新または削除されています。</strong><p>編集中の内容は残しています。必要な内容を手元にコピーしてから、保存済みの最新内容を読み直してください。上書き保存は停止しています。</p><button type="button" disabled={unavailable} onClick={readLatest}>最新版を読み直す</button></div>}
        <form onSubmit={save} noValidate>
          <fieldset disabled={unavailable} className={styles.fields}>
            <legend className={styles.srOnly}>{selectedLabel}の予定と時間</legend>
            <label>予定名<input type="text" value={draft.title} maxLength={120} onChange={(event) => update("title", event.target.value)} placeholder="この日の予定や作業" /></label>
            <div className={styles.timeFields}>
              <label>開始<input type="time" value={draft.start} onChange={(event) => update("start", event.target.value)} /></label>
              <label>終了<input type="time" value={draft.end} onChange={(event) => update("end", event.target.value)} /></label>
              <div className={styles.breakField}>
                <label htmlFor="calendar-break">休憩（分）</label>
                <div className={styles.breakControls}>
                  <input ref={breakInput} id="calendar-break" className={styles.breakInput} type="number" min={0} max={2880} step={1} value={Number.isFinite(draft.breakMinutes) ? draft.breakMinutes : ""} onChange={(event) => update("breakMinutes", event.target.valueAsNumber)} inputMode="numeric" />
                  <button type="button" aria-label="休憩を1分減らす" disabled={!Number.isFinite(draft.breakMinutes) || draft.breakMinutes <= 0} onClick={() => stepBreak(-1)}>−</button>
                  <button type="button" aria-label="休憩を1分増やす" disabled={draft.breakMinutes >= 2880} onClick={() => stepBreak(1)}>＋</button>
                </div>
              </div>
            </div>
            <label className={styles.checkbox}><input type="checkbox" checked={draft.nextDay} onChange={(event) => update("nextDay", event.target.checked)} />終了は翌日（日をまたぐとき）</label>
            <div style={{ display: "grid", gap: 6 }}><label htmlFor="calendar-note">メモ</label><textarea id="calendar-note" aria-describedby="calendar-note-count" value={draft.note} maxLength={200} rows={4} onChange={(event) => update("note", event.target.value)} /><div id="calendar-note-count" className={styles.characterCount}>{draft.note.length}/200文字</div></div>
            <CalendarStickerPicker selected={draft.stickers ?? []} disabled={unavailable} onChange={(stickers) => update("stickers", stickers)} />
            <p className={styles.preview}>この日の実働 <strong>{timePreview}</strong></p>
            {validation && <p className={styles.validation} role="alert">{validation}</p>}
          </fieldset>
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={unavailable || conflict}>
              {saving ? "保存中…" : selectedRecord ? "変更を保存" : "この日を保存"}
            </button>
            {dirty && !saving && (validation || error || conflict) && (
              <button type="button" className={styles.delete} onClick={dismissEditor}>変更を破棄して閉じる</button>
            )}
            {selectedRecord && (
              <button type="button" className={styles.delete} disabled={unavailable || conflict} onClick={() => void remove()}>この日の記録を削除</button>
            )}
          </div>
        </form>
        {selected && message && <p role="status" className={styles.message}>{message}</p>}
      </dialog>
      <ToolBackup kind="calendar" onBusyChange={setBackupBusy} disabled={unavailable} beforeImport={() => !dirty || window.confirm("保存していない変更を破棄してJSONを読み込みますか？")} onImported={async () => { await calendar.reload(); setMessage("JSONを読み込みました。"); setValidation(""); }} />
    </div>
  );
}
