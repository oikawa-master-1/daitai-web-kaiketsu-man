(function initializeStudyVaultUdemyParser(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.StudyVaultUdemyParser = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function createParser() {
    const STATUS_MARKERS = new Set([
        '正解',
        '回答は正解です',
        '回答は不正解です',
        '選択は正解です',
        '選択は不正解です',
        '正しい選択',
        '不正解'
    ]);
    const CORRECT_MARKERS = new Set(['正解', '回答は正解です', '選択は正解です', '正しい選択']);
    const PAGE_END_MARKERS = new Set([
        '結果の概要に戻る',
        '一番上までスクロールして戻る'
    ]);
    const STRUCTURAL_MARKERS = new Set([
        ...STATUS_MARKERS,
        ...PAGE_END_MARKERS,
        '説明',
        '全体的な説明',
        'リソース'
    ]);

    function toAsciiNumber(value) {
        return Number(String(value).replace(/[０-９]/g, (char) => String(char.charCodeAt(0) - 0xFEE0)));
    }

    function splitQuestionBlocks(text) {
        const normalizedText = String(text || '').replace(/\r\n?/g, '\n');
        const matches = [...normalizedText.matchAll(/^問題\s*([0-9０-９]+)\s*$/gm)];
        return matches.map((match, index) => ({
            number: toAsciiNumber(match[1]),
            text: normalizedText.slice(match.index, matches[index + 1]?.index ?? normalizedText.length).trim()
        }));
    }

    function splitParagraphs(text) {
        const normalized = String(text || '')
            .replace(/\r\n?/g, '\n')
            .split('\n')
            .map((line) => STRUCTURAL_MARKERS.has(line.trim()) ? `\n${line.trim()}\n` : line)
            .join('\n');
        return normalized
            .split(/\n\s*\n/)
            .map((paragraph) => paragraph.trim())
            .filter(Boolean);
    }

    function parseQuestion(block) {
        const paragraphs = splitParagraphs(block.text);
        if (!/^問題\s*[0-9０-９]+$/.test(paragraphs[0] || '')) {
            throw new Error(`問題${block.number}: 問題番号を読み取れません`);
        }

        const explanationIndexes = [];
        paragraphs.forEach((paragraph, index) => {
            if (paragraph === '説明') explanationIndexes.push(index);
        });
        if (explanationIndexes.length < 2) {
            throw new Error(`問題${block.number}: 選択肢の説明を読み取れません`);
        }

        const options = explanationIndexes.map((explanationIndex) => {
            const optionIndex = explanationIndex - 1;
            const markerIndex = STATUS_MARKERS.has(paragraphs[optionIndex - 1]) ? optionIndex - 1 : null;
            return {
                optionIndex,
                explanationIndex,
                markerIndex,
                marker: markerIndex === null ? '' : paragraphs[markerIndex]
            };
        });

        const overallIndex = paragraphs.indexOf('全体的な説明');
        const resourceIndex = paragraphs.indexOf('リソース');
        const pageEndIndex = paragraphs.findIndex((paragraph) => PAGE_END_MARKERS.has(paragraph));
        const hardEnd = pageEndIndex >= 0 ? pageEndIndex : paragraphs.length;
        const contentEnd = overallIndex >= 0
            ? overallIndex
            : resourceIndex >= 0
                ? resourceIndex
                : hardEnd;
        const promptStart = STATUS_MARKERS.has(paragraphs[1]) ? 2 : 1;
        const firstOptionStart = options[0].markerIndex ?? options[0].optionIndex;
        const prompt = paragraphs
            .slice(promptStart, firstOptionStart)
            .join('\n\n')
            .replace(/^これについて詳しく説明してください\s*/, '')
            .trim();
        const choices = options.map((option) => paragraphs[option.optionIndex]);
        const explanations = options.map((option, index) => {
            const nextOption = options[index + 1];
            const end = nextOption ? (nextOption.markerIndex ?? nextOption.optionIndex) : contentEnd;
            return paragraphs.slice(option.explanationIndex + 1, end).join('\n\n').trim();
        });
        const answerIndexes = options
            .map((option, index) => CORRECT_MARKERS.has(option.marker) ? index : -1)
            .filter((index) => index >= 0);
        const overallEnd = Math.min(
            resourceIndex > overallIndex ? resourceIndex : hardEnd,
            hardEnd
        );
        const overallExplanation = overallIndex >= 0
            ? paragraphs.slice(overallIndex + 1, overallEnd).join('\n\n').trim()
            : '';

        if (!prompt || choices.some((choice) => !choice) || explanations.some((explanation) => !explanation)) {
            throw new Error(`問題${block.number}: 問題文、選択肢、または説明が空です`);
        }
        if (answerIndexes.length === 0) {
            throw new Error(`問題${block.number}: 正解を判定できません`);
        }

        return {
            sourceNumber: block.number,
            prompt,
            choices,
            explanations,
            answerIndex: answerIndexes[0],
            answerIndexes,
            overallExplanation
        };
    }

    function parseText(text) {
        const blocks = splitQuestionBlocks(text);
        const questions = [];
        const errors = [];
        blocks.forEach((block) => {
            try {
                questions.push(parseQuestion(block));
            } catch (error) {
                errors.push({
                    sourceNumber: block.number,
                    message: String(error?.message || error)
                });
            }
        });
        return { questions, errors, detectedBlocks: blocks.length };
    }

    return { parseText, splitQuestionBlocks };
}));
