import { parseAllDocuments, type YAMLParseError, type YAMLWarning } from 'yaml';
import { MAX_FORMATTER_INPUT_LENGTH } from './formatter-limits.ts';

export type YamlIndent = 2 | 4;

function diagnosticMessage(diagnostic: YAMLParseError | YAMLWarning) {
  const position = diagnostic.linePos?.[0];
  const location = position ? `${position.line}行目・${position.col}列目 ` : '';
  return location + diagnostic.message.split('\n')[0];
}

export function processYaml(source: string, indent: YamlIndent = 2): { formatted: string; warnings: string[] } {
  if (source.length > MAX_FORMATTER_INPUT_LENGTH) throw new RangeError('YAMLは50,000文字以内で入力してください。');
  if (!source.trim()) throw new Error('YAMLを入力してください。');
  if (indent !== 2 && indent !== 4) throw new Error('字下げはスペース2文字または4文字を選んでください。');

  const documents = parseAllDocuments(source, {
    intAsBigInt: true,
    customTags: tags => tags.map(tag => {
      if (typeof tag === 'string') return tag;
      const stringify = tag.stringify;
      if (!stringify || !['tag:yaml.org,2002:int', 'tag:yaml.org,2002:float'].includes(tag.tag)) return tag;
      // Keep the original numeric spelling, including decimals outside JavaScript's precision.
      return { ...tag, stringify: (node, context) => node.source ?? stringify(node, context) };
    }),
  });
  if ('empty' in documents) {
    if (documents.errors.length) throw new Error(diagnosticMessage(documents.errors[0]));
    return { formatted: source, warnings: documents.warnings.map(diagnosticMessage) };
  }
  const warnings: string[] = [];
  const formatted = documents.map((document, index) => {
    const error = document.errors[0];
    if (error) throw new Error(diagnosticMessage(error));
    warnings.push(...document.warnings.map(diagnosticMessage));

    // Keep directives and comments in the document and verify alias order without expanding aliases.
    try {
      return document.toString({ indent, lineWidth: 0, ...(index > 0 ? { directives: true } : {}) });
    } catch (cause) {
      if (cause instanceof Error && cause.message.startsWith('Unresolved alias')) {
        throw new Error('参照先のアンカーが見つかりません。アンカーを参照より前に定義してください。');
      }
      throw new Error('YAMLを処理できませんでした。入力内容を確認してください。');
    }
  }).join('');

  return { formatted, warnings };
}
