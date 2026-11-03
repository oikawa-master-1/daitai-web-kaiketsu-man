/** アプリ全体のミュータブルな状態（機能モジュールから import して更新） */
export const state = {
    projectRoot: {
        directoryHandle: null,
        useFolderStorage: false
    },
    memo: {
        directoryHandle: null,
        notes: [],
        /** { id: string, name: string } — id は 'default' が未分類 */
        groups: [],
        currentNoteId: null,
        autoSaveTimer: null,
        /** file:// 等で File System Access API が使えないとき true（localStorage に保存） */
        useLocalStorage: false
    },
    agent: {
        directoryHandle: null,
        content: '',
        useFolderStorage: false
    },
    calendar: {
        directoryHandle: null,
        useFolderStorage: false,
        useLocalStorage: false,
        currentYear: new Date().getFullYear(),
        currentMonth: new Date().getMonth(),
        selectedDate: '',
        entries: {}
    },
    expense: {
        directoryHandle: null,
        useFolderStorage: false,
        currentYear: new Date().getFullYear(),
        currentMonth: new Date().getMonth(),
        categories: [],
        entries: []
    },
    markdownNotes: {
        notes: [],
        groups: [],
        currentNoteId: null,
        mode: 'edit'
    },
    technicalBlog: {
        directoryHandle: null,
        useFolderStorage: false,
        articles: [],
        currentFileName: null,
        mode: 'edit'
    },
    studyVault: {
        directoryHandle: null,
        useFolderStorage: false,
        categories: [],
        questions: [],
        view: 'home',
        currentCategoryId: 'default',
        currentQuestionIndex: 0,
        selectedAnswerIndex: null,
        selectedAnswerIndexes: [],
        answered: false
    },
    knowledgeItems: [],
    colorTags: []
};
