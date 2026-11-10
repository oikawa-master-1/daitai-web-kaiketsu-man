'use client';

import { useRef, useState, type DragEvent } from 'react';
import { compareTextFiles, MAX_DIFF_LINES, MAX_DIFF_TEXT_LENGTH, type DiffLine, type DiffRow } from '@/lib/file-diff';
import styles from './file-diff-tool.module.css';

const SIDES = ['before', 'after'] as const;
type Side = (typeof SIDES)[number];
const SIDE_LABELS = { before: '変更前', after: '変更後' };
const ROW_LABELS = { equal: '同じ', added: '追加', removed: '削除', changed: '変更' };
const ENDING_LABELS = { '': '改行なし', '\n': 'LF', '\r\n': 'CRLF', '\r': 'CR' };
const MAX_FILE_BYTES = MAX_DIFF_TEXT_LENGTH * 3 + 3;

type Input = { text: string; filename: string; error: string; loading: boolean };
const EMPTY_INPUT: Input = { text: '', filename: '', error: '', loading: false };

function ResultLine({ line, showEnding }: { line: DiffLine | null; showEnding: boolean }) {
  return (
    <td>
      {line ? (
        <div className={styles.line}>
          <span className={styles.lineNumber}>{line.number}</span>
          <code className={styles.lineText}>{line.segments.map((segment, index) => (
            segment.changed ? <mark key={index}>{segment.text}</mark> : <span key={index}>{segment.text}</span>
          ))}{showEnding && <span className={styles.ending}>{ENDING_LABELS[line.ending]}</span>}</code>
        </div>
      ) : <span className="sr-only">該当行なし</span>}
    </td>
  );
}

export function FileDiffTool() {
  const [inputs, setInputs] = useState({ before: EMPTY_INPUT, after: EMPTY_INPUT });
  const [rows, setRows] = useState<DiffRow[] | null>(null);
  const [error, setError] = useState('');
  const pending = useRef({ before: 0, after: 0 });

  function updateInput(side: Side, next: Partial<Input>) {
    setInputs(previous => ({ ...previous, [side]: { ...previous[side], ...next } }));
    setRows(null);
    setError('');
  }

  async function readFile(side: Side, files: FileList | null) {
    if (!files?.length) return;
    const request = ++pending.current[side];
    if (files.length !== 1) {
      updateInput(side, { loading: false, error: 'ファイルは左右それぞれ1つずつ選んでください。' });
      return;
    }

    const file = files[0];
    if (file.size > MAX_FILE_BYTES) {
      updateInput(side, { loading: false, error: 'ファイルが大きすぎます。' });
      return;
    }

    updateInput(side, { loading: true, error: '' });
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      if (text.includes('\0')) throw new Error();
    } catch {
      if (pending.current[side] === request) {
        updateInput(side, { loading: false, error: '読み込めませんでした。UTF-8のテキストファイルを選んでください。' });
      }
      return;
    }

    if (pending.current[side] !== request) return;
    if (text.length > MAX_DIFF_TEXT_LENGTH) {
      updateInput(side, { loading: false, error: 'ファイルの文字数が上限を超えています。' });
      return;
    }
    updateInput(side, { text, filename: file.name, loading: false });
  }

  function dropFile(event: DragEvent<HTMLElement>, side: Side) {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    void readFile(side, event.dataTransfer.files);
  }

  function compare() {
    try {
      setRows(compareTextFiles(inputs.before.text, inputs.after.text));
      setError('');
    } catch (cause) {
      setRows(null);
      setError(cause instanceof RangeError ? cause.message : '比較できませんでした。');
    }
  }

  const hasDiff = rows?.some(row => row.kind !== 'equal');
  const isLoading = SIDES.some(side => inputs[side].loading);

  return (
    <section className={styles.tool} aria-label="ファイルDiff">
      <div className={styles.inputs}>
        {SIDES.map(side => {
          const input = inputs[side];
          const label = SIDE_LABELS[side];
          return (
            <fieldset key={side} className={styles.panel} onDrop={event => dropFile(event, side)}
              onDragOver={event => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault();
              }}>
              <legend>{label}</legend>
              <label className={styles.fileLabel}>{label}のファイルを選択
                <input type="file" onChange={event => {
                  void readFile(side, event.currentTarget.files);
                  event.currentTarget.value = '';
                }} />
              </label>
              <p className={styles.hint} aria-live="polite">
                {input.loading ? '読み込み中…' : input.filename ? `読み込み済み \u00a0 ${input.filename}` : 'ここにファイルをドロップすることもできます。'}
              </p>
              {input.error && <p className={styles.error} role="alert">{input.error}</p>}
              <textarea aria-label={`${label}の文章・コード`} placeholder="文章やコードを貼り付け"
                value={input.text} rows={9} wrap="off" spellCheck={false} onChange={event => {
                  pending.current[side]++;
                  updateInput(side, { text: event.currentTarget.value, filename: '', loading: false, error: '' });
                }} />
            </fieldset>
          );
        })}
      </div>

      <div className={styles.actions}>
        <button className="button-link" type="button" onClick={compare} disabled={isLoading || SIDES.some(side => Boolean(inputs[side].error))}>比較する</button>
        <p className={styles.hint}>UTF-8対応。片側{MAX_DIFF_TEXT_LENGTH.toLocaleString('ja-JP')}文字・{MAX_DIFF_LINES.toLocaleString('ja-JP')}行まで。</p>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {rows && (
        <section aria-labelledby="file-diff-result">
          <h2 id="file-diff-result">比較結果</h2>
          <p className={styles.hint} role="status">{hasDiff ? '追加・削除・変更を表示しています。' : '差分はありません。'}</p>
          {hasDiff && (
            <div className={styles.tableScroll} tabIndex={0} aria-label="差分の一覧">
              <table className={styles.table}>
                <thead><tr><th scope="col">差分</th><th scope="col">変更前</th><th scope="col">変更後</th></tr></thead>
                <tbody>
                  {rows.map((row, index) => {
                    const showEnding = row.kind === 'changed' && row.before?.ending !== row.after?.ending;
                    return (
                      <tr key={index} data-kind={row.kind}>
                        <td className={styles.kind}>{ROW_LABELS[row.kind]}</td>
                        <ResultLine line={row.before} showEnding={showEnding} />
                        <ResultLine line={row.after} showEnding={showEnding} />
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
