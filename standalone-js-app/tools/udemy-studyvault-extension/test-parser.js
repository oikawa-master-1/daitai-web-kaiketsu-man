const fs = require('fs');
const parser = require('./parser.js');

const inputPaths = process.argv.slice(2);
if (!inputPaths.length) {
    console.error('テスト対象のTXTファイルを指定してください');
    process.exit(1);
}

let hasFailure = false;
inputPaths.forEach((inputPath) => {
    const result = parser.parseText(fs.readFileSync(inputPath, 'utf8'));
    const summary = {
        file: inputPath,
        detectedBlocks: result.detectedBlocks,
        parsedQuestions: result.questions.length,
        imageReadyQuestions: result.questions.filter((question) => Array.isArray(question.answerIndexes)).length,
        errors: result.errors
    };
    console.log(JSON.stringify(summary, null, 2));
    if (result.detectedBlocks === 0 || result.questions.length !== result.detectedBlocks || result.errors.length) {
        hasFailure = true;
    }
});

if (hasFailure) process.exitCode = 1;
