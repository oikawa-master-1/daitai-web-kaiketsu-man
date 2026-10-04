import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { getProjectDirectoryHandle } from '../storage/project-root-storage.js';
import { escapeHtml } from '../utils/escape-html.js';
import { showInlineStatus } from '../utils/ui-status.js';

const EXPENSE_FILE_NAME = 'expenses.json';
const DEFAULT_CATEGORIES = [{ id: 'uncategorized', name: '未分類' }];

function pad2(value) {
    return String(value).padStart(2, '0');
}

function formatDateKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function formatMonthValue(year, month) {
    return `${year}-${pad2(month + 1)}`;
}

function parseMonthValue(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})$/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    if (!Number.isInteger(year) || month < 0 || month > 11) return null;
    return { year, month };
}

function createId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeAmount(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    return Math.round(amount);
}

function formatCurrency(value) {
    return new Intl.NumberFormat('ja-JP', {
        style: 'currency',
        currency: 'JPY',
        maximumFractionDigits: 0
    }).format(value || 0);
}

function getMonthEntries() {
    const prefix = formatMonthValue(state.expense.currentYear, state.expense.currentMonth);
    return state.expense.entries
        .filter((entry) => entry.date?.startsWith(prefix))
        .sort((a, b) => {
            if (a.date !== b.date) return b.date.localeCompare(a.date);
            return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
        });
}

function getCategoryName(categoryId) {
    return state.expense.categories.find((category) => category.id === categoryId)?.name || '削除済み';
}

function normalizeCategories(categories) {
    if (!Array.isArray(categories)) return DEFAULT_CATEGORIES.slice();
    const seen = new Set();
    const normalized = categories
        .filter((category) => category && typeof category === 'object')
        .map((category) => ({
            id: String(category.id || createId('cat')),
            name: String(category.name || '').trim().slice(0, 30)
        }))
        .filter((category) => {
            const key = category.name.toLowerCase();
            if (!category.name || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    return normalized.length ? normalized : DEFAULT_CATEGORIES.slice();
}

function normalizeEntries(entries, categories) {
    if (!Array.isArray(entries)) return [];
    const categoryIds = new Set(categories.map((category) => category.id));
    return entries
        .filter((entry) => entry && typeof entry === 'object')
        .map((entry) => ({
            id: String(entry.id || createId('exp')),
            date: /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : formatDateKey(new Date()),
            categoryId: categoryIds.has(entry.categoryId) ? entry.categoryId : 'uncategorized',
            memo: String(entry.memo || '').trim().slice(0, 80),
            amount: normalizeAmount(entry.amount),
            type: entry.type === 'income' ? 'income' : 'expense',
            createdAt: entry.createdAt || new Date().toISOString()
        }))
        .filter((entry) => entry.amount > 0);
}

function normalizeExpenseData(parsed) {
    const categories = normalizeCategories(parsed?.categories);
    if (!categories.some((category) => category.id === 'uncategorized')) {
        categories.unshift({ id: 'uncategorized', name: '未分類' });
    }
    return {
        version: 1,
        categories,
        entries: normalizeEntries(parsed?.entries, categories)
    };
}

async function readExpenseDataFromFolder() {
    if (!state.expense.directoryHandle) {
        return normalizeExpenseData(null);
    }
    try {
        const fileHandle = await state.expense.directoryHandle.getFileHandle(EXPENSE_FILE_NAME, { create: true });
        const file = await fileHandle.getFile();
        const text = await file.text();
        if (!text.trim()) {
            return normalizeExpenseData(null);
        }
        return normalizeExpenseData(JSON.parse(text));
    } catch (error) {
        console.error('支出管理JSONの読み込みに失敗しました', error);
        showInlineStatus(dom.expenseStatus, 'expenses.json を読み込めませんでした', true);
        return normalizeExpenseData(null);
    }
}

async function writeExpenseDataToFolder() {
    if (!state.expense.useFolderStorage || !state.expense.directoryHandle) {
        showInlineStatus(dom.expenseStatus, '左上の「PJ一括接続」からPJルートを接続してください', true);
        return false;
    }
    try {
        const fileHandle = await state.expense.directoryHandle.getFileHandle(EXPENSE_FILE_NAME, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(`${JSON.stringify({
            version: 1,
            categories: state.expense.categories,
            entries: state.expense.entries
        }, null, 2)}\n`);
        await writable.close();
        return true;
    } catch (error) {
        console.error('支出管理JSONの保存に失敗しました', error);
        showInlineStatus(dom.expenseStatus, 'expenses.json に保存できませんでした', true);
        return false;
    }
}

function setExpenseMonth(year, month) {
    state.expense.currentYear = year;
    state.expense.currentMonth = month;
    renderExpense();
}

function moveExpenseMonth(offset) {
    const base = new Date(state.expense.currentYear, state.expense.currentMonth + offset, 1);
    setExpenseMonth(base.getFullYear(), base.getMonth());
}

function setDefaultEntryDate() {
    if (!dom.expenseDateInput) return;
    const today = new Date();
    const visibleMonth = formatMonthValue(state.expense.currentYear, state.expense.currentMonth);
    const todayMonth = formatMonthValue(today.getFullYear(), today.getMonth());
    dom.expenseDateInput.value = visibleMonth === todayMonth
        ? formatDateKey(today)
        : `${visibleMonth}-01`;
}

function renderCategorySelect() {
    if (!dom.expenseCategorySelect) return;
    dom.expenseCategorySelect.innerHTML = state.expense.categories.map((category) =>
        `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`
    ).join('');
    dom.expenseCategorySelect.disabled = state.expense.categories.length === 0;
}

function renderCategoryList() {
    if (!dom.expenseCategoryList) return;
    if (dom.expenseCategoryCount) {
        dom.expenseCategoryCount.textContent = `${state.expense.categories.length}件`;
    }
    dom.expenseCategoryList.innerHTML = state.expense.categories.map((category) => {
        const usedCount = state.expense.entries.filter((entry) => entry.categoryId === category.id).length;
        const deleteButton = category.id === 'uncategorized'
            ? ''
            : `<button type="button" class="expense-category-delete" data-category-id="${escapeHtml(category.id)}" title="カテゴリを削除">削除</button>`;
        return `
            <div class="expense-category-chip">
                <span>${escapeHtml(category.name)}</span>
                <small>${usedCount}件</small>
                ${deleteButton}
            </div>
        `;
    }).join('');
}

function calculateSummary(entries) {
    return entries.reduce((summary, entry) => {
        if (entry.type === 'income') {
            summary.income += entry.amount;
        } else {
            summary.expense += entry.amount;
        }
        summary.balance = summary.income - summary.expense;
        return summary;
    }, { income: 0, expense: 0, balance: 0 });
}

function renderSummary(monthEntries) {
    const summary = calculateSummary(monthEntries);
    dom.expenseIncomeTotal.textContent = formatCurrency(summary.income);
    dom.expenseSpendingTotal.textContent = formatCurrency(summary.expense);
    dom.expenseBalanceTotal.textContent = formatCurrency(summary.balance);
    dom.expenseBalanceTotal.classList.toggle('negative', summary.balance < 0);
}

function renderEntryList(monthEntries) {
    if (!dom.expenseEntryList) return;
    if (monthEntries.length === 0) {
        dom.expenseEntryList.innerHTML = '<div class="chat-empty">この月の明細はまだありません。</div>';
        return;
    }

    dom.expenseEntryList.innerHTML = `
        <div class="expense-entry-table" role="table" aria-label="支出明細">
            <div class="expense-entry-row header" role="row">
                <span>日付</span>
                <span>区分</span>
                <span>カテゴリ</span>
                <span>メモ</span>
                <span>金額</span>
                <span></span>
            </div>
            ${monthEntries.map((entry) => `
                <div class="expense-entry-row" role="row">
                    <span>${escapeHtml(entry.date)}</span>
                    <span class="expense-type-badge ${entry.type}">${entry.type === 'income' ? '収入' : '支出'}</span>
                    <span>${escapeHtml(getCategoryName(entry.categoryId))}</span>
                    <span class="expense-entry-memo">${escapeHtml(entry.memo || '-')}</span>
                    <strong class="${entry.type === 'income' ? 'amount-income' : 'amount-expense'}">${formatCurrency(entry.amount)}</strong>
                    <button type="button" class="expense-entry-delete" data-entry-id="${escapeHtml(entry.id)}" title="明細を削除">削除</button>
                </div>
            `).join('')}
        </div>
    `;
}

function getCategoryExpenseTotals(monthEntries) {
    const totals = new Map();
    monthEntries
        .filter((entry) => entry.type === 'expense')
        .forEach((entry) => {
            totals.set(entry.categoryId, (totals.get(entry.categoryId) || 0) + entry.amount);
        });
    return [...totals.entries()]
        .map(([categoryId, amount]) => ({ categoryId, name: getCategoryName(categoryId), amount }))
        .sort((a, b) => b.amount - a.amount);
}

function renderChart(monthEntries) {
    if (!dom.expenseChart) return;
    const summary = calculateSummary(monthEntries);
    const categoryTotals = getCategoryExpenseTotals(monthEntries);
    const maxCategoryAmount = Math.max(1, ...categoryTotals.map((item) => item.amount));
    const maxFlowAmount = Math.max(1, summary.income, summary.expense, Math.abs(summary.balance));

    if (dom.expenseChartSummary) {
        dom.expenseChartSummary.textContent = `収入 ${formatCurrency(summary.income)} / 支出 ${formatCurrency(summary.expense)}`;
    }

    const flowBars = [
        { label: '収入', value: summary.income, className: 'income' },
        { label: '支出', value: summary.expense, className: 'expense' },
        { label: '残高', value: Math.abs(summary.balance), className: summary.balance < 0 ? 'balance negative' : 'balance' }
    ].map((item) => `
        <div class="expense-chart-row">
            <span>${item.label}</span>
            <div class="expense-chart-track">
                <div class="expense-chart-bar ${item.className}" style="width: ${Math.max(3, (item.value / maxFlowAmount) * 100)}%;"></div>
            </div>
            <strong>${formatCurrency(item.label === '残高' ? summary.balance : item.value)}</strong>
        </div>
    `).join('');

    const categoryBars = categoryTotals.length
        ? categoryTotals.map((item) => `
            <div class="expense-chart-row">
                <span>${escapeHtml(item.name)}</span>
                <div class="expense-chart-track">
                    <div class="expense-chart-bar category" style="width: ${Math.max(3, (item.amount / maxCategoryAmount) * 100)}%;"></div>
                </div>
                <strong>${formatCurrency(item.amount)}</strong>
            </div>
        `).join('')
        : '<div class="chat-empty">支出カテゴリのグラフは、明細を追加すると表示されます。</div>';

    dom.expenseChart.innerHTML = `
        <div class="expense-chart-group">${flowBars}</div>
        <div class="expense-chart-divider"></div>
        <div class="expense-chart-group">${categoryBars}</div>
    `;
}

function canUseExpenseStorage() {
    if (state.expense.useFolderStorage && state.expense.directoryHandle) return true;
    showInlineStatus(dom.expenseStatus, '左上の「PJ一括接続」からPJルートを接続してください', true);
    return false;
}

export function renderExpense() {
    const monthEntries = getMonthEntries();
    dom.expenseMonthLabel.textContent = `${state.expense.currentYear}年${state.expense.currentMonth + 1}月`;
    if (dom.expenseMonthInput) {
        dom.expenseMonthInput.value = formatMonthValue(state.expense.currentYear, state.expense.currentMonth);
    }
    renderCategorySelect();
    renderCategoryList();
    renderSummary(monthEntries);
    renderEntryList(monthEntries);
    renderChart(monthEntries);
    setDefaultEntryDate();
}

export async function initializeExpense() {
    const today = new Date();
    state.expense.currentYear = today.getFullYear();
    state.expense.currentMonth = today.getMonth();
    state.expense.directoryHandle = null;
    state.expense.useFolderStorage = false;

    const projectDirectoryHandle = await getProjectDirectoryHandle(['record', 'expense']);
    if (projectDirectoryHandle) {
        state.expense.directoryHandle = projectDirectoryHandle;
        state.expense.useFolderStorage = true;
        const data = await readExpenseDataFromFolder();
        state.expense.categories = data.categories;
        state.expense.entries = data.entries;
    } else {
        const data = normalizeExpenseData(null);
        state.expense.categories = data.categories;
        state.expense.entries = data.entries;
    }

    renderExpense();
    if (!state.expense.useFolderStorage) {
        showInlineStatus(dom.expenseStatus, '左上の「PJ一括接続」からPJルートを接続してください', true);
    }
}

export function registerExpenseListeners() {
    dom.expenseMonthPickerToggle?.addEventListener('click', () => {
        const nextHidden = !dom.expenseMonthPickerPanel.hidden;
        dom.expenseMonthPickerPanel.hidden = nextHidden;
        dom.expenseMonthPickerToggle.setAttribute('aria-expanded', String(!nextHidden));
    });

    dom.expensePrevMonthBtn?.addEventListener('click', () => moveExpenseMonth(-1));
    dom.expenseNextMonthBtn?.addEventListener('click', () => moveExpenseMonth(1));
    dom.expenseThisMonthBtn?.addEventListener('click', () => {
        const today = new Date();
        setExpenseMonth(today.getFullYear(), today.getMonth());
    });

    dom.expenseMonthApplyBtn?.addEventListener('click', () => {
        const parsed = parseMonthValue(dom.expenseMonthInput.value);
        if (!parsed) {
            showInlineStatus(dom.expenseStatus, '表示月を選択してください', true);
            return;
        }
        setExpenseMonth(parsed.year, parsed.month);
        dom.expenseMonthPickerPanel.hidden = true;
        dom.expenseMonthPickerToggle.setAttribute('aria-expanded', 'false');
    });

    dom.addExpenseCategoryBtn?.addEventListener('click', async () => {
        if (!canUseExpenseStorage()) return;
        const name = dom.expenseNewCategoryInput.value.trim().slice(0, 30);
        if (!name) {
            showInlineStatus(dom.expenseStatus, 'カテゴリ名を入力してください', true);
            return;
        }
        const exists = state.expense.categories.some((category) => category.name.toLowerCase() === name.toLowerCase());
        if (exists) {
            showInlineStatus(dom.expenseStatus, '同じカテゴリがすでにあります', true);
            return;
        }
        state.expense.categories.push({ id: createId('cat'), name });
        const saved = await writeExpenseDataToFolder();
        renderExpense();
        if (saved) {
            dom.expenseNewCategoryInput.value = '';
            showInlineStatus(dom.expenseStatus, 'カテゴリを保存しました');
        }
    });

    dom.expenseNewCategoryInput?.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            dom.addExpenseCategoryBtn?.click();
        }
    });

    dom.addExpenseEntryBtn?.addEventListener('click', async () => {
        if (!canUseExpenseStorage()) return;
        const date = dom.expenseDateInput.value;
        const categoryId = dom.expenseCategorySelect.value;
        const amount = normalizeAmount(dom.expenseAmountInput.value);
        const type = dom.expenseTypeSelect.value === 'income' ? 'income' : 'expense';
        const memo = dom.expenseMemoInput.value.trim().slice(0, 80);

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            showInlineStatus(dom.expenseStatus, '日付を選択してください', true);
            return;
        }
        if (!state.expense.categories.some((category) => category.id === categoryId)) {
            showInlineStatus(dom.expenseStatus, 'カテゴリを選択してください', true);
            return;
        }
        if (amount <= 0) {
            showInlineStatus(dom.expenseStatus, '金額を入力してください', true);
            return;
        }

        state.expense.entries.push({
            id: createId('exp'),
            date,
            categoryId,
            memo,
            amount,
            type,
            createdAt: new Date().toISOString()
        });
        const saved = await writeExpenseDataToFolder();
        const parsedMonth = parseMonthValue(date.slice(0, 7));
        if (parsedMonth) {
            state.expense.currentYear = parsedMonth.year;
            state.expense.currentMonth = parsedMonth.month;
        }
        dom.expenseMemoInput.value = '';
        dom.expenseAmountInput.value = '';
        renderExpense();
        if (saved) {
            showInlineStatus(dom.expenseStatus, '明細を保存しました');
        }
    });

    dom.expenseEntryList?.addEventListener('click', async (event) => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        const deleteButton = target.closest('.expense-entry-delete');
        if (!deleteButton) return;
        if (!canUseExpenseStorage()) return;
        const entryId = deleteButton.getAttribute('data-entry-id');
        state.expense.entries = state.expense.entries.filter((entry) => entry.id !== entryId);
        const saved = await writeExpenseDataToFolder();
        renderExpense();
        if (saved) {
            showInlineStatus(dom.expenseStatus, '明細を削除しました');
        }
    });

    dom.expenseCategoryList?.addEventListener('click', async (event) => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        const deleteButton = target.closest('.expense-category-delete');
        if (!deleteButton) return;
        if (!canUseExpenseStorage()) return;
        const categoryId = deleteButton.getAttribute('data-category-id');
        const used = state.expense.entries.some((entry) => entry.categoryId === categoryId);
        if (used) {
            showInlineStatus(dom.expenseStatus, '使用中のカテゴリは削除できません', true);
            return;
        }
        state.expense.categories = state.expense.categories.filter((category) => category.id !== categoryId);
        const saved = await writeExpenseDataToFolder();
        renderExpense();
        if (saved) {
            showInlineStatus(dom.expenseStatus, 'カテゴリを削除しました');
        }
    });
}
