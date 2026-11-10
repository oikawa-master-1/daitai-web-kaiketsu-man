function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    let binary = '';
    for (let index = 0; index < bytes.length; index += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
    }
    return btoa(binary);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== 'study-vault-fetch-image') return false;

    (async () => {
        try {
            const response = await fetch(message.url, { credentials: 'include' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const blob = await response.blob();
            const base64 = arrayBufferToBase64(await blob.arrayBuffer());
            sendResponse({
                ok: true,
                dataUrl: `data:${blob.type || 'application/octet-stream'};base64,${base64}`,
                mimeType: blob.type || 'application/octet-stream'
            });
        } catch (error) {
            sendResponse({ ok: false, error: String(error?.message || error) });
        }
    })();

    return true;
});
