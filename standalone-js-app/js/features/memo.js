import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { LOCAL_MEMO_KEY } from '../config/storage-keys.js';
import { saveHandle, loadHandle, verifyPermission } from '../storage/folder-handle-db.js';
import { getProjectDirectoryHandle } from '../storage/project-root-storage.js';

const DEFAULT_GROUP_ID = 'default';
const DEFAULT_GROUP_COLOR = '#64748b';

const NEW_GROUP_COLORS = ['#6366f1', '#22c55e', '#f97316', '#ec4899', '#06b6d4'];

/** グループ色のプリセット（ポップオーバーから選択） */
const GROUP_STANDARD_COLORS = [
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

/** @type {string | null} */
let memoGroupPopoverTargetId = null;

function contentLooksLikeHtml(value) {
    return /<\/?[a-z][\s\S]*>/i.test(value);
}

function htmlToPlainText(html) {
    const holder = document.createElement('div');
    holder.innerHTML = html;
    const blockTags = new Set([
        'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DIV', 'DL', 'FIELDSET', 'FIGCAPTION',
        'FIGURE', 'FOOTER', 'FORM', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR',
        'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'UL'
    ]);
    let text = '';
    const appendNewline = () => {
        if (text && !text.endsWith('\n')) text += '\n';
    };
    const walk = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            text += node.nodeValue || '';
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        const el = node;
        if (el.tagName === 'BR') {
            text += '\n';
            return;
        }
        const isBlock = blockTags.has(el.tagName);
        if (isBlock) appendNewline();
        el.childNodes.forEach(walk);
        if (isBlock) appendNewline();
    };
    holder.childNodes.forEach(walk);
    return text.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trimEnd();
}

function normalizeMemoContent(value) {
    const content = typeof value === 'string' ? value : '';
    return contentLooksLikeHtml(content) ? htmlToPlainText(content) : content;
}

function getEditorContent() {
    return dom.editor?.value || '';
}

function setEditorContent(value) {
    if (!dom.editor) return;
    dom.editor.value = normalizeMemoContent(value);
}

function getGroupColor(group) {
    if (!group || typeof group.color !== 'string') return DEFAULT_GROUP_COLOR;
    const c = group.color.trim();
    return /^#[0-9a-fA-F]{6}$/.test(c) ? c : DEFAULT_GROUP_COLOR;
}

function normalizeGroupNameForCompare(name) {
    return String(name || '').trim().toLowerCase();
}

function hasDuplicateGroupName(groups, name, excludeGroupId = null) {
    const normalized = normalizeGroupNameForCompare(name);
    if (!normalized) return false;
    return groups.some((g) => g.id !== excludeGroupId && normalizeGroupNameForCompare(g.name) === normalized);
}

/** file:// や LAN の http ではフォルダ API が使えない → localStorage でメモを持つ */
function shouldUseLocalMemoStorage() {
    if (typeof window.showDirectoryPicker !== 'function') return true;
    if (typeof window.isSecureContext === 'boolean' && !window.isSecureContext) return true;
    return false;
}

function ensureDefaultGroups() {
    if (!Array.isArray(state.memo.groups) || state.memo.groups.length === 0) {
        state.memo.groups = [{ id: DEFAULT_GROUP_ID, name: '未分類', color: DEFAULT_GROUP_COLOR }];
    } else if (!state.memo.groups.some((g) => g.id === DEFAULT_GROUP_ID)) {
        state.memo.groups.unshift({ id: DEFAULT_GROUP_ID, name: '未分類', color: DEFAULT_GROUP_COLOR });
    }
    state.memo.groups.forEach((g) => {
        if (!g.color || typeof g.color !== 'string') {
            g.color = DEFAULT_GROUP_COLOR;
        }
    });
}

function normalizeNoteGroupId(note) {
    if (!note.groupId || typeof note.groupId !== 'string') {
        note.groupId = DEFAULT_GROUP_ID;
    }
}

/** グループ内の並び。未設定のときだけ updatedAt 降順で一度だけ採番する */
function ensureOrderInGroupForAllNotes() {
    const byGroup = new Map();
    for (const n of state.memo.notes) {
        const gid = n.groupId || DEFAULT_GROUP_ID;
        if (!byGroup.has(gid)) byGroup.set(gid, []);
        byGroup.get(gid).push(n);
    }
    byGroup.forEach((notes) => {
        const hasAll = notes.length > 0 && notes.every((x) => typeof x.orderInGroup === 'number');
        if (!hasAll) {
            notes.sort((a, b) => b.updatedAt - a.updatedAt);
            notes.forEach((n, i) => {
                n.orderInGroup = i;
            });
        } else {
            notes.sort((a, b) => a.orderInGroup - b.orderInGroup);
        }
    });
}

function nextOrderInGroup(gid, excludeNoteId = null) {
    const siblings = state.memo.notes.filter(
        (n) => (n.groupId || DEFAULT_GROUP_ID) === gid && n.id !== excludeNoteId
    );
    if (siblings.length === 0) return 0;
    const max = Math.max(...siblings.map((n) => (typeof n.orderInGroup === 'number' ? n.orderInGroup : 0)));
    return max + 1;
}

async function writeNoteToFolder(note) {
    if (!state.memo.directoryHandle || state.memo.useLocalStorage) return;
    const fileData = {
        id: note.id,
        title: note.title,
        content: note.content,
        groupId: note.groupId || DEFAULT_GROUP_ID,
        orderInGroup: typeof note.orderInGroup === 'number' ? note.orderInGroup : 0
    };
    let fileHandle = note.handle;
    if (!fileHandle) {
        fileHandle = await state.memo.directoryHandle.getFileHandle(`memo_${note.id}.json`, { create: true });
        note.handle = fileHandle;
    }
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(fileData, null, 2));
    await writable.close();
}

async function moveNoteInGroup(noteId, direction) {
    ensureOrderInGroupForAllNotes();
    const note = state.memo.notes.find((n) => n.id === noteId);
    if (!note) return;
    const gid = note.groupId || DEFAULT_GROUP_ID;
    const siblings = state.memo.notes
        .filter((n) => (n.groupId || DEFAULT_GROUP_ID) === gid)
        .sort((a, b) => a.orderInGroup - b.orderInGroup);
    const idx = siblings.findIndex((n) => n.id === noteId);
    const j = idx + direction;
    if (idx < 0 || j < 0 || j >= siblings.length) return;
    const a = siblings[idx];
    const b = siblings[j];
    const tmp = a.orderInGroup;
    a.orderInGroup = b.orderInGroup;
    b.orderInGroup = tmp;
    renderNoteList();
    if (state.memo.useLocalStorage) {
        persistLocalNotes();
    } else {
        await writeNoteToFolder(a);
        await writeNoteToFolder(b);
    }
    showSaveStatus('順番を変更しました');
}

function initGroupStandardColorSwatches() {
    const el = dom.noteGroupStandardColors || document.getElementById('noteGroupStandardColors');
    if (!el) return;
    el.innerHTML = '';
    GROUP_STANDARD_COLORS.forEach(({ hex, label }) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'note-group-color-swatch';
        b.dataset.color = hex;
        b.title = label;
        b.setAttribute('aria-label', label);
        b.style.backgroundColor = hex;
        el.appendChild(b);
    });
}

function populateNoteGroupSelect() {
    if (!dom.noteGroupSelect) return;
    ensureDefaultGroups();
    dom.noteGroupSelect.innerHTML = '';
    state.memo.groups.forEach((g) => {
        const opt = document.createElement('option');
        opt.value = g.id;
        opt.textContent = g.name;
        dom.noteGroupSelect.appendChild(opt);
    });
    const note = state.memo.notes.find((n) => n.id === state.memo.currentNoteId);
    if (note) {
        normalizeNoteGroupId(note);
        dom.noteGroupSelect.value = note.groupId;
    }
}

async function persistGroupsToFolder() {
    if (!state.memo.directoryHandle || state.memo.useLocalStorage) return;
    try {
        ensureDefaultGroups();
        const serializedGroups = JSON.stringify({ groups: state.memo.groups }, null, 2);
        const fh = await state.memo.directoryHandle.getFileHandle('memo_groups.json', { create: true });

        try {
            const currentFile = await fh.getFile();
            const currentText = await currentFile.text();
            if (currentText.trim() && currentText !== serializedGroups) {
                const backupDirectory = await state.memo.directoryHandle.getDirectoryHandle('.backups', { create: true });
                const backupHandle = await backupDirectory.getFileHandle(`memo_groups_${Date.now()}.json`, { create: true });
                const backupWriter = await backupHandle.createWritable();
                await backupWriter.write(currentText);
                await backupWriter.close();
            }
        } catch (backupError) {
            console.warn('memo_groups.json の変更前バックアップに失敗しました', backupError);
        }

        const w = await fh.createWritable();
        await w.write(serializedGroups);
        await w.close();
    } catch (e) {
        console.error('memo_groups.json の保存に失敗しました', e);
    }
}

async function persistMemoGroupChanges(changedNotes = []) {
    if (state.memo.useLocalStorage) {
        persistLocalNotes();
        return;
    }
    await persistGroupsToFolder();
    for (const note of changedNotes) {
        await writeNoteToFolder(note);
    }
}

function persistLocalNotes() {
    try {
        ensureDefaultGroups();
        const payload = {
            v: 2,
            groups: state.memo.groups,
            notes: state.memo.notes.map((n) => ({
                id: n.id,
                title: n.title,
                content: normalizeMemoContent(n.content),
                updatedAt: n.updatedAt,
                groupId: n.groupId || DEFAULT_GROUP_ID,
                orderInGroup: typeof n.orderInGroup === 'number' ? n.orderInGroup : 0
            }))
        };
        localStorage.setItem(LOCAL_MEMO_KEY, JSON.stringify(payload));
    } catch (e) {
        console.error('メモの localStorage 保存に失敗しました', e);
        showSaveStatus('保存失敗（容量不足の可能性）');
    }
}

function loadLocalNotesFromStorage() {
    let raw;
    try {
        raw = localStorage.getItem(LOCAL_MEMO_KEY);
    } catch (e) {
        console.error(e);
        createNewNote();
        return;
    }
    if (!raw) {
        ensureDefaultGroups();
        createNewNote();
        persistLocalNotes();
        return;
    }
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            state.memo.groups = [{ id: DEFAULT_GROUP_ID, name: '未分類', color: DEFAULT_GROUP_COLOR }];
            if (parsed.length === 0) {
                createNewNote();
                persistLocalNotes();
                return;
            }
            state.memo.notes = parsed.map((n) => ({
                id: String(n.id),
                title: n.title || '',
                content: normalizeMemoContent(n.content || ''),
                updatedAt: n.updatedAt || Date.now(),
                groupId: DEFAULT_GROUP_ID,
                orderInGroup: typeof n.orderInGroup === 'number' ? n.orderInGroup : undefined,
                handle: null
            }));
        } else if (parsed && parsed.v === 2 && Array.isArray(parsed.notes)) {
            state.memo.groups = Array.isArray(parsed.groups) && parsed.groups.length
                ? parsed.groups
                : [{ id: DEFAULT_GROUP_ID, name: '未分類', color: DEFAULT_GROUP_COLOR }];
            ensureDefaultGroups();
            state.memo.notes = parsed.notes.map((n) => ({
                id: String(n.id),
                title: n.title || '',
                content: normalizeMemoContent(n.content || ''),
                updatedAt: n.updatedAt || Date.now(),
                groupId: n.groupId || DEFAULT_GROUP_ID,
                orderInGroup: typeof n.orderInGroup === 'number' ? n.orderInGroup : undefined,
                handle: null
            }));
        } else {
            ensureDefaultGroups();
            createNewNote();
            persistLocalNotes();
            return;
        }
        state.memo.notes.forEach(normalizeNoteGroupId);
        ensureOrderInGroupForAllNotes();
        persistLocalNotes();
        selectNote(state.memo.notes[0].id);
    } catch (e) {
        console.error(e);
        ensureDefaultGroups();
        createNewNote();
        persistLocalNotes();
    }
}

async function requestFolderAccess(forceShowPicker = false) {
    try {
        if (state.memo.useLocalStorage) {
            showSaveStatus('いまはブラウザ内保存です。フォルダ保存は https または localhost で開いたときに使えます。');
            return false;
        }

        if (typeof window.showDirectoryPicker !== 'function') {
            showSaveStatus('このブラウザはフォルダ選択に対応していません。');
            return false;
        }

        if (!forceShowPicker && state.memo.directoryHandle) {
            const hasPermission = await verifyPermission(state.memo.directoryHandle, true);
            if (hasPermission) {
                await finishFolderConnection();
                return true;
            }
        }

        const pickerOptions = {
            mode: 'readwrite',
            id: 'memo-app-folder'
        };
        if (state.memo.directoryHandle) {
            pickerOptions.startIn = state.memo.directoryHandle;
        }
        state.memo.directoryHandle = await window.showDirectoryPicker(pickerOptions);

        await saveHandle(state.memo.directoryHandle);
        await finishFolderConnection();
        return true;
    } catch (err) {
        console.error('Folder selection failed', err);
        return false;
    }
}

async function finishFolderConnection() {
    dom.connectFolderBtn.textContent = `接続中: ${state.memo.directoryHandle.name}`;
    dom.connectFolderBtn.style.backgroundColor = '#10b981';
    dom.connectFolderBtn.style.color = '#fff';
    dom.connectFolderBtn.classList.replace('btn-primary', 'btn-secondary');

    if (state.memo.autoSaveTimer) clearInterval(state.memo.autoSaveTimer);
    state.memo.autoSaveTimer = setInterval(autoSave, 10000);
}

async function canRestoreFolderConnection(handle) {
    try {
        if (!handle || typeof handle.queryPermission !== 'function') return false;
        return (await handle.queryPermission({ mode: 'readwrite' })) === 'granted';
    } catch (error) {
        console.error('フォルダ権限の確認に失敗しました', error);
        return false;
    }
}

async function loadNotesFromFolder() {
    state.memo.notes = [];
    dom.noteListElement.innerHTML = '<li style="padding: 1rem; color: #94a3b8; text-align: center;">読み込み中...</li>';

    try {
        for await (const entry of state.memo.directoryHandle.values()) {
            if (entry.kind === 'file' && entry.name === 'memo_groups.json') {
                continue;
            }
            if (entry.kind === 'file' && entry.name.endsWith('.json')) {
                const file = await entry.getFile();
                const text = await file.text();

                try {
                    const data = JSON.parse(text);
                    state.memo.notes.push({
                        id: data.id || entry.name.replace('.json', ''),
                        title: data.title,
                        content: normalizeMemoContent(data.content || ''),
                        updatedAt: file.lastModified,
                        groupId: data.groupId || DEFAULT_GROUP_ID,
                        orderInGroup: typeof data.orderInGroup === 'number' ? data.orderInGroup : undefined,
                        handle: entry
                    });
                } catch (parseErr) {
                    console.error(`Error parsing file ${entry.name}`, parseErr);
                }
            }
        }

        try {
            const gfh = await state.memo.directoryHandle.getFileHandle('memo_groups.json');
            const gfile = await gfh.getFile();
            const gdata = JSON.parse(await gfile.text());
            if (Array.isArray(gdata.groups) && gdata.groups.length) {
                state.memo.groups = gdata.groups;
            }
        } catch {
            state.memo.groups = [{ id: DEFAULT_GROUP_ID, name: '未分類', color: DEFAULT_GROUP_COLOR }];
        }
        ensureDefaultGroups();
        const seen = new Set(state.memo.groups.map((g) => g.id));
        state.memo.notes.forEach((n) => {
            normalizeNoteGroupId(n);
            if (!seen.has(n.groupId)) {
                state.memo.groups.push({
                    id: n.groupId,
                    name: n.groupId === DEFAULT_GROUP_ID ? '未分類' : n.groupId,
                    color: DEFAULT_GROUP_COLOR
                });
                seen.add(n.groupId);
            }
        });
        ensureOrderInGroupForAllNotes();

        renderNoteList();

        if (state.memo.notes.length > 0) {
            selectNote(state.memo.notes[0].id);
        } else {
            createNewNote();
        }

    } catch (err) {
        console.error('Error reading folder contents', err);
        dom.noteListElement.innerHTML = '<li style="padding: 1rem; color: #f87171; font-size: 0.85rem; text-align: center;">ファイルの読み込みに失敗しました</li>';
    }
}

async function saveNotes(manual = false) {
    if (!state.memo.currentNoteId) return;

    if (state.memo.useLocalStorage) {
        const noteIndex = state.memo.notes.findIndex(n => n.id === state.memo.currentNoteId);
        if (noteIndex === -1) return;
        const note = state.memo.notes[noteIndex];
        const newTitle = dom.noteTitleInput.value.trim() || '無題のメモ';
        const newContent = getEditorContent();
        if (!manual && note.title === newTitle && note.content === newContent) {
            return;
        }
        note.title = newTitle;
        note.content = newContent;
        note.updatedAt = Date.now();
        if (dom.noteGroupSelect) {
            note.groupId = dom.noteGroupSelect.value || DEFAULT_GROUP_ID;
        }
        persistLocalNotes();
        renderNoteList();
        if (manual) showSaveStatus('保存しました');
        else showSaveStatus('自動保存済');
        return;
    }

    if (!state.memo.directoryHandle) {
        if (!manual) return;

        const success = await requestFolderAccess();
        if (!success) {
            showSaveStatus('保存キャンセル');
            return;
        }
    }

    const noteIndex = state.memo.notes.findIndex(n => n.id === state.memo.currentNoteId);
    if (noteIndex === -1) return;

    const note = state.memo.notes[noteIndex];
    const newTitle = dom.noteTitleInput.value.trim() || '無題のメモ';
    const newContent = getEditorContent();

    if (!manual && note.title === newTitle && note.content === newContent) {
        return;
    }

    note.title = newTitle;
    note.content = newContent;
    note.updatedAt = Date.now();
    if (dom.noteGroupSelect) {
        note.groupId = dom.noteGroupSelect.value || DEFAULT_GROUP_ID;
    }
    normalizeNoteGroupId(note);

    const fileData = {
        id: note.id,
        title: note.title,
        content: note.content,
        groupId: note.groupId || DEFAULT_GROUP_ID,
        orderInGroup: typeof note.orderInGroup === 'number' ? note.orderInGroup : 0
    };

    try {
        if (!manual) showSaveStatus('保存中...');

        let fileHandle = note.handle;

        if (!fileHandle) {
            fileHandle = await state.memo.directoryHandle.getFileHandle(`memo_${note.id}.json`, { create: true });
            note.handle = fileHandle;
        }

        const writable = await fileHandle.createWritable();
        await writable.write(JSON.stringify(fileData, null, 2));
        await writable.close();

        renderNoteList();

        if (manual) showSaveStatus('保存しました');
        else showSaveStatus('自動保存済');

    } catch (err) {
        console.error('Save failed', err);
        showSaveStatus('保存失敗');
    }
}

function autoSave() {
    saveNotes(false);
}

function createNewNote() {
    const newId = Date.now().toString();
    const cur = state.memo.notes.find((n) => n.id === state.memo.currentNoteId);
    const gid = cur ? (cur.groupId || DEFAULT_GROUP_ID) : DEFAULT_GROUP_ID;
    ensureDefaultGroups();
    ensureOrderInGroupForAllNotes();
    const newNote = {
        id: newId,
        title: '',
        content: '',
        updatedAt: Date.now(),
        groupId: gid,
        orderInGroup: nextOrderInGroup(gid),
        handle: null
    };

    state.memo.notes.unshift(newNote);
    renderNoteList();
    selectNote(newId);

    setEditorContent('');
    dom.noteTitleInput.value = '';

    setTimeout(() => dom.editor.focus(), 50);
    updateDeleteButtonState();
    if (state.memo.useLocalStorage) {
        persistLocalNotes();
    }
}

function renderNoteList() {
    closeGroupPopover();
    dom.noteListElement.innerHTML = '';

    if (state.memo.notes.length === 0) {
        dom.noteListElement.innerHTML = '<li style="padding: 1rem; color: #94a3b8; font-size: 0.85rem; text-align: center;">メモがありません</li>';
        return;
    }

    ensureDefaultGroups();
    state.memo.notes.forEach(normalizeNoteGroupId);
    ensureOrderInGroupForAllNotes();

    const orderedGroups = [...state.memo.groups];
    const seen = new Set(orderedGroups.map((g) => g.id));
    let addedOrphanGroup = false;
    state.memo.notes.forEach((n) => {
        const gid = n.groupId || DEFAULT_GROUP_ID;
        if (!seen.has(gid)) {
            const orphan = {
                id: gid,
                name: gid === DEFAULT_GROUP_ID ? '未分類' : String(gid),
                color: DEFAULT_GROUP_COLOR
            };
            orderedGroups.push(orphan);
            if (!state.memo.groups.some((x) => x.id === gid)) {
                state.memo.groups.push(orphan);
                addedOrphanGroup = true;
            }
            seen.add(gid);
        }
    });
    if (addedOrphanGroup) {
        if (state.memo.useLocalStorage) {
            persistLocalNotes();
        } else {
            void persistGroupsToFolder();
        }
    }

    orderedGroups.forEach((group) => {
        const notesInGroup = state.memo.notes
            .filter((n) => (n.groupId || DEFAULT_GROUP_ID) === group.id)
            .sort((a, b) => a.orderInGroup - b.orderInGroup);

        const headerLi = document.createElement('li');
        headerLi.className = 'note-group-header';
        const col = getGroupColor(group);
        const leader = document.createElement('span');
        leader.className = 'note-group-header-leader';
        leader.style.backgroundColor = col;
        leader.title = 'グループ色';
        leader.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.className = 'note-group-header-label';
        label.textContent = `${group.name}（${notesInGroup.length}）`;
        const optBtn = document.createElement('button');
        optBtn.type = 'button';
        optBtn.className = 'note-group-options-btn btn-icon';
        optBtn.dataset.groupId = group.id;
        optBtn.setAttribute('aria-label', 'グループのオプション');
        optBtn.textContent = '⋯';
        headerLi.appendChild(leader);
        headerLi.appendChild(label);
        headerLi.appendChild(optBtn);
        dom.noteListElement.appendChild(headerLi);

        notesInGroup.forEach((note, idxInGroup) => {
            const li = document.createElement('li');
            li.className = `note-list-item ${note.id === state.memo.currentNoteId ? 'selected' : ''}`;

            const dateObj = new Date(note.updatedAt);
            const formattedDate = `${dateObj.getMonth()+1}/${dateObj.getDate()} ${dateObj.getHours()}:${String(dateObj.getMinutes()).padStart(2, '0')}`;

            const main = document.createElement('div');
            main.className = 'note-list-item-main';
            const titleEl = document.createElement('div');
            titleEl.className = 'note-list-item-title';
            titleEl.textContent = note.title || '無題のメモ';
            const dateEl = document.createElement('div');
            dateEl.className = 'note-list-item-date';
            dateEl.textContent = formattedDate;
            main.appendChild(titleEl);
            main.appendChild(dateEl);
            main.addEventListener('click', () => {
                if (state.memo.currentNoteId !== note.id) {
                    saveNotes(false).then(() => selectNote(note.id));
                }
            });

            const orderWrap = document.createElement('div');
            orderWrap.className = 'note-list-item-order';
            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.className = 'note-order-btn';
            upBtn.textContent = '🔼';
            upBtn.title = '上へ';
            upBtn.dataset.noteId = note.id;
            upBtn.dataset.dir = '-1';
            upBtn.disabled = idxInGroup === 0;
            const downBtn = document.createElement('button');
            downBtn.type = 'button';
            downBtn.className = 'note-order-btn';
            downBtn.textContent = '🔽';
            downBtn.title = '下へ';
            downBtn.dataset.noteId = note.id;
            downBtn.dataset.dir = '1';
            downBtn.disabled = idxInGroup >= notesInGroup.length - 1;
            orderWrap.appendChild(upBtn);
            orderWrap.appendChild(downBtn);

            li.appendChild(main);
            li.appendChild(orderWrap);
            dom.noteListElement.appendChild(li);
        });
    });
    updateDeleteButtonState();
}

function moveEditorViewToEnd() {
    if (!dom.editor) return;
    requestAnimationFrame(() => {
        dom.editor.focus();
        const end = dom.editor.value.length;
        if (typeof dom.editor.setSelectionRange === 'function') {
            dom.editor.setSelectionRange(end, end);
        }
        dom.editor.scrollTop = dom.editor.scrollHeight;
    });
}

function selectNote(id) {
    state.memo.currentNoteId = id;
    const note = state.memo.notes.find(n => n.id === id);

    if (note) {
        dom.noteTitleInput.value = note.title === '無題のメモ' ? '' : note.title;
        const plainContent = normalizeMemoContent(note.content);
        note.content = plainContent;
        setEditorContent(plainContent);
        normalizeNoteGroupId(note);
        populateNoteGroupSelect();
        moveEditorViewToEnd();
    }

    renderNoteList();
    updateDeleteButtonState();
}

function updateDeleteButtonState() {
    if (!dom.deleteNoteBtn) return;
    dom.deleteNoteBtn.disabled = !state.memo.currentNoteId || state.memo.notes.length === 0;
}

function closeGroupPopover() {
    if (!dom.noteGroupPopover) return;
    memoGroupPopoverTargetId = null;
    dom.noteGroupPopover.hidden = true;
}

function positionGroupPopover(anchorEl) {
    if (!dom.noteGroupPopover || !anchorEl) return;
    const pad = 8;
    const rect = anchorEl.getBoundingClientRect();
    const popW = dom.noteGroupPopover.offsetWidth || 260;
    const popH = dom.noteGroupPopover.offsetHeight || 220;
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
    dom.noteGroupPopover.style.left = `${left}px`;
    dom.noteGroupPopover.style.top = `${top}px`;
}

function openGroupPopover(groupId, anchorEl) {
    if (!dom.noteGroupPopover || !dom.noteGroupColorInput || !dom.noteGroupNameInput) return;
    ensureDefaultGroups();
    const g = state.memo.groups.find((x) => x.id === groupId);
    if (!g) return;
    memoGroupPopoverTargetId = groupId;
    const col = getGroupColor(g);
    dom.noteGroupColorInput.value = col;
    if (dom.noteGroupColorLeader) {
        dom.noteGroupColorLeader.style.backgroundColor = col;
    }
    if (dom.noteGroupPopoverDelete) {
        dom.noteGroupPopoverDelete.disabled = groupId === DEFAULT_GROUP_ID;
        dom.noteGroupPopoverDelete.title = groupId === DEFAULT_GROUP_ID ? '未分類グループは削除できません' : 'グループを削除';
    }
    dom.noteGroupNameInput.value = g.name || '';
    dom.noteGroupPopover.hidden = false;
    requestAnimationFrame(() => {
        positionGroupPopover(anchorEl);
    });
    dom.noteGroupNameInput.focus();
    dom.noteGroupNameInput.select();
}

function applyGroupPopoverSave() {
    if (!memoGroupPopoverTargetId || !dom.noteGroupColorInput || !dom.noteGroupNameInput) return;
    const g = state.memo.groups.find((x) => x.id === memoGroupPopoverTargetId);
    if (!g) {
        closeGroupPopover();
        return;
    }
    const newName = (dom.noteGroupNameInput.value || '').trim();
    if (!newName) {
        showSaveStatus('グループ名を入力してください');
        return;
    }
    if (hasDuplicateGroupName(state.memo.groups, newName, g.id)) {
        showSaveStatus('同じ名前のグループがあります');
        return;
    }
    g.color = dom.noteGroupColorInput.value || DEFAULT_GROUP_COLOR;
    g.name = newName;
    renderNoteList();
    populateNoteGroupSelect();
    if (state.memo.useLocalStorage) {
        persistLocalNotes();
    } else {
        persistGroupsToFolder();
    }
    closeGroupPopover();
    showSaveStatus('グループを更新しました');
}

async function deleteMemoGroupFromPopover() {
    if (!memoGroupPopoverTargetId) return;
    if (memoGroupPopoverTargetId === DEFAULT_GROUP_ID) {
        showSaveStatus('未分類グループは削除できません');
        return;
    }
    const group = state.memo.groups.find((g) => g.id === memoGroupPopoverTargetId);
    if (!group) {
        closeGroupPopover();
        return;
    }
    const affectedNotes = state.memo.notes.filter((n) => (n.groupId || DEFAULT_GROUP_ID) === group.id);
    const ok = window.confirm(`グループ「${group.name}」を削除しますか？\nこのグループのメモは未分類へ移動します。`);
    if (!ok) return;

    state.memo.groups = state.memo.groups.filter((g) => g.id !== group.id);
    affectedNotes.forEach((note, index) => {
        note.groupId = DEFAULT_GROUP_ID;
        note.orderInGroup = nextOrderInGroup(DEFAULT_GROUP_ID, note.id) + index;
    });
    if (dom.noteGroupSelect && dom.noteGroupSelect.value === group.id) {
        dom.noteGroupSelect.value = DEFAULT_GROUP_ID;
    }
    closeGroupPopover();
    populateNoteGroupSelect();
    renderNoteList();
    await persistMemoGroupChanges(affectedNotes);
    showSaveStatus('グループを削除しました');
}

function openDeleteConfirmModal() {
    const note = state.memo.notes.find(n => n.id === state.memo.currentNoteId);
    if (!note) return;
    const title = note.title?.trim() || '無題のメモ';
    dom.deleteConfirmText.textContent = `「${title}」を本当に削除してもよろしいですか？`;
    dom.deleteConfirmModal.classList.add('show');
    dom.deleteConfirmModal.setAttribute('aria-hidden', 'false');
}

function closeDeleteConfirmModal() {
    dom.deleteConfirmModal.classList.remove('show');
    dom.deleteConfirmModal.setAttribute('aria-hidden', 'true');
}

async function deleteCurrentNote() {
    if (!state.memo.currentNoteId) return;
    const noteIndex = state.memo.notes.findIndex(n => n.id === state.memo.currentNoteId);
    if (noteIndex === -1) return;

    const noteToDelete = state.memo.notes[noteIndex];

    try {
        if (noteToDelete.handle && state.memo.directoryHandle) {
            const hasPermission = await verifyPermission(state.memo.directoryHandle, true);
            if (!hasPermission) {
                showSaveStatus('削除権限がありません');
                return;
            }
            await state.memo.directoryHandle.removeEntry(noteToDelete.handle.name);
        }
    } catch (err) {
        if (err?.name !== 'NotFoundError') {
            console.error('Delete failed', err);
            showSaveStatus('削除失敗');
            return;
        }
    }

    state.memo.notes.splice(noteIndex, 1);

    if (state.memo.notes.length === 0) {
        createNewNote();
    } else {
        const nextIndex = Math.min(noteIndex, state.memo.notes.length - 1);
        selectNote(state.memo.notes[nextIndex].id);
    }
    showSaveStatus('削除しました');
    if (state.memo.useLocalStorage) {
        persistLocalNotes();
    }
}

function showSaveStatus(text) {
    if (!dom.saveStatus) {
        console.warn('[memo]', text);
        return;
    }
    dom.saveStatus.textContent = text;
    dom.saveStatus.classList.add('show');

    setTimeout(() => {
        dom.saveStatus.classList.remove('show');
    }, 2000);
}

export function registerMemoListeners() {
    if (!dom.connectFolderBtn || !dom.newNoteBtn || !dom.noteListElement || !dom.editor || !dom.saveNoteBtn
        || !dom.deleteNoteBtn || !dom.deleteConfirmModal || !dom.noteTitleInput) {
        console.error('メモ用のDOM要素が解決できませんでした。initDomRefs が先に呼ばれているか確認してください。', dom);
        return;
    }

    initGroupStandardColorSwatches();

    dom.connectFolderBtn.addEventListener('click', async () => {
        const forceRender = dom.connectFolderBtn.textContent.includes('接続中') ? true : false;

        const success = await requestFolderAccess(forceRender);
        if (success) {
            await loadNotesFromFolder();
        }
    });

    dom.newNoteBtn.addEventListener('click', createNewNote);
    dom.saveNoteBtn.addEventListener('click', () => saveNotes(true));
    dom.deleteNoteBtn.addEventListener('click', () => {
        if (!state.memo.currentNoteId) return;
        openDeleteConfirmModal();
    });
    dom.deleteConfirmNoBtn.addEventListener('click', closeDeleteConfirmModal);
    dom.deleteConfirmModal.addEventListener('click', (e) => {
        if (e.target === dom.deleteConfirmModal) {
            closeDeleteConfirmModal();
        }
    });
    dom.deleteConfirmYesBtn.addEventListener('click', async () => {
        closeDeleteConfirmModal();
        await deleteCurrentNote();
    });

    dom.editor.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            saveNotes(true);
        }
    });
    dom.noteTitleInput.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            saveNotes(true);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (dom.deleteConfirmModal.classList.contains('show')) {
            closeDeleteConfirmModal();
            return;
        }
        if (memoGroupPopoverTargetId && dom.noteGroupPopover && !dom.noteGroupPopover.hidden) {
            closeGroupPopover();
        }
    });

    if (dom.noteGroupSelect) {
        dom.noteGroupSelect.addEventListener('change', async () => {
            const note = state.memo.notes.find((n) => n.id === state.memo.currentNoteId);
            if (!note) return;
            note.groupId = dom.noteGroupSelect.value || DEFAULT_GROUP_ID;
            normalizeNoteGroupId(note);
            note.orderInGroup = nextOrderInGroup(note.groupId, note.id);
            renderNoteList();
            if (state.memo.useLocalStorage) {
                persistLocalNotes();
            } else {
                await saveNotes(true);
                await persistGroupsToFolder();
            }
        });
    }

    if (dom.addMemoGroupBtn) {
        dom.addMemoGroupBtn.addEventListener('click', async () => {
            const name = window.prompt('新しいグループ名');
            if (!name || !String(name).trim()) return;
            ensureDefaultGroups();
            if (hasDuplicateGroupName(state.memo.groups, name)) {
                showSaveStatus('同じ名前のグループがあります');
                return;
            }
            const id = `g_${Date.now()}`;
            const color = NEW_GROUP_COLORS[state.memo.groups.length % NEW_GROUP_COLORS.length];
            state.memo.groups.push({ id, name: String(name).trim(), color });
            populateNoteGroupSelect();
            if (state.memo.useLocalStorage) {
                persistLocalNotes();
            } else {
                await persistGroupsToFolder();
            }
            showSaveStatus('グループを追加しました');
        });
    }

    dom.noteListElement.addEventListener('click', (e) => {
        if (!(e.target instanceof HTMLElement)) return;
        const orderBtn = e.target.closest('.note-order-btn');
        if (orderBtn) {
            e.preventDefault();
            e.stopPropagation();
            const nid = orderBtn.dataset.noteId;
            const dir = parseInt(orderBtn.dataset.dir, 10);
            if (nid && (dir === 1 || dir === -1)) {
                void moveNoteInGroup(nid, dir);
            }
            return;
        }
        const btn = e.target.closest('.note-group-options-btn');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        const gid = btn.getAttribute('data-group-id');
        if (gid) openGroupPopover(gid, btn);
    });

    if (dom.noteGroupPopover) {
        dom.noteGroupPopover.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!(e.target instanceof HTMLElement)) return;
            const sw = e.target.closest('.note-group-color-swatch');
            if (sw && dom.noteGroupColorInput && dom.noteGroupColorLeader) {
                const hex = sw.dataset.color;
                if (hex) {
                    dom.noteGroupColorInput.value = hex;
                    dom.noteGroupColorLeader.style.backgroundColor = hex;
                }
            }
        });
    }
    if (dom.noteGroupColorInput && dom.noteGroupColorLeader) {
        dom.noteGroupColorInput.addEventListener('input', () => {
            dom.noteGroupColorLeader.style.backgroundColor = dom.noteGroupColorInput.value;
        });
    }
    if (dom.noteGroupPopoverSave) {
        dom.noteGroupPopoverSave.addEventListener('click', applyGroupPopoverSave);
    }
    if (dom.noteGroupPopoverDelete) {
        dom.noteGroupPopoverDelete.addEventListener('click', () => {
            void deleteMemoGroupFromPopover();
        });
    }
    if (dom.noteGroupPopoverClose) {
        dom.noteGroupPopoverClose.addEventListener('click', closeGroupPopover);
    }
    if (dom.noteGroupNameInput) {
        dom.noteGroupNameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                applyGroupPopoverSave();
            }
        });
    }

    document.addEventListener('click', (e) => {
        if (!memoGroupPopoverTargetId || !dom.noteGroupPopover || dom.noteGroupPopover.hidden) return;
        if (!(e.target instanceof HTMLElement)) return;
        if (dom.noteGroupPopover.contains(e.target)) return;
        if (e.target.closest('.note-group-options-btn')) return;
        closeGroupPopover();
    });
}

export async function bootstrapMemoFolderAndFirstNote() {
    try {
        if (!dom.connectFolderBtn || !dom.noteListElement || !dom.editor) {
            console.error('メモの初期表示に必要なDOMがありません');
            return;
        }

        if (shouldUseLocalMemoStorage()) {
            state.memo.useLocalStorage = true;
            ensureDefaultGroups();
            dom.connectFolderBtn.disabled = true;
            dom.connectFolderBtn.textContent = 'ブラウザ内保存';
            dom.connectFolderBtn.title = 'index.html を直接開いている場合はここに保存されます（フォルダ保存は https / localhost が必要）';
            loadLocalNotesFromStorage();
            if (state.memo.autoSaveTimer) clearInterval(state.memo.autoSaveTimer);
            state.memo.autoSaveTimer = setInterval(autoSave, 10000);
            return;
        }

        const projectDirectoryHandle = await getProjectDirectoryHandle(['record', 'memo']);
        if (projectDirectoryHandle) {
            state.memo.directoryHandle = projectDirectoryHandle;
            await finishFolderConnection();
            await loadNotesFromFolder();
            return;
        }

        const savedHandle = await loadHandle();
        if (savedHandle) {
            state.memo.directoryHandle = savedHandle;
            if (await canRestoreFolderConnection(savedHandle)) {
                await finishFolderConnection();
                await loadNotesFromFolder();
                return;
            }
            dom.connectFolderBtn.textContent = '前回のフォルダを再接続';
            dom.connectFolderBtn.classList.replace('btn-secondary', 'btn-primary');
            dom.connectFolderBtn.title = 'ブラウザにフォルダ権限が残っていないため、クリックして再接続してください';
        }

        ensureDefaultGroups();
        createNewNote();
        showSaveStatus('左上の「PJ一括接続」からPJルートを接続してください。');
    } catch (err) {
        console.error('メモの初期化に失敗しました', err);
    }
}
