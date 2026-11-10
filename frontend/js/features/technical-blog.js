import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { loadHandle, saveHandle, verifyPermission } from '../storage/folder-handle-db.js';
import { getProjectDirectoryHandle } from '../storage/project-root-storage.js';
import { showInlineStatus } from '../utils/ui-status.js';
import { renderMarkdownToHtml } from './markdown-notes.js';

const TECHNICAL_BLOG_DIRECTORY_HANDLE_KEY = 'technicalBlogDirectoryHandle';

function ensureMarkdownFileName(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed) return '';
    const withoutExtension = trimmed.replace(/\.md$/i, '').trim();
    if (!withoutExtension) return '';
    const safeName = withoutExtension.replace(/[\\/]/g, '-');
    return `${safeName}.md`;
}

function createDraftFileName() {
    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
        .map((part) => String(part).padStart(2, '0'))
        .join('');
    const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
        .map((part) => String(part).padStart(2, '0'))
        .join('');
    return `article-${date}-${time}.md`;
}

function updateTechnicalBlogFolderButton() {
    if (!dom.technicalBlogConnectFolderBtn) return;
    if (typeof window.showDirectoryPicker !== 'function') {
        dom.technicalBlogConnectFolderBtn.disabled = true;
        dom.technicalBlogConnectFolderBtn.textContent = 'フォルダ保存不可';
        dom.technicalBlogConnectFolderBtn.title = 'このブラウザはフォルダ保存に対応していません';
        return;
    }

    dom.technicalBlogConnectFolderBtn.disabled = false;
    if (state.technicalBlog.useFolderStorage && state.technicalBlog.directoryHandle) {
        dom.technicalBlogConnectFolderBtn.textContent = `接続中: ${state.technicalBlog.directoryHandle.name}`;
        dom.technicalBlogConnectFolderBtn.title = `${state.technicalBlog.directoryHandle.name} 配下のMarkdownを編集します`;
        dom.technicalBlogConnectFolderBtn.classList.replace('btn-primary', 'btn-secondary');
        dom.technicalBlogConnectFolderBtn.style.backgroundColor = '#10b981';
        dom.technicalBlogConnectFolderBtn.style.color = '#fff';
        return;
    }
    if (state.technicalBlog.directoryHandle) {
        dom.technicalBlogConnectFolderBtn.textContent = '前回のフォルダを再接続';
        dom.technicalBlogConnectFolderBtn.title = 'ブラウザの権限が切れているため、前回の技術ブログフォルダを再接続してください';
        dom.technicalBlogConnectFolderBtn.classList.replace('btn-secondary', 'btn-primary');
        dom.technicalBlogConnectFolderBtn.style.backgroundColor = '';
        dom.technicalBlogConnectFolderBtn.style.color = '';
        return;
    }

    dom.technicalBlogConnectFolderBtn.textContent = '技術ブログフォルダ接続';
    dom.technicalBlogConnectFolderBtn.title = 'knowledge-base/technical-blog フォルダを選択してください';
    dom.technicalBlogConnectFolderBtn.classList.replace('btn-secondary', 'btn-primary');
    dom.technicalBlogConnectFolderBtn.style.backgroundColor = '';
    dom.technicalBlogConnectFolderBtn.style.color = '';
}

function updateTechnicalBlogControls() {
    const connected = state.technicalBlog.useFolderStorage && Boolean(state.technicalBlog.directoryHandle);
    if (dom.newTechnicalBlogBtn) dom.newTechnicalBlogBtn.disabled = !connected;
    if (dom.technicalBlogFileName) dom.technicalBlogFileName.disabled = !connected;
    if (dom.technicalBlogEditor) dom.technicalBlogEditor.disabled = !connected;
    if (dom.saveTechnicalBlogBtn) dom.saveTechnicalBlogBtn.disabled = !connected;
    if (dom.deleteTechnicalBlogBtn) {
        dom.deleteTechnicalBlogBtn.disabled = !connected || !state.technicalBlog.currentFileName;
    }
}

function renderTechnicalBlogPreview() {
    if (!dom.technicalBlogPreview || !dom.technicalBlogEditor) return;
    dom.technicalBlogPreview.innerHTML = renderMarkdownToHtml(dom.technicalBlogEditor.value);
}

function applyTechnicalBlogMode(mode) {
    const nextMode = ['edit', 'preview', 'split'].includes(mode) ? mode : 'edit';
    state.technicalBlog.mode = nextMode;
    dom.technicalBlogWorkspace.classList.remove('mode-preview', 'mode-split');
    if (nextMode === 'preview') dom.technicalBlogWorkspace.classList.add('mode-preview');
    if (nextMode === 'split') dom.technicalBlogWorkspace.classList.add('mode-split');
    dom.technicalBlogModeBtns.forEach((button) => {
        button.classList.toggle('active', button.dataset.blogMode === nextMode);
    });
    if (nextMode !== 'edit') renderTechnicalBlogPreview();
}

function clearTechnicalBlogEditor() {
    state.technicalBlog.currentFileName = null;
    dom.technicalBlogFileName.value = '';
    dom.technicalBlogEditor.value = '';
    renderTechnicalBlogPreview();
    updateTechnicalBlogControls();
}

function selectTechnicalBlogArticle(fileName) {
    const article = state.technicalBlog.articles.find((item) => item.fileName === fileName);
    if (!article) return;
    state.technicalBlog.currentFileName = article.fileName;
    dom.technicalBlogFileName.value = article.fileName;
    dom.technicalBlogEditor.value = article.content;
    renderTechnicalBlogList();
    renderTechnicalBlogPreview();
    updateTechnicalBlogControls();
}

function renderTechnicalBlogList() {
    if (!dom.technicalBlogList) return;
    dom.technicalBlogList.innerHTML = '';
    if (state.technicalBlog.articles.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'markdown-empty-list';
        empty.textContent = state.technicalBlog.useFolderStorage ? '記事がありません' : 'フォルダを接続してください';
        dom.technicalBlogList.appendChild(empty);
        return;
    }

    state.technicalBlog.articles.forEach((article) => {
        const item = document.createElement('li');
        item.className = `note-list-item ${article.fileName === state.technicalBlog.currentFileName ? 'selected' : ''}`;

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'technical-blog-list-button';
        button.dataset.blogFileName = article.fileName;

        const title = document.createElement('span');
        title.className = 'note-list-item-title';
        title.textContent = article.fileName;
        const date = document.createElement('span');
        date.className = 'note-list-item-date';
        const updated = new Date(article.updatedAt);
        date.textContent = `${updated.getMonth() + 1}/${updated.getDate()} ${updated.getHours()}:${String(updated.getMinutes()).padStart(2, '0')}`;

        button.appendChild(title);
        button.appendChild(date);
        item.appendChild(button);
        dom.technicalBlogList.appendChild(item);
    });
}

async function readTechnicalBlogArticles() {
    if (!state.technicalBlog.directoryHandle) return null;
    const articles = [];
    try {
        for await (const [name, handle] of state.technicalBlog.directoryHandle.entries()) {
            if (handle.kind !== 'file' || !/\.md$/i.test(name)) continue;
            const file = await handle.getFile();
            articles.push({
                fileName: name,
                content: await file.text(),
                updatedAt: file.lastModified || Date.now()
            });
        }
        return articles.sort((a, b) => b.updatedAt - a.updatedAt || a.fileName.localeCompare(b.fileName, 'ja'));
    } catch (error) {
        console.error('技術ブログ記事の読み込みに失敗しました', error);
        return null;
    }
}

async function loadTechnicalBlogArticles(preferredFileName = null, showStatus = false) {
    const articles = await readTechnicalBlogArticles();
    if (articles === null) {
        state.technicalBlog.useFolderStorage = false;
        updateTechnicalBlogFolderButton();
        updateTechnicalBlogControls();
        renderTechnicalBlogList();
        showInlineStatus(dom.technicalBlogStatus, '技術ブログを読み込めませんでした', true);
        return false;
    }

    state.technicalBlog.articles = articles;
    const selectedName = preferredFileName || state.technicalBlog.currentFileName;
    const selected = articles.find((item) => item.fileName === selectedName) || articles[0] || null;
    if (selected) {
        state.technicalBlog.currentFileName = selected.fileName;
        dom.technicalBlogFileName.value = selected.fileName;
        dom.technicalBlogEditor.value = selected.content;
    } else {
        clearTechnicalBlogEditor();
    }
    renderTechnicalBlogList();
    renderTechnicalBlogPreview();
    updateTechnicalBlogFolderButton();
    updateTechnicalBlogControls();
    if (showStatus) showInlineStatus(dom.technicalBlogStatus, `${articles.length}件の記事を読み込みました`);
    return true;
}

async function canRestoreTechnicalBlogConnection(handle) {
    try {
        if (!handle || typeof handle.queryPermission !== 'function') return false;
        return (await handle.queryPermission({ mode: 'readwrite' })) === 'granted';
    } catch (error) {
        console.error('技術ブログフォルダ権限の確認に失敗しました', error);
        return false;
    }
}

async function connectTechnicalBlogFolder() {
    if (typeof window.showDirectoryPicker !== 'function') {
        showInlineStatus(dom.technicalBlogStatus, 'このブラウザはフォルダ保存に対応していません', true);
        return false;
    }

    try {
        const options = { mode: 'readwrite', id: 'technical-blog-folder' };
        if (state.technicalBlog.directoryHandle) options.startIn = state.technicalBlog.directoryHandle;
        const handle = await window.showDirectoryPicker(options);
        if (handle.name !== 'technical-blog') {
            showInlineStatus(dom.technicalBlogStatus, 'knowledge-base/technical-blog フォルダを選択してください', true);
            return false;
        }
        if (!(await verifyPermission(handle, true))) return false;
        state.technicalBlog.directoryHandle = handle;
        state.technicalBlog.useFolderStorage = true;
        await saveHandle(handle, TECHNICAL_BLOG_DIRECTORY_HANDLE_KEY);
        updateTechnicalBlogFolderButton();
        updateTechnicalBlogControls();
        return true;
    } catch (error) {
        if (error?.name !== 'AbortError') console.error('技術ブログフォルダ接続に失敗しました', error);
        updateTechnicalBlogFolderButton();
        return false;
    }
}

function createNewTechnicalBlogDraft() {
    state.technicalBlog.currentFileName = null;
    dom.technicalBlogFileName.value = createDraftFileName();
    dom.technicalBlogEditor.value = '';
    renderTechnicalBlogList();
    renderTechnicalBlogPreview();
    updateTechnicalBlogControls();
    dom.technicalBlogFileName.focus();
    dom.technicalBlogFileName.select();
}

async function saveTechnicalBlogArticle() {
    if (!state.technicalBlog.useFolderStorage || !state.technicalBlog.directoryHandle) {
        showInlineStatus(dom.technicalBlogStatus, 'knowledge-base/technical-blog フォルダを接続してください', true);
        return;
    }

    const targetFileName = ensureMarkdownFileName(dom.technicalBlogFileName.value);
    if (!targetFileName) {
        showInlineStatus(dom.technicalBlogStatus, 'ファイル名を入力してください', true);
        return;
    }
    const currentFileName = state.technicalBlog.currentFileName;
    const targetNameForCompare = targetFileName.toLocaleLowerCase();
    const duplicate = state.technicalBlog.articles.some(
        (article) => article.fileName.toLocaleLowerCase() === targetNameForCompare && article.fileName !== currentFileName
    );
    if (duplicate) {
        showInlineStatus(dom.technicalBlogStatus, '同じファイル名の記事が存在します', true);
        return;
    }

    try {
        const fileHandle = await state.technicalBlog.directoryHandle.getFileHandle(targetFileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(dom.technicalBlogEditor.value);
        await writable.close();
        if (currentFileName && currentFileName !== targetFileName) {
            await state.technicalBlog.directoryHandle.removeEntry(currentFileName);
        }
        state.technicalBlog.currentFileName = targetFileName;
        dom.technicalBlogFileName.value = targetFileName;
        await loadTechnicalBlogArticles(targetFileName, false);
        showInlineStatus(dom.technicalBlogStatus, `${targetFileName} を保存しました`);
    } catch (error) {
        console.error('技術ブログ記事の保存に失敗しました', error);
        showInlineStatus(dom.technicalBlogStatus, '記事の保存に失敗しました', true);
    }
}

async function deleteTechnicalBlogArticle() {
    const fileName = state.technicalBlog.currentFileName;
    if (!fileName || !state.technicalBlog.directoryHandle) return;
    if (!window.confirm(`${fileName} を削除します。よろしいですか？`)) return;
    try {
        await state.technicalBlog.directoryHandle.removeEntry(fileName);
        state.technicalBlog.currentFileName = null;
        await loadTechnicalBlogArticles(null, false);
        showInlineStatus(dom.technicalBlogStatus, `${fileName} を削除しました`);
    } catch (error) {
        console.error('技術ブログ記事の削除に失敗しました', error);
        showInlineStatus(dom.technicalBlogStatus, '記事の削除に失敗しました', true);
    }
}

export async function initializeTechnicalBlog() {
    state.technicalBlog.articles = [];
    state.technicalBlog.currentFileName = null;
    state.technicalBlog.useFolderStorage = false;
    applyTechnicalBlogMode('edit');

    const projectDirectoryHandle = await getProjectDirectoryHandle(['knowledge-base', 'technical-blog']);
    if (projectDirectoryHandle) {
        state.technicalBlog.directoryHandle = projectDirectoryHandle;
        state.technicalBlog.useFolderStorage = true;
        await loadTechnicalBlogArticles(null, false);
    } else {
        const savedHandle = await loadHandle(TECHNICAL_BLOG_DIRECTORY_HANDLE_KEY);
        if (savedHandle) {
            state.technicalBlog.directoryHandle = savedHandle;
            if (await canRestoreTechnicalBlogConnection(savedHandle)) {
                state.technicalBlog.useFolderStorage = true;
                await loadTechnicalBlogArticles(null, false);
            }
        }
    }

    updateTechnicalBlogFolderButton();
    updateTechnicalBlogControls();
    renderTechnicalBlogList();
    if (!state.technicalBlog.useFolderStorage) {
        showInlineStatus(dom.technicalBlogStatus, '左上の「PJ一括接続」からPJルートを接続してください', true);
    }
}

export function registerTechnicalBlogListeners() {
    dom.technicalBlogConnectFolderBtn.addEventListener('click', async () => {
        if (!(await connectTechnicalBlogFolder())) return;
        await loadTechnicalBlogArticles(null, true);
    });
    dom.newTechnicalBlogBtn.addEventListener('click', createNewTechnicalBlogDraft);
    dom.saveTechnicalBlogBtn.addEventListener('click', saveTechnicalBlogArticle);
    dom.deleteTechnicalBlogBtn.addEventListener('click', deleteTechnicalBlogArticle);
    dom.technicalBlogEditor.addEventListener('input', () => {
        if (state.technicalBlog.mode !== 'edit') renderTechnicalBlogPreview();
    });
    dom.technicalBlogList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-blog-file-name]');
        if (!button) return;
        selectTechnicalBlogArticle(button.dataset.blogFileName);
    });
    dom.technicalBlogModeBtns.forEach((button) => {
        button.addEventListener('click', () => applyTechnicalBlogMode(button.dataset.blogMode));
    });
}
