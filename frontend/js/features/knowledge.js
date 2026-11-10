import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { KNOWLEDGE_ITEMS_KEY } from '../config/storage-keys.js';
import { showInlineStatus } from '../utils/ui-status.js';

export function loadKnowledgeItems() {
    try {
        const raw = localStorage.getItem(KNOWLEDGE_ITEMS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(item => item && item.id && item.title && item.content);
    } catch (error) {
        console.error('ナレッジの読み込みに失敗しました', error);
        return [];
    }
}

export function saveKnowledgeItems() {
    localStorage.setItem(KNOWLEDGE_ITEMS_KEY, JSON.stringify(state.knowledgeItems));
}

export function renderKnowledgeList() {
    dom.knowledgeList.innerHTML = '';
    if (state.knowledgeItems.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'chat-empty';
        empty.textContent = 'ナレッジはまだありません。';
        dom.knowledgeList.appendChild(empty);
        return;
    }

    state.knowledgeItems.forEach(item => {
        const card = document.createElement('div');
        card.className = 'knowledge-item';
        card.setAttribute('data-id', item.id);

        const top = document.createElement('div');
        top.className = 'knowledge-item-top';

        const title = document.createElement('strong');
        title.textContent = item.title;

        const meta = document.createElement('span');
        const created = new Date(item.createdAt).toLocaleString();
        meta.textContent = `${item.source} / ${created}`;

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn-secondary btn-small';
        del.textContent = '削除';
        del.setAttribute('data-action', 'delete-knowledge');

        top.appendChild(title);
        top.appendChild(meta);
        top.appendChild(del);

        const body = document.createElement('div');
        body.className = 'knowledge-item-body';
        body.textContent = item.content;

        card.appendChild(top);
        card.appendChild(body);
        dom.knowledgeList.appendChild(card);
    });
}

export function addKnowledgeItem(title, content, source) {
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    if (!trimmedTitle || !trimmedContent) return false;
    state.knowledgeItems.unshift({
        id: `k_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        title: trimmedTitle,
        content: trimmedContent,
        source,
        createdAt: Date.now()
    });
    if (state.knowledgeItems.length > 200) {
        state.knowledgeItems = state.knowledgeItems.slice(0, 200);
    }
    saveKnowledgeItems();
    renderKnowledgeList();
    return true;
}

export function initializeKnowledge() {
    state.knowledgeItems = loadKnowledgeItems();
    renderKnowledgeList();
}

export function registerKnowledgeListeners() {
    dom.importKnowledgeBtn.addEventListener('click', async () => {
        const files = Array.from(dom.knowledgeFileInput.files || []);
        if (files.length === 0) {
            showInlineStatus(dom.knowledgeStatus, '取り込むファイルを選択してください', true);
            return;
        }

        let importedCount = 0;
        for (const file of files) {
            try {
                const text = (await file.text()).trim();
                if (!text) continue;
                const title = file.name.replace(/\.[^/.]+$/, '') || file.name;
                const ok = addKnowledgeItem(title, text, 'file');
                if (ok) importedCount += 1;
            } catch (error) {
                console.error('ナレッジ取り込み失敗', error);
            }
        }
        dom.knowledgeFileInput.value = '';
        showInlineStatus(
            dom.knowledgeStatus,
            importedCount > 0 ? `${importedCount}件取り込みました` : '取り込める本文がありませんでした',
            importedCount === 0
        );
    });

    dom.addKnowledgeBtn.addEventListener('click', () => {
        const title = dom.knowledgeTitleInput.value.trim() || `手動ナレッジ ${new Date().toLocaleString()}`;
        const body = dom.knowledgeBodyInput.value.trim();
        if (!body) {
            showInlineStatus(dom.knowledgeStatus, '本文を入力してください', true);
            return;
        }
        const ok = addKnowledgeItem(title, body, 'manual');
        if (!ok) {
            showInlineStatus(dom.knowledgeStatus, '追加に失敗しました', true);
            return;
        }
        dom.knowledgeTitleInput.value = '';
        dom.knowledgeBodyInput.value = '';
        showInlineStatus(dom.knowledgeStatus, 'ナレッジを追加しました');
    });

    dom.clearKnowledgeBtn.addEventListener('click', () => {
        const confirmed = window.confirm('ナレッジを全件削除します。よろしいですか？');
        if (!confirmed) return;
        state.knowledgeItems = [];
        saveKnowledgeItems();
        renderKnowledgeList();
        showInlineStatus(dom.knowledgeStatus, 'ナレッジを全削除しました');
    });

    dom.knowledgeList.addEventListener('click', (e) => {
        const target = e.target;
        if (!(target instanceof HTMLElement)) return;
        if (target.getAttribute('data-action') !== 'delete-knowledge') return;
        const item = target.closest('.knowledge-item');
        const id = item?.getAttribute('data-id');
        if (!id) return;
        state.knowledgeItems = state.knowledgeItems.filter(entry => entry.id !== id);
        saveKnowledgeItems();
        renderKnowledgeList();
        showInlineStatus(dom.knowledgeStatus, 'ナレッジを削除しました');
    });
}
