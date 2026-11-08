'use client';

import { useState } from 'react';
import { generateUuids, MAX_UUID_COUNT } from '@/lib/uuid-generator';
import styles from './text-tool.module.css';

export function UuidGeneratorTool() {
  const [count, setCount] = useState('1');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [copying, setCopying] = useState(false);

  function generate() {
    setStatus('');
    setError('');
    try {
      setResult(generateUuids(Number(count)).join('\n'));
    } catch (cause) {
      setResult('');
      setError(cause instanceof Error ? cause.message : 'UUIDを生成できませんでした。');
    }
  }

  async function copy() {
    setCopying(true);
    setStatus('');
    setError('');
    try {
      await navigator.clipboard.writeText(result);
      setStatus('生成結果をコピーしました。');
    } catch {
      setError('コピーできませんでした。結果欄から手動でコピーしてください。');
    } finally {
      setCopying(false);
    }
  }

  return (
    <section className={styles.tool} aria-label="UUID生成">
      <fieldset className={styles.options} disabled={copying}>
        <legend>生成条件</legend>
        <label htmlFor="uuid-count">生成する数</label>{' '}
        <input id="uuid-count" type="number" min={1} max={MAX_UUID_COUNT} step={1} value={count}
          onChange={event => {
            setCount(event.currentTarget.value);
            setResult('');
            setError('');
            setStatus('');
          }} />
        <p>UUID v4を1〜{MAX_UUID_COUNT}件生成できます。</p>
        <button type="button" className="button-link" onClick={generate}>生成する</button>
      </fieldset>
      <div className={styles.panel}>
        <label htmlFor="uuid-result">生成結果</label>
        <textarea id="uuid-result" readOnly value={result} rows={8} wrap="off" spellCheck={false} />
        <div className={styles.actions}>
          <button type="button" className="button-secondary" disabled={!result || copying} onClick={() => void copy()}>一括コピー</button>
        </div>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <p className={styles.status} role="status">{status}</p>
    </section>
  );
}
