'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  CAREER_EDITOR_PREFERENCES_KEY, parseCareerEditorPreferences, serializeCareerEditorPreferences,
  type CareerFieldSize, type CareerResizableField,
} from '@/lib/career-editor-preferences';
import styles from './career-history.module.css';

type Sizes = Partial<Record<CareerResizableField, CareerFieldSize>>;

export function useCareerFieldSizes(projectId: string) {
  const key = `${CAREER_EDITOR_PREFERENCES_KEY}:${projectId}`;
  const [sizes, setSizes] = useState<Sizes>({});
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    try { setSizes(parseCareerEditorPreferences(localStorage.getItem(key) ?? localStorage.getItem(CAREER_EDITOR_PREFERENCES_KEY))); }
    catch { setNotice('入力欄の表示設定を読み込めませんでした。通常サイズで表示します。'); }
    setReady(true);
    const update = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) return;
      try { setSizes(parseCareerEditorPreferences(localStorage.getItem(key) ?? localStorage.getItem(CAREER_EDITOR_PREFERENCES_KEY))); }
      catch { setNotice('入力欄の表示設定を読み込めませんでした。'); }
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, [key]);
  function change(field: CareerResizableField, size: CareerFieldSize) {
    setSizes(current => ({ ...current, [field]: size }));
    try {
      const latest = parseCareerEditorPreferences(localStorage.getItem(key) ?? localStorage.getItem(CAREER_EDITOR_PREFERENCES_KEY));
      const next = { ...latest, [field]: size };
      localStorage.setItem(key, serializeCareerEditorPreferences(next));
      setSizes(next); setNotice('');
    } catch { setNotice('表示サイズは変更しましたが、設定を保存できませんでした。再読み込み後は元のサイズになる場合があります。'); }
  }
  return { sizes, ready, notice, change };
}

export function CareerTextarea({ label, value, field, size, ready, onSize, onChange }: {
  label: string; value: string; field: CareerResizableField; size: CareerFieldSize; ready: boolean;
  onSize: (field: CareerResizableField, size: CareerFieldSize) => void;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const element = textarea.current;
    if (!element) return;
    function fit() {
      if (!element) return;
      element.style.height = 'auto';
      if (size === 'normal') return;
      const computed = getComputedStyle(element);
      const border = parseFloat(computed.borderTopWidth) + parseFloat(computed.borderBottomWidth);
      const baseline = parseFloat(computed.lineHeight) * 4 + parseFloat(computed.paddingTop) + parseFloat(computed.paddingBottom) + border;
      element.style.height = `${size === 'wide' ? baseline * 4 : Math.max(baseline, element.scrollHeight + border)}px`;
    }
    fit();
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === element.clientWidth) return;
      width = element.clientWidth;
      fit();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [size, value]);

  return <div className={styles.resizableField}>
    <div className={styles.textareaHeading}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.sizeButtons} role="group" aria-label={`${label}の表示サイズ`}>
        {([['normal', '通常'], ['wide', '拡大'], ['full', '全文']] as const).map(([mode, title]) => <button key={mode} type="button" disabled={!ready} aria-pressed={size === mode} aria-controls={id} onClick={() => onSize(field, mode)}>{title}</button>)}
      </div>
    </div>
    <textarea ref={textarea} id={id} className={styles.resizableTextarea} data-size={size} rows={4} maxLength={10000} value={value} onChange={event => onChange(event.target.value)} />
  </div>;
}
