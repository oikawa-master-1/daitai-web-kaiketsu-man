import { dom } from '../dom/refs.js';
import { state } from '../state.js';
import { loadHandle, saveHandle, verifyPermission } from './folder-handle-db.js';

const PROJECT_ROOT_HANDLE_KEY = 'projectRootDirectoryHandle';
const APP_DIRECTORY_NAME = 'standalone-js-app';

function setProjectRootStatus(message, isError = false) {
    if (!dom.projectRootStatus) return;
    dom.projectRootStatus.textContent = message;
    dom.projectRootStatus.classList.toggle('error', isError);
}

function updateProjectRootButton() {
    if (!dom.projectRootConnectBtn) return;

    if (typeof window.showDirectoryPicker !== 'function') {
        dom.projectRootConnectBtn.disabled = true;
        dom.projectRootConnectText.textContent = '一括接続不可';
        dom.projectRootConnectBtn.title = 'このブラウザはフォルダ接続に対応していません';
        setProjectRootStatus('ブラウザ非対応', true);
        return;
    }

    dom.projectRootConnectBtn.disabled = false;
    if (state.projectRoot.useFolderStorage && state.projectRoot.directoryHandle) {
        dom.projectRootConnectText.textContent = 'PJ一括接続済み';
        dom.projectRootConnectBtn.title = `${state.projectRoot.directoryHandle.name} 配下の保存先へ接続しています`;
        dom.projectRootConnectBtn.classList.add('connected');
        dom.projectRootStatus.classList.add('connected');
        setProjectRootStatus(state.projectRoot.directoryHandle.name);
        return;
    }

    dom.projectRootConnectBtn.classList.remove('connected');
    dom.projectRootStatus.classList.remove('connected');
    if (state.projectRoot.directoryHandle) {
        dom.projectRootConnectText.textContent = 'PJを再接続';
        dom.projectRootConnectBtn.title = '前回接続したPJルートの権限を再取得します';
        setProjectRootStatus('再接続が必要', true);
        return;
    }

    dom.projectRootConnectText.textContent = 'PJ一括接続';
    dom.projectRootConnectBtn.title = 'standalone-js-app_v1 フォルダを一度だけ選択します';
    setProjectRootStatus('未接続');
}

async function isValidProjectRoot(handle) {
    try {
        await handle.getFileHandle('AGENTS.md');
        const appDirectory = await handle.getDirectoryHandle(APP_DIRECTORY_NAME);
        await appDirectory.getDirectoryHandle('record');
        await appDirectory.getDirectoryHandle('knowledge-base');
        return true;
    } catch {
        return false;
    }
}

async function activateProjectRoot(handle) {
    state.projectRoot.directoryHandle = handle;
    state.projectRoot.useFolderStorage = true;
    await saveHandle(handle, PROJECT_ROOT_HANDLE_KEY);
    updateProjectRootButton();
}

export async function initializeProjectRootStorage() {
    state.projectRoot.directoryHandle = null;
    state.projectRoot.useFolderStorage = false;
    updateProjectRootButton();

    const savedHandle = await loadHandle(PROJECT_ROOT_HANDLE_KEY);
    if (!savedHandle) return false;

    state.projectRoot.directoryHandle = savedHandle;
    try {
        const permission = await savedHandle.queryPermission({ mode: 'readwrite' });
        if (permission === 'granted' && await isValidProjectRoot(savedHandle)) {
            state.projectRoot.useFolderStorage = true;
        }
    } catch (error) {
        console.error('PJルート接続の復元に失敗しました', error);
    }
    updateProjectRootButton();
    return state.projectRoot.useFolderStorage;
}

export async function connectProjectRootStorage() {
    if (typeof window.showDirectoryPicker !== 'function') {
        updateProjectRootButton();
        return false;
    }

    try {
        const previousHandle = state.projectRoot.directoryHandle;
        if (previousHandle && await verifyPermission(previousHandle, true) && await isValidProjectRoot(previousHandle)) {
            await activateProjectRoot(previousHandle);
            return true;
        }

        const options = { mode: 'readwrite', id: 'standalone-app-project-root' };
        if (previousHandle) options.startIn = previousHandle;
        const handle = await window.showDirectoryPicker(options);
        if (!(await verifyPermission(handle, true))) return false;
        if (!(await isValidProjectRoot(handle))) {
            setProjectRootStatus('standalone-js-app_v1 を選択してください', true);
            return false;
        }

        await activateProjectRoot(handle);
        return true;
    } catch (error) {
        if (error?.name !== 'AbortError') {
            console.error('PJルートの一括接続に失敗しました', error);
            setProjectRootStatus('接続に失敗しました', true);
        }
        updateProjectRootButton();
        return false;
    }
}

export function getProjectRootHandle() {
    return state.projectRoot.useFolderStorage ? state.projectRoot.directoryHandle : null;
}

export async function getProjectDirectoryHandle(pathSegments) {
    const rootHandle = getProjectRootHandle();
    if (!rootHandle) return null;

    try {
        let handle = await rootHandle.getDirectoryHandle(APP_DIRECTORY_NAME);
        for (const segment of pathSegments) {
            handle = await handle.getDirectoryHandle(segment);
        }
        return handle;
    } catch (error) {
        console.error(`PJ配下のフォルダを取得できません: ${pathSegments.join('/')}`, error);
        return null;
    }
}

export function registerProjectRootStorageListener(onConnected) {
    if (!dom.projectRootConnectBtn) return;
    dom.projectRootConnectBtn.addEventListener('click', async () => {
        const connected = await connectProjectRootStorage();
        if (!connected || typeof onConnected !== 'function') return;
        setProjectRootStatus('データを読み込み中...');
        try {
            await onConnected();
            setProjectRootStatus(state.projectRoot.directoryHandle.name);
        } catch (error) {
            console.error('PJ一括接続後の読み込みに失敗しました', error);
            setProjectRootStatus('読み込みに失敗しました', true);
        }
    });
}
