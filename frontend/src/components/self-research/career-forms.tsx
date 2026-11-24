'use client';

import { useId, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { CAREER_PHASES, EMPLOYMENT_TYPES, type CareerCompany, type CareerProject } from '@/lib/career-history';
import styles from './career-history.module.css';
import { CareerTextarea, useCareerFieldSizes } from './career-textarea';
import { CareerSkillsPicker } from './career-technology-picker';
import type { CareerResizableField } from '@/lib/career-editor-preferences';

export type CareerDraft = { type: 'company'; value: CareerCompany; projects: CareerProject[] } | { type: 'project'; value: CareerProject };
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


export function CareerFields({ draft, setDraft, companies }: { draft: CareerDraft; setDraft: DraftSetter; companies: CareerCompany[] }) {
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
      <section className={styles.projectBlocks} aria-label="勤務先の案件情報">
        {draft.projects.map((project, index) => <ProjectBlock key={project.id} project={project} index={index} onChange={change => setDraft(previous => previous?.type === 'company' ? { ...previous, projects: previous.projects.map(item => item.id === project.id ? { ...item, ...change } : item) } : previous)} onRemove={() => { if (window.confirm('この案件を入力フォームから削除しますか？保存するまで登録済みデータには反映されません。')) setDraft(previous => previous?.type === 'company' ? { ...previous, projects: previous.projects.filter(item => item.id !== project.id) } : previous); }} />)}
        <button type="button" onClick={() => setDraft(previous => previous?.type === 'company' ? { ...previous, projects: [...previous.projects, createCareerProject(previous.value.id)] } : previous)}>＋ 案件を追加</button>
      </section>
    </>;
  }
  const value = draft.value;
  const patch = (change: Partial<CareerProject>) => setDraft(previous => previous?.type === 'project' ? { ...previous, value: { ...previous.value, ...change } } : previous);
  return <ProjectFields value={value} patch={patch} companies={companies} />;
}

export function createCareerProject(companyId: string | null): CareerProject {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), companyId, name: '', startMonth: '', endMonth: '', current: false, overview: '', responsibilities: '', phases: [], role: '', teamSize: null, languages: [], frameworks: [], databases: [], infrastructure: [], tools: [], achievements: '', innovations: '', challenges: '', learnings: '', notes: '', createdAt: now, updatedAt: now };
}

function ProjectBlock({ project, index, onChange, onRemove }: { project: CareerProject; index: number; onChange: (change: Partial<CareerProject>) => void; onRemove: () => void }) {
  const [expanded, setExpanded] = useState(true);
  const id = useId();
  return <section className={styles.projectBlock} onInvalidCapture={() => setExpanded(true)}>
    <div className={styles.cardHeading}><div><h3>案件情報 {index + 1}：{project.name || '新しい案件'}</h3><p className={styles.period}>{project.startMonth || '開始年月未入力'} 〜 {project.current ? '参画中' : project.endMonth || '終了年月未登録'}</p><p className={styles.hint}>{[...project.languages, ...project.frameworks, ...project.databases, ...project.infrastructure, ...project.tools].slice(0, 8).join(' / ') || '使用スキル未選択'}</p></div><div className={styles.actions}><button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>{expanded ? '折りたたむ' : '展開する'}</button><button type="button" className={styles.delete} onClick={onRemove}>案件を削除</button></div></div>
    <div id={id} hidden={!expanded}><ProjectFields value={project} patch={onChange} /></div>
  </section>;
}

function ProjectFields({ value, patch, companies }: { value: CareerProject; patch: (change: Partial<CareerProject>) => void; companies?: CareerCompany[] }) {
  const phaseId = useId();
  const fieldSizes = useCareerFieldSizes(value.id);
  const longField = (label: string, field: CareerResizableField) => <CareerTextarea label={label} field={field} value={value[field]} size={fieldSizes.sizes[field] ?? 'normal'} ready={fieldSizes.ready} onSize={fieldSizes.change} onChange={text => patch({ [field]: text })} />;
  return <>
    {fieldSizes.notice && <p role="status" className={styles.hint}>{fieldSizes.notice}</p>}
    <fieldset><legend>案件の基本情報</legend><div className={styles.formGrid}>
      <TextField label="プロジェクト名・案件名" value={value.name} required onChange={name => patch({ name })} />
      {companies && <label>勤務先<select value={value.companyId ?? ''} onChange={e => patch({ companyId: e.target.value || null })}>{value.companyId === null && <option value="">勤務先未設定（既存の記録）</option>}{companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>}
    </div><Period {...value} company={false} onChange={patch} />{longField("プロジェクト概要", "overview")}</fieldset>
    <fieldset><legend>担当業務・役割</legend>{longField("担当業務", "responsibilities")}
      <div className={styles.formGrid}><TextField label="役割・ポジション" value={value.role} onChange={role => patch({ role })} />
      <label>チーム人数<input type="number" min={1} max={100000} step={1} value={value.teamSize ?? ''} onChange={e => patch({ teamSize: e.target.value === '' ? null : Number(e.target.value) })} /></label></div>
      <span id={phaseId} className={styles.fieldLabel}>担当工程（複数選択可）</span><div role="group" aria-labelledby={phaseId} className={styles.checks}>{CAREER_PHASES.map(phase => <label key={phase} className={styles.check}><input type="checkbox" checked={value.phases.includes(phase)} onChange={e => patch({ phases: e.target.checked ? [...value.phases, phase] : value.phases.filter(p => p !== phase) })} />{phase}</label>)}</div>
    </fieldset>
    <fieldset><legend>使用スキル（任意）</legend><CareerSkillsPicker value={value} onChange={patch} /></fieldset>
    <fieldset><legend>実績と振り返り（任意）</legend>
      {longField("成果・実績", "achievements")}
      {longField("工夫したこと", "innovations")}
      {longField("課題・苦労したこと", "challenges")}
      {longField("学んだこと", "learnings")}
      {longField("備考", "notes")}
    </fieldset>
  </>;
}
