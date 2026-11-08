'use client';

import { useState } from 'react';
import {
  AMBIGUOUS_PASSWORD_CHARACTERS, CHARACTER_GROUPS, DEFAULT_PASSWORD_OPTIONS, generatePasswords, MAX_PASSWORD_COUNT,
  MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, passwordOptionsError,
  type CharacterGroup, type PasswordOptions,
} from '@/lib/password-generator';
import styles from './password-generator-tool.module.css';

const GROUP_LABELS: [CharacterGroup, string][] = [
  ['upper', '英字大文字 (A~Z)'],
  ['lower', '英字小文字 (a~z)'],
  ['number', '数字 (0~9)'],
  ['symbol', `記号 (${CHARACTER_GROUPS.symbol})`],
];
const NUMBER_FIELDS = [
  { key: 'min', label: '最小文字数', min: MIN_PASSWORD_LENGTH, max: MAX_PASSWORD_LENGTH },
  { key: 'max', label: '最大文字数', min: MIN_PASSWORD_LENGTH, max: MAX_PASSWORD_LENGTH },
  { key: 'count', label: '生成する数', min: 1, max: MAX_PASSWORD_COUNT },
] as const;

export function PasswordGeneratorTool() {
  const [options, setOptions] = useState(DEFAULT_PASSWORD_OPTIONS);
  const [passwords, setPasswords] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [showSymbols, setShowSymbols] = useState(false);
  const error = passwordOptionsError(options);
  const output = passwords.join('\n');

  function updateOptions(next: Partial<PasswordOptions>) {
    setOptions(previous => ({ ...previous, ...next }));
    setPasswords([]);
    setMessage('');
  }

  function updateSymbols(symbols: string) {
    updateOptions({ symbols, groups: { ...options.groups, symbol: symbols.length > 0 } });
  }

  function generate() {
    setMessage('');
    try {
      setPasswords(generatePasswords(options));
    } catch (cause) {
      setPasswords([]);
      setMessage(cause instanceof Error ? cause.message : '生成できませんでした。');
    }
  }

  async function copy(value: string, index?: number) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(index === undefined ? '生成結果をコピーしました。' : `${index + 1}件目をコピーしました。`);
    } catch {
      const field = index === undefined ? null : document.getElementById(`generated-password-${index}`);
      if (field instanceof HTMLInputElement) {
        field.focus();
        field.select();
      }
      setMessage(index === undefined ? '一括コピーできませんでした。TXTダウンロードをご利用ください。' : '選択した結果を手動でコピーしてください。');
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([output], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'passwords.txt';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className={styles.tool} aria-label="パスワード生成">
      <fieldset className={styles.panel}>
        <legend className="sr-only">生成条件</legend>
        <p className={styles.title} aria-hidden="true">生成条件</p>
        <fieldset className={styles.groups}>
          <legend>パスワードに含む文字</legend>
          {GROUP_LABELS.map(([group, label]) => (
            <div className={styles.groupRow} key={group}>
              <label>
                <input type="checkbox" checked={options.groups[group]} onChange={event => {
                  const checked = event.currentTarget.checked;
                  if (group === 'symbol') {
                    updateSymbols(checked ? CHARACTER_GROUPS.symbol : '');
                  } else {
                    updateOptions({ groups: { ...options.groups, [group]: checked } });
                  }
                }} />
                <span>{label}</span>
              </label>
              {group === 'symbol' && (
                <button className="button-secondary" type="button" aria-expanded={showSymbols}
                  aria-controls="password-symbol-options" onClick={() => setShowSymbols(!showSymbols)}>
                  {showSymbols ? '詳細を閉じる' : '詳細設定'}
                </button>
              )}
            </div>
          ))}
          <fieldset className={styles.symbolOptions} id="password-symbol-options" hidden={!showSymbols}>
            <legend>使う記号</legend>
            <div className={styles.symbolGrid}>
              {[...CHARACTER_GROUPS.symbol].map(symbol => (
                <label key={symbol}>
                  <input type="checkbox" checked={options.symbols.includes(symbol)} onChange={event => {
                    const selected = event.currentTarget.checked;
                    const symbols = [...CHARACTER_GROUPS.symbol].filter(char => char === symbol ? selected : options.symbols.includes(char)).join('');
                    updateSymbols(symbols);
                  }} />
                  <span>{symbol}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            <input type="checkbox" checked={options.excludeAmbiguous}
              onChange={event => updateOptions({ excludeAmbiguous: event.currentTarget.checked })} />
            <span>間違えやすい文字を含めない ({[...AMBIGUOUS_PASSWORD_CHARACTERS].join(', ')})</span>
          </label>
        </fieldset>
        <div className={styles.fields}>
          {NUMBER_FIELDS.map(field => (
            <div className={styles.field} key={field.key}>
              <label htmlFor={`password-${field.key}`}>{field.label}</label>
              <input id={`password-${field.key}`} type="number" min={field.min} max={field.max} value={Number.isNaN(options[field.key]) ? '' : options[field.key]}
                onChange={event => updateOptions({ [field.key]: event.currentTarget.valueAsNumber })} />
              <input type="range" aria-label={`${field.label}のスライダー`} min={field.min} max={field.max}
                value={Number.isFinite(options[field.key]) ? options[field.key] : field.min}
                onChange={event => updateOptions({ [field.key]: event.currentTarget.valueAsNumber })} />
            </div>
          ))}
        </div>
        <p className={styles.hint}>文字数は8〜128文字、生成数は1〜{MAX_PASSWORD_COUNT}件です。文字数を揃えるには最小と最大を同じ値にしてください。</p>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button className={`button-link ${styles.generate}`} type="button" disabled={Boolean(error)} onClick={generate}>生成する</button>
      </fieldset>
      <div className={styles.panel}>
        <h2 className={styles.title}>生成結果</h2>
        <div className={styles.actions}>
          <button className="button-secondary" type="button" disabled={!output || Boolean(error)} onClick={generate}>再生成</button>
          <button className="button-secondary" type="button" disabled={!output} onClick={() => void copy(output)}>一括コピー</button>
          <button className="button-secondary" type="button" disabled={!output} onClick={download}>ダウンロード (TXT)</button>
          <button className="button-secondary" type="button" disabled={!output} onClick={() => { setPasswords([]); setMessage(''); }}>結果を消す</button>
        </div>
        {passwords.length > 0 ? (
          <ol className={styles.results} aria-label="生成したパスワード">
            {passwords.map((password, index) => (
              <li className={styles.resultRow} key={index}>
                <input className={styles.result} id={`generated-password-${index}`} aria-label={`パスワード ${index + 1}`}
                  type="text" value={password} readOnly autoComplete="off" spellCheck={false} />
                <button className="button-secondary" type="button" aria-label={`パスワード ${index + 1}をコピー`}
                  onClick={() => void copy(password, index)}>コピー</button>
              </li>
            ))}
          </ol>
        ) : <p className={styles.hint}>生成したパスワードがここに表示されます。</p>}
        <p className={styles.hint} role="status">{message || '生成したパスワードはブラウザ内だけで扱います。'}</p>
      </div>
    </section>
  );
}
