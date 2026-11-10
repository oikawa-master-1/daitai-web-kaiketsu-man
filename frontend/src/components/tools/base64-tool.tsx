'use client';

import { useState } from 'react';
import { decodeBase64, encodeBase64, MAX_BASE64_INPUT_LENGTH, type Base64Format } from '@/lib/encoding-utils';
import styles from './json-tool.module.css';

export function Base64Tool() {
  const [input, setInput] = useState('');
  const [format, setFormat] = useState<Base64Format>('standard');
  const [result, setResult] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function clearResult() {
    setResult(null);
    setMessage('');
    setError('');
  }

  function convert(mode: 'encode' | 'decode') {
    clearResult();
    try {
      const converted = mode === 'encode' ? encodeBase64(input, format) : decodeBase64(input, format);
      setResult(converted);
      setMessage(mode === 'encode' ? 'エンコードしました。' : 'デコードしました。');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '変換できませんでした。');
    }
  }

  async function copy() {
    if (result === null) return;
    setMessage('');
    setError('');
    try {
      await navigator.clipboard.writeText(result);
      setMessage('結果をコピーしました。');
    } catch {
      setError('コピーできませんでした。結果欄から手動でコピーしてください。');
    }
  }

  return (
    <section className={styles.tool} aria-label="Base64変換">
      <p className={styles.privacy}>入力と結果はブラウザ内だけで処理します。</p>
      <div className={styles.controls}>
        <label htmlFor="base64-format">形式
          <select id="base64-format" value={format} onChange={event => {
            setFormat(event.currentTarget.value === 'url' ? 'url' : 'standard');
            clearResult();
          }}>
            <option value="standard">Base64（標準）</option>
            <option value="url">Base64URL</option>
          </select>
        </label>
        <div className={styles.actions}>
          <button type="button" className="button-link" onClick={() => convert('encode')} disabled={!input}>エンコード</button>
          <button type="button" className="button-secondary" onClick={() => convert('decode')} disabled={!input}>デコード</button>
          <button type="button" className="button-secondary" onClick={() => { setInput(''); clearResult(); }} disabled={!input && result === null}>消去</button>
        </div>
      </div>
      <div className={styles.columns}>
        <div className={styles.panel}>
          <label htmlFor="base64-input">入力</label>
          <textarea id="base64-input" rows={12} spellCheck={false} value={input}
            onChange={event => { setInput(event.currentTarget.value); clearResult(); }}
            placeholder="変換したいテキストまたはBase64を入力" />
          <p className={styles.hint}>UTF-8テキストは1MiB、Base64入力は{MAX_BASE64_INPUT_LENGTH.toLocaleString('ja-JP')}文字まで。</p>
        </div>
        <div className={styles.panel}>
          <label htmlFor="base64-result">変換結果</label>
          <textarea id="base64-result" rows={12} spellCheck={false} value={result ?? ''} readOnly />
          <div className={styles.actions}>
            <button type="button" className="button-secondary" onClick={() => void copy()} disabled={result === null}>結果をコピー</button>
          </div>
        </div>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <p className={styles.status} role="status">{message}</p>
    </section>
  );
}
