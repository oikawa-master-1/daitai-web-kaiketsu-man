'use client';

import { useMemo, useRef, useState } from 'react';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import { MAX_TEXT_CHARACTERS, assertTextSize, countText, transformText, type TextTransformOptions } from '@/lib/text-utils';
import styles from './text-tool.module.css';

const initialOptions: TextTransformOptions = { normalizeNewlines: true, toHalfWidth: false, trimEdges: false, removeEmptyLines: false, removeDuplicateLines: false };
const choices: { key: keyof TextTransformOptions; label: string }[] = [
  { key: 'normalizeNewlines', label: '改行をLFに統一' },
  { key: 'toHalfWidth', label: '全角英数字・全角スペースを半角に' },
  { key: 'trimEdges', label: '文章全体の前後の空白を除去' },
  { key: 'removeEmptyLines', label: '空行・空白だけの行を削除' },
  { key: 'removeDuplicateLines', label: '重複行を削除（最初の行を残す）' },
];

export function TextTool() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [options, setOptions] = useState<TextTransformOptions>(initialOptions);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const stats = useMemo(() => countText(input), [input]);
  const resultStats = useMemo(() => result === null ? null : countText(result), [result]);
  useUnsavedChanges(input.length > 0);

  function updateInput(value: string) {
    if (lock.current) return;
    try { assertTextSize(value); setInput(value); setResult(null); setMessage(''); setError(''); }
    catch (cause) { setError(`${cause instanceof Error ? cause.message : '入力が大きすぎます。'}入力内容は変更していません。`); }
  }
  function updateOption(key: keyof TextTransformOptions, checked: boolean) {
    setOptions((current) => ({ ...current, [key]: checked }));
    setResult(null); setMessage(''); setError('');
  }
  function convert() {
    if (lock.current || !input || !Object.values(options).some(Boolean)) return;
    setMessage(''); setError('');
    try { const next = transformText(input, options); setResult(next); setMessage(`変換しました。結果は${countText(next).codePoints.toLocaleString('ja-JP')}文字です。`); }
    catch (cause) { setError(cause instanceof Error ? cause.message : '変換できませんでした。入力を確認してください。'); }
  }
  function clear() {
    if (lock.current || (!input && result === null)) return;
    if (!window.confirm('入力と変換結果を消去します。自動保存されません。よろしいですか？')) return;
    setInput(''); setResult(null); setMessage('入力と結果を消去しました。'); setError('');
  }
  async function copy() {
    if (lock.current || result === null) return;
    lock.current = true; setBusy(true); setMessage(''); setError('');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(result);
      setMessage('結果をコピーしました。');
    } catch { setError('コピーできませんでした。結果欄を選択して、手動でコピーしてください。'); }
    finally { lock.current = false; setBusy(false); }
  }
  function download() {
    if (lock.current || result === null) return;
    setMessage(''); setError('');
    let url: string | undefined;
    try {
      url = URL.createObjectURL(new Blob([result], { type: 'text/plain;charset=utf-8' }));
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'formatted-text.txt';
      document.body.append(anchor); anchor.click(); anchor.remove();
      setMessage('テキストファイルのダウンロードを開始しました。');
    } catch { setError('ファイルをダウンロードできませんでした。結果欄から手動でコピーしてください。'); }
    finally { if (url) window.setTimeout(() => URL.revokeObjectURL(url!), 1000); }
  }

  return <section className={styles.tool} aria-label="テキスト整形" aria-busy={busy}>
    <p className={styles.privacy}><strong>入力はこの画面内だけで処理します。</strong> 外部送信・自動保存は行いません。ページを閉じると消えるため、必要な結果をコピー・ダウンロードしてください。</p>
    <div className={styles.statistics} aria-label="入力の文字数"><div><span>文字数（改行・空白を含む）</span><strong>{stats.codePoints.toLocaleString('ja-JP')}</strong></div><div><span>空白・改行を除いた文字数</span><strong>{stats.withoutWhitespace.toLocaleString('ja-JP')}</strong></div><div><span>行数</span><strong>{stats.lines.toLocaleString('ja-JP')}</strong></div></div>
    <p className={styles.hint}>Unicodeコードポイント単位で数えます。組み合わせ絵文字や濁点は複数文字になる場合があります。末尾の改行も1行として数えます。</p>
    <fieldset className={styles.options} disabled={busy}><legend>変換する内容</legend><p>選んだ処理を上から順に適用します。元の入力は変更しません。</p><div className={styles.optionGrid}>{choices.map(({ key, label }) => <label key={key}><input type="checkbox" checked={options[key]} onChange={(event) => updateOption(key, event.target.checked)} />{label}</label>)}</div></fieldset>
    <div className={styles.actions}><button type="button" className="button-link" disabled={busy || !input || !Object.values(options).some(Boolean)} onClick={convert}>選んだ処理を適用</button><button type="button" className="button-secondary" disabled={busy || (!input && result === null)} onClick={clear}>入力と結果を消去</button></div>
    <div className={styles.columns}><div className={styles.panel}><label htmlFor="text-source">変換前の入力</label><textarea id="text-source" value={input} onChange={(event) => updateInput(event.target.value)} readOnly={busy} rows={14} placeholder="整えたい文章を入力してください" spellCheck={false} aria-describedby="text-input-limit" /><p className={styles.hint} id="text-input-limit">入力上限：{MAX_TEXT_CHARACTERS.toLocaleString('ja-JP')}文字</p></div><div className={styles.panel}><label htmlFor="text-result">変換結果</label><textarea id="text-result" value={result ?? ''} readOnly rows={14} placeholder="変換結果をここに表示します" spellCheck={false} /><p className={styles.hint}>{resultStats ? `結果：${resultStats.codePoints.toLocaleString('ja-JP')}文字・${resultStats.lines.toLocaleString('ja-JP')}行` : '処理内容または入力を変えると、前の結果は消去されます。'}</p><div className={styles.actions}><button type="button" className="button-secondary" disabled={busy || result === null} onClick={() => void copy()}>結果をコピー</button><button type="button" className="button-secondary" disabled={busy || result === null} onClick={download}>.txtをダウンロード</button></div></div></div>
    {error && <p className={styles.error} role="alert">{error}</p>}<p className={styles.status} role="status" aria-live="polite">{busy ? '処理しています…' : message}</p>
  </section>;
}
