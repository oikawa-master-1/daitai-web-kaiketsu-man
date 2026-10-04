import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { GENERATED_MARKDOWN_NOTES_IMPORTED_KEY, MARKDOWN_NOTES_KEY } from '../config/storage-keys.js';
import { GENERATED_MARKDOWN_NOTE_GROUP, GENERATED_MARKDOWN_NOTES } from '../config/generated-markdown-notes.js';
import { escapeHtml } from '../utils/escape-html.js';

const DEFAULT_MARKDOWN_GROUP_ID = 'default';
const DEFAULT_MARKDOWN_GROUP_COLOR = '#64748b';
const NEW_MARKDOWN_GROUP_COLORS = ['#6366f1', '#22c55e', '#f97316', '#ec4899', '#06b6d4'];
const MARKDOWN_GROUP_STANDARD_COLORS = [
    { hex: '#64748b', label: 'スレート' },
    { hex: '#475569', label: 'グレー' },
    { hex: '#ef4444', label: '赤' },
    { hex: '#f97316', label: 'オレンジ' },
    { hex: '#eab308', label: '黄' },
    { hex: '#22c55e', label: '緑' },
    { hex: '#14b8a6', label: 'ティール' },
    { hex: '#06b6d4', label: 'シアン' },
    { hex: '#3b82f6', label: '青' },
    { hex: '#6366f1', label: 'インディゴ' },
    { hex: '#a855f7', label: '紫' },
    { hex: '#ec4899', label: 'ピンク' },
    { hex: '#78716c', label: 'ストーン' }
];

let markdownGroupPopoverTargetId = null;

function ensureMarkdownGroups() {
    if (!Array.isArray(state.markdownNotes.groups) || state.markdownNotes.groups.length === 0) {
        state.markdownNotes.groups = [{ id: DEFAULT_MARKDOWN_GROUP_ID, name: '未分類', color: DEFAULT_MARKDOWN_GROUP_COLOR }];
    }
    if (!state.markdownNotes.groups.some((group) => group.id === DEFAULT_MARKDOWN_GROUP_ID)) {
        state.markdownNotes.groups.unshift({ id: DEFAULT_MARKDOWN_GROUP_ID, name: '未分類', color: DEFAULT_MARKDOWN_GROUP_COLOR });
    }
    state.markdownNotes.groups.forEach((group) => {
        if (!group.color || typeof group.color !== 'string') {
            group.color = DEFAULT_MARKDOWN_GROUP_COLOR;
        }
    });
}

function normalizeMarkdownNoteGroup(note) {
    if (!note.groupId || typeof note.groupId !== 'string') {
        note.groupId = DEFAULT_MARKDOWN_GROUP_ID;
    }
}

function ensureMarkdownOrderInGroupForAllNotes() {
    const byGroup = new Map();
    state.markdownNotes.notes.forEach((note) => {
        const groupId = note.groupId || DEFAULT_MARKDOWN_GROUP_ID;
        if (!byGroup.has(groupId)) byGroup.set(groupId, []);
        byGroup.get(groupId).push(note);
    });
    byGroup.forEach((notes) => {
        const hasAll = notes.length > 0 && notes.every((note) => typeof note.orderInGroup === 'number');
        if (!hasAll) {
            notes.sort((a, b) => b.updatedAt - a.updatedAt);
            notes.forEach((note, index) => {
                note.orderInGroup = index;
            });
        } else {
            notes.sort((a, b) => a.orderInGroup - b.orderInGroup);
        }
    });
}

function nextMarkdownOrderInGroup(groupId, excludeNoteId = null) {
    const siblings = state.markdownNotes.notes.filter(
        (note) => (note.groupId || DEFAULT_MARKDOWN_GROUP_ID) === groupId && note.id !== excludeNoteId
    );
    if (siblings.length === 0) return 0;
    const max = Math.max(...siblings.map((note) => (typeof note.orderInGroup === 'number' ? note.orderInGroup : 0)));
    return max + 1;
}

function showMarkdownStatus(text) {
    dom.markdownStatus.textContent = text;
    dom.markdownStatus.classList.add('show');
    setTimeout(() => {
        dom.markdownStatus.classList.remove('show');
    }, 2000);
}

function normalizeMarkdownGroupNameForCompare(name) {
    return String(name || '').trim().toLowerCase();
}

function hasDuplicateMarkdownGroupName(name, excludeGroupId = null) {
    const normalized = normalizeMarkdownGroupNameForCompare(name);
    if (!normalized) return false;
    return state.markdownNotes.groups.some((group) =>
        group.id !== excludeGroupId && normalizeMarkdownGroupNameForCompare(group.name) === normalized
    );
}

function getMarkdownGroupColor(group) {
    if (!group || typeof group.color !== 'string') return DEFAULT_MARKDOWN_GROUP_COLOR;
    const color = group.color.trim();
    return /^#[0-9a-fA-F]{6}$/.test(color) ? color : DEFAULT_MARKDOWN_GROUP_COLOR;
}

function ensureMarkdownTitle(title) {
    const trimmed = title.trim() || 'untitled.md';
    return /\.md$/i.test(trimmed) ? trimmed : `${trimmed}.md`;
}

function loadMarkdownNotes() {
    try {
        const raw = localStorage.getItem(MARKDOWN_NOTES_KEY);
        if (!raw) return { notes: [], groups: [{ id: DEFAULT_MARKDOWN_GROUP_ID, name: '未分類', color: DEFAULT_MARKDOWN_GROUP_COLOR }] };
        const parsed = JSON.parse(raw);
        const rawNotes = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.notes) ? parsed.notes : [];
        const groups = Array.isArray(parsed?.groups) && parsed.groups.length
            ? parsed.groups.map((group) => ({
                id: String(group.id || `g_${Date.now()}`),
                name: String(group.name || '未分類'),
                color: typeof group.color === 'string' ? group.color : DEFAULT_MARKDOWN_GROUP_COLOR
            }))
            : [{ id: DEFAULT_MARKDOWN_GROUP_ID, name: '未分類', color: DEFAULT_MARKDOWN_GROUP_COLOR }];
        const notes = rawNotes
            .filter((item) => item && item.id && typeof item.title === 'string')
            .map((item) => ({
                id: String(item.id),
                title: ensureMarkdownTitle(item.title),
                content: typeof item.content === 'string' ? item.content : '',
                groupId: typeof item.groupId === 'string' ? item.groupId : DEFAULT_MARKDOWN_GROUP_ID,
                generatedRevision: typeof item.generatedRevision === 'number' ? item.generatedRevision : undefined,
                updatedAt: item.updatedAt || Date.now(),
                orderInGroup: typeof item.orderInGroup === 'number' ? item.orderInGroup : undefined
            }));
        return { notes, groups };
    } catch (error) {
        console.error('備忘録の読み込みに失敗しました', error);
        return { notes: [], groups: [{ id: DEFAULT_MARKDOWN_GROUP_ID, name: '未分類', color: DEFAULT_MARKDOWN_GROUP_COLOR }] };
    }
}

function saveMarkdownNotes() {
    ensureMarkdownGroups();
    localStorage.setItem(MARKDOWN_NOTES_KEY, JSON.stringify({
        v: 2,
        groups: state.markdownNotes.groups,
        notes: state.markdownNotes.notes
    }));
}

function mergeGeneratedMarkdownNotes(loaded) {
    const groups = Array.isArray(loaded.groups) ? [...loaded.groups] : [];
    const notes = Array.isArray(loaded.notes) ? [...loaded.notes] : [];
    const existingGeneratedGroup = groups.find((group) =>
        group.id === GENERATED_MARKDOWN_NOTE_GROUP.id ||
        normalizeMarkdownGroupNameForCompare(group.name) === normalizeMarkdownGroupNameForCompare(GENERATED_MARKDOWN_NOTE_GROUP.name)
    );
    const generatedGroupId = existingGeneratedGroup?.id || GENERATED_MARKDOWN_NOTE_GROUP.id;

    if (!existingGeneratedGroup) {
        groups.push({ ...GENERATED_MARKDOWN_NOTE_GROUP });
    } else if (!existingGeneratedGroup.color) {
        existingGeneratedGroup.color = GENERATED_MARKDOWN_NOTE_GROUP.color;
    }

    GENERATED_MARKDOWN_NOTES.forEach((note) => {
        if (!note.groupId || groups.some((group) => group.id === note.groupId)) return;
        groups.push({
            id: note.groupId,
            name: note.groupName || note.groupId,
            color: note.groupColor || DEFAULT_MARKDOWN_GROUP_COLOR
        });
    });

    const normalizedGeneratedNotes = GENERATED_MARKDOWN_NOTES.map((note) => ({
        ...note,
        groupId: note.groupId === GENERATED_MARKDOWN_NOTE_GROUP.id ? generatedGroupId : note.groupId
    }));
    let generatedNotesUpdated = false;
    const updatedNotes = notes.map((existingNote) => {
        const generatedNote = normalizedGeneratedNotes.find((note) => note.id === existingNote.id);
        const generatedRevision = Number(generatedNote?.generatedRevision || 0);
        const existingRevision = Number(existingNote.generatedRevision || 0);
        if (!generatedNote || generatedRevision <= existingRevision) return existingNote;
        generatedNotesUpdated = true;
        return { ...existingNote, ...generatedNote, updatedAt: Date.now() };
    });
    const existingIds = new Set(updatedNotes.map((note) => note.id));
    const notesToAdd = normalizedGeneratedNotes
        .filter((note) => !existingIds.has(note.id))
        .map((note) => ({ ...note }));

    if (notesToAdd.length === 0 && !generatedNotesUpdated) {
        localStorage.setItem(GENERATED_MARKDOWN_NOTES_IMPORTED_KEY, '1');
        return loaded;
    }

    localStorage.setItem(GENERATED_MARKDOWN_NOTES_IMPORTED_KEY, '1');
    return { ...loaded, groups, notes: [...notesToAdd, ...updatedNotes] };
}

function initMarkdownGroupStandardColorSwatches() {
    if (!dom.markdownGroupStandardColors) return;
    dom.markdownGroupStandardColors.innerHTML = '';
    MARKDOWN_GROUP_STANDARD_COLORS.forEach(({ hex, label }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'note-group-color-swatch';
        button.dataset.color = hex;
        button.title = label;
        button.setAttribute('aria-label', label);
        button.style.backgroundColor = hex;
        dom.markdownGroupStandardColors.appendChild(button);
    });
}

function renderInlineMarkdown(text) {
    let html = escapeHtml(text);
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return html;
}

export function renderMarkdownToHtml(markdown) {
    const lines = markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    let html = '';
    let inCode = false;
    let codeLines = [];
    let listType = '';

    const closeList = () => {
        if (listType) {
            html += `</${listType}>`;
            listType = '';
        }
    };

    for (const line of lines) {
        if (/^```/.test(line.trim())) {
            if (inCode) {
                html += `<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`;
                codeLines = [];
                inCode = false;
            } else {
                closeList();
                inCode = true;
            }
            continue;
        }

        if (inCode) {
            codeLines.push(line);
            continue;
        }

        if (!line.trim()) {
            closeList();
            continue;
        }

        const heading = line.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
            closeList();
            const level = heading[1].length;
            html += `<h${level}>${renderInlineMarkdown(heading[2])}</h${level}>`;
            continue;
        }

        const quote = line.match(/^>\s?(.+)$/);
        if (quote) {
            closeList();
            html += `<blockquote>${renderInlineMarkdown(quote[1])}</blockquote>`;
            continue;
        }

        const checkbox = line.match(/^[-*]\s+\[( |x|X)\]\s+(.+)$/);
        if (checkbox) {
            if (listType !== 'ul') {
                closeList();
                html += '<ul>';
                listType = 'ul';
            }
            const checked = checkbox[1].toLowerCase() === 'x' ? ' checked' : '';
            html += `<li class="md-task"><input type="checkbox" disabled${checked}>${renderInlineMarkdown(checkbox[2])}</li>`;
            continue;
        }

        const unordered = line.match(/^[-*]\s+(.+)$/);
        if (unordered) {
            if (listType !== 'ul') {
                closeList();
                html += '<ul>';
                listType = 'ul';
            }
            html += `<li>${renderInlineMarkdown(unordered[1])}</li>`;
            continue;
        }

        const ordered = line.match(/^\d+[.)]\s+(.+)$/);
        if (ordered) {
            if (listType !== 'ol') {
                closeList();
                html += '<ol>';
                listType = 'ol';
            }
            html += `<li>${renderInlineMarkdown(ordered[1])}</li>`;
            continue;
        }

        closeList();
        html += `<p>${renderInlineMarkdown(line)}</p>`;
    }

    closeList();
    if (inCode) {
        html += `<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`;
    }
    return html || '<p class="markdown-empty">プレビューする内容がありません。</p>';
}

function renderMarkdownPreview() {
    dom.markdownPreview.innerHTML = renderMarkdownToHtml(dom.markdownEditor.value);
}

function populateMarkdownGroupSelect() {
    ensureMarkdownGroups();
    dom.markdownGroupSelect.innerHTML = '';
    state.markdownNotes.groups.forEach((group) => {
        const option = document.createElement('option');
        option.value = group.id;
        option.textContent = group.name;
        dom.markdownGroupSelect.appendChild(option);
    });
    const note = state.markdownNotes.notes.find((item) => item.id === state.markdownNotes.currentNoteId);
    if (note) {
        normalizeMarkdownNoteGroup(note);
        dom.markdownGroupSelect.value = note.groupId;
    }
}

function renderMarkdownList() {
    closeMarkdownGroupPopover();
    dom.markdownNoteList.innerHTML = '';
    if (state.markdownNotes.notes.length === 0) {
        dom.markdownNoteList.innerHTML = '<li class="markdown-empty-list">備忘録がありません</li>';
        return;
    }

    ensureMarkdownGroups();
    state.markdownNotes.notes.forEach(normalizeMarkdownNoteGroup);
    ensureMarkdownOrderInGroupForAllNotes();
    const seen = new Set(state.markdownNotes.groups.map((group) => group.id));
    state.markdownNotes.notes.forEach((note) => {
        if (!seen.has(note.groupId)) {
            state.markdownNotes.groups.push({ id: note.groupId, name: note.groupId, color: DEFAULT_MARKDOWN_GROUP_COLOR });
            seen.add(note.groupId);
        }
    });

    state.markdownNotes.groups.forEach((group) => {
        const notesInGroup = state.markdownNotes.notes
            .filter((note) => note.groupId === group.id)
            .sort((a, b) => a.orderInGroup - b.orderInGroup);

        const headerLi = document.createElement('li');
        headerLi.className = 'note-group-header markdown-group-header';
        const leader = document.createElement('span');
        leader.className = 'note-group-header-leader';
        leader.style.backgroundColor = getMarkdownGroupColor(group);
        leader.title = 'グループ色';
        leader.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.className = 'note-group-header-label';
        label.textContent = `${group.name}（${notesInGroup.length}）`;
        const optBtn = document.createElement('button');
        optBtn.type = 'button';
        optBtn.className = 'note-group-options-btn btn-icon';
        optBtn.dataset.markdownGroupId = group.id;
        optBtn.setAttribute('aria-label', 'グループのオプション');
        optBtn.textContent = '⋯';
        headerLi.appendChild(leader);
        headerLi.appendChild(label);
        headerLi.appendChild(optBtn);
        dom.markdownNoteList.appendChild(headerLi);

        notesInGroup.forEach((note, indexInGroup) => {
            const li = document.createElement('li');
            li.className = `note-list-item ${note.id === state.markdownNotes.currentNoteId ? 'selected' : ''}`;
            li.setAttribute('data-md-note-id', note.id);

            const main = document.createElement('div');
            main.className = 'note-list-item-main';
            const title = document.createElement('div');
            title.className = 'note-list-item-title';
            title.textContent = note.title;
            const date = document.createElement('div');
            date.className = 'note-list-item-date';
            const d = new Date(note.updatedAt);
            date.textContent = `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
            main.appendChild(title);
            main.appendChild(date);
            li.appendChild(main);

            const orderWrap = document.createElement('div');
            orderWrap.className = 'note-list-item-order';
            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.className = 'note-order-btn';
            upBtn.textContent = '🔼';
            upBtn.title = '上へ';
            upBtn.dataset.mdNoteId = note.id;
            upBtn.dataset.dir = '-1';
            upBtn.disabled = indexInGroup === 0;
            const downBtn = document.createElement('button');
            downBtn.type = 'button';
            downBtn.className = 'note-order-btn';
            downBtn.textContent = '🔽';
            downBtn.title = '下へ';
            downBtn.dataset.mdNoteId = note.id;
            downBtn.dataset.dir = '1';
            downBtn.disabled = indexInGroup >= notesInGroup.length - 1;
            orderWrap.appendChild(upBtn);
            orderWrap.appendChild(downBtn);
            li.appendChild(orderWrap);
            dom.markdownNoteList.appendChild(li);
        });
    });
}

function moveMarkdownNoteInGroup(noteId, direction) {
    ensureMarkdownOrderInGroupForAllNotes();
    const note = state.markdownNotes.notes.find((item) => item.id === noteId);
    if (!note) return;
    const groupId = note.groupId || DEFAULT_MARKDOWN_GROUP_ID;
    const siblings = state.markdownNotes.notes
        .filter((item) => (item.groupId || DEFAULT_MARKDOWN_GROUP_ID) === groupId)
        .sort((a, b) => a.orderInGroup - b.orderInGroup);
    const index = siblings.findIndex((item) => item.id === noteId);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= siblings.length) return;
    const a = siblings[index];
    const b = siblings[nextIndex];
    const tmp = a.orderInGroup;
    a.orderInGroup = b.orderInGroup;
    b.orderInGroup = tmp;
    saveMarkdownNotes();
    renderMarkdownList();
    showMarkdownStatus('順番を変更しました');
}

function positionMarkdownGroupPopover(anchorEl) {
    if (!dom.markdownGroupPopover || !anchorEl) return;
    const pad = 8;
    const rect = anchorEl.getBoundingClientRect();
    const popW = dom.markdownGroupPopover.offsetWidth || 280;
    const popH = dom.markdownGroupPopover.offsetHeight || 240;
    let left = rect.right + pad;
    let top = rect.top;
    if (left + popW > window.innerWidth - pad) {
        left = Math.max(pad, rect.left - popW - pad);
    }
    if (left + popW > window.innerWidth - pad) {
        left = pad;
    }
    if (top + popH > window.innerHeight - pad) {
        top = Math.max(pad, window.innerHeight - popH - pad);
    }
    if (top < pad) top = pad;
    dom.markdownGroupPopover.style.left = `${left}px`;
    dom.markdownGroupPopover.style.top = `${top}px`;
}

function closeMarkdownGroupPopover() {
    if (!dom.markdownGroupPopover) return;
    markdownGroupPopoverTargetId = null;
    dom.markdownGroupPopover.hidden = true;
}

function openMarkdownGroupPopover(groupId, anchorEl) {
    if (!dom.markdownGroupPopover || !dom.markdownGroupColorInput || !dom.markdownGroupNameInput) return;
    ensureMarkdownGroups();
    const group = state.markdownNotes.groups.find((item) => item.id === groupId);
    if (!group) return;
    markdownGroupPopoverTargetId = groupId;
    const color = getMarkdownGroupColor(group);
    dom.markdownGroupColorInput.value = color;
    if (dom.markdownGroupColorLeader) {
        dom.markdownGroupColorLeader.style.backgroundColor = color;
    }
    if (dom.markdownGroupPopoverDelete) {
        dom.markdownGroupPopoverDelete.disabled = groupId === DEFAULT_MARKDOWN_GROUP_ID;
        dom.markdownGroupPopoverDelete.title = groupId === DEFAULT_MARKDOWN_GROUP_ID ? '未分類グループは削除できません' : 'グループを削除';
    }
    dom.markdownGroupNameInput.value = group.name || '';
    dom.markdownGroupPopover.hidden = false;
    requestAnimationFrame(() => {
        positionMarkdownGroupPopover(anchorEl);
    });
    dom.markdownGroupNameInput.focus();
    dom.markdownGroupNameInput.select();
}

function applyMarkdownGroupPopoverSave() {
    if (!markdownGroupPopoverTargetId || !dom.markdownGroupColorInput || !dom.markdownGroupNameInput) return;
    const group = state.markdownNotes.groups.find((item) => item.id === markdownGroupPopoverTargetId);
    if (!group) {
        closeMarkdownGroupPopover();
        return;
    }
    const newName = (dom.markdownGroupNameInput.value || '').trim();
    if (!newName) {
        showMarkdownStatus('グループ名を入力してください');
        return;
    }
    if (hasDuplicateMarkdownGroupName(newName, group.id)) {
        showMarkdownStatus('同じ名前のグループがあります');
        return;
    }
    group.color = dom.markdownGroupColorInput.value || DEFAULT_MARKDOWN_GROUP_COLOR;
    group.name = newName;
    saveMarkdownNotes();
    populateMarkdownGroupSelect();
    renderMarkdownList();
    closeMarkdownGroupPopover();
    showMarkdownStatus('グループを更新しました');
}

function deleteMarkdownGroupFromPopover() {
    if (!markdownGroupPopoverTargetId) return;
    if (markdownGroupPopoverTargetId === DEFAULT_MARKDOWN_GROUP_ID) {
        showMarkdownStatus('未分類グループは削除できません');
        return;
    }
    const group = state.markdownNotes.groups.find((item) => item.id === markdownGroupPopoverTargetId);
    if (!group) {
        closeMarkdownGroupPopover();
        return;
    }
    const ok = window.confirm(`グループ「${group.name}」を削除しますか？\nこのグループの備忘録は未分類へ移動します。`);
    if (!ok) return;
    state.markdownNotes.notes.forEach((note) => {
        if ((note.groupId || DEFAULT_MARKDOWN_GROUP_ID) === group.id) {
            note.groupId = DEFAULT_MARKDOWN_GROUP_ID;
            note.orderInGroup = nextMarkdownOrderInGroup(DEFAULT_MARKDOWN_GROUP_ID, note.id);
        }
    });
    state.markdownNotes.groups = state.markdownNotes.groups.filter((item) => item.id !== group.id);
    if (dom.markdownGroupSelect && dom.markdownGroupSelect.value === group.id) {
        dom.markdownGroupSelect.value = DEFAULT_MARKDOWN_GROUP_ID;
    }
    saveMarkdownNotes();
    populateMarkdownGroupSelect();
    renderMarkdownList();
    closeMarkdownGroupPopover();
    showMarkdownStatus('グループを削除しました');
}

function selectMarkdownNote(id) {
    state.markdownNotes.currentNoteId = id;
    const note = state.markdownNotes.notes.find((item) => item.id === id);
    if (!note) return;
    dom.markdownNoteTitle.value = note.title;
    normalizeMarkdownNoteGroup(note);
    populateMarkdownGroupSelect();
    dom.markdownEditor.value = note.content;
    renderMarkdownPreview();
    renderMarkdownList();
}

function createMarkdownNote() {
    ensureMarkdownGroups();
    const current = state.markdownNotes.notes.find((item) => item.id === state.markdownNotes.currentNoteId);
    const groupId = dom.markdownGroupSelect?.value || current?.groupId || DEFAULT_MARKDOWN_GROUP_ID;
    const note = {
        id: `md_${Date.now()}`,
        title: `note_${new Date().toISOString().slice(0, 10)}.md`,
        content: '# 備忘録\n\n',
        groupId,
        orderInGroup: nextMarkdownOrderInGroup(groupId),
        updatedAt: Date.now()
    };
    state.markdownNotes.notes.unshift(note);
    saveMarkdownNotes();
    selectMarkdownNote(note.id);
    dom.markdownEditor.focus();
}

function saveCurrentMarkdownNote({ silent = false } = {}) {
    const note = state.markdownNotes.notes.find((item) => item.id === state.markdownNotes.currentNoteId);
    if (!note) return;
    const nextTitle = ensureMarkdownTitle(dom.markdownNoteTitle.value);
    const nextContent = dom.markdownEditor.value;
    const nextGroupId = dom.markdownGroupSelect.value || DEFAULT_MARKDOWN_GROUP_ID;
    const changed = note.title !== nextTitle || note.content !== nextContent || note.groupId !== nextGroupId;

    if (!changed) {
        if (!silent) {
            showMarkdownStatus('保存しました');
        }
        return;
    }

    note.title = nextTitle;
    note.content = nextContent;
    if (note.groupId !== nextGroupId) {
        note.orderInGroup = nextMarkdownOrderInGroup(nextGroupId, note.id);
    }
    note.groupId = nextGroupId;
    note.updatedAt = Date.now();
    saveMarkdownNotes();
    renderMarkdownPreview();
    renderMarkdownList();
    if (!silent) {
        showMarkdownStatus('保存しました');
    }
}

function deleteCurrentMarkdownNote() {
    const id = state.markdownNotes.currentNoteId;
    if (!id) return;
    const ok = window.confirm('この備忘録を削除しますか？');
    if (!ok) return;
    state.markdownNotes.notes = state.markdownNotes.notes.filter((note) => note.id !== id);
    saveMarkdownNotes();
    if (state.markdownNotes.notes.length > 0) {
        selectMarkdownNote(state.markdownNotes.notes[0].id);
    } else {
        state.markdownNotes.currentNoteId = null;
        dom.markdownNoteTitle.value = '';
        populateMarkdownGroupSelect();
        dom.markdownEditor.value = '';
        renderMarkdownPreview();
        renderMarkdownList();
    }
    showMarkdownStatus('削除しました');
}

function setMarkdownMode(mode) {
    state.markdownNotes.mode = mode;
    dom.markdownWorkspace.classList.toggle('mode-preview', mode === 'preview');
    dom.markdownWorkspace.classList.toggle('mode-split', mode === 'split');
    dom.markdownModeBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-md-mode') === mode);
    });
}

export function initializeMarkdownNotes() {
    const loaded = mergeGeneratedMarkdownNotes(loadMarkdownNotes());
    state.markdownNotes.notes = loaded.notes;
    state.markdownNotes.groups = loaded.groups;
    ensureMarkdownGroups();
    state.markdownNotes.notes.forEach(normalizeMarkdownNoteGroup);
    ensureMarkdownOrderInGroupForAllNotes();
    saveMarkdownNotes();
    if (state.markdownNotes.notes.length === 0) {
        createMarkdownNote();
    } else {
        selectMarkdownNote(state.markdownNotes.notes[0].id);
    }
    setMarkdownMode('edit');
}

export function registerMarkdownNoteListeners() {
    initMarkdownGroupStandardColorSwatches();
    dom.newMarkdownNoteBtn.addEventListener('click', createMarkdownNote);
    dom.saveMarkdownNoteBtn.addEventListener('click', saveCurrentMarkdownNote);
    dom.deleteMarkdownNoteBtn.addEventListener('click', deleteCurrentMarkdownNote);
    dom.addMarkdownGroupBtn.addEventListener('click', () => {
        const name = window.prompt('新しい備忘録グループ名');
        if (!name || !String(name).trim()) return;
        ensureMarkdownGroups();
        if (hasDuplicateMarkdownGroupName(name)) {
            showMarkdownStatus('同じ名前のグループがあります');
            return;
        }
        const color = NEW_MARKDOWN_GROUP_COLORS[state.markdownNotes.groups.length % NEW_MARKDOWN_GROUP_COLORS.length];
        const group = { id: `mdg_${Date.now()}`, name: String(name).trim(), color };
        state.markdownNotes.groups.push(group);
        populateMarkdownGroupSelect();
        dom.markdownGroupSelect.value = group.id;
        const note = state.markdownNotes.notes.find((item) => item.id === state.markdownNotes.currentNoteId);
        if (note) {
            note.groupId = group.id;
            note.orderInGroup = nextMarkdownOrderInGroup(group.id, note.id);
        }
        saveMarkdownNotes();
        renderMarkdownList();
        showMarkdownStatus('グループを追加しました');
    });
    dom.markdownGroupSelect.addEventListener('change', () => {
        const note = state.markdownNotes.notes.find((item) => item.id === state.markdownNotes.currentNoteId);
        if (!note) return;
        note.groupId = dom.markdownGroupSelect.value || DEFAULT_MARKDOWN_GROUP_ID;
        note.orderInGroup = nextMarkdownOrderInGroup(note.groupId, note.id);
        note.updatedAt = Date.now();
        saveMarkdownNotes();
        renderMarkdownList();
        showMarkdownStatus('グループを変更しました');
    });
    dom.markdownEditor.addEventListener('input', renderMarkdownPreview);
    dom.markdownNoteTitle.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            saveCurrentMarkdownNote();
        }
    });
    dom.markdownEditor.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            saveCurrentMarkdownNote();
        }
    });
    dom.markdownNoteList.addEventListener('click', (e) => {
        if (!(e.target instanceof HTMLElement)) return;
        const orderBtn = e.target.closest('.note-order-btn');
        if (orderBtn) {
            e.preventDefault();
            e.stopPropagation();
            const noteId = orderBtn.dataset.mdNoteId;
            const direction = parseInt(orderBtn.dataset.dir, 10);
            if (noteId && (direction === 1 || direction === -1)) {
                moveMarkdownNoteInGroup(noteId, direction);
            }
            return;
        }
        const groupBtn = e.target.closest('.note-group-options-btn');
        if (groupBtn) {
            e.preventDefault();
            e.stopPropagation();
            const groupId = groupBtn.getAttribute('data-markdown-group-id');
            if (groupId) openMarkdownGroupPopover(groupId, groupBtn);
            return;
        }
        const item = e.target.closest('[data-md-note-id]');
        if (!item) return;
        const noteId = item.getAttribute('data-md-note-id');
        if (!noteId || noteId === state.markdownNotes.currentNoteId) return;
        saveCurrentMarkdownNote({ silent: true });
        selectMarkdownNote(noteId);
    });
    dom.markdownModeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            renderMarkdownPreview();
            setMarkdownMode(btn.getAttribute('data-md-mode') || 'edit');
        });
    });

    if (dom.markdownGroupPopover) {
        dom.markdownGroupPopover.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!(e.target instanceof HTMLElement)) return;
            const swatch = e.target.closest('.note-group-color-swatch');
            if (swatch && dom.markdownGroupColorInput && dom.markdownGroupColorLeader) {
                const color = swatch.dataset.color;
                if (color) {
                    dom.markdownGroupColorInput.value = color;
                    dom.markdownGroupColorLeader.style.backgroundColor = color;
                }
            }
        });
    }
    if (dom.markdownGroupColorInput && dom.markdownGroupColorLeader) {
        dom.markdownGroupColorInput.addEventListener('input', () => {
            dom.markdownGroupColorLeader.style.backgroundColor = dom.markdownGroupColorInput.value;
        });
    }
    if (dom.markdownGroupPopoverSave) {
        dom.markdownGroupPopoverSave.addEventListener('click', applyMarkdownGroupPopoverSave);
    }
    if (dom.markdownGroupPopoverDelete) {
        dom.markdownGroupPopoverDelete.addEventListener('click', deleteMarkdownGroupFromPopover);
    }
    if (dom.markdownGroupPopoverClose) {
        dom.markdownGroupPopoverClose.addEventListener('click', closeMarkdownGroupPopover);
    }
    if (dom.markdownGroupNameInput) {
        dom.markdownGroupNameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                applyMarkdownGroupPopoverSave();
            }
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && markdownGroupPopoverTargetId && dom.markdownGroupPopover && !dom.markdownGroupPopover.hidden) {
            closeMarkdownGroupPopover();
        }
    });
    document.addEventListener('click', (e) => {
        if (!markdownGroupPopoverTargetId || !dom.markdownGroupPopover || dom.markdownGroupPopover.hidden) return;
        if (!(e.target instanceof HTMLElement)) return;
        if (dom.markdownGroupPopover.contains(e.target)) return;
        if (e.target.closest('.note-group-options-btn')) return;
        closeMarkdownGroupPopover();
    });
}
