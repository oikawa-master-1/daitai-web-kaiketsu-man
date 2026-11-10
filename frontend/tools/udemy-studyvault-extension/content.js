(function initializeUdemyStudyVaultExporter() {
    if (window.top !== window || document.getElementById('study-vault-udemy-exporter')) return;

    const parser = globalThis.StudyVaultUdemyParser;
    const exportRoot = document.createElement('div');
    exportRoot.id = 'study-vault-udemy-exporter';

    const exportButton = document.createElement('button');
    exportButton.type = 'button';
    exportButton.textContent = 'StudyVault用JSONを出力';

    const status = document.createElement('div');
    status.className = 'study-vault-export-status';
    status.setAttribute('role', 'status');

    exportRoot.append(exportButton, status);
    document.body.appendChild(exportRoot);

    function setStatus(message, isError = false) {
        status.textContent = message;
        status.classList.toggle('error', isError);
    }

    function normalizeText(value) {
        return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function getPageIdentifiers() {
        const match = location.pathname.match(/\/quiz\/(\d+)\/result\/(\d+)/);
        return {
            quizId: match?.[1] || 'unknown-quiz',
            attemptId: match?.[2] || 'unknown-attempt'
        };
    }

    function getResultRoot() {
        return document.querySelector('[data-purpose="quiz-results"]')
            || document.querySelector('[data-purpose*="quiz-result"]')
            || document.querySelector('main')
            || document.body;
    }

    async function expandQuestionDetails(root) {
        const expansionPattern = /(回答を表示|解説を表示|詳細を表示|展開する|すべて展開|review answer|show answer|expand)/i;
        const questionControlPattern = /(question|answer|result|assessment|practice-test|review)/i;
        let expandedCount = 0;

        for (let pass = 0; pass < 5; pass += 1) {
            const targets = [...root.querySelectorAll('button')].filter((button) => {
                if (button.disabled || button.getAttribute('aria-expanded') === 'true') return false;
                const text = normalizeText(button.textContent);
                const purpose = [
                    button.dataset.purpose,
                    button.getAttribute('aria-label'),
                    button.getAttribute('aria-controls'),
                    button.className
                ].filter(Boolean).join(' ');
                return expansionPattern.test(text)
                    || (button.getAttribute('aria-expanded') === 'false' && questionControlPattern.test(purpose));
            });
            if (!targets.length) break;
            targets.forEach((button) => button.click());
            expandedCount += targets.length;
            await new Promise((resolve) => setTimeout(resolve, 500));
        }

        if (expandedCount) await new Promise((resolve) => setTimeout(resolve, 900));
        return expandedCount;
    }

    function findQuestionAnchor(root, question) {
        const promptFragment = normalizeText(question.prompt).slice(0, 80);
        if (!promptFragment) return null;

        const candidates = [...root.querySelectorAll('h1, h2, h3, h4, p, [data-purpose*="question"]')]
            .filter((element) => normalizeText(element.textContent).includes(promptFragment))
            .sort((left, right) => left.textContent.length - right.textContent.length);
        return candidates[0] || null;
    }

    function isContentImage(image) {
        const sourceUrl = image.currentSrc || image.src || '';
        if (!sourceUrl) return false;
        const description = `${image.alt || ''} ${sourceUrl}`.toLocaleLowerCase();
        if (/(udemy.*logo|avatar|profile|rating|icon|open-badges|\/user\/|certification)/.test(description)) return false;
        const width = image.naturalWidth || Number(image.getAttribute('width')) || image.clientWidth;
        const height = image.naturalHeight || Number(image.getAttribute('height')) || image.clientHeight;
        return width >= 80 || height >= 80 || Boolean(image.alt?.trim());
    }

    function extensionFromMimeType(mimeType, sourceUrl) {
        const types = {
            'image/png': 'png',
            'image/jpeg': 'jpg',
            'image/webp': 'webp',
            'image/gif': 'gif',
            'image/svg+xml': 'svg'
        };
        if (types[mimeType]) return types[mimeType];
        const urlExtension = String(sourceUrl || '').match(/\.([a-z0-9]{2,5})(?:[?#]|$)/i)?.[1]?.toLowerCase();
        return urlExtension || 'png';
    }

    function fetchImageAsDataUrl(url) {
        if (url.startsWith('data:')) {
            return Promise.resolve({ ok: true, dataUrl: url, mimeType: url.slice(5, url.indexOf(';')) || 'image/png' });
        }
        return new Promise((resolve) => {
            chrome.runtime.sendMessage({ type: 'study-vault-fetch-image', url }, (response) => {
                if (chrome.runtime.lastError) {
                    resolve({ ok: false, error: chrome.runtime.lastError.message });
                    return;
                }
                resolve(response || { ok: false, error: '画像取得結果がありません' });
            });
        });
    }

    const EXPLANATION_BLOCK_ELEMENTS = new Set([
        'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DIV', 'FIGCAPTION', 'FIGURE',
        'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'UL'
    ]);

    function findExplanationContentRoot(images, question, nextQuestionAnchor) {
        if (!images.length) return null;
        const expectedPrefix = normalizeText(question.overallExplanation).slice(0, 80);
        let candidate = images[0].parentElement;

        while (candidate && candidate !== document.body) {
            if (nextQuestionAnchor && candidate.contains(nextQuestionAnchor)) break;
            const containsAllImages = images.every((image) => candidate.contains(image));
            const candidateText = normalizeText(candidate.textContent);
            if (containsAllImages && expectedPrefix && candidateText.includes(expectedPrefix)) return candidate;
            candidate = candidate.parentElement;
        }
        return null;
    }

    function buildFallbackExplanationBlocks(question, imageRecords) {
        const blocks = [];
        const heading = 'アーキテクチャ図の解説';
        const headingIndex = question.overallExplanation.indexOf(heading);
        if (imageRecords.length && headingIndex >= 0) {
            const splitIndex = headingIndex + heading.length;
            const beforeImage = question.overallExplanation.slice(0, splitIndex).trim();
            const afterImage = question.overallExplanation.slice(splitIndex).trim();
            if (beforeImage) blocks.push({ type: 'text', text: beforeImage });
            imageRecords.forEach((_, imageIndex) => blocks.push({ type: 'image', imageIndex }));
            if (afterImage) blocks.push({ type: 'text', text: afterImage });
            return { blocks, orderSource: 'heading' };
        }
        if (question.overallExplanation) blocks.push({ type: 'text', text: question.overallExplanation });
        imageRecords.forEach((_, imageIndex) => blocks.push({ type: 'image', imageIndex }));
        return { blocks, orderSource: 'end' };
    }

    function extractExplanationBlocks(contentRoot, question, imageRecords) {
        if (!contentRoot || !imageRecords.length) {
            return buildFallbackExplanationBlocks(question, imageRecords);
        }

        const imageIndexByElement = new Map(
            imageRecords.map((record, imageIndex) => [record.element, imageIndex])
        );
        const blocks = [];
        let textBuffer = '';

        function appendText(value) {
            const text = String(value || '').replace(/\s+/g, ' ');
            if (!text.trim()) {
                if (textBuffer && !textBuffer.endsWith(' ')) textBuffer += ' ';
                return;
            }
            textBuffer += text;
        }

        function appendBoundary() {
            textBuffer = textBuffer.replace(/[ \t]+$/g, '');
            if (textBuffer && !textBuffer.endsWith('\n\n')) textBuffer += '\n\n';
        }

        function flushText() {
            const text = textBuffer
                .replace(/^\s*全体的な説明\s*/u, '')
                .split(/\n\n\s*リソース(?:\n\n|$)/u)[0]
                .trim();
            textBuffer = '';
            if (!text) return;
            const previous = blocks[blocks.length - 1];
            if (previous?.type === 'text') previous.text = `${previous.text}\n\n${text}`;
            else blocks.push({ type: 'text', text });
        }

        function walk(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                appendText(node.nodeValue);
                return;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) return;
            const element = node;
            if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'BUTTON'].includes(element.tagName)) return;
            if (element.tagName === 'IMG') {
                const imageIndex = imageIndexByElement.get(element);
                if (Number.isInteger(imageIndex)) {
                    flushText();
                    blocks.push({ type: 'image', imageIndex });
                }
                return;
            }
            if (element.tagName === 'BR') {
                appendBoundary();
                return;
            }

            const isBlock = EXPLANATION_BLOCK_ELEMENTS.has(element.tagName);
            if (isBlock) appendBoundary();
            element.childNodes.forEach(walk);
            if (isBlock) appendBoundary();
        }

        walk(contentRoot);
        flushText();

        const expectedPrefix = normalizeText(question.overallExplanation).slice(0, 80);
        const extractedText = normalizeText(
            blocks.filter((block) => block.type === 'text').map((block) => block.text).join(' ')
        );
        const hasExpectedText = !expectedPrefix
            || extractedText.includes(expectedPrefix)
            || expectedPrefix.includes(extractedText.slice(0, Math.min(40, extractedText.length)));
        if (!hasExpectedText) return buildFallbackExplanationBlocks(question, imageRecords);

        const includedImageIndexes = new Set(
            blocks.filter((block) => block.type === 'image').map((block) => block.imageIndex)
        );
        imageRecords.forEach((_, imageIndex) => {
            if (!includedImageIndexes.has(imageIndex)) blocks.push({ type: 'image', imageIndex });
        });
        const imageBlockIndex = blocks.findIndex((block) => block.type === 'image');
        const hasTextAfterImage = blocks.slice(imageBlockIndex + 1).some((block) => block.type === 'text');
        const architectureHeading = 'アーキテクチャ図の解説';
        const architectureHeadingIndex = question.overallExplanation.indexOf(architectureHeading);
        const explanationAfterHeading = architectureHeadingIndex >= 0
            ? question.overallExplanation.slice(architectureHeadingIndex + architectureHeading.length).trim()
            : '';
        if (imageBlockIndex >= 0 && explanationAfterHeading && !hasTextAfterImage) {
            return buildFallbackExplanationBlocks(question, imageRecords);
        }
        return { blocks, orderSource: 'dom' };
    }

    function selectPreferredImageByUrl(images) {
        const preferredByUrl = new Map();
        images.forEach((image) => {
            const sourceUrl = image.currentSrc || image.src;
            const current = preferredByUrl.get(sourceUrl);
            const isVisible = image.clientWidth > 0 && image.clientHeight > 0;
            const currentIsVisible = current && current.clientWidth > 0 && current.clientHeight > 0;
            if (!current || (isVisible && !currentIsVisible)) preferredByUrl.set(sourceUrl, image);
        });
        return [...preferredByUrl.values()];
    }

    async function collectQuestionImages(root, questions) {
        const warnings = [];
        let imageCount = 0;
        const imageBuckets = questions.map(() => []);
        const anchors = questions.map((question) => findQuestionAnchor(root, question));
        const uniqueImages = selectPreferredImageByUrl(
            [...root.querySelectorAll('img')].filter(isContentImage)
        );

        if (uniqueImages.length === questions.length) {
            uniqueImages.forEach((image, index) => imageBuckets[index].push(image));
        } else {
            uniqueImages.forEach((image) => {
                let questionIndex = -1;
                anchors.forEach((anchor, index) => {
                    if (!anchor) return;
                    const relation = anchor.compareDocumentPosition(image);
                    if (anchor === image || (relation & Node.DOCUMENT_POSITION_FOLLOWING)) {
                        questionIndex = index;
                    }
                });
                if (questionIndex >= 0) imageBuckets[questionIndex].push(image);
            });
        }

        for (let questionIndex = 0; questionIndex < questions.length; questionIndex += 1) {
            const question = questions[questionIndex];
            const questionImages = imageBuckets[questionIndex];
            question.overallExplanationImages = [];

            const imageRecords = [];

            for (let imageIndex = 0; imageIndex < questionImages.length; imageIndex += 1) {
                const image = questionImages[imageIndex];
                const sourceUrl = image.currentSrc || image.src;
                const fetched = await fetchImageAsDataUrl(sourceUrl);
                if (!fetched.ok) {
                    warnings.push(`問題${question.sourceNumber}: 画像を取得できませんでした (${fetched.error})`);
                    continue;
                }
                const extension = extensionFromMimeType(fetched.mimeType, sourceUrl);
                const fileName = `q-${String(question.sourceNumber || questionIndex + 1).padStart(3, '0')}-${imageIndex + 1}.${extension}`;
                const exportedImage = {
                    fileName,
                    mimeType: fetched.mimeType,
                    dataUrl: fetched.dataUrl,
                    alt: image.alt || '',
                    sourceUrl
                };
                question.overallExplanationImages.push(exportedImage);
                imageRecords.push({ element: image, exportedImage });
                imageCount += 1;
            }

            const nextQuestionAnchor = anchors[questionIndex + 1] || null;
            const contentRoot = findExplanationContentRoot(
                imageRecords.map((record) => record.element),
                question,
                nextQuestionAnchor
            );
            const explanationOrder = extractExplanationBlocks(contentRoot, question, imageRecords);
            question.overallExplanationBlocks = explanationOrder.blocks;
            if (imageRecords.length && explanationOrder.orderSource === 'end') {
                warnings.push(`問題${question.sourceNumber}: 画像位置を特定できなかったため解説末尾に配置しました`);
            }
        }

        return { imageCount, warnings };
    }

    function collectDiagnostics(root, rawText) {
        const describeElement = (element) => ({
            tag: element.tagName.toLowerCase(),
            text: normalizeText(element.textContent).slice(0, 160),
            ariaLabel: element.getAttribute('aria-label') || '',
            ariaExpanded: element.getAttribute('aria-expanded'),
            ariaControls: element.getAttribute('aria-controls') || '',
            dataPurpose: element.dataset.purpose || '',
            className: typeof element.className === 'string' ? element.className.slice(0, 240) : ''
        });

        return {
            rawText,
            buttons: [...root.querySelectorAll('button')].slice(0, 300).map(describeElement),
            images: [...root.querySelectorAll('img')].slice(0, 300).map((image) => ({
                src: image.currentSrc || image.src || '',
                alt: image.alt || '',
                naturalWidth: image.naturalWidth || 0,
                naturalHeight: image.naturalHeight || 0,
                clientWidth: image.clientWidth || 0,
                clientHeight: image.clientHeight || 0,
                dataPurpose: image.dataset.purpose || '',
                parent: image.parentElement ? describeElement(image.parentElement) : null
            })),
            inlineSvgCount: root.querySelectorAll('svg').length,
            canvasCount: root.querySelectorAll('canvas').length,
            pictureCount: root.querySelectorAll('picture').length
        };
    }

    function downloadJson(payload, fileName) {
        const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    exportButton.addEventListener('click', async () => {
        exportButton.disabled = true;
        setStatus('問題と画像を取得しています...');
        try {
            const root = getResultRoot();
            const expandedCount = await expandQuestionDetails(root);
            const rawText = root.innerText || '';
            const parsed = parser.parseText(rawText);
            const identifiers = getPageIdentifiers();

            if (parsed.questions.length === 0) {
                downloadJson({
                    format: 'study-vault-udemy-diagnostic',
                    version: 1,
                    exportedAt: new Date().toISOString(),
                    pageUrl: location.href,
                    ...identifiers,
                    detectedBlocks: parsed.detectedBlocks,
                    parseErrors: parsed.errors,
                    rawText
                }, `study-vault-udemy-debug-${identifiers.attemptId}.json`);
                setStatus('解析できませんでした。調査用JSONを出力しました。', true);
                return;
            }

            const imageResult = await collectQuestionImages(root, parsed.questions);
            const payload = {
                format: 'study-vault-udemy-export',
                version: 2,
                exportedAt: new Date().toISOString(),
                pageUrl: location.href,
                ...identifiers,
                expandedCount,
                questions: parsed.questions,
                warnings: [...parsed.errors.map((error) => error.message), ...imageResult.warnings],
                diagnostics: collectDiagnostics(root, rawText)
            };
            downloadJson(payload, `study-vault-udemy-${identifiers.quizId}-${identifiers.attemptId}.json`);
            setStatus(`${parsed.questions.length}問・画像${imageResult.imageCount}件を出力しました`);
        } catch (error) {
            console.error('StudyVault用JSONの出力に失敗しました', error);
            setStatus(`出力に失敗しました: ${String(error?.message || error)}`, true);
        } finally {
            exportButton.disabled = false;
        }
    });
}());
