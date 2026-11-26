'use client';

import { lazy, Suspense, useDeferredValue, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { applyMarkdownAction, clampMarkdownRatio, safeMarkdownImageUrl, safeMarkdownUrl, type MarkdownAction, type MarkdownEdit } from '@/lib/markdown-editing';
import styles from './markdown-editor-pane.module.css';

export type MarkdownEditorMode = 'edit' | 'preview' | 'split';

// Parsing and highlighting are loaded only when this tool's preview is displayed.
const MarkdownPreview = lazy(async () => {
  const [{ default: Markdown }, { default: remarkGfm }, { default: rehypeHighlight }] = await Promise.all([
    import('react-markdown'), import('remark-gfm'), import('rehype-highlight'),
  ]);
  return { default: function Preview({ body }: { body: string }) {
    const [imagesAllowed, setImagesAllowed] = useState(false);
    return <>
      {/!\[/m.test(body) && <div className={styles.imageNotice}><p>外部画像を表示すると、画像URLの配信先へ通信が発生します。文書の保存・変換のために本文を送信することはありません。</p><button type="button" aria-pressed={imagesAllowed} onClick={() => setImagesAllowed(!imagesAllowed)}>{imagesAllowed ? '外部画像を非表示' : '外部画像を表示'}</button></div>}
      <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeHighlight, { detect: false }]]} skipHtml urlTransform={(url, key) => key === 'src' ? safeMarkdownImageUrl(url) : safeMarkdownUrl(url)} components={{
        a: ({ href, children }) => href ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>,
        img: ({ src, alt }) => typeof src === 'string' && src && imagesAllowed ? <img src={src} alt={alt ?? ''} loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <span className={styles.imagePlaceholder}>画像：{alt || '説明なし'}（外部画像は表示の許可が必要です）</span>,
        table: ({ children }) => <div className={styles.tableScroll}><table>{children}</table></div>,
      }}>{body}</Markdown>
    </>;
  } };
});

const actions: readonly { action: MarkdownAction; label: string; text: string }[] = [
  { action: 'bold', label: '太字', text: '太字' }, { action: 'italic', label: '斜体', text: '斜体' },
  { action: 'strike', label: '取り消し線', text: '取消線' }, { action: 'bullet', label: '箇条書き', text: '箇条書き' },
  { action: 'number', label: '番号付きリスト', text: '番号' }, { action: 'check', label: 'チェックリスト', text: 'チェック' },
  { action: 'quote', label: '引用', text: '引用' }, { action: 'rule', label: '水平線', text: '水平線' },
  { action: 'inline-code', label: 'インラインコード', text: '`code`' }, { action: 'code', label: 'コードブロック', text: 'コード' },
  { action: 'link', label: 'リンク', text: 'リンク' }, { action: 'image', label: '画像リンク', text: '画像' }, { action: 'table', label: 'テーブル', text: '表' },
];
type HistoryItem = MarkdownEdit;

export function MarkdownEditorPane({ value, onChange, mode, onModeChange, ratio, onRatioChange, onCompositionChange }: {
  value: string; onChange: (value: string) => void; mode: MarkdownEditorMode; onModeChange: (mode: MarkdownEditorMode) => void; ratio: number; onRatioChange: (ratio: number) => void; onCompositionChange?: (composing: boolean) => void;
}) {
  const id = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const panes = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const selection = useRef({ start: 0, end: 0 });
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);
  const latest = useRef(value); latest.current = value;
  const history = useRef<{ items: HistoryItem[]; index: number; lastTyping: number }>({ items: [{ value, start: 0, end: 0 }], index: 0, lastTyping: 0 });
  const [historyVersion, setHistoryVersion] = useState(0);
  const [heading, setHeading] = useState(2);
  const [composing, setComposing] = useState(false);
  const [clipboardNotice, setClipboardNotice] = useState('');
  const deferredBody = useDeferredValue(value);
  const safeRatio = clampMarkdownRatio(ratio);

  function rememberSelection() {
    const area = textarea.current;
    if (area) selection.current = { start: area.selectionStart, end: area.selectionEnd };
  }
  function notifyHistory() { setHistoryVersion(number => number + 1); }
  function push(next: MarkdownEdit, typing = false) {
    const state = history.current;
    if (next.value === state.items[state.index].value) return;
    const now = Date.now();
    const coalesce = typing && state.lastTyping > now - 750 && state.index === state.items.length - 1 && state.index > 0;
    state.items = state.items.slice(0, state.index + 1);
    if (coalesce) state.items[state.index] = next;
    else { state.items.push(next); state.index++; }
    // Keep undo useful without keeping unlimited copies of long documents.
    while (state.items.length > 2 && (state.items.length > 80 || state.items.reduce((sum, item) => sum + item.value.length, 0) > 5_000_000)) { state.items.shift(); state.index--; }
    state.lastTyping = typing ? now : 0; notifyHistory();
  }
  function apply(next: MarkdownEdit) {
    push(next); pendingSelection.current = { start: next.start, end: next.end }; selection.current = pendingSelection.current;
    latest.current = next.value; onChange(next.value); notifyHistory();
  }
  function moveHistory(direction: -1 | 1) {
    if (composing) return;
    const state = history.current;
    const index = state.index + direction;
    if (index < 0 || index >= state.items.length) return;
    state.index = index; state.lastTyping = 0;
    const next = state.items[index]; pendingSelection.current = { start: next.start, end: next.end };
    latest.current = next.value; onChange(next.value); notifyHistory();
  }
  useLayoutEffect(() => {
    const pending = pendingSelection.current;
    if (!pending || !textarea.current) return;
    textarea.current.focus({ preventScroll: true }); textarea.current.setSelectionRange(pending.start, pending.end);
    pendingSelection.current = null;
  }, [value, historyVersion, mode]);
  useEffect(() => {
    const state = history.current;
    if (!composing && state.items[state.index].value !== value) { state.items = [{ value, start: 0, end: 0 }]; state.index = 0; state.lastTyping = 0; notifyHistory(); }
  }, [value, composing]);

  function format(action: MarkdownAction) {
    if (composing) return;
    const range = selection.current;
    apply(applyMarkdownAction(latest.current, range.start, range.end, action, heading));
  }
  function onEditorKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing || composing || !(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (event.key.toLowerCase() === 'z') { event.preventDefault(); moveHistory(event.shiftKey ? 1 : -1); }
    if (event.key.toLowerCase() === 'y') { event.preventDefault(); moveHistory(1); }
  }
  async function clipboard(operation: 'copy' | 'cut' | 'paste') {
    try {
      if (operation === 'paste') {
        const text = await navigator.clipboard.readText();
        const { start, end } = selection.current;
        apply({ value: latest.current.slice(0, start) + text + latest.current.slice(end), start: start + text.length, end: start + text.length });
      } else {
        const { start, end } = selection.current;
        const originalValue = latest.current;
        if (operation === 'cut' && start === end) { setClipboardNotice('切り取る文字を選択してください。'); return; }
        await navigator.clipboard.writeText(start === end ? latest.current : latest.current.slice(start, end));
        if (operation === 'cut') {
          if (latest.current !== originalValue) { setClipboardNotice('編集中に内容が変わったため、切り取りを中止しました。'); return; }
          apply({ value: originalValue.slice(0, start) + originalValue.slice(end), start, end: start });
        }
        setClipboardNotice(operation === 'copy' ? 'コピーしました。' : '切り取りました。');
      }
    } catch { setClipboardNotice('クリップボードを利用できませんでした。編集欄で端末のコピー・貼り付け操作を使ってください。'); }
  }
  function changeRatio(clientX: number) {
    const bounds = panes.current?.getBoundingClientRect();
    if (bounds) onRatioChange(clampMarkdownRatio((clientX - bounds.left) / bounds.width * 100));
  }
  const currentHistory = history.current;
  return <div className={styles.pane}>
    <div className={styles.modes} role="group" aria-label="Markdownの表示モード">{([['edit', '編集'], ['preview', 'プレビュー'], ['split', '分割']] as const).map(([key, label]) => <button type="button" key={key} aria-pressed={mode === key} onClick={() => onModeChange(key)}>{label}</button>)}</div>
    {mode !== 'preview' && <>
      <div className={styles.toolbar} role="group" aria-label="Markdown編集ツールバー">
        <label className={styles.headingLabel}>見出し<select aria-label="見出しレベル" value={heading} onChange={event => setHeading(Number(event.target.value))}>{[1, 2, 3, 4, 5, 6].map(level => <option value={level} key={level}>H{level}</option>)}</select></label>
        <button type="button" disabled={composing} onMouseDown={event => event.preventDefault()} onClick={() => format('heading')}>見出しを挿入</button>
        {actions.map(item => <button key={item.action} type="button" disabled={composing} title={item.label} aria-label={item.label} onMouseDown={event => event.preventDefault()} onClick={() => format(item.action)}>{item.text}</button>)}
      </div>
      <div className={styles.editActions} role="group" aria-label="基本の編集操作">
        <button type="button" disabled={composing || currentHistory.index <= 0} onMouseDown={event => event.preventDefault()} onClick={() => moveHistory(-1)}>元に戻す</button>
        <button type="button" disabled={composing || currentHistory.index >= currentHistory.items.length - 1} onMouseDown={event => event.preventDefault()} onClick={() => moveHistory(1)}>やり直し</button>
        <button type="button" disabled={composing} onMouseDown={event => event.preventDefault()} onClick={() => void clipboard('copy')}>コピー</button>
        <button type="button" disabled={composing} onMouseDown={event => event.preventDefault()} onClick={() => void clipboard('cut')}>切り取り</button>
        <button type="button" disabled={composing} onMouseDown={event => event.preventDefault()} onClick={() => void clipboard('paste')}>貼り付け</button>
        <button type="button" onMouseDown={event => event.preventDefault()} onClick={() => { textarea.current?.focus({ preventScroll: true }); textarea.current?.select(); rememberSelection(); }}>全選択</button>
      </div>
    </>}
    {clipboardNotice && <p role="status" className={styles.notice}>{clipboardNotice}</p>}
    <div ref={panes} className={`${styles.panes} ${mode === 'split' ? styles.split : ''}`} style={{ '--markdown-columns': `minmax(180px, ${safeRatio}fr) 12px minmax(180px, ${100 - safeRatio}fr)` } as CSSProperties}>
      {mode !== 'preview' && <div className={styles.editorArea}><label htmlFor={`${id}-source`}>Markdown本文</label><textarea id={`${id}-source`} ref={textarea} spellCheck={false} value={value} onSelect={rememberSelection} onBlur={rememberSelection} onChange={event => {
        const next = { value: event.target.value, start: event.target.selectionStart, end: event.target.selectionEnd };
        selection.current = { start: next.start, end: next.end };
        if (!composing && !(event.nativeEvent as InputEvent).isComposing) push(next, true);
        latest.current = next.value; onChange(next.value);
      }} onCompositionStart={() => { setComposing(true); onCompositionChange?.(true); }} onCompositionEnd={event => { setComposing(false); onCompositionChange?.(false); push({ value: event.currentTarget.value, start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd }, true); }} onKeyDown={onEditorKeyDown} /></div>}
      {mode === 'split' && <div className={styles.separator} role="separator" aria-label="編集とプレビューの幅" aria-orientation="vertical" aria-valuemin={25} aria-valuemax={75} aria-valuenow={safeRatio} tabIndex={0} onPointerDown={event => { pointer.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); changeRatio(event.clientX); }} onPointerMove={event => { if (pointer.current === event.pointerId) changeRatio(event.clientX); }} onPointerUp={event => { pointer.current = null; event.currentTarget.releasePointerCapture(event.pointerId); }} onPointerCancel={() => { pointer.current = null; }} onKeyDown={event => {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); onRatioChange(clampMarkdownRatio(event.key === 'Home' ? 25 : event.key === 'End' ? 75 : safeRatio + (event.key === 'ArrowRight' ? 2 : -2))); }
      }}><span aria-hidden="true">⋮</span></div>}
      {mode !== 'edit' && <section className={styles.previewArea} aria-label="Markdownプレビュー" aria-busy={deferredBody !== value}><h3>プレビュー</h3><div className={styles.preview}><Suspense fallback={<p>プレビューを準備しています…</p>}><MarkdownPreview body={deferredBody} /></Suspense></div></section>}
    </div>
  </div>;
}
