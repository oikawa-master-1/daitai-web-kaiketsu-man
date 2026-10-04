import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { CALENDAR_ENTRIES_KEY } from '../config/storage-keys.js';
import { loadHandle, saveHandle, verifyPermission } from '../storage/folder-handle-db.js';
import { getProjectDirectoryHandle } from '../storage/project-root-storage.js';
import { showInlineStatus } from '../utils/ui-status.js';

const MEMO_MAX_LENGTH = 200;
const WORK_TIME_PATTERN = /^([01]?\d|2[0-3]):[0-5]\d[~\-〜]([01]?\d|2[0-3]):[0-5]\d$/;
const WORK_TIME_PARSE_PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)~([01]?\d|2[0-3]):([0-5]\d)$/;
const BREAK_TIME_PATTERN = /^(?:\d+H|\d+h|\d+(?:\.[0-5]\d)?)$/;
const CALENDAR_DIRECTORY_HANDLE_KEY = 'calendarDirectoryHandle';

function pad2(value) {
    return String(value).padStart(2, '0');
}

function formatDateKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseDateKey(key) {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
}

function formatDateLabel(key) {
    const date = parseDateKey(key);
    const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`;
}

function normalizeWorkTime(value) {
    return value.trim().replace(/\s+/g, '').replace(/[\-〜]/g, '~');
}

function normalizeBreakTime(value) {
    return value.trim().replace(/\s+/g, '').replace(/[Ｈｈ]/g, 'H');
}

function parseWorkTimeMinutes(value) {
    const normalized = normalizeWorkTime(value || '');
    const match = normalized.match(WORK_TIME_PARSE_PATTERN);
    if (!match) return 0;

    const [, startHour, startMinute, endHour, endMinute] = match.map(Number);
    const start = startHour * 60 + startMinute;
    let end = endHour * 60 + endMinute;
    if (end < start) {
        end += 24 * 60;
    }
    return Math.max(0, end - start);
}

function parseBreakTimeMinutes(value) {
    const normalized = normalizeBreakTime(value || '');
    if (!normalized) return 0;
    const hourMatch = normalized.match(/^(\d+)[Hh]$/);
    if (hourMatch) {
        return Number(hourMatch[1]) * 60;
    }
    const timeMatch = normalized.match(/^(\d+)(?:\.([0-5]\d))?$/);
    if (!timeMatch) return 0;
    const hours = Number(timeMatch[1]);
    const minutes = timeMatch[2] ? Number(timeMatch[2]) : 0;
    return hours * 60 + minutes;
}

function getNetWorkMinutes(entry) {
    if (!entry) return 0;
    return Math.max(0, parseWorkTimeMinutes(entry.workTime) - parseBreakTimeMinutes(entry.breakTime));
}

function formatWorkTotal(minutes) {
    const hours = Math.floor(minutes / 60);
    const restMinutes = minutes % 60;
    if (restMinutes === 0) {
        return `${hours}時間`;
    }
    return `${hours}時間${restMinutes}分`;
}

function getVisibleMonthWorkMinutes() {
    const year = state.calendar.currentYear;
    const month = state.calendar.currentMonth;
    return Object.entries(state.calendar.entries).reduce((total, [dateKey, entry]) => {
        const date = parseDateKey(dateKey);
        if (date.getFullYear() !== year || date.getMonth() !== month) {
            return total;
        }
        return total + getNetWorkMinutes(entry);
    }, 0);
}

function getYearsFromEntries(entries) {
    const years = new Set();
    Object.keys(entries).forEach((dateKey) => {
        const year = dateKey.slice(0, 4);
        if (/^\d{4}$/.test(year)) years.add(year);
    });
    return [...years];
}

function filterEntriesByYear(entries, year) {
    const prefix = `${year}-`;
    return Object.fromEntries(Object.entries(entries).filter(([dateKey]) => dateKey.startsWith(prefix)));
}

function normalizeCalendarEntries(parsed) {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, entry]) =>
        entry &&
        typeof entry === 'object' &&
        typeof entry.workTime === 'string' &&
        typeof entry.memo === 'string'
    ).map(([key, entry]) => [key, {
        workTime: entry.workTime,
        breakTime: typeof entry.breakTime === 'string' ? entry.breakTime : '',
        memo: entry.memo
    }]));
}

function loadCalendarEntriesFromLocalStorage() {
    try {
        const raw = localStorage.getItem(CALENDAR_ENTRIES_KEY);
        if (!raw) return {};
        return normalizeCalendarEntries(JSON.parse(raw));
    } catch (error) {
        console.error('カレンダーの読み込みに失敗しました', error);
        return {};
    }
}

async function readCalendarYearFromFolder(year) {
    if (!state.calendar.directoryHandle) return null;
    try {
        const fileHandle = await state.calendar.directoryHandle.getFileHandle(`${year}.json`, { create: true });
        const file = await fileHandle.getFile();
        const text = await file.text();
        if (!text.trim()) {
            return {};
        }
        return normalizeCalendarEntries(JSON.parse(text));
    } catch (error) {
        console.error(`${year}.json の読み込みに失敗しました`, error);
        return null;
    }
}

async function writeCalendarYearToFolder(year) {
    if (!state.calendar.directoryHandle) return false;
    try {
        const fileHandle = await state.calendar.directoryHandle.getFileHandle(`${year}.json`, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(`${JSON.stringify(filterEntriesByYear(state.calendar.entries, year), null, 2)}\n`);
        await writable.close();
        return true;
    } catch (error) {
        console.error(`${year}.json の保存に失敗しました`, error);
        return false;
    }
}

async function saveCalendarEntries(yearHint = state.calendar.currentYear) {
    if (!state.calendar.useFolderStorage || !state.calendar.directoryHandle) {
        showInlineStatus(dom.calendarStatus, 'record/calendar フォルダを接続してください', true);
        return false;
    }
    const years = new Set(getYearsFromEntries(state.calendar.entries));
    if (yearHint) {
        years.add(String(yearHint));
    }
    const results = await Promise.all([...years].map((year) => writeCalendarYearToFolder(year)));
    const saved = results.every(Boolean);
    if (!saved) {
        showInlineStatus(dom.calendarStatus, '年別JSONへの保存に失敗しました', true);
    }
    return saved;
}

async function loadCalendarYearIfNeeded(year) {
    if (!state.calendar.useFolderStorage || !state.calendar.directoryHandle) return;

    const targetYear = String(year);
    const entries = await readCalendarYearFromFolder(targetYear);
    if (entries === null) {
        state.calendar.useFolderStorage = false;
        state.calendar.useLocalStorage = false;
        updateCalendarFolderButton();
        showInlineStatus(dom.calendarStatus, 'record/calendar フォルダに接続できません', true);
        return;
    }

    const prefix = `${targetYear}-`;
    state.calendar.entries = {
        ...Object.fromEntries(Object.entries(state.calendar.entries).filter(([dateKey]) => !dateKey.startsWith(prefix))),
        ...entries
    };
}

async function migrateLocalCalendarEntriesToFolder(localEntries) {
    const years = getYearsFromEntries(localEntries);
    let migratedCount = 0;
    for (const year of years) {
        const existing = await readCalendarYearFromFolder(year);
        if (existing === null) return { ok: false, migratedCount };
        const merged = { ...localEntries, ...existing };
        Object.assign(state.calendar.entries, filterEntriesByYear(merged, year));
        const ok = await writeCalendarYearToFolder(year);
        if (!ok) return { ok: false, migratedCount };
        migratedCount += Object.keys(filterEntriesByYear(localEntries, year)).length;
    }
    localStorage.removeItem(CALENDAR_ENTRIES_KEY);
    return { ok: true, migratedCount };
}

function updateCalendarFolderButton() {
    if (!dom.calendarConnectFolderBtn) return;
    if (typeof window.showDirectoryPicker !== 'function') {
        dom.calendarConnectFolderBtn.disabled = true;
        dom.calendarConnectFolderBtn.textContent = 'フォルダ保存不可';
        dom.calendarConnectFolderBtn.title = 'このブラウザはフォルダ保存に対応していません';
        return;
    }
    dom.calendarConnectFolderBtn.disabled = false;
    if (state.calendar.useFolderStorage && state.calendar.directoryHandle) {
        dom.calendarConnectFolderBtn.textContent = `接続中: ${state.calendar.directoryHandle.name}`;
        dom.calendarConnectFolderBtn.title = `${state.calendar.directoryHandle.name} に年別JSONを保存します`;
        dom.calendarConnectFolderBtn.classList.replace('btn-primary', 'btn-secondary');
        dom.calendarConnectFolderBtn.style.backgroundColor = '#10b981';
        dom.calendarConnectFolderBtn.style.color = '#fff';
        return;
    }
    if (state.calendar.directoryHandle) {
        dom.calendarConnectFolderBtn.textContent = '前回のフォルダを再接続';
        dom.calendarConnectFolderBtn.title = 'ブラウザにフォルダ権限が残っていないため、クリックして再接続してください';
        dom.calendarConnectFolderBtn.classList.replace('btn-secondary', 'btn-primary');
        dom.calendarConnectFolderBtn.style.backgroundColor = '';
        dom.calendarConnectFolderBtn.style.color = '';
        return;
    }
    dom.calendarConnectFolderBtn.textContent = 'record/calendar 接続';
    dom.calendarConnectFolderBtn.title = 'record/calendar フォルダを選択してください';
    dom.calendarConnectFolderBtn.classList.replace('btn-secondary', 'btn-primary');
    dom.calendarConnectFolderBtn.style.backgroundColor = '';
    dom.calendarConnectFolderBtn.style.color = '';
}

async function canRestoreCalendarFolderConnection(handle) {
    try {
        if (!handle || typeof handle.queryPermission !== 'function') return false;
        return (await handle.queryPermission({ mode: 'readwrite' })) === 'granted';
    } catch (error) {
        console.error('カレンダーフォルダ権限の確認に失敗しました', error);
        return false;
    }
}

async function connectCalendarFolder(forcePicker = false) {
    if (typeof window.showDirectoryPicker !== 'function') {
        showInlineStatus(dom.calendarStatus, 'このブラウザはフォルダ保存に対応していません', true);
        updateCalendarFolderButton();
        return false;
    }

    try {
        if (!forcePicker && state.calendar.directoryHandle) {
            const hasPermission = await verifyPermission(state.calendar.directoryHandle, true);
            if (hasPermission) {
                state.calendar.useFolderStorage = true;
                updateCalendarFolderButton();
                return true;
            }
        }

        const pickerOptions = {
            mode: 'readwrite',
            id: 'calendar-record-folder'
        };
        if (state.calendar.directoryHandle) {
            pickerOptions.startIn = state.calendar.directoryHandle;
        }
        state.calendar.directoryHandle = await window.showDirectoryPicker(pickerOptions);
        const hasPermission = await verifyPermission(state.calendar.directoryHandle, true);
        if (!hasPermission) {
            state.calendar.useFolderStorage = false;
            updateCalendarFolderButton();
            return false;
        }
        await saveHandle(state.calendar.directoryHandle, CALENDAR_DIRECTORY_HANDLE_KEY);
        state.calendar.useFolderStorage = true;
        updateCalendarFolderButton();
        return true;
    } catch (error) {
        console.error('カレンダーフォルダ接続に失敗しました', error);
        updateCalendarFolderButton();
        return false;
    }
}

async function loadCalendarFromConnectedFolder(localEntries) {
    const currentYear = String(state.calendar.currentYear);
    const folderEntries = await readCalendarYearFromFolder(currentYear);
    if (folderEntries === null) {
        state.calendar.useFolderStorage = false;
        state.calendar.entries = localEntries;
        updateCalendarFolderButton();
        showInlineStatus(dom.calendarStatus, 'record/calendar フォルダを読み込めませんでした', true);
        return;
    }

    state.calendar.entries = { ...localEntries, ...folderEntries };
    if (Object.keys(localEntries).length > 0) {
        const migration = await migrateLocalCalendarEntriesToFolder(localEntries);
        if (migration.ok) {
            showInlineStatus(dom.calendarStatus, `既存カレンダー ${migration.migratedCount}件を年別JSONへ移行しました`);
        } else {
            showInlineStatus(dom.calendarStatus, '既存カレンダーの年別JSON移行に失敗しました', true);
        }
    }
    updateCalendarFolderButton();
}

function setSelectedDate(dateKey) {
    state.calendar.selectedDate = dateKey;
    renderCalendar();
    renderCalendarEntryForm();
}

function renderCalendarEntryForm() {
    const key = state.calendar.selectedDate;
    const entry = state.calendar.entries[key] || { workTime: '', breakTime: '', memo: '' };
    dom.calendarSelectedDateLabel.textContent = formatDateLabel(key);
    dom.calendarWorkTimeInput.value = entry.workTime;
    if (dom.calendarBreakTimeInput) {
        dom.calendarBreakTimeInput.value = entry.breakTime || '';
    }
    dom.calendarMemoInput.value = entry.memo.slice(0, MEMO_MAX_LENGTH);
}

function buildCalendarCell(date, isCurrentMonth) {
    const key = formatDateKey(date);
    const todayKey = formatDateKey(new Date());
    const entry = state.calendar.entries[key];
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'calendar-day';
    cell.classList.toggle('sunday', date.getDay() === 0);
    cell.classList.toggle('saturday', date.getDay() === 6);
    cell.classList.toggle('outside-month', !isCurrentMonth);
    cell.classList.toggle('today', key === todayKey);
    cell.classList.toggle('selected', key === state.calendar.selectedDate);
    cell.setAttribute('data-date', key);
    cell.setAttribute('aria-label', formatDateLabel(key));

    const dayNumber = document.createElement('span');
    dayNumber.className = 'calendar-day-number';
    dayNumber.textContent = String(date.getDate());
    cell.appendChild(dayNumber);

    const workTime = document.createElement('span');
    workTime.className = 'calendar-day-time';
    workTime.textContent = entry?.workTime || '';
    cell.appendChild(workTime);

    const breakTime = document.createElement('span');
    breakTime.className = 'calendar-day-break';
    breakTime.textContent = entry?.breakTime ? `休 ${entry.breakTime}` : '';
    cell.appendChild(breakTime);

    const netWorkTime = document.createElement('span');
    netWorkTime.className = 'calendar-day-net';
    netWorkTime.textContent = entry?.workTime ? `実働 ${formatWorkTotal(getNetWorkMinutes(entry))}` : '';
    cell.appendChild(netWorkTime);

    const memo = document.createElement('span');
    memo.className = 'calendar-day-memo';
    memo.textContent = entry?.memo || '';
    cell.appendChild(memo);

    return cell;
}

export function renderCalendar() {
    const year = state.calendar.currentYear;
    const month = state.calendar.currentMonth;
    dom.calendarMonthLabel.textContent = `${year}年${month + 1}月`;
    if (dom.calendarWorkTotal) {
        dom.calendarWorkTotal.textContent = `今月 実働 ${formatWorkTotal(getVisibleMonthWorkMinutes())}`;
    }
    dom.calendarGrid.innerHTML = '';

    const firstDay = new Date(year, month, 1).getDay();
    for (let i = 0; i < 42; i += 1) {
        const date = new Date(year, month, 1 - firstDay + i);
        dom.calendarGrid.appendChild(buildCalendarCell(date, date.getMonth() === month));
    }
}

export async function initializeCalendar() {
    const today = new Date();
    state.calendar.currentYear = today.getFullYear();
    state.calendar.currentMonth = today.getMonth();
    state.calendar.selectedDate = formatDateKey(today);
    const localEntries = loadCalendarEntriesFromLocalStorage();

    state.calendar.entries = localEntries;
    state.calendar.useFolderStorage = false;
    state.calendar.useLocalStorage = false;

    const projectDirectoryHandle = await getProjectDirectoryHandle(['record', 'calendar']);
    if (projectDirectoryHandle) {
        state.calendar.directoryHandle = projectDirectoryHandle;
        state.calendar.useFolderStorage = true;
        await loadCalendarFromConnectedFolder(localEntries);
    } else {
        const savedHandle = await loadHandle(CALENDAR_DIRECTORY_HANDLE_KEY);
        if (savedHandle) {
            state.calendar.directoryHandle = savedHandle;
            if (await canRestoreCalendarFolderConnection(savedHandle)) {
                state.calendar.useFolderStorage = true;
                await loadCalendarFromConnectedFolder(localEntries);
            }
        }
    }

    updateCalendarFolderButton();
    renderCalendar();
    renderCalendarEntryForm();
    if (!state.calendar.useFolderStorage && !state.calendar.directoryHandle) {
        showInlineStatus(dom.calendarStatus, '左上の「PJ一括接続」からPJルートを接続してください', true);
    }
}

export function registerCalendarListeners() {
    if (dom.calendarConnectFolderBtn) {
        dom.calendarConnectFolderBtn.addEventListener('click', async () => {
            const connected = await connectCalendarFolder(true);
            if (!connected) {
                showInlineStatus(dom.calendarStatus, 'record/calendar フォルダに接続できませんでした', true);
                return;
            }
            const localEntries = loadCalendarEntriesFromLocalStorage();
            await loadCalendarFromConnectedFolder(localEntries);
            renderCalendar();
            renderCalendarEntryForm();
            if (Object.keys(localEntries).length === 0) {
                showInlineStatus(dom.calendarStatus, 'record/calendar フォルダに接続しました');
            }
        });
    }

    dom.calendarPrevMonthBtn.addEventListener('click', () => {
        const base = new Date(state.calendar.currentYear, state.calendar.currentMonth - 1, 1);
        state.calendar.currentYear = base.getFullYear();
        state.calendar.currentMonth = base.getMonth();
        void loadCalendarYearIfNeeded(state.calendar.currentYear).then(renderCalendar);
    });

    dom.calendarNextMonthBtn.addEventListener('click', () => {
        const base = new Date(state.calendar.currentYear, state.calendar.currentMonth + 1, 1);
        state.calendar.currentYear = base.getFullYear();
        state.calendar.currentMonth = base.getMonth();
        void loadCalendarYearIfNeeded(state.calendar.currentYear).then(renderCalendar);
    });

    dom.calendarTodayBtn.addEventListener('click', () => {
        const today = new Date();
        state.calendar.currentYear = today.getFullYear();
        state.calendar.currentMonth = today.getMonth();
        void loadCalendarYearIfNeeded(state.calendar.currentYear).then(() => setSelectedDate(formatDateKey(today)));
    });

    dom.calendarGrid.addEventListener('click', (e) => {
        const target = e.target;
        if (!(target instanceof HTMLElement)) return;
        const day = target.closest('.calendar-day');
        if (!day) return;
        const dateKey = day.getAttribute('data-date');
        if (!dateKey) return;
        const parsed = parseDateKey(dateKey);
        state.calendar.currentYear = parsed.getFullYear();
        state.calendar.currentMonth = parsed.getMonth();
        void loadCalendarYearIfNeeded(state.calendar.currentYear).then(() => setSelectedDate(dateKey));
    });

    dom.calendarSaveBtn.addEventListener('click', async () => {
        const dateKey = state.calendar.selectedDate;
        const workTime = normalizeWorkTime(dom.calendarWorkTimeInput.value);
        const breakTime = normalizeBreakTime(dom.calendarBreakTimeInput?.value || '');
        const memo = dom.calendarMemoInput.value.trim().slice(0, MEMO_MAX_LENGTH);

        if (workTime && !WORK_TIME_PATTERN.test(workTime)) {
            showInlineStatus(dom.calendarStatus, '作業時間は 9:00~18:00 の形式で入力してください', true);
            return;
        }

        if (breakTime && !BREAK_TIME_PATTERN.test(breakTime)) {
            showInlineStatus(dom.calendarStatus, '休憩時間は 1H または 0.45 の形式で入力してください', true);
            return;
        }

        if (!workTime && !breakTime && !memo) {
            delete state.calendar.entries[dateKey];
        } else {
            state.calendar.entries[dateKey] = { workTime, breakTime, memo };
        }
        const saved = await saveCalendarEntries(parseDateKey(dateKey).getFullYear());
        renderCalendar();
        renderCalendarEntryForm();
        if (saved) {
            showInlineStatus(dom.calendarStatus, '年別JSONに保存しました');
        }
    });

    dom.calendarClearBtn.addEventListener('click', async () => {
        const dateKey = state.calendar.selectedDate;
        delete state.calendar.entries[dateKey];
        const saved = await saveCalendarEntries(parseDateKey(dateKey).getFullYear());
        renderCalendar();
        renderCalendarEntryForm();
        if (saved) {
            showInlineStatus(dom.calendarStatus, 'クリアしました');
        }
    });

    dom.calendarMemoInput.addEventListener('input', () => {
        if (dom.calendarMemoInput.value.length > MEMO_MAX_LENGTH) {
            dom.calendarMemoInput.value = dom.calendarMemoInput.value.slice(0, MEMO_MAX_LENGTH);
        }
    });
}
