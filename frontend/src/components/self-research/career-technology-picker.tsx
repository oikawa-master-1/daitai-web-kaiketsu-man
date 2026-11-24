'use client';

import { useId, useRef, useState } from 'react';
import { CAREER_SKILL_CATEGORIES, careerSkillsFromGroups, groupCareerSkills, type CareerSkillValues, type CareerSkillGroup } from '@/lib/career-technologies';
import styles from './career-technology-picker.module.css';

export function CareerSkillsPicker({ value, onChange }: { value: CareerSkillValues; onChange: (patch: CareerSkillValues) => void }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<CareerSkillGroup[]>([]);
  const [query, setQuery] = useState('');
  const [customCategory, setCustomCategory] = useState(CAREER_SKILL_CATEGORIES[0].id);
  const [customName, setCustomName] = useState('');
  const [error, setError] = useState('');
  const groups = groupCareerSkills(value);
  const count = selected.reduce((total, group) => total + group.values.length, 0);
  const close = () => { dialog.current?.close(); trigger.current?.focus({ preventScroll: true }); };
  const open = () => { setSelected(groupCareerSkills(value)); setQuery(''); setCustomName(''); setError(''); dialog.current?.showModal(); };
  const toggle = (categoryId: string, skill: string, checked: boolean) => {
    setSelected(current => current.map(group => group.id === categoryId ? { ...group, values: checked ? [...new Set([...group.values, skill])] : group.values.filter(item => item !== skill) } : group));
  };
  const apply = () => { onChange(careerSkillsFromGroups(selected, value)); close(); };
  const addCustom = () => {
    const skill = customName.trim();
    if (!skill || skill.length > 120) { setError('スキル名は1〜120文字で入力してください。'); return; }
    if (selected.some(group => group.values.includes(skill))) { setError('このスキルはすでに選択されています。'); return; }
    const known = CAREER_SKILL_CATEGORIES.find(category => category.choices.includes(skill));
    toggle(known?.id ?? customCategory, skill, true); setCustomName(''); setError('');
  };
  const remove = (categoryId: string, skill: string) => onChange(careerSkillsFromGroups(groups.map(group => group.id === categoryId ? { ...group, values: group.values.filter(item => item !== skill) } : group), value));
  return <section className={styles.field} aria-labelledby={`${id}-heading`}>
    <div className={styles.skillHeading}><h3 id={`${id}-heading`}>使用スキル</h3><button ref={trigger} type="button" aria-haspopup="dialog" onClick={open}>スキルを選択</button></div>
    {groups.some(group => group.values.length) ? groups.filter(group => group.values.length).map(group => <div key={group.id} className={styles.selectedGroup}><h4>{group.label}</h4><ul className={styles.tags}>{group.values.map(skill => <li key={skill}><span>{skill}</span><button type="button" onClick={() => remove(group.id, skill)} aria-label={`${skill}を削除`}>×</button></li>)}</ul></div>) : <p className={styles.hint}>この案件で使用したスキルを選択できます。候補にないスキルも追加できます。</p>}
    <dialog ref={dialog} className={styles.dialog} aria-modal="true" aria-labelledby={`${id}-title`} onCancel={event => { event.preventDefault(); event.stopPropagation(); close(); }} onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) event.preventDefault(); }} onClick={event => { if (event.target !== event.currentTarget) return; const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close(); }}>
      <header className={styles.heading}><h2 id={`${id}-title`}>使用スキルを選択</h2><button type="button" onClick={close} aria-label="スキル選択を閉じる">閉じる</button></header>
      <div className={styles.search}><label htmlFor={`${id}-search`}>スキル名で検索</label><input id={`${id}-search`} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="例：Python、AWS" /><p role="status">選択中：{count}件</p></div>
      <div className={styles.body}>
        {CAREER_SKILL_CATEGORIES.map(category => {
          const chosen = selected.find(group => group.id === category.id)?.values ?? [];
          const choices = [...new Set([...category.choices, ...chosen])].filter(skill => skill.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
          if (!choices.length) return null;
          return <fieldset key={category.id} className={styles.category}><legend>{category.label}</legend><div className={styles.choices}>{choices.map(skill => <label key={skill} className={styles.choice}><input type="checkbox" checked={chosen.includes(skill)} onChange={event => toggle(category.id, skill, event.target.checked)} />{skill}</label>)}</div></fieldset>;
        })}
        {query && !CAREER_SKILL_CATEGORIES.some(category => [...category.choices, ...(selected.find(group => group.id === category.id)?.values ?? [])].some(skill => skill.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))) && <p className={styles.hint}>一致するスキルはありません。下から自由入力で追加できます。</p>}
        <section className={styles.custom}><h3>候補にないスキルを追加</h3><div className={styles.customInputs}><label htmlFor={`${id}-category`}>カテゴリ<select id={`${id}-category`} value={customCategory} onChange={event => setCustomCategory(event.target.value)}>{CAREER_SKILL_CATEGORIES.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label><label htmlFor={`${id}-custom`}>スキル名<input id={`${id}-custom`} value={customName} onChange={event => setCustomName(event.target.value)} maxLength={120} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); addCustom(); } }} /></label><button type="button" onClick={addCustom}>追加</button></div>{error && <p className={styles.error} role="alert">{error}</p>}</section>
      </div>
      <footer className={styles.footer}><span className={styles.hint}>変更は確定するまで反映されません。</span><button type="button" onClick={close}>キャンセル</button><button type="button" className={styles.apply} onClick={apply}>選択を確定</button></footer>
    </dialog>
  </section>;
}
