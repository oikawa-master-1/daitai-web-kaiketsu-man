import { DEFAULT_AGENT_MD } from '../config/default-agent-md.js';
import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { loadHandle, saveHandle, verifyPermission } from '../storage/folder-handle-db.js';
import { getProjectRootHandle } from '../storage/project-root-storage.js';
import { showInlineStatus } from '../utils/ui-status.js';

const AGENT_DIRECTORY_HANDLE_KEY = 'projectAgentDirectoryHandle';
const AGENT_FILE_NAME = 'AGENTS.md';

function setAgentContent(content) {
    state.agent.content = content || DEFAULT_AGENT_MD;
    if (dom.agentEditor) {
        dom.agentEditor.value = state.agent.content;
    }
}

function updateAgentFolderButton() {
    if (!dom.agentConnectFolderBtn) return;
    if (typeof window.showDirectoryPicker !== 'function') {
        dom.agentConnectFolderBtn.disabled = true;
        dom.agentConnectFolderBtn.textContent = 'フォルダ保存不可';
        dom.agentConnectFolderBtn.title = 'このブラウザはフォルダ保存に対応していません';
        return;
    }

    dom.agentConnectFolderBtn.disabled = false;
    if (state.agent.useFolderStorage && state.agent.directoryHandle) {
        dom.agentConnectFolderBtn.textContent = `接続中: ${state.agent.directoryHandle.name}`;
        dom.agentConnectFolderBtn.title = `${state.agent.directoryHandle.name}/${AGENT_FILE_NAME} を編集します`;
        dom.agentConnectFolderBtn.classList.replace('btn-primary', 'btn-secondary');
        dom.agentConnectFolderBtn.style.backgroundColor = '#10b981';
        dom.agentConnectFolderBtn.style.color = '#fff';
        return;
    }
    if (state.agent.directoryHandle) {
        dom.agentConnectFolderBtn.textContent = '前回のフォルダを再接続';
        dom.agentConnectFolderBtn.title = 'ブラウザにフォルダ権限が残っていないため、クリックして再接続してください';
        dom.agentConnectFolderBtn.classList.replace('btn-secondary', 'btn-primary');
        dom.agentConnectFolderBtn.style.backgroundColor = '';
        dom.agentConnectFolderBtn.style.color = '';
        return;
    }

    dom.agentConnectFolderBtn.textContent = 'PJルート接続';
    dom.agentConnectFolderBtn.title = 'daitai-web-kaiketsu-man フォルダを選択してください';
    dom.agentConnectFolderBtn.classList.replace('btn-secondary', 'btn-primary');
    dom.agentConnectFolderBtn.style.backgroundColor = '';
    dom.agentConnectFolderBtn.style.color = '';
}

async function readAgentFromFolder() {
    if (!state.agent.directoryHandle) return null;
    try {
        const fileHandle = await state.agent.directoryHandle.getFileHandle(AGENT_FILE_NAME, { create: true });
        const file = await fileHandle.getFile();
        const text = await file.text();
        if (!text.trim()) {
            await writeAgentToFolder(DEFAULT_AGENT_MD);
            return DEFAULT_AGENT_MD;
        }
        return text;
    } catch (error) {
        console.error(`${AGENT_FILE_NAME} の読み込みに失敗しました`, error);
        return null;
    }
}

async function writeAgentToFolder(content) {
    if (!state.agent.directoryHandle) return false;
    try {
        const fileHandle = await state.agent.directoryHandle.getFileHandle(AGENT_FILE_NAME, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(content.endsWith('\n') ? content : `${content}\n`);
        await writable.close();
        return true;
    } catch (error) {
        console.error(`${AGENT_FILE_NAME} の保存に失敗しました`, error);
        return false;
    }
}

async function canRestoreAgentFolderConnection(handle) {
    try {
        if (!handle || typeof handle.queryPermission !== 'function') return false;
        return (await handle.queryPermission({ mode: 'readwrite' })) === 'granted';
    } catch (error) {
        console.error('AGENTフォルダ権限の確認に失敗しました', error);
        return false;
    }
}

async function connectAgentFolder(forcePicker = false) {
    if (typeof window.showDirectoryPicker !== 'function') {
        showInlineStatus(dom.agentStatus, 'このブラウザはフォルダ保存に対応していません', true);
        updateAgentFolderButton();
        return false;
    }

    try {
        if (!forcePicker && state.agent.directoryHandle) {
            const hasPermission = await verifyPermission(state.agent.directoryHandle, true);
            if (hasPermission) {
                state.agent.useFolderStorage = true;
                updateAgentFolderButton();
                return true;
            }
        }

        const pickerOptions = {
            mode: 'readwrite',
            id: 'project-agent-root-folder'
        };
        if (state.agent.directoryHandle) {
            pickerOptions.startIn = state.agent.directoryHandle;
        }
        state.agent.directoryHandle = await window.showDirectoryPicker(pickerOptions);
        const hasPermission = await verifyPermission(state.agent.directoryHandle, true);
        if (!hasPermission) {
            state.agent.useFolderStorage = false;
            updateAgentFolderButton();
            return false;
        }

        await saveHandle(state.agent.directoryHandle, AGENT_DIRECTORY_HANDLE_KEY);
        state.agent.useFolderStorage = true;
        updateAgentFolderButton();
        return true;
    } catch (error) {
        console.error('AGENTフォルダ接続に失敗しました', error);
        updateAgentFolderButton();
        return false;
    }
}

async function loadAgentFromConnectedFolder(showStatus = false) {
    const text = await readAgentFromFolder();
    if (text === null) {
        state.agent.useFolderStorage = false;
        updateAgentFolderButton();
        showInlineStatus(dom.agentStatus, 'AGENTS.md を読み込めませんでした', true);
        return false;
    }

    setAgentContent(text);
    updateAgentFolderButton();
    if (showStatus) {
        showInlineStatus(dom.agentStatus, 'AGENTS.md を読み込みました');
    }
    return true;
}

export function buildAgentContext() {
    const content = (state.agent.content || '').trim();
    if (!content) return '';
    return `# AGENTS rules\n${content}`;
}

export async function initializeAgent() {
    setAgentContent(DEFAULT_AGENT_MD);
    state.agent.useFolderStorage = false;

    const projectRootHandle = getProjectRootHandle();
    if (projectRootHandle) {
        state.agent.directoryHandle = projectRootHandle;
        state.agent.useFolderStorage = true;
        await loadAgentFromConnectedFolder(false);
    } else {
        const savedHandle = await loadHandle(AGENT_DIRECTORY_HANDLE_KEY);
        if (savedHandle) {
            state.agent.directoryHandle = savedHandle;
            if (await canRestoreAgentFolderConnection(savedHandle)) {
                state.agent.useFolderStorage = true;
                await loadAgentFromConnectedFolder(false);
            }
        }
    }

    updateAgentFolderButton();
    if (!state.agent.useFolderStorage && !state.agent.directoryHandle) {
        showInlineStatus(dom.agentStatus, '左上の「PJ一括接続」からPJルートを接続してください', true);
    }
}

export function registerAgentListeners() {
    if (dom.agentEditor) {
        dom.agentEditor.addEventListener('input', () => {
            state.agent.content = dom.agentEditor.value;
        });
    }

    if (dom.agentConnectFolderBtn) {
        dom.agentConnectFolderBtn.addEventListener('click', async () => {
            const connected = await connectAgentFolder(true);
            if (!connected) {
                showInlineStatus(dom.agentStatus, 'PJルートに接続できませんでした', true);
                return;
            }
            await loadAgentFromConnectedFolder(true);
        });
    }

    if (dom.saveAgentBtn) {
        dom.saveAgentBtn.addEventListener('click', async () => {
            const content = dom.agentEditor?.value || '';
            state.agent.content = content;
            if (!state.agent.useFolderStorage || !state.agent.directoryHandle) {
                showInlineStatus(dom.agentStatus, 'PJルートを接続してください', true);
                return;
            }
            const saved = await writeAgentToFolder(content);
            showInlineStatus(dom.agentStatus, saved ? 'AGENTS.md を保存しました' : 'AGENTS.md の保存に失敗しました', !saved);
        });
    }

    if (dom.reloadAgentBtn) {
        dom.reloadAgentBtn.addEventListener('click', async () => {
            if (!state.agent.useFolderStorage || !state.agent.directoryHandle) {
                showInlineStatus(dom.agentStatus, 'PJルートを接続してください', true);
                return;
            }
            await loadAgentFromConnectedFolder(true);
        });
    }
}
