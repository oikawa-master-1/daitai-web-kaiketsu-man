'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import { JsonToolError, MAX_JSON_BYTES, MAX_JSON_DEPTH, assertJsonSize, formatJson, jsonByteLength, minifyJson, validateJson, type JsonIndent } from '@/lib/json-utils';
import styles from './json-tool.module.css';

export function JsonTool() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [indent, setIndent] = useState<JsonIndent>('2');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  useUnsavedChanges(input.length > 0);

  function showError(cause: unknown) {
    setMessage('');
    setError(cause instanceof Error ? cause.message : '処理できませんでした。JSONの内容を確認してください。');
    setDetail(cause instanceof JsonToolError ? cause.detail : '');
  }
  function resetMessage() { setMessage(''); setError(''); setDetail(''); }
  function updateInput(value: string) {
    if (lock.current) return;
    try { assertJsonSize(value); setInput(value); setResult(null); resetMessage(); }
    catch (cause) { showError(cause); }
  }
  function process(mode: 'pretty' | 'compact' | 'validate') {
    if (lock.current) return;
    resetMessage();
    try {
      if (mode === 'validate') {
        validateJson(input); setMessage('JSONの構文に問題はありません。');
      } else {
        const next = mode === 'pretty' ? formatJson(input, indent) : minifyJson(input);
        setResult(next); setMessage(mode === 'pretty' ? 'JSONを整形しました。' : 'JSONを圧縮しました。');
      }
    } catch (cause) { setResult(null); showError(cause); }
  }
  function clear() {
    if (lock.current || (!input && result === null)) return;
    if (!window.confirm('JSONの入力と結果を消去します。自動保存されません。よろしいですか？')) return;
    setInput(''); setResult(null); resetMessage(); setMessage('入力と結果を消去しました。');
  }
  async function copy() {
    if (lock.current || result === null) return;
    lock.current = true; setBusy(true); resetMessage();
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(result); setMessage('結果をコピーしました。');
    } catch { setError('コピーできませんでした。結果欄を選択して、手動でコピーしてください。'); }
    finally { lock.current = false; setBusy(false); }
  }
  function download() {
    if (lock.current || result === null) return;
    resetMessage();
    let url: string | undefined;
    try {
      url = URL.createObjectURL(new Blob([result], { type: 'application/json;charset=utf-8' }));
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'formatted-data.json';
      document.body.append(anchor); anchor.click(); anchor.remove(); setMessage('JSONファイルのダウンロードを開始しました。');
    } catch { setError('ファイルをダウンロードできませんでした。結果欄から手動でコピーしてください。'); }
    finally { if (url) window.setTimeout(() => URL.revokeObjectURL(url!), 1000); }
  }
  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || lock.current) return;
    if (input && !window.confirm('現在の入力と結果を、選んだファイルの内容に置き換えますか？')) return;
    lock.current = true; setBusy(true); resetMessage();
    try {
      if (file.size > MAX_JSON_BYTES) throw new JsonToolError('ファイルは1MB（1,048,576バイト）以内にしてください。');
      const text = (await file.text()).replace(/^\uFEFF/, '');
      assertJsonSize(text); setInput(text); setResult(null); setMessage('ファイルを入力欄に読み込みました。整形・圧縮・構文確認を選んでください。');
    } catch (cause) { showError(cause); }
    finally { lock.current = false; setBusy(false); }
  }

  return <section className={styles.tool} aria-label="JSON整形" aria-busy={busy}>
    <p className={styles.privacy}><strong>JSONはこの画面内だけで処理します。</strong> 外部送信・自動保存は行いません。必要な結果をコピー・ダウンロードしてからページを閉じてください。</p>
    <div className={styles.controls}><label htmlFor="json-indent">字下げ<select id="json-indent" value={indent} onChange={(event) => { setIndent(event.target.value as JsonIndent); setResult(null); resetMessage(); }} disabled={busy}><option value="2">スペース2文字</option><option value="4">スペース4文字</option><option value="tab">タブ</option></select></label><div className={styles.actions}><button type="button" className="button-link" onClick={() => process('pretty')} disabled={busy}>整形する</button><button type="button" className="button-secondary" onClick={() => process('compact')} disabled={busy}>圧縮する</button><button type="button" className="button-secondary" onClick={() => process('validate')} disabled={busy}>構文を確認</button></div></div>
    <p className={styles.hint}>数値の桁・キーの順序・重複したキー・文字列の表記を保持し、JSONの外側の空白だけを整えます。値の内容や業務ルールの正しさを検証する機能ではありません。</p>
    <div className={styles.columns}><div className={styles.panel}><label htmlFor="json-source">JSONの入力</label><textarea id="json-source" value={input} onChange={(event) => updateInput(event.target.value)} readOnly={busy} rows={16} placeholder={'{\n  "message": "こんにちは"\n}'} spellCheck={false} aria-describedby="json-input-limit" /><p className={styles.hint} id="json-input-limit">入力：{jsonByteLength(input).toLocaleString('ja-JP')}バイト / 上限1MB・{MAX_JSON_DEPTH}階層</p><div className={styles.actions}><button type="button" className="button-secondary" disabled={busy} onClick={() => fileInput.current?.click()}>JSONファイルを読み込む</button><button type="button" className="button-secondary" disabled={busy || (!input && result === null)} onClick={clear}>入力と結果を消去</button><input ref={fileInput} className="sr-only" type="file" accept=".json,application/json" aria-label="JSONファイルを選択" onChange={(event) => void readFile(event)} disabled={busy} /></div></div><div className={styles.panel}><label htmlFor="json-result">整形・圧縮の結果</label><textarea id="json-result" value={result ?? ''} readOnly rows={16} placeholder="結果をここに表示します" spellCheck={false} /><p className={styles.hint}>{result === null ? '入力または字下げを変えると、前の結果は消去されます。' : `結果：${jsonByteLength(result).toLocaleString('ja-JP')}バイト`}</p><div className={styles.actions}><button type="button" className="button-secondary" disabled={busy || result === null} onClick={() => void copy()}>結果をコピー</button><button type="button" className="button-secondary" disabled={busy || result === null} onClick={download}>.jsonをダウンロード</button></div></div></div>
    {error && <div className={styles.error} role="alert"><p>{error}</p>{detail && <details><summary>詳しいエラーを表示</summary><pre>{detail}</pre></details>}</div>}<p className={styles.status} role="status" aria-live="polite">{busy ? '処理しています…' : message}</p>
  </section>;
}
