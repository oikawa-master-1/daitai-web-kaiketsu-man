import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { COLOR_TAGS_STORAGE_KEY } from '../config/storage-keys.js';

function isSelectionAnchorInEditor() {
    const sel = window.getSelection();
    if (!sel.rangeCount) return false;
    let n = sel.anchorNode;
    if (n.nodeType === Node.TEXT_NODE) n = n.parentElement;
    return n && dom.editor.contains(n);
}

function getActiveRangeInEditor() {
    const sel = window.getSelection();
    if (sel.rangeCount && isSelectionAnchorInEditor()) {
        return sel.getRangeAt(0);
    }
    dom.editor.focus();
    const range = document.createRange();
    range.selectNodeContents(dom.editor);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    return range;
}

/** contenteditable 内のブロック要素をそのまま extract すると code/pre 内に div が入り、ブラウザの補正で変な空行や記号が出るため、見た目どおりのプレーンテキストにする */
function rangeToPlainText(range) {
    const frag = range.cloneContents();
    const holder = document.createElement('div');
    holder.appendChild(frag);
    return fragmentToPlainTextWithLineBreaks(holder);
}

/** innerText が 1 行に潰れる環境向けに、直下のブロック子を \\n でつなぐ */
function fragmentToPlainTextWithLineBreaks(holder) {
    const norm = (s) => s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const children = [...holder.childNodes];
    if (children.length === 0) return '';
    if (children.length === 1) {
        const only = children[0];
        if (only.nodeType === Node.TEXT_NODE) return norm(only.nodeValue || '');
        if (only.nodeType === Node.ELEMENT_NODE) {
            return norm(only.innerText || only.textContent || '');
        }
        return '';
    }
    const parts = [];
    for (const n of children) {
        if (n.nodeType === Node.TEXT_NODE) {
            parts.push(n.nodeValue || '');
        } else if (n.nodeType === Node.ELEMENT_NODE) {
            const el = /** @type {HTMLElement} */ (n);
            if (el.tagName === 'BR') {
                parts.push('\n');
                continue;
            }
            parts.push(norm(el.innerText || el.textContent || ''));
        }
    }
    return parts.join('\n');
}

function findInlineCodeWrap(node) {
    let n = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    while (n && n !== dom.editor) {
        if (n.tagName === 'CODE' && n.classList.contains('memo-inline-code')) return n;
        n = n.parentElement;
    }
    return null;
}

function findCodeBlockPre(node) {
    let n = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    while (n && n !== dom.editor) {
        if (n.tagName === 'PRE' && n.classList.contains('memo-code-block')) return n;
        n = n.parentElement;
    }
    return null;
}

function unwrapInlineCode(codeEl) {
    const parent = codeEl.parentNode;
    if (!parent) return;
    const text = codeEl.textContent;
    const lines = text.split('\n');
    if (lines.length <= 1) {
        const textNode = document.createTextNode(text);
        parent.replaceChild(textNode, codeEl);
        const sel = window.getSelection();
        sel.removeAllRanges();
        const r = document.createRange();
        r.selectNodeContents(textNode);
        r.collapse(false);
        sel.addRange(r);
        return;
    }
    const frag = document.createDocumentFragment();
    let firstInserted = null;
    lines.forEach((line) => {
        const div = document.createElement('div');
        div.textContent = line;
        if (!firstInserted) firstInserted = div;
        frag.appendChild(div);
    });
    parent.replaceChild(frag, codeEl);
    const sel = window.getSelection();
    sel.removeAllRanges();
    if (firstInserted) {
        const r = document.createRange();
        r.selectNodeContents(firstInserted);
        r.collapse(false);
        sel.addRange(r);
    }
}

function unwrapCodeBlock(preEl) {
    const code = preEl.querySelector('code');
    const text = (code && code.textContent) != null ? code.textContent : preEl.textContent || '';
    const parent = preEl.parentNode;
    if (!parent) return;
    const lines = text.split('\n');
    const frag = document.createDocumentFragment();
    let firstInserted = null;
    lines.forEach((line) => {
        const div = document.createElement('div');
        div.textContent = line;
        if (!firstInserted) firstInserted = div;
        frag.appendChild(div);
    });
    parent.replaceChild(frag, preEl);
    const sel = window.getSelection();
    sel.removeAllRanges();
    if (firstInserted) {
        const r = document.createRange();
        r.selectNodeContents(firstInserted);
        r.collapse(false);
        sel.addRange(r);
    }
}

function applyMemoInlineCode() {
    dom.editor.focus();
    const range = getActiveRangeInEditor().cloneRange();
    const inlineStart = findInlineCodeWrap(range.startContainer);
    const inlineEnd = findInlineCodeWrap(range.endContainer);
    if (inlineStart && inlineStart === inlineEnd) {
        unwrapInlineCode(inlineStart);
        return;
    }
    if (findCodeBlockPre(range.startContainer)) {
        return;
    }
    const code = document.createElement('code');
    code.className = 'memo-inline-code';
    if (range.collapsed) {
        code.textContent = 'コード';
        range.insertNode(code);
    } else {
        const text = rangeToPlainText(range);
        range.deleteContents();
        code.textContent = text;
        range.insertNode(code);
    }
    const sel = window.getSelection();
    sel.removeAllRanges();
    const r = document.createRange();
    r.selectNodeContents(code);
    r.collapse(false);
    sel.addRange(r);
}

function applyMemoCodeBlock() {
    dom.editor.focus();
    const range = getActiveRangeInEditor().cloneRange();
    const preStart = findCodeBlockPre(range.startContainer);
    const preEnd = findCodeBlockPre(range.endContainer);
    if (preStart && preStart === preEnd) {
        unwrapCodeBlock(preStart);
        return;
    }
    const pre = document.createElement('pre');
    pre.className = 'memo-code-block';
    const code = document.createElement('code');
    if (range.collapsed) {
        code.textContent = 'コードブロック';
    } else {
        const text = rangeToPlainText(range);
        range.deleteContents();
        code.textContent = text;
    }
    pre.appendChild(code);
    range.insertNode(pre);
    const sel = window.getSelection();
    sel.removeAllRanges();
    const r = document.createRange();
    r.selectNodeContents(code);
    r.collapse(false);
    sel.addRange(r);
}

const MEMO_PASTE_WRAP_COLUMNS = 48;

function charDisplayWidth(char) {
    return /^[\x00-\x7F]$/.test(char) ? 1 : 2;
}

function wrapPlainTextLine(line, maxColumns = MEMO_PASTE_WRAP_COLUMNS) {
    if (!line) return [''];
    const chunks = [];
    let current = '';
    let width = 0;

    for (const char of Array.from(line)) {
        const charWidth = charDisplayWidth(char);
        if (current && width + charWidth > maxColumns) {
            chunks.push(current);
            current = '';
            width = 0;
        }
        current += char;
        width += charWidth;
    }

    chunks.push(current);
    return chunks;
}

function normalizePastedPlainText(text) {
    return text
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .flatMap((line) => {
            const chunks = wrapPlainTextLine(line);
            const wasWrapped = chunks.length > 1;
            return chunks.map((chunk) => ({ text: chunk, wasWrapped }));
        });
}

function insertPlainTextIntoEditor(text) {
    const range = getActiveRangeInEditor().cloneRange();
    range.deleteContents();

    const lines = normalizePastedPlainText(text);
    const frag = document.createDocumentFragment();
    let lastNode = null;

    if (lines.length === 1) {
        lastNode = document.createTextNode(lines[0].text);
        frag.appendChild(lastNode);
    } else {
        lines.forEach((line) => {
            const div = document.createElement('div');
            if (line.wasWrapped) {
                div.className = 'memo-wrapped-paste-line';
            }
            if (line.text) {
                div.textContent = line.text;
            } else {
                div.appendChild(document.createElement('br'));
            }
            lastNode = div;
            frag.appendChild(div);
        });
    }

    range.insertNode(frag);

    const sel = window.getSelection();
    sel.removeAllRanges();
    const after = document.createRange();
    if (lastNode) {
        after.selectNodeContents(lastNode);
        after.collapse(false);
    } else {
        after.selectNodeContents(dom.editor);
        after.collapse(false);
    }
    sel.addRange(after);
}

export function setupFormattingTools() {
    dom.editor.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = e.clipboardData?.getData('text/plain') || '';
        insertPlainTextIntoEditor(text);
    });

    dom.toolBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const command = btn.getAttribute('data-command');
            document.execCommand(command, false, null);
            dom.editor.focus();
        });
    });

    dom.colorPicker.addEventListener('input', (e) => {
        dom.editor.focus();
        document.execCommand('foreColor', false, e.target.value);
    });

    dom.paletteBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dom.colorTagsPopup.classList.remove('show');
        dom.colorPalettePopup.classList.toggle('show');
    });

    const colorSwatches = dom.colorPalettePopup.querySelectorAll('.color-swatch');
    colorSwatches.forEach(swatch => {
        swatch.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const color = swatch.getAttribute('data-color');
            dom.editor.focus();
            document.execCommand('foreColor', false, color);
            dom.colorPicker.value = color;
        });
    });

    dom.colorTagsBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dom.colorPalettePopup.classList.remove('show');
        dom.colorTagsPopup.classList.toggle('show');
    });

    function renderColorTags() {
        dom.colorTagList.innerHTML = '';
        state.colorTags.forEach((tag, index) => {
            const row = document.createElement('div');
            row.className = 'color-tag-row';

            const applyBtn = document.createElement('button');
            applyBtn.className = 'tool-btn btn-small';
            applyBtn.style.padding = '0.2rem';
            applyBtn.style.height = 'auto';
            applyBtn.title = '色を適用する';
            applyBtn.innerHTML = '🎨';

            const colorInput = document.createElement('input');
            colorInput.type = 'color';
            colorInput.className = 'color-picker';
            colorInput.value = tag.color;
            colorInput.style.width = '24px';
            colorInput.style.height = '24px';

            const textInput = document.createElement('input');
            textInput.type = 'text';
            textInput.className = 'color-tag-input';
            textInput.value = tag.label;
            textInput.placeholder = '意味(タグ名)...';

            const delBtn = document.createElement('button');
            delBtn.innerHTML = '×';
            delBtn.className = 'btn-icon';
            delBtn.style.fontSize = '1rem';
            delBtn.style.color = '#ef4444';
            delBtn.title = '削除';

            textInput.addEventListener('click', e => e.stopPropagation());
            colorInput.addEventListener('click', e => e.stopPropagation());
            delBtn.addEventListener('click', e => e.stopPropagation());

            applyBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                dom.editor.focus();
                document.execCommand('foreColor', false, state.colorTags[index].color);
                dom.colorPicker.value = state.colorTags[index].color;
            });

            textInput.addEventListener('input', (e) => {
                state.colorTags[index].label = e.target.value;
                localStorage.setItem(COLOR_TAGS_STORAGE_KEY, JSON.stringify(state.colorTags));
            });

            colorInput.addEventListener('input', (e) => {
                state.colorTags[index].color = e.target.value;
                localStorage.setItem(COLOR_TAGS_STORAGE_KEY, JSON.stringify(state.colorTags));
            });

            delBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                state.colorTags.splice(index, 1);
                localStorage.setItem(COLOR_TAGS_STORAGE_KEY, JSON.stringify(state.colorTags));
                renderColorTags();
            });

            row.appendChild(applyBtn);
            row.appendChild(colorInput);
            row.appendChild(textInput);
            row.appendChild(delBtn);
            dom.colorTagList.appendChild(row);
        });
    }

    dom.addColorTagBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const randomColor = '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0');
        state.colorTags.push({ color: randomColor, label: '' });
        localStorage.setItem(COLOR_TAGS_STORAGE_KEY, JSON.stringify(state.colorTags));
        renderColorTags();
    });

    renderColorTags();

    if (dom.memoInlineCodeBtn) {
        dom.memoInlineCodeBtn.addEventListener('click', (e) => {
            e.preventDefault();
            applyMemoInlineCode();
        });
    }
    if (dom.memoCodeBlockBtn) {
        dom.memoCodeBlockBtn.addEventListener('click', (e) => {
            e.preventDefault();
            applyMemoCodeBlock();
        });
    }

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.color-controls')) {
            dom.colorPalettePopup.classList.remove('show');
            dom.colorTagsPopup.classList.remove('show');
        }
    });
}
