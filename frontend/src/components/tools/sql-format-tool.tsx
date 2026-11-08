'use client';

import type { SqlDialect } from '@/lib/sql-format';
import { FormatterPanel } from './formatter-panel';

const DIALECT_OPTIONS: { value: SqlDialect; label: string }[] = [
  { value: 'sql', label: '標準SQL' },
  { value: 'postgresql', label: 'PostgreSQL' },
  { value: 'mysql', label: 'MySQL' },
  { value: 'sqlite', label: 'SQLite' },
  { value: 'transactsql', label: 'SQL Server' },
  { value: 'bigquery', label: 'BigQuery' },
];

export function SqlFormatTool() {
  return <FormatterPanel id="sql-format" name="SQL整形" sourceLabel="SQL"
    placeholder="select id, name from users where active = true;"
    optionLabel="SQLの種類" options={DIALECT_OPTIONS} initialOption="sql"
    process={async (input, dialect) => {
      const { formatSql } = await import('@/lib/sql-format');
      return { result: formatSql(input, dialect) };
    }} />;
}
