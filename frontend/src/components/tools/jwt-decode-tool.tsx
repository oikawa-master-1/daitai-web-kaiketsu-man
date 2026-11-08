'use client';

import { useState } from 'react';
import { decodeJwt, MAX_JWT_LENGTH } from '@/lib/encoding-utils';
import styles from './json-tool.module.css';

export function JwtDecodeTool() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<ReturnType<typeof decodeJwt> | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function updateInput(value: string) {
    setInput(value);
    setResult(null);
    setMessage('');
    setError('');
  }

  function decode() {
    setMessage('');
    setError('');
    try {
      setResult(decodeJwt(input));
      setMessage('ヘッダーとペイロードを表示しました。');
    } catch (cause) {
      setResult(null);
      setError(cause instanceof Error ? cause.message : 'JWTを読み取れませんでした。');
    }
  }

  async function copy(value: string, label: string) {
    setMessage('');
    setError('');
    try {
      await navigator.clipboard.writeText(value);
      setMessage(`${label}をコピーしました。`);
    } catch {
      setError('コピーできませんでした。結果欄から手動でコピーしてください。');
    }
  }

  return (
    <section className={styles.tool} aria-label="JWTデコード">
      <p className={styles.privacy}><strong>署名未検証。</strong> ブラウザ内でヘッダーとペイロードを読み取るツールです。署名や有効期限の検証には対応していません。</p>
      <div className={styles.panel}>
        <label htmlFor="jwt-input">JWTを入力</label>
        <textarea id="jwt-input" rows={4} spellCheck={false} value={input} style={{ minHeight: '6rem' }}
          onChange={event => updateInput(event.currentTarget.value)} placeholder="ヘッダー.ペイロード.署名" />
        <p className={styles.hint}>入力は{MAX_JWT_LENGTH.toLocaleString('ja-JP')}文字まで。暗号化されたJWT（JWE）は対象外です。</p>
      </div>
      <div className={styles.actions}>
        <button type="button" className="button-link" onClick={decode} disabled={!input.trim()}>デコード</button>
        <button type="button" className="button-secondary" onClick={() => updateInput('')} disabled={!input}>消去</button>
      </div>
      <div className={styles.columns}>
        {([['header', 'ヘッダー'], ['payload', 'ペイロード']] as const).map(([part, label]) => (
          <div className={styles.panel} key={part}>
            <label htmlFor={`jwt-${part}`}>{label}</label>
            <textarea id={`jwt-${part}`} rows={10} spellCheck={false} value={result?.[part] ?? ''} readOnly />
            <div className={styles.actions}>
              <button type="button" className="button-secondary" onClick={() => result && void copy(result[part], label)} disabled={!result}>{label}をコピー</button>
            </div>
          </div>
        ))}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <p className={styles.status} role="status">{message}</p>
    </section>
  );
}
