import { state } from './state.js';
import { DEFAULT_COLOR_TAGS } from './config/default-color-tags.js';
import { COLOR_TAGS_STORAGE_KEY } from './config/storage-keys.js';
import { dom, initDomRefs } from './dom/refs.js';
import { initializeProjectRootStorage, registerProjectRootStorageListener } from './storage/project-root-storage.js';
import { initializeKnowledge, registerKnowledgeListeners } from './features/knowledge.js';
import { initializeAgent, registerAgentListeners } from './features/agent.js';
import {
    initializeStudyVault,
    refreshStudyVaultFromStorage,
    registerStudyVaultListeners
} from './features/study-vault.js';
import { initializeCalendar, registerCalendarListeners } from './features/calendar.js';
import { initializeExpense, registerExpenseListeners } from './features/expense.js';
import { initializeMarkdownNotes, registerMarkdownNoteListeners } from './features/markdown-notes.js';
import { initializeTechnicalBlog, registerTechnicalBlogListeners } from './features/technical-blog.js';
import {
    loadProjectFlowMap,
    applyProjectFlowMapFromJsonText,
    setProjectMapFallbackVisible
} from './features/project-map.js';
import { registerResponsiveAppMenu, setActiveTab } from './features/tabs.js';
import { registerMemoListeners, bootstrapMemoFolderAndFirstNote } from './features/memo.js';

document.addEventListener('DOMContentLoaded', async () => {
    initDomRefs();
    registerResponsiveAppMenu();

    try {
        await initializeProjectRootStorage();
    } catch (err) {
        console.error('PJルート接続の初期化エラー', err);
    }

    try {
        const raw = localStorage.getItem(COLOR_TAGS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        state.colorTags = Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_COLOR_TAGS.slice();
    } catch {
        state.colorTags = DEFAULT_COLOR_TAGS.slice();
    }

    registerMemoListeners();
    try {
        await bootstrapMemoFolderAndFirstNote();
    } catch (err) {
        console.error('メモ初期化エラー', err);
    }

    if (dom.menuMemo) dom.menuMemo.addEventListener('click', (e) => {
        e.preventDefault();
        setActiveTab('memo');
    });
    if (dom.menuMarkdownNotes) dom.menuMarkdownNotes.addEventListener('click', (e) => {
        e.preventDefault();
        setActiveTab('markdown-notes');
    });
    if (dom.menuTechnicalBlog) dom.menuTechnicalBlog.addEventListener('click', (e) => {
        e.preventDefault();
        setActiveTab('technical-blog');
    });
    if (dom.menuKnowledge) dom.menuKnowledge.addEventListener('click', (e) => {
        e.preventDefault();
        setActiveTab('knowledge');
    });
    if (dom.menuStudyVault) dom.menuStudyVault.addEventListener('click', async (e) => {
        e.preventDefault();
        setActiveTab('study-vault');
        await refreshStudyVaultFromStorage();
    });
    if (dom.menuAgent) dom.menuAgent.addEventListener('click', (e) => {
        e.preventDefault();
        setActiveTab('agent');
    });
    if (dom.menuCalendar) dom.menuCalendar.addEventListener('click', (e) => {
        e.preventDefault();
        setActiveTab('calendar');
    });
    if (dom.menuExpense) dom.menuExpense.addEventListener('click', (e) => {
        e.preventDefault();
        setActiveTab('expense');
    });
    if (dom.menuProjectMap) dom.menuProjectMap.addEventListener('click', (e) => {
        e.preventDefault();
        setActiveTab('project-map');
    });

    try {
        initializeKnowledge();
        registerKnowledgeListeners();
        await initializeStudyVault();
        registerStudyVaultListeners();
        await initializeAgent();
        registerAgentListeners();
        await initializeCalendar();
        registerCalendarListeners();
        await initializeExpense();
        registerExpenseListeners();
        initializeMarkdownNotes();
        registerMarkdownNoteListeners();
        await initializeTechnicalBlog();
        registerTechnicalBlogListeners();
        registerProjectRootStorageListener(async () => {
            await bootstrapMemoFolderAndFirstNote();
            await initializeStudyVault();
            await initializeAgent();
            await initializeCalendar();
            await initializeExpense();
            await initializeTechnicalBlog();
        });
        loadProjectFlowMap();

        if (dom.projectMapFileInput) {
            dom.projectMapFileInput.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                    try {
                        applyProjectFlowMapFromJsonText(reader.result);
                    } catch (parseErr) {
                        console.error(parseErr);
                        dom.projectMapContent.innerHTML = '<p class="pj-map-error">JSON の形式が正しくありません。</p>';
                        setProjectMapFallbackVisible(true);
                    }
                };
                reader.onerror = () => {
                    dom.projectMapContent.innerHTML = '<p class="pj-map-error">ファイルの読み込みに失敗しました。</p>';
                    setProjectMapFallbackVisible(true);
                };
                reader.readAsText(file, 'UTF-8');
            });
        }
    } catch (err) {
        console.error('アプリ初期化エラー', err);
    }
});
