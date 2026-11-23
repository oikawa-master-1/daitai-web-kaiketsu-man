'use client';

import { useId, useLayoutEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { CAREER_PHASES, EMPLOYMENT_TYPES, type CareerCompany, type CareerProject } from '@/lib/career-history';
import styles from './career-history.module.css';

export type CareerDraft = { type: 'company'; value: CareerCompany } | { type: 'project'; value: CareerProject };
type DraftSetter = Dispatch<SetStateAction<CareerDraft | null>>;

function TextField({ label, value, onChange, multiline = false, required = false, maxLength = 200, autoGrow = false }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean; required?: boolean; maxLength?: number; autoGrow?: boolean;
}) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = textarea.current;
    if (!autoGrow || !field) return;
    const fit = () => {
      field.style.height = 'auto';
      const css = getComputedStyle(field);
      field.style.height = `${field.scrollHeight + parseFloat(css.borderTopWidth) + parseFloat(css.borderBottomWidth)}px`;
    };
    fit();
    let width = field.clientWidth;
    const observer = new ResizeObserver(() => {
      if (field.clientWidth === width) return;
      width = field.clientWidth;
      fit();
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, [value, autoGrow]);
  return <label>{label}{required && <span className={styles.required}>必須</span>}
    {multiline ? <textarea ref={textarea} className={autoGrow ? styles.autoTextarea : undefined} value={value} onChange={e => onChange(e.target.value)} rows={autoGrow ? 6 : 4} maxLength={maxLength} />
      : <input value={value} onChange={e => onChange(e.target.value)} required={required} maxLength={maxLength} />}
  </label>;
}

function Period({ startMonth, endMonth, current, company, onChange }: {
  startMonth: string; endMonth: string; current: boolean; company: boolean;
  onChange: (change: { startMonth?: string; endMonth?: string; current?: boolean }) => void;
}) {
  return <div className={styles.periodFields}>
    <label>{company ? '入社・参画年月' : '開始年月'}<span className={styles.required}>必須</span><input type="month" value={startMonth} required onChange={e => onChange({ startMonth: e.target.value })} /></label>
    <label>{company ? '退職・終了年月' : '終了年月'}<input type="month" value={endMonth} disabled={current} min={startMonth || undefined} onChange={e => onChange({ endMonth: e.target.value })} /></label>
    <label className={styles.check}><input type="checkbox" checked={current} onChange={e => onChange({ current: e.target.checked, ...(e.target.checked ? { endMonth: '' } : {}) })} />{company ? '在籍中' : '参画中'}</label>
  </div>;
}

function TagInput({ label, values, onChange }: { label: string; values: string[]; onChange: (values: string[]) => void }) {
  // Keep the exact typed separators until blur so comma-separated input remains easy to edit.
  return <label>{label}<input defaultValue={values.join('、')} onBlur={e => {
    const next = [...new Set(e.target.value.split(/[,、\n]/).map(s => s.trim()).filter(Boolean))];
    onChange(next);
  }} onChange={e => onChange(e.target.value.split(/[,、\n]/).map(s => s.trim()).filter(Boolean))} maxLength={5000} placeholder="カンマ・読点で区切って複数入力" /></label>;
}

export function CareerFields({ draft, setDraft, companies }: { draft: CareerDraft; setDraft: DraftSetter; companies: CareerCompany[] }) {
  const phaseId = useId();
  if (draft.type === 'company') {
    const value = draft.value;
    const patch = (change: Partial<CareerCompany>) => setDraft(previous => previous?.type === 'company' ? { ...previous, value: { ...previous.value, ...change } } : previous);
    return <>
      <fieldset><legend>勤務先の基本情報</legend><div className={styles.formGrid}>
        <TextField label="勤務先名" required value={value.name} onChange={name => patch({ name })} />
        <label>雇用形態<select value={value.employmentType} onChange={e => patch({ employmentType: e.target.value as CareerCompany['employmentType'] })}><option value="">未選択</option>{EMPLOYMENT_TYPES.map(type => <option key={type}>{type}</option>)}</select></label>
      </div><p className={styles.hint}>個人事業主・フリーランスの屋号や活動名も登録できます。</p>
      <Period {...value} company onChange={patch} /></fieldset>
      <fieldset><legend>所属・事業内容（任意）</legend><div className={styles.formGrid}>
        <TextField label="所属部署" value={value.department} onChange={department => patch({ department })} />
        <TextField label="役職" value={value.position} onChange={position => patch({ position })} />
      </div><TextField label="事業内容" value={value.business} multiline autoGrow maxLength={10000} onChange={business => patch({ business })} /><TextField label="備考" value={value.notes} multiline maxLength={10000} onChange={notes => patch({ notes })} /></fieldset>
    </>;
  }
  const value = draft.value;
  const patch = (change: Partial<CareerProject>) => setDraft(previous => previous?.type === 'project' ? { ...previous, value: { ...previous.value, ...change } } : previous);
  return <>
    <fieldset><legend>案件の基本情報</legend><div className={styles.formGrid}>
      <TextField label="プロジェクト名・案件名" value={value.name} required onChange={name => patch({ name })} />
      <label>勤務先<select value={value.companyId ?? ''} onChange={e => patch({ companyId: e.target.value || null })}><option value="">勤務先なし（独立した案件）</option>{companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
    </div><Period {...value} company={false} onChange={patch} /><TextField label="プロジェクト概要" value={value.overview} multiline maxLength={10000} onChange={overview => patch({ overview })} /></fieldset>
    <fieldset><legend>担当業務・役割</legend><TextField label="担当業務" value={value.responsibilities} multiline maxLength={10000} onChange={responsibilities => patch({ responsibilities })} />
      <div className={styles.formGrid}><TextField label="役割・ポジション" value={value.role} onChange={role => patch({ role })} />
      <label>チーム人数<input type="number" min={1} max={100000} step={1} value={value.teamSize ?? ''} onChange={e => patch({ teamSize: e.target.value === '' ? null : Number(e.target.value) })} /></label></div>
      <span id={phaseId} className={styles.fieldLabel}>担当工程（複数選択可）</span><div role="group" aria-labelledby={phaseId} className={styles.checks}>{CAREER_PHASES.map(phase => <label key={phase} className={styles.check}><input type="checkbox" checked={value.phases.includes(phase)} onChange={e => patch({ phases: e.target.checked ? [...value.phases, phase] : value.phases.filter(p => p !== phase) })} />{phase}</label>)}</div>
    </fieldset>
    <fieldset><legend>使用技術（任意）</legend><p className={styles.hint}>それぞれカンマ「,」または読点「、」で区切って複数登録できます。</p><div className={styles.formGrid}>
      <TagInput label="使用言語" values={value.languages} onChange={languages => patch({ languages })} />
      <TagInput label="フレームワーク" values={value.frameworks} onChange={frameworks => patch({ frameworks })} />
      <TagInput label="データベース" values={value.databases} onChange={databases => patch({ databases })} />
      <TagInput label="クラウド・インフラ" values={value.infrastructure} onChange={infrastructure => patch({ infrastructure })} />
      <TagInput label="開発ツール" values={value.tools} onChange={tools => patch({ tools })} />
    </div></fieldset>
    <fieldset><legend>実績と振り返り（任意）</legend>
      <TextField label="成果・実績" value={value.achievements} multiline maxLength={10000} onChange={achievements => patch({ achievements })} />
      <TextField label="工夫したこと" value={value.innovations} multiline maxLength={10000} onChange={innovations => patch({ innovations })} />
      <TextField label="課題・苦労したこと" value={value.challenges} multiline maxLength={10000} onChange={challenges => patch({ challenges })} />
      <TextField label="学んだこと" value={value.learnings} multiline maxLength={10000} onChange={learnings => patch({ learnings })} />
      <TextField label="備考" value={value.notes} multiline maxLength={10000} onChange={notes => patch({ notes })} />
    </fieldset>
  </>;
}
