'use client';

import { useRef, useState } from 'react';
import { MAX_FORMATTER_INPUT_LENGTH } from '@/lib/formatter-limits';
import styles from './json-tool.module.css';

type Props<Option extends string> = {
  id: string;
  name: string;
  sourceLabel: string;
  placeholder: string;
  optionLabel: string;
  options: readonly { value: Option; label: string }[];
  initialOption: Option;
  process: (source: string, option: Option, validate: boolean) => Promise<{ result?: string; warnings?: string[] }>;
  canValidate?: boolean;
};

export function FormatterPanel<Option extends string>({
  id, name, sourceLabel, placeholder, optionLabel, options, initialOption, process, canValidate = false,
}: Props<Option>) {
  const [input, setInput] = useState('');
  const [option, setOption] = useState(initialOption);
  const [output, setOutput] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const operation = useRef(0);

  function reset() {
    operation.current++;
    setOutput('');
    setMessage('');
    setError('');
    setWarnings([]);
    setBusy(false);
  }

  async function run(validate: boolean) {
    reset();
    const request = operation.current;
    setBusy(true);
    try {
      const next = await process(input, option, validate);
      if (operation.current !== request) return;
      setOutput(next.result ?? '');
      setWarnings(next.warnings ?? []);
      setMessage(next.warnings?.length
        ? (validate ? '構文を確認しました。警告があります。' : '整形しました。警告があります。')
        : (validate ? '構文に問題はありません。' : '整形しました。'));
    } catch (cause) {
      if (operation.current === request) setError(cause instanceof Error ? cause.message : '処理できませんでした。');
    } finally {
      if (operation.current === request) setBusy(false);
    }
  }

  async function copy() {
    const request = ++operation.current;
    setMessage('');
    setError('');
    try {
      await navigator.clipboard.writeText(output);
      if (operation.current === request) setMessage('結果をコピーしました。');
    } catch {
      if (operation.current === request) setError('コピーできませんでした。結果欄から手動でコピーしてください。');
    }
  }

  return (
    <section className={styles.tool} aria-label={name} aria-busy={busy}>
      <div className={styles.controls}>
        <label htmlFor={`${id}-option`}>{optionLabel}
          <select id={`${id}-option`} value={option} onChange={event => {
            const selected = options.find(item => item.value === event.currentTarget.value);
            if (selected) {
              setOption(selected.value);
              reset();
            }
          }}>
            {options.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <div className={styles.actions}>
          <button type="button" className="button-link" disabled={busy || !input.trim()} onClick={() => void run(false)}>整形する</button>
          {canValidate && <button type="button" className="button-secondary" disabled={busy || !input.trim()} onClick={() => void run(true)}>構文を検証</button>}
          <button type="button" className="button-secondary" disabled={!input} onClick={() => { setInput(''); reset(); }}>クリア</button>
        </div>
      </div>
      <div className={styles.columns}>
        <div className={styles.panel}>
          <label htmlFor={`${id}-source`}>{sourceLabel}の入力</label>
          <textarea id={`${id}-source`} value={input} onChange={event => { setInput(event.currentTarget.value); reset(); }}
            placeholder={placeholder} spellCheck={false} rows={12} aria-describedby={`${id}-limit`} />
          <p className={styles.hint} id={`${id}-limit`}>入力は{MAX_FORMATTER_INPUT_LENGTH.toLocaleString('ja-JP')}文字まで。</p>
        </div>
        <div className={styles.panel}>
          <label htmlFor={`${id}-result`}>整形結果</label>
          <textarea id={`${id}-result`} value={output} readOnly placeholder="結果をここに表示します" spellCheck={false} rows={12} />
          <div className={styles.actions}>
            <button type="button" className="button-secondary" disabled={!output} onClick={() => void copy()}>結果をコピー</button>
          </div>
        </div>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <p className={styles.status} role="status">{busy ? '処理しています…' : message}</p>
      {warnings.length > 0 && <ul className={styles.hint} aria-label="警告">
        {warnings.map((warning, index) => <li key={index}>{warning}</li>)}
      </ul>}
    </section>
  );
}
