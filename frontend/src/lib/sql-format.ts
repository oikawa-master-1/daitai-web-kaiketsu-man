import { bigquery, formatDialect, mysql, postgresql, sql, sqlite, transactsql } from 'sql-formatter';
import { MAX_FORMATTER_INPUT_LENGTH } from './formatter-limits.ts';

const DIALECTS = { sql, postgresql, mysql, sqlite, transactsql, bigquery };
export type SqlDialect = keyof typeof DIALECTS;

export function formatSql(source: string, dialect: SqlDialect): string {
  if (source.length > MAX_FORMATTER_INPUT_LENGTH) throw new RangeError('SQLは50,000文字以内で入力してください。');
  if (!source.trim()) throw new Error('SQLを入力してください。');
  if (!Object.hasOwn(DIALECTS, dialect)) throw new Error('SQLの種類を選んでください。');

  try {
    return formatDialect(source, { dialect: DIALECTS[dialect], tabWidth: 2, keywordCase: 'upper' });
  } catch {
    throw new Error('整形できませんでした。SQLの種類と入力内容を確認してください。');
  }
}
