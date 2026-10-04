import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { loadHandle, saveHandle, verifyPermission } from '../storage/folder-handle-db.js';
import { getProjectDirectoryHandle } from '../storage/project-root-storage.js';
import { showInlineStatus } from '../utils/ui-status.js';

const STUDY_VAULT_DIRECTORY_HANDLE_KEY = 'studyVaultKnowledgeDirectoryHandle';
const STUDY_VAULT_FILE_NAME = 'study-vault.json';
const DEFAULT_CATEGORY_ID = 'default';
const DEFAULT_CATEGORY_NAME = '未分類';
const MIN_STUDY_CHOICE_COUNT = 4;
const MAX_STUDY_CHOICE_COUNT = 6;
const MAX_STUDY_ANSWER_HISTORY = 10;

let studyChoiceFieldCount = MIN_STUDY_CHOICE_COUNT;

function createDefaultCategory() {
    return { id: DEFAULT_CATEGORY_ID, name: DEFAULT_CATEGORY_NAME, createdAt: 0 };
}

function hasDuplicateStudyCategoryName(name, excludeCategoryId = null) {
    const normalizedName = String(name || '').trim().toLocaleLowerCase();
    if (!normalizedName) return false;
    return state.studyVault.categories.some((category) => (
        category.id !== excludeCategoryId
        && category.name.trim().toLocaleLowerCase() === normalizedName
    ));
}

function normalizeCategory(item) {
    if (!item || typeof item !== 'object') return null;
    const id = String(item.id || '').trim();
    const name = String(item.name || '').trim();
    if (!id || !name) return null;
    return {
        id,
        name,
        createdAt: Number(item.createdAt) || Date.now()
    };
}

function normalizeStudyImage(item) {
    const rawPath = typeof item === 'string' ? item : item?.path;
    const imagePath = String(rawPath || '').trim().replace(/\\/g, '/');
    if (!imagePath.startsWith('assets/') || imagePath.split('/').includes('..')) return null;
    return {
        path: imagePath,
        alt: typeof item === 'object' ? String(item.alt || '').trim() : '',
        mimeType: typeof item === 'object' ? String(item.mimeType || '').trim() : '',
        sourceUrl: typeof item === 'object' ? String(item.sourceUrl || '').trim() : ''
    };
}

function buildLegacyExplanationBlocks(overallExplanation, images) {
    const blocks = [];
    const heading = 'アーキテクチャ図の解説';
    const headingIndex = overallExplanation.indexOf(heading);
    if (images.length && headingIndex >= 0) {
        const splitIndex = headingIndex + heading.length;
        const beforeImage = overallExplanation.slice(0, splitIndex).trim();
        const afterImage = overallExplanation.slice(splitIndex).trim();
        if (beforeImage) blocks.push({ type: 'text', text: beforeImage });
        images.forEach((image) => blocks.push({ type: 'image', ...image }));
        if (afterImage) blocks.push({ type: 'text', text: afterImage });
        return blocks;
    }
    if (overallExplanation) blocks.push({ type: 'text', text: overallExplanation });
    images.forEach((image) => blocks.push({ type: 'image', ...image }));
    return blocks;
}

function normalizeExplanationBlock(item) {
    if (item?.type === 'text') {
        const text = String(item.text || '').trim();
        return text ? { type: 'text', text } : null;
    }
    if (item?.type === 'image') {
        const image = normalizeStudyImage(item.image || item);
        return image ? { type: 'image', ...image } : null;
    }
    return null;
}

function normalizeAnswerHistoryItem(item, choiceCount) {
    if (!item || typeof item !== 'object') return null;
    const selectedIndexes = [...new Set((Array.isArray(item.selectedIndexes) ? item.selectedIndexes : [])
        .map(Number)
        .filter((index) => Number.isInteger(index) && index >= 0 && index < choiceCount))]
        .sort((left, right) => left - right);
    if (!selectedIndexes.length) return null;
    return {
        answeredAt: Number(item.answeredAt) || Date.now(),
        isCorrect: item.isCorrect === true,
        selectedIndexes
    };
}

function normalizeQuestion(item, categoryIds) {
    if (!item || typeof item !== 'object') return null;
    const prompt = typeof item.prompt === 'string' ? item.prompt.trim() : '';
    const choices = Array.isArray(item.choices) ? item.choices.map((choice) => String(choice || '').trim()) : [];
    const rawAnswerIndexes = Array.isArray(item.answerIndexes) ? item.answerIndexes : [item.answerIndex];
    const answerIndexes = [...new Set(rawAnswerIndexes
        .map((index) => Number(index))
        .filter((index) => Number.isInteger(index) && index >= 0 && index < choices.length))];
    if (!prompt || choices.length < 2 || choices.some((choice) => !choice) || answerIndexes.length === 0) {
        return null;
    }

    const rawExplanations = Array.isArray(item.explanations) ? item.explanations : [];
    const explanations = choices.map((_, index) => String(rawExplanations[index] || '').trim());
    const overallExplanationImages = Array.isArray(item.overallExplanationImages)
        ? item.overallExplanationImages.map(normalizeStudyImage).filter(Boolean)
        : [];
    const overallExplanation = String(item.overallExplanation || '').trim();
    const normalizedBlocks = Array.isArray(item.overallExplanationBlocks)
        ? item.overallExplanationBlocks.map(normalizeExplanationBlock).filter(Boolean)
        : [];
    const overallExplanationBlocks = normalizedBlocks.length
        ? normalizedBlocks
        : buildLegacyExplanationBlocks(overallExplanation, overallExplanationImages);
    const answerHistory = (Array.isArray(item.answerHistory) ? item.answerHistory : [])
        .map((historyItem) => normalizeAnswerHistoryItem(historyItem, choices.length))
        .filter(Boolean)
        .slice(-MAX_STUDY_ANSWER_HISTORY);
    const requestedCategoryId = String(item.categoryId || DEFAULT_CATEGORY_ID);
    const now = Date.now();
    return {
        id: String(item.id || `study_${now}_${Math.random().toString(16).slice(2)}`),
        categoryId: categoryIds.has(requestedCategoryId) ? requestedCategoryId : DEFAULT_CATEGORY_ID,
        prompt,
        choices,
        explanations,
        answerIndex: answerIndexes[0],
        answerIndexes,
        overallExplanation,
        overallExplanationImages,
        overallExplanationBlocks,
        answerHistory,
        source: item.source && typeof item.source === 'object' ? { ...item.source } : null,
        sourceNumber: Number.isInteger(Number(item.sourceNumber)) ? Number(item.sourceNumber) : null,
        createdAt: Number(item.createdAt) || now,
        updatedAt: Number(item.updatedAt) || Number(item.createdAt) || now
    };
}

function normalizeStudyVaultPayload(parsed) {
    const categories = [];
    const categoryIds = new Set();
    const rawCategories = Array.isArray(parsed?.categories) ? parsed.categories : [];

    rawCategories.map(normalizeCategory).filter(Boolean).forEach((category) => {
        if (categoryIds.has(category.id)) return;
        categories.push(category);
        categoryIds.add(category.id);
    });
    if (!categoryIds.has(DEFAULT_CATEGORY_ID)) {
        categories.unshift(createDefaultCategory());
        categoryIds.add(DEFAULT_CATEGORY_ID);
    }

    const rawQuestions = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.questions)
            ? parsed.questions
            : [];

    return {
        categories,
        questions: rawQuestions.map((item) => normalizeQuestion(item, categoryIds)).filter(Boolean)
    };
}

function buildStudyVaultPayload() {
    return {
        v: 6,
        updatedAt: Date.now(),
        categories: state.studyVault.categories,
        questions: state.studyVault.questions
    };
}

function updateStudyVaultFolderButton() {
    if (!dom.studyVaultConnectFolderBtn) return;
    if (typeof window.showDirectoryPicker !== 'function') {
        dom.studyVaultConnectFolderBtn.disabled = true;
        dom.studyVaultConnectFolderBtn.textContent = 'フォルダ保存不可';
        dom.studyVaultConnectFolderBtn.title = 'このブラウザはフォルダ保存に対応していません';
        return;
    }

    dom.studyVaultConnectFolderBtn.disabled = false;
    if (state.studyVault.useFolderStorage && state.studyVault.directoryHandle) {
        dom.studyVaultConnectFolderBtn.textContent = `接続中: ${state.studyVault.directoryHandle.name}`;
        dom.studyVaultConnectFolderBtn.title = `${state.studyVault.directoryHandle.name}/${STUDY_VAULT_FILE_NAME} に保存します`;
        dom.studyVaultConnectFolderBtn.classList.replace('btn-primary', 'btn-secondary');
        dom.studyVaultConnectFolderBtn.style.backgroundColor = '#10b981';
        dom.studyVaultConnectFolderBtn.style.color = '#fff';
        return;
    }
    if (state.studyVault.directoryHandle) {
        dom.studyVaultConnectFolderBtn.textContent = '前回のフォルダを再接続';
        dom.studyVaultConnectFolderBtn.title = 'ブラウザにフォルダ権限が残っていないため、クリックして再接続してください';
        dom.studyVaultConnectFolderBtn.classList.replace('btn-secondary', 'btn-primary');
        dom.studyVaultConnectFolderBtn.style.backgroundColor = '';
        dom.studyVaultConnectFolderBtn.style.color = '';
        return;
    }

    dom.studyVaultConnectFolderBtn.textContent = 'StudyVaultフォルダ接続';
    dom.studyVaultConnectFolderBtn.title = 'knowledge-base/StudyVault フォルダを選択してください';
    dom.studyVaultConnectFolderBtn.classList.replace('btn-secondary', 'btn-primary');
    dom.studyVaultConnectFolderBtn.style.backgroundColor = '';
    dom.studyVaultConnectFolderBtn.style.color = '';
}

async function readStudyVaultFromFolder() {
    if (!state.studyVault.directoryHandle) return null;
    try {
        const fileHandle = await state.studyVault.directoryHandle.getFileHandle(STUDY_VAULT_FILE_NAME, { create: true });
        const file = await fileHandle.getFile();
        const text = await file.text();
        if (!text.trim()) {
            await writeStudyVaultToFolder();
            return {
                categories: state.studyVault.categories,
                questions: state.studyVault.questions
            };
        }
        return normalizeStudyVaultPayload(JSON.parse(text));
    } catch (error) {
        console.error(`${STUDY_VAULT_FILE_NAME} の読み込みに失敗しました`, error);
        return null;
    }
}

async function writeStudyVaultToFolder() {
    if (!state.studyVault.directoryHandle) return false;
    try {
        const fileHandle = await state.studyVault.directoryHandle.getFileHandle(STUDY_VAULT_FILE_NAME, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(`${JSON.stringify(buildStudyVaultPayload(), null, 2)}\n`);
        await writable.close();
        return true;
    } catch (error) {
        console.error(`${STUDY_VAULT_FILE_NAME} の保存に失敗しました`, error);
        return false;
    }
}

async function canRestoreStudyVaultConnection(handle) {
    try {
        if (!handle || typeof handle.queryPermission !== 'function') return false;
        return (await handle.queryPermission({ mode: 'readwrite' })) === 'granted';
    } catch (error) {
        console.error('StudyVaultフォルダ権限の確認に失敗しました', error);
        return false;
    }
}

async function connectStudyVaultFolder(forcePicker = false) {
    if (typeof window.showDirectoryPicker !== 'function') {
        showInlineStatus(dom.studyVaultStatus, 'このブラウザはフォルダ保存に対応していません', true);
        updateStudyVaultFolderButton();
        return false;
    }

    try {
        if (!forcePicker && state.studyVault.directoryHandle) {
            const hasPermission = await verifyPermission(state.studyVault.directoryHandle, true);
            if (hasPermission) {
                state.studyVault.useFolderStorage = true;
                updateStudyVaultFolderButton();
                return true;
            }
        }

        const pickerOptions = { mode: 'readwrite', id: 'study-vault-knowledge-folder' };
        if (state.studyVault.directoryHandle) pickerOptions.startIn = state.studyVault.directoryHandle;
        state.studyVault.directoryHandle = await window.showDirectoryPicker(pickerOptions);
        const hasPermission = await verifyPermission(state.studyVault.directoryHandle, true);
        if (!hasPermission) {
            state.studyVault.useFolderStorage = false;
            updateStudyVaultFolderButton();
            return false;
        }

        await saveHandle(state.studyVault.directoryHandle, STUDY_VAULT_DIRECTORY_HANDLE_KEY);
        state.studyVault.useFolderStorage = true;
        updateStudyVaultFolderButton();
        return true;
    } catch (error) {
        console.error('StudyVaultフォルダ接続に失敗しました', error);
        updateStudyVaultFolderButton();
        return false;
    }
}

async function loadStudyVaultFromConnectedFolder(showStatus = false) {
    const payload = await readStudyVaultFromFolder();
    if (payload === null) {
        state.studyVault.useFolderStorage = false;
        updateStudyVaultFolderButton();
        showInlineStatus(dom.studyVaultStatus, 'StudyVaultを読み込めませんでした', true);
        return false;
    }
    state.studyVault.categories = payload.categories;
    state.studyVault.questions = payload.questions;
    if (!state.studyVault.categories.some((category) => category.id === state.studyVault.currentCategoryId)) {
        state.studyVault.currentCategoryId = DEFAULT_CATEGORY_ID;
    }
    clampCurrentQuestionIndex();
    resetAnswerState();
    renderStudyVault();
    updateStudyVaultFolderButton();
    if (showStatus) showInlineStatus(dom.studyVaultStatus, 'StudyVaultを読み込みました');
    return true;
}

function mergeStudyVaultItemsFromDisk(payload, deletedQuestionIds = []) {
    const categoryIds = new Set(state.studyVault.categories.map((category) => category.id));
    const categoryNames = new Set(state.studyVault.categories.map((category) => category.name.trim().toLocaleLowerCase()));
    payload.categories.forEach((category) => {
        const normalizedName = category.name.trim().toLocaleLowerCase();
        if (categoryIds.has(category.id) || categoryNames.has(normalizedName)) return;
        state.studyVault.categories.push(category);
        categoryIds.add(category.id);
        categoryNames.add(normalizedName);
    });

    const deletedIds = new Set(deletedQuestionIds);
    const questionIndexById = new Map(state.studyVault.questions.map((question, index) => [question.id, index]));
    const questionIndexByPrompt = new Map(state.studyVault.questions.map((question, index) => [question.prompt, index]));
    payload.questions.forEach((question) => {
        if (deletedIds.has(question.id)) return;
        const existingIndex = questionIndexById.get(question.id) ?? questionIndexByPrompt.get(question.prompt);
        if (Number.isInteger(existingIndex)) {
            const currentQuestion = state.studyVault.questions[existingIndex];
            if (question.updatedAt > currentQuestion.updatedAt) {
                state.studyVault.questions[existingIndex] = question;
            }
            return;
        }
        state.studyVault.questions.push(question);
        const newIndex = state.studyVault.questions.length - 1;
        questionIndexById.set(question.id, newIndex);
        questionIndexByPrompt.set(question.prompt, newIndex);
    });
}

async function saveStudyVault({ deletedQuestionIds = [] } = {}) {
    if (!state.studyVault.useFolderStorage || !state.studyVault.directoryHandle) {
        showInlineStatus(dom.studyVaultStatus, 'knowledge-base/StudyVault フォルダを接続してください', true);
        return false;
    }

    // The JSON may be updated externally while this standalone page remains open.
    const diskPayload = await readStudyVaultFromFolder();
    if (diskPayload) mergeStudyVaultItemsFromDisk(diskPayload, deletedQuestionIds);

    const saved = await writeStudyVaultToFolder();
    if (!saved) showInlineStatus(dom.studyVaultStatus, 'StudyVaultの保存に失敗しました', true);
    return saved;
}

function getCurrentCategory() {
    return state.studyVault.categories.find((category) => category.id === state.studyVault.currentCategoryId)
        || state.studyVault.categories[0]
        || createDefaultCategory();
}

function getCurrentCategoryQuestions() {
    return state.studyVault.questions.filter((question) => question.categoryId === state.studyVault.currentCategoryId);
}

function resetAnswerState() {
    state.studyVault.selectedAnswerIndex = null;
    state.studyVault.selectedAnswerIndexes = [];
    state.studyVault.answered = false;
}

function getQuestionAnswerIndexes(question) {
    if (Array.isArray(question?.answerIndexes) && question.answerIndexes.length) {
        return question.answerIndexes;
    }
    return Number.isInteger(question?.answerIndex) ? [question.answerIndex] : [];
}

function getSelectedAnswerIndexes() {
    return Array.isArray(state.studyVault.selectedAnswerIndexes)
        ? state.studyVault.selectedAnswerIndexes
        : [];
}

function clampCurrentQuestionIndex() {
    const questions = getCurrentCategoryQuestions();
    const maxIndex = Math.max(0, questions.length - 1);
    state.studyVault.currentQuestionIndex = Math.min(Math.max(state.studyVault.currentQuestionIndex, 0), maxIndex);
}

function getCurrentQuestion() {
    return getCurrentCategoryQuestions()[state.studyVault.currentQuestionIndex] || null;
}

function renderStudyChoiceFields() {
    dom.studyChoiceRows?.forEach((row, index) => {
        row.hidden = index >= studyChoiceFieldCount;
    });
    dom.studyCorrectAnswerOptions?.forEach((option, index) => {
        const visible = index < studyChoiceFieldCount;
        option.hidden = !visible;
        const checkbox = dom.studyCorrectAnswerInputs?.[index];
        if (checkbox) {
            checkbox.disabled = !visible;
            if (!visible) checkbox.checked = false;
        }
    });
    if (dom.addStudyChoiceBtn) {
        dom.addStudyChoiceBtn.disabled = studyChoiceFieldCount >= MAX_STUDY_CHOICE_COUNT;
    }
    if (dom.removeStudyChoiceBtn) {
        dom.removeStudyChoiceBtn.disabled = studyChoiceFieldCount <= MIN_STUDY_CHOICE_COUNT;
    }
}

function addStudyChoiceField() {
    if (studyChoiceFieldCount >= MAX_STUDY_CHOICE_COUNT) return;
    studyChoiceFieldCount += 1;
    renderStudyChoiceFields();
    dom.studyChoiceInputs?.[studyChoiceFieldCount - 1]?.focus();
}

function removeStudyChoiceField() {
    if (studyChoiceFieldCount <= MIN_STUDY_CHOICE_COUNT) return;
    const removedIndex = studyChoiceFieldCount - 1;
    if (dom.studyChoiceInputs?.[removedIndex]) dom.studyChoiceInputs[removedIndex].value = '';
    if (dom.studyChoiceExplanationInputs?.[removedIndex]) dom.studyChoiceExplanationInputs[removedIndex].value = '';
    if (dom.studyCorrectAnswerInputs?.[removedIndex]) dom.studyCorrectAnswerInputs[removedIndex].checked = false;
    studyChoiceFieldCount -= 1;
    renderStudyChoiceFields();
}

function clearStudyQuestionForm() {
    if (dom.studyQuestionInput) dom.studyQuestionInput.value = '';
    dom.studyChoiceInputs.forEach((input) => { input.value = ''; });
    dom.studyChoiceExplanationInputs.forEach((input) => { input.value = ''; });
    dom.studyCorrectAnswerInputs?.forEach((input) => { input.checked = false; });
    if (dom.studyOverallExplanationInput) dom.studyOverallExplanationInput.value = '';
    studyChoiceFieldCount = MIN_STUDY_CHOICE_COUNT;
    renderStudyChoiceFields();
}

function renderStudyCategorySelect() {
    if (!dom.studyQuestionCategorySelect) return;
    const previousValue = dom.studyQuestionCategorySelect.value;
    dom.studyQuestionCategorySelect.innerHTML = '';
    state.studyVault.categories.forEach((category) => {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name;
        dom.studyQuestionCategorySelect.appendChild(option);
    });
    const selectedValue = state.studyVault.categories.some((category) => category.id === previousValue)
        ? previousValue
        : state.studyVault.currentCategoryId;
    dom.studyQuestionCategorySelect.value = selectedValue;
}

function selectStudyCategory(categoryId) {
    state.studyVault.view = 'quiz';
    state.studyVault.currentCategoryId = categoryId;
    state.studyVault.currentQuestionIndex = 0;
    resetAnswerState();
    renderStudyVault();
    if (dom.studyQuestionCategorySelect) dom.studyQuestionCategorySelect.value = categoryId;
}

function showStudyRegistrationHome() {
    state.studyVault.view = 'home';
    resetAnswerState();
    renderStudyVault();
}

function renderStudyCategoryList() {
    if (!dom.studyCategoryList) return;
    dom.studyCategoryList.innerHTML = '';
    if (dom.studyCategoryCount) dom.studyCategoryCount.textContent = `${state.studyVault.categories.length}件`;

    state.studyVault.categories.forEach((category) => {
        const row = document.createElement('div');
        row.className = 'study-category-row';

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'study-category-btn';
        const isActive = state.studyVault.view === 'quiz' && category.id === state.studyVault.currentCategoryId;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-pressed', String(isActive));

        const name = document.createElement('span');
        name.className = 'study-category-name';
        name.textContent = category.name;
        const count = document.createElement('span');
        count.className = 'study-category-question-count';
        count.textContent = String(state.studyVault.questions.filter((question) => question.categoryId === category.id).length);

        button.appendChild(name);
        button.appendChild(count);
        button.addEventListener('click', () => selectStudyCategory(category.id));

        const renameButton = document.createElement('button');
        renameButton.type = 'button';
        renameButton.className = 'study-category-rename-btn';
        renameButton.textContent = '✎';
        renameButton.title = `${category.name}の名前を変更`;
        renameButton.setAttribute('aria-label', `${category.name}の名前を変更`);
        renameButton.addEventListener('click', () => renameStudyCategory(category.id));

        row.appendChild(button);
        row.appendChild(renameButton);
        dom.studyCategoryList.appendChild(row);
    });
}

function renderStudyQuestionList() {
    if (!dom.studyQuestionList) return;
    const questions = getCurrentCategoryQuestions();
    dom.studyQuestionList.innerHTML = '';
    if (questions.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'chat-empty';
        empty.textContent = 'このカテゴリには問題がありません。';
        dom.studyQuestionList.appendChild(empty);
        return;
    }

    questions.forEach((question, index) => {
        const item = document.createElement('div');
        item.className = 'study-question-item';
        item.classList.toggle('active', index === state.studyVault.currentQuestionIndex);

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'study-question-select-btn';
        const questionNumber = Number.isInteger(question.sourceNumber) ? `問題${question.sourceNumber}` : `${index + 1}`;
        button.textContent = `${questionNumber}. ${question.prompt}`;
        button.addEventListener('click', () => {
            state.studyVault.view = 'quiz';
            state.studyVault.currentQuestionIndex = index;
            resetAnswerState();
            renderStudyVault();
        });

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'btn-secondary btn-small';
        deleteBtn.textContent = '削除';
        deleteBtn.addEventListener('click', async () => {
            if (!state.studyVault.useFolderStorage || !state.studyVault.directoryHandle) {
                showInlineStatus(dom.studyVaultStatus, 'knowledge-base/StudyVault フォルダを接続してください', true);
                return;
            }
            state.studyVault.questions = state.studyVault.questions.filter((item) => item.id !== question.id);
            clampCurrentQuestionIndex();
            resetAnswerState();
            const saved = await saveStudyVault({ deletedQuestionIds: [question.id] });
            renderStudyVault();
            if (saved) showInlineStatus(dom.studyVaultStatus, '問題を削除しました');
        });

        item.appendChild(button);
        item.appendChild(deleteBtn);
        dom.studyQuestionList.appendChild(item);
    });
}

function renderStudyQuizExplanations(question) {
    dom.studyQuizResult.innerHTML = '';
    dom.studyQuizFeedback.innerHTML = '';
    dom.studyQuizFeedback.className = 'study-quiz-feedback answered';
    const answerIndexes = getQuestionAnswerIndexes(question);
    const answerIndexSet = new Set(answerIndexes);
    const selectedIndexes = getSelectedAnswerIndexes();
    const isCorrect = selectedIndexes.length === answerIndexes.length
        && selectedIndexes.every((index) => answerIndexSet.has(index));
    dom.studyQuizResult.setAttribute('aria-label', isCorrect ? '正解' : '不正解');

    const result = document.createElement('div');
    result.className = `study-answer-result ${isCorrect ? 'correct' : 'wrong'}`;
    result.setAttribute('role', 'status');
    const resultHeading = document.createElement('div');
    resultHeading.className = 'study-answer-result-heading';
    const resultIcon = document.createElement('span');
    resultIcon.className = 'study-answer-result-icon';
    resultIcon.setAttribute('aria-hidden', 'true');
    resultIcon.textContent = isCorrect ? '✓' : '×';
    const resultText = document.createElement('strong');
    resultText.textContent = isCorrect ? '正解しました' : '不正解です';
    resultHeading.appendChild(resultIcon);
    resultHeading.appendChild(resultText);
    result.appendChild(resultHeading);

    const answerHistory = Array.isArray(question.answerHistory) ? question.answerHistory : [];
    if (answerHistory.length) {
        const history = document.createElement('div');
        history.className = 'study-answer-history';
        const historyHeader = document.createElement('div');
        historyHeader.className = 'study-answer-history-header';
        const historyLabel = document.createElement('span');
        historyLabel.textContent = `直近${answerHistory.length}回（古→新）`;
        const correctCount = answerHistory.filter((item) => item.isCorrect).length;
        const historyRate = document.createElement('strong');
        historyRate.textContent = `正解率 ${Math.round((correctCount / answerHistory.length) * 100)}%`;
        historyHeader.appendChild(historyLabel);
        historyHeader.appendChild(historyRate);

        const historyItems = document.createElement('div');
        historyItems.className = 'study-answer-history-items';
        historyItems.setAttribute('aria-label', `直近${answerHistory.length}回の回答履歴`);
        answerHistory.forEach((item, index) => {
            const historyItem = document.createElement('span');
            historyItem.className = `study-answer-history-item ${item.isCorrect ? 'correct' : 'wrong'}`;
            historyItem.textContent = item.isCorrect ? '○' : '×';
            historyItem.title = `${index + 1}回目: ${item.isCorrect ? '正解' : '不正解'} / ${new Date(item.answeredAt).toLocaleString('ja-JP')}`;
            historyItems.appendChild(historyItem);
        });
        history.appendChild(historyHeader);
        history.appendChild(historyItems);
        result.appendChild(history);
    }
    dom.studyQuizResult.appendChild(result);

    if (question.overallExplanation || question.overallExplanationImages?.length || question.overallExplanationBlocks?.length) {
        const overall = document.createElement('section');
        overall.className = 'study-overall-explanation';
        const heading = document.createElement('h5');
        heading.textContent = '問題全体の説明';
        overall.appendChild(heading);
        if (question.overallExplanationBlocks?.length) {
            const blockList = document.createElement('div');
            blockList.className = 'study-explanation-blocks';
            let imageNumber = 0;
            question.overallExplanationBlocks.forEach((block) => {
                if (block.type === 'text') {
                    const body = document.createElement('p');
                    body.className = 'study-explanation-text';
                    body.textContent = block.text;
                    blockList.appendChild(body);
                    return;
                }
                imageNumber += 1;
                const link = document.createElement('a');
                link.className = 'study-explanation-image-link';
                link.href = `knowledge-base/StudyVault/${block.path}`;
                link.target = '_blank';
                link.rel = 'noopener';
                link.title = '画像を原寸で開く';
                const imageElement = document.createElement('img');
                imageElement.className = 'study-explanation-image';
                imageElement.src = link.href;
                imageElement.alt = block.alt || `問題${question.sourceNumber || ''}の説明画像${imageNumber}`;
                imageElement.loading = 'lazy';
                link.appendChild(imageElement);
                blockList.appendChild(link);
            });
            overall.appendChild(blockList);
        } else {
            if (question.overallExplanation) {
                const body = document.createElement('p');
                body.textContent = question.overallExplanation;
                overall.appendChild(body);
            }
        }
        if (!question.overallExplanationBlocks?.length && question.overallExplanationImages?.length) {
            const gallery = document.createElement('div');
            gallery.className = 'study-explanation-images';
            question.overallExplanationImages.forEach((image, index) => {
                const link = document.createElement('a');
                link.className = 'study-explanation-image-link';
                link.href = `knowledge-base/StudyVault/${image.path}`;
                link.target = '_blank';
                link.rel = 'noopener';
                link.title = '画像を原寸で開く';
                const imageElement = document.createElement('img');
                imageElement.className = 'study-explanation-image';
                imageElement.src = link.href;
                imageElement.alt = image.alt || `問題${question.sourceNumber || ''}の説明画像${index + 1}`;
                imageElement.loading = 'lazy';
                link.appendChild(imageElement);
                gallery.appendChild(link);
            });
            overall.appendChild(gallery);
        }
        dom.studyQuizFeedback.appendChild(overall);
    }
}

function renderStudyQuiz() {
    const questions = getCurrentCategoryQuestions();
    const question = getCurrentQuestion();
    const category = getCurrentCategory();
    dom.studyQuizCategoryName.textContent = category.name;

    if (dom.studyQuizQuestionList) {
        dom.studyQuizQuestionList.innerHTML = '';
        questions.forEach((listQuestion, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'study-quiz-question-btn';
            button.classList.toggle('active', index === state.studyVault.currentQuestionIndex);
            button.setAttribute('aria-current', index === state.studyVault.currentQuestionIndex ? 'true' : 'false');
            const number = Number.isInteger(listQuestion.sourceNumber) ? listQuestion.sourceNumber : index + 1;
            button.textContent = `問題 ${number}`;
            button.title = listQuestion.prompt;
            button.addEventListener('click', () => {
                if (index === state.studyVault.currentQuestionIndex) return;
                state.studyVault.currentQuestionIndex = index;
                resetAnswerState();
                renderStudyVault();
            });
            dom.studyQuizQuestionList.appendChild(button);
        });
    }

    if (!question) {
        dom.studyQuizProgress.textContent = '0 / 0';
        dom.studyQuizPrompt.textContent = 'このカテゴリに問題を登録するとここに表示されます。';
        dom.studyQuizResult.innerHTML = '';
        dom.studyQuizResult.removeAttribute('aria-label');
        dom.studyQuizChoices.innerHTML = '';
        dom.studyQuizFeedback.innerHTML = '';
        dom.studyQuizFeedback.className = 'study-quiz-feedback';
        dom.studyQuizFeedback.removeAttribute('aria-label');
        dom.studySubmitAnswerBtn.disabled = true;
        dom.prevStudyQuestionBtn.disabled = true;
        dom.nextStudyQuestionBtn.disabled = true;
        return;
    }

    dom.studyQuizProgress.textContent = `${state.studyVault.currentQuestionIndex + 1} / ${questions.length}`;
    dom.studyQuizPrompt.textContent = question.prompt;
    dom.studyQuizResult.innerHTML = '';
    dom.studyQuizResult.removeAttribute('aria-label');
    dom.studyQuizChoices.innerHTML = '';
    dom.studyQuizFeedback.innerHTML = '';
    dom.studyQuizFeedback.className = 'study-quiz-feedback';
    dom.studyQuizFeedback.removeAttribute('aria-label');
    const answerIndexes = getQuestionAnswerIndexes(question);
    const answerIndexSet = new Set(answerIndexes);
    const selectedIndexes = getSelectedAnswerIndexes();
    const allowsMultipleAnswers = answerIndexes.length > 1;

    question.choices.forEach((choice, index) => {
        const isSelected = selectedIndexes.includes(index);
        const choiceItem = document.createElement('div');
        choiceItem.className = 'study-quiz-choice-item';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'study-quiz-choice-btn';
        button.classList.toggle('selected', isSelected);
        button.setAttribute('aria-pressed', String(isSelected));
        const selectedDescription = state.studyVault.answered ? '、あなたの回答' : '、選択中';
        button.setAttribute('aria-label', `${index + 1}. ${choice}${isSelected ? selectedDescription : ''}`);

        const choiceIndex = document.createElement('span');
        choiceIndex.className = 'study-quiz-choice-index';
        choiceIndex.textContent = String(index + 1);
        const choiceText = document.createElement('span');
        choiceText.className = 'study-quiz-choice-text';
        choiceText.textContent = choice;
        const selectedState = document.createElement('span');
        selectedState.className = 'study-quiz-choice-state';
        selectedState.textContent = state.studyVault.answered ? 'あなたの回答' : '選択中';
        selectedState.hidden = !isSelected;
        selectedState.setAttribute('aria-hidden', 'true');

        button.appendChild(choiceIndex);
        button.appendChild(choiceText);
        button.appendChild(selectedState);
        if (state.studyVault.answered) {
            button.classList.toggle('correct', answerIndexSet.has(index));
            button.classList.toggle('wrong', !answerIndexSet.has(index));
        }
        button.disabled = state.studyVault.answered;
        button.addEventListener('click', () => {
            if (state.studyVault.answered) return;
            if (allowsMultipleAnswers) {
                state.studyVault.selectedAnswerIndexes = selectedIndexes.includes(index)
                    ? selectedIndexes.filter((selectedIndex) => selectedIndex !== index)
                    : [...selectedIndexes, index].sort((a, b) => a - b);
            } else {
                state.studyVault.selectedAnswerIndexes = [index];
            }
            state.studyVault.selectedAnswerIndex = state.studyVault.selectedAnswerIndexes[0] ?? null;
            renderStudyVault();
        });
        choiceItem.appendChild(button);

        if (state.studyVault.answered) {
            const explanation = document.createElement('section');
            explanation.className = `study-choice-explanation ${answerIndexSet.has(index) ? 'correct' : 'wrong'}`;
            explanation.classList.toggle('selected-answer', isSelected);

            const heading = document.createElement('h5');
            heading.textContent = '補足説明';
            const body = document.createElement('p');
            body.textContent = question.explanations[index] || '補足説明は登録されていません。';
            explanation.appendChild(heading);
            explanation.appendChild(body);
            choiceItem.appendChild(explanation);
        }

        dom.studyQuizChoices.appendChild(choiceItem);
    });

    dom.studySubmitAnswerBtn.disabled = state.studyVault.answered || selectedIndexes.length === 0;
    if (state.studyVault.answered) renderStudyQuizExplanations(question);

    dom.prevStudyQuestionBtn.disabled = state.studyVault.currentQuestionIndex <= 0;
    dom.nextStudyQuestionBtn.disabled = state.studyVault.currentQuestionIndex >= questions.length - 1;
}

function renderStudyVault() {
    const categoryQuestionCount = getCurrentCategoryQuestions().length;
    const showRegistration = state.studyVault.view === 'home';
    if (dom.studyVaultHomeBtn) {
        dom.studyVaultHomeBtn.classList.toggle('active', showRegistration);
        dom.studyVaultHomeBtn.setAttribute('aria-pressed', String(showRegistration));
    }
    if (dom.studyRegistrationPanel) dom.studyRegistrationPanel.hidden = !showRegistration;
    if (dom.studyQuizPanel) dom.studyQuizPanel.hidden = showRegistration;
    if (dom.studyQuestionCount) {
        dom.studyQuestionCount.textContent = `${categoryQuestionCount}問 / 全${state.studyVault.questions.length}問`;
    }
    renderStudyCategoryList();
    renderStudyCategorySelect();
    renderStudyQuestionList();
    renderStudyQuiz();
}

async function renameStudyCategory(categoryId) {
    if (!state.studyVault.useFolderStorage || !state.studyVault.directoryHandle) {
        showInlineStatus(dom.studyVaultStatus, 'knowledge-base/StudyVault フォルダを接続してください', true);
        return;
    }

    const category = state.studyVault.categories.find((item) => item.id === categoryId);
    if (!category) return;

    const requestedName = window.prompt('新しいカテゴリ名', category.name);
    if (requestedName === null) return;
    const name = requestedName.trim();
    if (!name) {
        showInlineStatus(dom.studyVaultStatus, 'カテゴリ名を入力してください', true);
        return;
    }
    if (name.length > 40) {
        showInlineStatus(dom.studyVaultStatus, 'カテゴリ名は40文字以内で入力してください', true);
        return;
    }
    if (name === category.name) return;
    if (hasDuplicateStudyCategoryName(name, category.id)) {
        showInlineStatus(dom.studyVaultStatus, '同じ名前のカテゴリがあります', true);
        return;
    }

    const previousName = category.name;
    category.name = name;
    const saved = await saveStudyVault();
    if (!saved) {
        category.name = previousName;
        renderStudyVault();
        return;
    }

    renderStudyVault();
    showInlineStatus(dom.studyVaultStatus, 'カテゴリ名を変更しました');
}

async function addStudyCategory() {
    if (!state.studyVault.useFolderStorage || !state.studyVault.directoryHandle) {
        showInlineStatus(dom.studyVaultStatus, 'knowledge-base/StudyVault フォルダを接続してください', true);
        return;
    }
    const name = dom.studyNewCategoryInput.value.trim();
    if (!name) {
        showInlineStatus(dom.studyVaultStatus, 'カテゴリ名を入力してください', true);
        return;
    }
    if (hasDuplicateStudyCategoryName(name)) {
        showInlineStatus(dom.studyVaultStatus, '同じ名前のカテゴリがあります', true);
        return;
    }

    const now = Date.now();
    const category = { id: `category_${now}`, name, createdAt: now };
    state.studyVault.categories.push(category);
    state.studyVault.view = 'home';
    state.studyVault.currentCategoryId = category.id;
    state.studyVault.currentQuestionIndex = 0;
    resetAnswerState();
    const saved = await saveStudyVault();
    renderStudyVault();
    if (saved) {
        dom.studyNewCategoryInput.value = '';
        dom.studyQuestionCategorySelect.value = category.id;
        showInlineStatus(dom.studyVaultStatus, 'カテゴリを追加しました');
    }
}

export async function initializeStudyVault() {
    state.studyVault.categories = [createDefaultCategory()];
    state.studyVault.questions = [];
    state.studyVault.view = 'home';
    state.studyVault.currentCategoryId = DEFAULT_CATEGORY_ID;
    state.studyVault.currentQuestionIndex = 0;
    resetAnswerState();
    updateStudyVaultFolderButton();

    const projectDirectoryHandle = await getProjectDirectoryHandle(['knowledge-base', 'StudyVault']);
    if (projectDirectoryHandle) {
        state.studyVault.directoryHandle = projectDirectoryHandle;
        state.studyVault.useFolderStorage = true;
        await loadStudyVaultFromConnectedFolder(false);
    } else {
        const savedHandle = await loadHandle(STUDY_VAULT_DIRECTORY_HANDLE_KEY);
        if (savedHandle) {
            state.studyVault.directoryHandle = savedHandle;
            if (await canRestoreStudyVaultConnection(savedHandle)) {
                state.studyVault.useFolderStorage = true;
                await loadStudyVaultFromConnectedFolder(false);
            }
        }
    }

    updateStudyVaultFolderButton();
    renderStudyVault();
    if (!state.studyVault.useFolderStorage && !state.studyVault.directoryHandle) {
        showInlineStatus(dom.studyVaultStatus, '左上の「PJ一括接続」からPJルートを接続してください', true);
    }
}

export async function refreshStudyVaultFromStorage() {
    if (!state.studyVault.useFolderStorage || !state.studyVault.directoryHandle) return false;
    return loadStudyVaultFromConnectedFolder(false);
}

export function registerStudyVaultListeners() {
    renderStudyChoiceFields();

    if (dom.studyVaultConnectFolderBtn) {
        dom.studyVaultConnectFolderBtn.addEventListener('click', async () => {
            const connected = await connectStudyVaultFolder(true);
            if (!connected) {
                showInlineStatus(dom.studyVaultStatus, 'knowledge-base/StudyVault フォルダに接続できませんでした', true);
                return;
            }
            await loadStudyVaultFromConnectedFolder(true);
        });
    }

    if (dom.studyVaultHomeBtn) {
        dom.studyVaultHomeBtn.addEventListener('click', showStudyRegistrationHome);
    }

    if (dom.studyQuestionCategorySelect) {
        dom.studyQuestionCategorySelect.addEventListener('change', () => {
            const categoryId = dom.studyQuestionCategorySelect.value;
            if (!state.studyVault.categories.some((category) => category.id === categoryId)) return;
            state.studyVault.currentCategoryId = categoryId;
            state.studyVault.currentQuestionIndex = 0;
            resetAnswerState();
            renderStudyVault();
            dom.studyQuestionCategorySelect.value = categoryId;
        });
    }

    if (dom.addStudyCategoryBtn) dom.addStudyCategoryBtn.addEventListener('click', addStudyCategory);
    if (dom.studyNewCategoryInput) {
        dom.studyNewCategoryInput.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            addStudyCategory();
        });
    }

    if (dom.addStudyChoiceBtn) dom.addStudyChoiceBtn.addEventListener('click', addStudyChoiceField);
    if (dom.removeStudyChoiceBtn) dom.removeStudyChoiceBtn.addEventListener('click', removeStudyChoiceField);

    if (dom.addStudyQuestionBtn) {
        dom.addStudyQuestionBtn.addEventListener('click', async () => {
            if (!state.studyVault.useFolderStorage || !state.studyVault.directoryHandle) {
                showInlineStatus(dom.studyVaultStatus, 'knowledge-base/StudyVault フォルダを接続してください', true);
                return;
            }
            const categoryId = dom.studyQuestionCategorySelect.value;
            const prompt = dom.studyQuestionInput.value.trim();
            const choices = [...dom.studyChoiceInputs]
                .slice(0, studyChoiceFieldCount)
                .map((input) => input.value.trim());
            const explanations = [...dom.studyChoiceExplanationInputs]
                .slice(0, studyChoiceFieldCount)
                .map((input) => input.value.trim());
            const answerIndexes = [...dom.studyCorrectAnswerInputs]
                .slice(0, studyChoiceFieldCount)
                .map((input, index) => input.checked ? index : -1)
                .filter((index) => index >= 0);
            const overallExplanation = dom.studyOverallExplanationInput?.value.trim() || '';

            if (!state.studyVault.categories.some((category) => category.id === categoryId)) {
                showInlineStatus(dom.studyVaultStatus, '追加先カテゴリを選択してください', true);
                return;
            }
            if (!prompt) {
                showInlineStatus(dom.studyVaultStatus, '問題文を入力してください', true);
                return;
            }
            if (choices.some((choice) => !choice)) {
                showInlineStatus(dom.studyVaultStatus, `選択肢${studyChoiceFieldCount}件をすべて入力してください`, true);
                return;
            }
            if (answerIndexes.length === 0) {
                showInlineStatus(dom.studyVaultStatus, '正解を1つ以上選択してください', true);
                return;
            }

            const now = Date.now();
            const answerIndex = answerIndexes[0];
            state.studyVault.questions.push({
                id: `study_${now}`,
                categoryId,
                prompt,
                choices,
                explanations,
                answerIndex,
                answerIndexes,
                overallExplanation,
                overallExplanationImages: [],
                overallExplanationBlocks: [],
                answerHistory: [],
                source: null,
                createdAt: now,
                updatedAt: now
            });
            state.studyVault.view = 'home';
            state.studyVault.currentCategoryId = categoryId;
            state.studyVault.currentQuestionIndex = getCurrentCategoryQuestions().length - 1;
            resetAnswerState();
            const saved = await saveStudyVault();
            renderStudyVault();
            if (saved) {
                clearStudyQuestionForm();
                dom.studyQuestionCategorySelect.value = categoryId;
                showInlineStatus(dom.studyVaultStatus, '問題を登録しました');
            }
        });
    }

    if (dom.clearStudyQuestionFormBtn) dom.clearStudyQuestionFormBtn.addEventListener('click', clearStudyQuestionForm);

    if (dom.studySubmitAnswerBtn) {
        dom.studySubmitAnswerBtn.addEventListener('click', async () => {
            const question = getCurrentQuestion();
            const selectedIndexes = getSelectedAnswerIndexes();
            if (selectedIndexes.length === 0 || !question || state.studyVault.answered) return;
            const answerIndexes = getQuestionAnswerIndexes(question);
            const answerIndexSet = new Set(answerIndexes);
            const isCorrect = selectedIndexes.length === answerIndexes.length
                && selectedIndexes.every((index) => answerIndexSet.has(index));
            const now = Date.now();
            question.answerHistory = [
                ...(Array.isArray(question.answerHistory) ? question.answerHistory : []),
                { answeredAt: now, isCorrect, selectedIndexes: [...selectedIndexes] }
            ].slice(-MAX_STUDY_ANSWER_HISTORY);
            question.updatedAt = now;
            state.studyVault.answered = true;
            dom.studySubmitAnswerBtn.disabled = true;
            await saveStudyVault();
            renderStudyVault();
        });
    }

    if (dom.prevStudyQuestionBtn) {
        dom.prevStudyQuestionBtn.addEventListener('click', () => {
            state.studyVault.currentQuestionIndex -= 1;
            clampCurrentQuestionIndex();
            resetAnswerState();
            renderStudyVault();
        });
    }

    if (dom.nextStudyQuestionBtn) {
        dom.nextStudyQuestionBtn.addEventListener('click', () => {
            const questions = getCurrentCategoryQuestions();
            if (state.studyVault.currentQuestionIndex >= questions.length - 1) return;
            state.studyVault.currentQuestionIndex += 1;
            resetAnswerState();
            renderStudyVault();
        });
    }
}
