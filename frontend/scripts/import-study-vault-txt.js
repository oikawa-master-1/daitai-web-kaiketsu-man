/**
 * StudyVault向けの問題TXTをJSONへ取り込む。
 * Usage: node scripts/import-study-vault-txt.js <input.txt> [study-vault.json] [--dry-run]
 */
const fs = require('fs');
const path = require('path');

const CATEGORY_NAME = 'AWS SAA';
const DEFAULT_OUTPUT_PATH = path.join(__dirname, '..', 'knowledge-base', 'StudyVault', 'study-vault.json');
const STATUS_MARKERS = new Set([
    '正解',
    '回答は不正解です',
    '選択は正解です',
    '選択は不正解です',
    '正しい選択',
    '不正解'
]);
const CORRECT_MARKERS = new Set(['正解', '選択は正解です', '正しい選択']);
const STRUCTURAL_MARKERS = new Set([
    ...STATUS_MARKERS,
    '説明',
    '全体的な説明',
    'リソース'
]);

function toAsciiNumber(value) {
    return Number(String(value).replace(/[０-９]/g, (char) => String(char.charCodeAt(0) - 0xFEE0)));
}

function splitQuestionBlocks(text) {
    const matches = [...text.matchAll(/^問題([0-9０-９]+)\s*$/gm)];
    return matches.map((match, index) => ({
        number: toAsciiNumber(match[1]),
        text: text.slice(match.index, matches[index + 1]?.index ?? text.length).trim()
    }));
}

function splitParagraphs(text) {
    const normalized = text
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
    if (!/^問題[0-9０-９]+$/.test(paragraphs[0] || '')) {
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
    const contentEnd = overallIndex >= 0
        ? overallIndex
        : resourceIndex >= 0
            ? resourceIndex
            : paragraphs.length;
    const promptStart = STATUS_MARKERS.has(paragraphs[1]) ? 2 : 1;
    const firstOptionStart = options[0].markerIndex ?? options[0].optionIndex;
    const prompt = paragraphs.slice(promptStart, firstOptionStart).join('\n\n').trim();

    const choices = options.map((option) => paragraphs[option.optionIndex]);
    const explanations = options.map((option, index) => {
        const nextOption = options[index + 1];
        const end = nextOption
            ? (nextOption.markerIndex ?? nextOption.optionIndex)
            : contentEnd;
        return paragraphs.slice(option.explanationIndex + 1, end).join('\n\n').trim();
    });
    const answerIndexes = options
        .map((option, index) => CORRECT_MARKERS.has(option.marker) ? index : -1)
        .filter((index) => index >= 0);
    const overallEnd = resourceIndex > overallIndex ? resourceIndex : paragraphs.length;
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

function loadPayload(outputPath) {
    if (!fs.existsSync(outputPath)) {
        return { v: 3, categories: [], questions: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
    return {
        ...parsed,
        categories: Array.isArray(parsed.categories) ? parsed.categories : [],
        questions: Array.isArray(parsed.questions) ? parsed.questions : []
    };
}

function ensureCategory(payload) {
    let category = payload.categories.find((item) => item.name === CATEGORY_NAME);
    if (!category) {
        const now = Date.now();
        category = { id: `category_${now}`, name: CATEGORY_NAME, createdAt: now };
        payload.categories.push(category);
    }
    return category;
}

function createBackup(outputPath) {
    if (!fs.existsSync(outputPath)) return null;
    const backupDirectory = path.join(path.dirname(outputPath), '.backups');
    fs.mkdirSync(backupDirectory, { recursive: true });
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDirectory, `study-vault-before-txt-import-${timestamp}.json`);
    fs.copyFileSync(outputPath, backupPath);
    return backupPath;
}

function main() {
    const positional = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
    const inputPath = positional[0];
    const outputPath = positional[1] || DEFAULT_OUTPUT_PATH;
    const dryRun = process.argv.includes('--dry-run');
    if (!inputPath) {
        throw new Error('入力TXTのパスを指定してください');
    }

    const text = fs.readFileSync(inputPath, 'utf8');
    const parsedQuestions = splitQuestionBlocks(text).map(parseQuestion);
    const payload = loadPayload(outputPath);
    const category = ensureCategory(payload);
    const now = Date.now();
    const imported = [];

    parsedQuestions.forEach((question, index) => {
        const existingQuestion = payload.questions.find((item) => item.prompt === question.prompt);
        if (existingQuestion) {
            if (!Number.isInteger(existingQuestion.sourceNumber)) {
                existingQuestion.sourceNumber = question.sourceNumber;
            }
            return;
        }
        payload.questions.push({
            id: `study_aws_saa_q${question.sourceNumber}_${now + index}`,
            categoryId: category.id,
            prompt: question.prompt,
            choices: question.choices,
            explanations: question.explanations,
            answerIndex: question.answerIndex,
            answerIndexes: question.answerIndexes,
            overallExplanation: question.overallExplanation,
            sourceNumber: question.sourceNumber,
            createdAt: now + index,
            updatedAt: now + index
        });
        imported.push(question);
    });

    const report = {
        parsed: parsedQuestions.length,
        imported: imported.length,
        skippedAsDuplicate: parsedQuestions.length - imported.length,
        sourceNumbers: parsedQuestions.map((question) => question.sourceNumber),
        optionCounts: parsedQuestions.map((question) => question.choices.length),
        correctAnswerCounts: parsedQuestions.map((question) => question.answerIndexes.length),
        overallExplanationCount: parsedQuestions.filter((question) => question.overallExplanation).length,
        missingOverallExplanation: parsedQuestions
            .filter((question) => !question.overallExplanation)
            .map((question) => question.sourceNumber)
    };

    if (dryRun) {
        console.log(JSON.stringify(report, null, 2));
        return;
    }

    const backupPath = createBackup(outputPath);
    payload.v = 3;
    payload.updatedAt = Date.now();
    fs.writeFileSync(outputPath, `${JSON.stringify(payload, null, 2)}\n`);
    console.log(JSON.stringify({ ...report, backupPath, outputPath }, null, 2));
}

try {
    main();
} catch (error) {
    console.error(error.message || error);
    process.exitCode = 1;
}
