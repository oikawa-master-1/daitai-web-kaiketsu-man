/**
 * Udemy to StudyVault拡張が出力したJSONをStudyVaultへ取り込む。
 * Usage: node scripts/import-study-vault-udemy-json.js <input.json> [study-vault.json] [--category=<name>] [--replace-category] [--dry-run]
 */
const fs = require('fs');
const path = require('path');

const DEFAULT_CATEGORY_NAME = 'AWS SAA 完全攻略';
const DEFAULT_OUTPUT_PATH = path.join(__dirname, '..', 'knowledge-base', 'StudyVault', 'study-vault.json');

function getOption(name) {
    const prefix = `--${name}=`;
    const option = process.argv.slice(2).find((argument) => argument.startsWith(prefix));
    return option ? option.slice(prefix.length) : '';
}

function sanitizeFileName(value) {
    return String(value || '')
        .replace(/[^a-zA-Z0-9._-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
}

function decodeDataUrl(dataUrl) {
    const match = String(dataUrl || '').match(/^data:([^;,]+);base64,([a-zA-Z0-9+/=\s]+)$/);
    if (!match) throw new Error('画像データがBase64形式ではありません');
    return {
        mimeType: match[1],
        buffer: Buffer.from(match[2].replace(/\s/g, ''), 'base64')
    };
}

function extensionForMimeType(mimeType) {
    return {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/webp': 'webp',
        'image/gif': 'gif',
        'image/svg+xml': 'svg'
    }[mimeType] || 'bin';
}

function validateExplanationBlocks(rawBlocks, imageCount, label) {
    if (!Array.isArray(rawBlocks)) return [];
    return rawBlocks.map((block, blockIndex) => {
        if (block?.type === 'text') {
            const text = String(block.text || '').trim();
            if (!text) throw new Error(`${label}: 解説ブロック${blockIndex + 1}の文章が空です`);
            return { type: 'text', text };
        }
        if (block?.type === 'image') {
            const imageIndex = Number(block.imageIndex);
            if (!Number.isInteger(imageIndex) || imageIndex < 0 || imageIndex >= imageCount) {
                throw new Error(`${label}: 解説ブロック${blockIndex + 1}の画像番号が不正です`);
            }
            return { type: 'image', imageIndex };
        }
        throw new Error(`${label}: 解説ブロック${blockIndex + 1}の種類が不正です`);
    });
}

function validateQuestion(question, index) {
    const label = Number.isInteger(Number(question?.sourceNumber))
        ? `問題${Number(question.sourceNumber)}`
        : `${index + 1}問目`;
    const prompt = String(question?.prompt || '').trim();
    const choices = Array.isArray(question?.choices) ? question.choices.map((choice) => String(choice || '').trim()) : [];
    const explanations = Array.isArray(question?.explanations)
        ? question.explanations.map((explanation) => String(explanation || '').trim())
        : [];
    const answerIndexes = [...new Set((Array.isArray(question?.answerIndexes) ? question.answerIndexes : [question?.answerIndex])
        .map(Number)
        .filter((answerIndex) => Number.isInteger(answerIndex) && answerIndex >= 0 && answerIndex < choices.length))];
    const images = Array.isArray(question?.overallExplanationImages) ? question.overallExplanationImages : [];

    if (!prompt) throw new Error(`${label}: 問題文がありません`);
    if (choices.length < 2 || choices.some((choice) => !choice)) throw new Error(`${label}: 選択肢が不正です`);
    if (explanations.length !== choices.length) throw new Error(`${label}: 選択肢の説明数が一致しません`);
    if (!answerIndexes.length) throw new Error(`${label}: 正解がありません`);

    const decodedImages = images.map((image, imageIndex) => {
        const decoded = decodeDataUrl(image?.dataUrl);
        if (!decoded.mimeType.startsWith('image/') || decoded.buffer.length === 0) {
            throw new Error(`${label}: ${imageIndex + 1}枚目の画像が不正です`);
        }
        const suppliedName = sanitizeFileName(image?.fileName);
        const extension = extensionForMimeType(decoded.mimeType);
        const fileName = suppliedName || `q-${String(question.sourceNumber || index + 1).padStart(3, '0')}-${imageIndex + 1}.${extension}`;
        return {
            fileName,
            mimeType: decoded.mimeType,
            buffer: decoded.buffer,
            alt: String(image?.alt || '').trim(),
            sourceUrl: String(image?.sourceUrl || '').trim()
        };
    });
    const overallExplanationBlocks = validateExplanationBlocks(
        question?.overallExplanationBlocks,
        decodedImages.length,
        label
    );

    return {
        sourceNumber: Number.isInteger(Number(question.sourceNumber)) ? Number(question.sourceNumber) : null,
        prompt,
        choices,
        explanations,
        answerIndex: answerIndexes[0],
        answerIndexes,
        overallExplanation: String(question?.overallExplanation || '').trim(),
        overallExplanationBlocks,
        decodedImages
    };
}

function loadPayload(outputPath) {
    if (!fs.existsSync(outputPath)) return { v: 3, categories: [], questions: [] };
    const parsed = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
    return {
        ...parsed,
        categories: Array.isArray(parsed.categories) ? parsed.categories : [],
        questions: Array.isArray(parsed.questions) ? parsed.questions : []
    };
}

function ensureCategory(payload, categoryName) {
    let category = payload.categories.find((item) => item.name === categoryName);
    if (!category) {
        const now = Date.now();
        category = { id: `category_${now}`, name: categoryName, createdAt: now };
        payload.categories.push(category);
    }
    return category;
}

function createBackup(outputPath) {
    if (!fs.existsSync(outputPath)) return null;
    const backupDirectory = path.join(path.dirname(outputPath), '.backups');
    fs.mkdirSync(backupDirectory, { recursive: true });
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDirectory, `study-vault-before-udemy-import-${timestamp}.json`);
    fs.copyFileSync(outputPath, backupPath);
    return backupPath;
}

function main() {
    const positional = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
    const inputPath = positional[0];
    const outputPath = positional[1] || DEFAULT_OUTPUT_PATH;
    const categoryName = getOption('category') || DEFAULT_CATEGORY_NAME;
    const dryRun = process.argv.includes('--dry-run');
    const replaceCategory = process.argv.includes('--replace-category');
    if (!inputPath) throw new Error('入力JSONのパスを指定してください');

    const sourcePayload = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
    if (sourcePayload?.format !== 'study-vault-udemy-export' || !Array.isArray(sourcePayload.questions)) {
        throw new Error('Udemy to StudyVaultの出力JSONではありません');
    }
    const validatedQuestions = sourcePayload.questions.map(validateQuestion);
    const payload = loadPayload(outputPath);
    const category = ensureCategory(payload, categoryName);
    const quizId = sanitizeFileName(sourcePayload.quizId) || 'unknown-quiz';
    const attemptId = sanitizeFileName(sourcePayload.attemptId) || 'unknown-attempt';
    const relativeAssetDirectory = path.posix.join('assets', 'udemy', quizId, attemptId);
    const absoluteAssetDirectory = path.join(path.dirname(outputPath), ...relativeAssetDirectory.split('/'));
    const now = Date.now();
    const imported = [];
    const replaced = [];
    const duplicates = [];
    const existingCategoryQuestions = payload.questions.filter((item) => item.categoryId === category.id);
    if (replaceCategory) {
        payload.questions = payload.questions.filter((item) => item.categoryId !== category.id);
    }

    validatedQuestions.forEach((question, index) => {
        const existingQuestion = existingCategoryQuestions.find((item) => (
            item.prompt === question.prompt || (
                item.source?.provider === 'udemy'
                && String(item.source.quizId) === String(sourcePayload.quizId)
                && Number(item.source.sourceNumber) === question.sourceNumber
            )
        ));
        if (existingQuestion && !replaceCategory) {
            duplicates.push(question.sourceNumber);
            return;
        }

        const overallExplanationImages = question.decodedImages.map((image) => ({
            path: path.posix.join(relativeAssetDirectory, image.fileName),
            alt: image.alt,
            mimeType: image.mimeType,
            sourceUrl: image.sourceUrl
        }));
        const overallExplanationBlocks = question.overallExplanationBlocks.map((block) => (
            block.type === 'text'
                ? block
                : { type: 'image', ...overallExplanationImages[block.imageIndex] }
        ));
        payload.questions.push({
            id: existingQuestion?.id || `study_udemy_${quizId}_q${question.sourceNumber || index + 1}_${now + index}`,
            categoryId: category.id,
            prompt: question.prompt,
            choices: question.choices,
            explanations: question.explanations,
            answerIndex: question.answerIndex,
            answerIndexes: question.answerIndexes,
            overallExplanation: question.overallExplanation,
            overallExplanationImages,
            overallExplanationBlocks,
            answerHistory: Array.isArray(existingQuestion?.answerHistory)
                ? existingQuestion.answerHistory.slice(-10)
                : [],
            sourceNumber: question.sourceNumber,
            source: {
                provider: 'udemy',
                quizId: String(sourcePayload.quizId || ''),
                attemptId: String(sourcePayload.attemptId || ''),
                sourceNumber: question.sourceNumber,
                pageUrl: String(sourcePayload.pageUrl || '')
            },
            createdAt: Number(existingQuestion?.createdAt) || now + index,
            updatedAt: now + index
        });
        if (existingQuestion) replaced.push(question);
        else imported.push(question);
    });

    const writtenQuestions = [...imported, ...replaced];

    const report = {
        category: category.name,
        parsed: validatedQuestions.length,
        imported: imported.length,
        replaced: replaced.length,
        removedFromCategory: replaceCategory
            ? Math.max(0, existingCategoryQuestions.length - replaced.length)
            : 0,
        skippedAsDuplicate: duplicates.length,
        duplicateSourceNumbers: duplicates,
        imageCount: writtenQuestions.reduce((total, question) => total + question.decodedImages.length, 0),
        sourceNumbers: writtenQuestions.map((question) => question.sourceNumber),
        totalQuestionsAfterImport: payload.questions.length
    };
    if (dryRun) {
        console.log(JSON.stringify(report, null, 2));
        return;
    }

    const backupPath = createBackup(outputPath);
    fs.mkdirSync(absoluteAssetDirectory, { recursive: true });
    writtenQuestions.forEach((question) => {
        question.decodedImages.forEach((image) => {
            fs.writeFileSync(path.join(absoluteAssetDirectory, image.fileName), image.buffer);
        });
    });
    payload.v = 6;
    payload.updatedAt = Date.now();
    fs.writeFileSync(outputPath, `${JSON.stringify(payload, null, 2)}\n`);
    console.log(JSON.stringify({
        ...report,
        backupPath,
        assetDirectory: absoluteAssetDirectory,
        outputPath
    }, null, 2));
}

try {
    main();
} catch (error) {
    console.error(error.message || error);
    process.exitCode = 1;
}
