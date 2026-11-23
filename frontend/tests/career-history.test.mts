import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAREER_PHASES, EMPLOYMENT_TYPES, MAX_CAREER_BYTES, MAX_CAREER_BACKUP_BYTES, MAX_CAREER_COMPANIES, MAX_CAREER_PROJECTS,
  createCareerBackup, emptyCareerSnapshot, mergeCareerSnapshots, parseCareerBackup,
  parseCareerCompany, parseCareerProject, parseCareerSnapshot, parseCareerStorage,
  removeCareerCompany, removeCareerProject, serializeCareerSnapshot, sortCareerEntries,
  type CareerCompany, type CareerProject, type CareerSnapshot,
} from '../src/lib/career-history.ts';

const stamp = '2026-01-01T00:00:00.000Z';
function company(id = 'company-1'): CareerCompany {
  return parseCareerCompany({ id, name: 'サンプル勤務先', startMonth: '2020-04', endMonth: '', current: true, createdAt: stamp, updatedAt: stamp });
}
function project(id = 'project-1', companyId: string | null = 'company-1'): CareerProject {
  return parseCareerProject({ id, companyId, name: 'サンプル案件', startMonth: '2021-01', endMonth: '2021-12', createdAt: stamp, updatedAt: stamp });
}
function populated(): CareerSnapshot {
  return { schemaVersion: 1, companies: [company()], projects: [project(), project('independent', null)] };
}

test('勤務先・案件の全項目を保存し、重複期間や独立案件もJSONバックアップから復元する', () => {
  const c = { ...company(), employmentType: '業務委託' as const, department: '開発部', position: 'リーダー', business: '事業内容\n2行目', notes: '勤務先の備考' };
  const p = { ...project(), overview: '概要', responsibilities: '担当業務\n  インデントを残す', phases: [...CAREER_PHASES], role: '開発担当', teamSize: 10,
    languages: ['TypeScript', 'Python'], frameworks: ['React'], databases: ['PostgreSQL'], infrastructure: ['AWS'], tools: ['Git'],
    achievements: '成果', innovations: '工夫', challenges: '課題', learnings: '学び', notes: '備考' };
  const data: CareerSnapshot = { schemaVersion: 1, companies: [c], projects: [p, project('overlap'), project('independent', null)] };
  assert.deepEqual(parseCareerStorage(serializeCareerSnapshot(data)), data);
  const backup = createCareerBackup(data, stamp);
  assert.deepEqual(parseCareerBackup(JSON.parse(JSON.stringify(backup))).data, data);
  assert.deepEqual(emptyCareerSnapshot(), { schemaVersion: 1, companies: [], projects: [] });
  for (const employmentType of EMPLOYMENT_TYPES) assert.equal(parseCareerCompany({ ...c, employmentType }).employmentType, employmentType);
});

test('年月の境界・継続中フラグ・必須名を検証し、任意項目は空欄で登録できる', () => {
  for (const parse of [parseCareerCompany, parseCareerProject]) {
    const valid = { id: 'test', name: '経歴', startMonth: '2026-01', endMonth: '2026-01', createdAt: stamp, updatedAt: stamp };
    assert.equal(parse(valid).endMonth, '2026-01');
    assert.equal(parse({ ...valid, name: '経'.repeat(200) }).name.length, 200);
    for (const invalid of [
      { ...valid, name: '' }, { ...valid, name: ' \n ' }, { ...valid, name: '経'.repeat(201) },
      { ...valid, startMonth: '' }, { ...valid, startMonth: '0000-01' }, { ...valid, startMonth: '2026-13' },
      { ...valid, startMonth: '2026-1' }, { ...valid, endMonth: '2025-12' },
      { ...valid, current: true }, { ...valid, current: 1 }, { ...valid, endMonth: '2026-02-01' },
    ]) assert.throws(() => parse(invalid));
    assert.equal(parse({ ...valid, endMonth: '', current: true }).current, true);
    assert.equal(parse({ ...valid, endMonth: '' }).current, false);
  }
  const p = project();
  assert.equal(p.teamSize, null);
  assert.deepEqual(p.languages, []);
  assert.equal(p.overview, '');
});

test('技術タグの空白・重複を整理し、件数・文字数・工程・チーム人数の異常を拒否する', () => {
  assert.deepEqual(parseCareerProject({ ...project(), languages: [' Python ', 'Python', 'TypeScript'] }).languages, ['Python', 'TypeScript']);
  assert.equal(parseCareerProject({ ...project(), languages: Array.from({ length: 50 }, (_, n) => `言語${n}`) }).languages.length, 50);
  assert.equal(parseCareerProject({ ...project(), languages: ['技'.repeat(120)] }).languages[0].length, 120);
  for (const teamSize of [1, 100000, null]) assert.equal(parseCareerProject({ ...project(), teamSize }).teamSize, teamSize);
  for (const teamSize of [0, -1, 1.1, 100001, NaN, Infinity, '5']) assert.throws(() => parseCareerProject({ ...project(), teamSize }));
  for (const languages of ['Python', [''], [' '], [null], ['技'.repeat(121)], Array.from({ length: 51 }, (_, n) => `言語${n}`)]) assert.throws(() => parseCareerProject({ ...project(), languages }));
  assert.throws(() => parseCareerProject({ ...project(), phases: ['未定義の工程'] }));
  assert.throws(() => parseCareerCompany({ ...company(), employmentType: '未定義' }));
  assert.equal(parseCareerProject({ ...project(), responsibilities: '文'.repeat(10000) }).responsibilities.length, 10000);
  assert.throws(() => parseCareerProject({ ...project(), responsibilities: '文'.repeat(10001) }));
});

test('不正JSON・スキーマ・ID・日時・親参照を拒否し、壊れたデータを空データへ置換しない', () => {
  assert.throws(() => parseCareerStorage('{broken'));
  for (const invalid of [null, [], {}, { ...populated(), schemaVersion: 2 },
    { ...populated(), companies: [company(), company()] }, { ...populated(), projects: [project(), project()] },
    { ...populated(), projects: [project('orphan', 'missing')] },
    { ...populated(), companies: [{ ...company(), id: ' ' }] },
    { ...populated(), companies: [{ ...company(), id: ' spaced ' }] },
    { ...populated(), companies: [{ ...company(), createdAt: '2026-02-30T00:00:00.000Z' }] },
    { ...populated(), projects: [{ ...project(), updatedAt: 'not-a-date' }] },
  ]) assert.throws(() => parseCareerSnapshot(invalid));
  assert.throws(() => parseCareerBackup({ ...createCareerBackup(populated(), stamp), kind: 'memo' }));
  assert.throws(() => parseCareerBackup({ ...createCareerBackup(populated(), stamp), version: 2 }));
  assert.throws(() => parseCareerBackup({ ...createCareerBackup(populated(), stamp), exportedAt: 'invalid' }));
});

test('大量データの件数上限とUTF8サイズ上限を検証する', () => {
  const companies = Array.from({ length: MAX_CAREER_COMPANIES }, (_, n) => company(`company-${n}`));
  assert.equal(parseCareerSnapshot({ schemaVersion: 1, companies, projects: [] }).companies.length, MAX_CAREER_COMPANIES);
  assert.throws(() => parseCareerSnapshot({ schemaVersion: 1, companies: [...companies, company('too-many')], projects: [] }));
  const projects = Array.from({ length: MAX_CAREER_PROJECTS }, (_, n) => project(`project-${n}`, null));
  assert.equal(parseCareerSnapshot({ schemaVersion: 1, companies: [], projects }).projects.length, MAX_CAREER_PROJECTS);
  assert.throws(() => parseCareerSnapshot({ schemaVersion: 1, companies: [], projects: [...projects, project('too-many', null)] }));
  const tooLarge = { schemaVersion: 1, companies: [], projects: projects.slice(0, 80).map(p => ({ ...p, notes: '文'.repeat(10000) })) };
  assert.throws(() => parseCareerSnapshot(tooLarge), /2MB/);
  assert.throws(() => parseCareerStorage(JSON.stringify(tooLarge)), /2MB/);
});

test('インポートは同IDだけ更新し、他の経歴と親子関係を保持して元データを変更しない', () => {
  const original = populated();
  const incoming: CareerSnapshot = { schemaVersion: 1, companies: [{ ...company(), name: '更新した勤務先' }, company('company-2')], projects: [{ ...project(), notes: '更新した案件' }, project('project-2', 'company-2')] };
  const before = JSON.stringify({ original, incoming });
  const merged = mergeCareerSnapshots(original, incoming);
  assert.equal(merged.companies.length, 2);
  assert.equal(merged.companies[0].name, '更新した勤務先');
  assert.equal(merged.projects.length, 3);
  assert.equal(merged.projects.find(p => p.id === 'project-1')?.notes, '更新した案件');
  assert.equal(merged.projects.find(p => p.id === 'independent')?.companyId, null);
  assert.equal(JSON.stringify({ original, incoming }), before);
  assert.throws(() => mergeCareerSnapshots(original, { ...incoming, projects: [{ ...project(), companyId: 'missing' }] }));
  assert.equal(JSON.stringify({ original, incoming }), before);
});

test('勤務先削除は案件を独立化し、案件削除と開始年月順の並び替えは元配列を変更しない', () => {
  const data = populated();
  const before = JSON.stringify(data);
  const afterCompany = removeCareerCompany(data, 'company-1');
  assert.equal(afterCompany.companies.length, 0);
  assert.equal(afterCompany.projects.length, 2);
  assert.ok(afterCompany.projects.every(p => p.companyId === null));
  assert.equal(removeCareerProject(data, 'project-1').projects.length, 1);
  const entries = [{ id: 'a', startMonth: '2023-01' }, { id: 'b', startMonth: '2021-01' }, { id: 'c', startMonth: '2023-01' }];
  assert.deepEqual(sortCareerEntries(entries).map(e => e.id), ['a', 'c', 'b']);
  assert.deepEqual(sortCareerEntries(entries, 'asc').map(e => e.id), ['b', 'a', 'c']);
  assert.deepEqual(entries.map(e => e.id), ['a', 'b', 'c']);
  assert.equal(JSON.stringify(data), before);
});


test('2MBちょうどの保存データはバックアップの付帯情報を加えても往復でき、各上限は維持する', () => {
  const data: CareerSnapshot = { schemaVersion: 1, companies: [], projects: Array.from({ length: 200 }, (_, n) => ({ ...project(`limit-${n}`, null), notes: 'a'.repeat(9000) })) };
  const size = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).byteLength;
  let remaining = MAX_CAREER_BYTES - size(data);
  assert.ok(remaining > 0);
  for (const item of data.projects) {
    const count = Math.min(10000, remaining);
    item.overview = 'x'.repeat(count);
    remaining -= count;
    if (remaining === 0) break;
  }
  assert.equal(remaining, 0);
  assert.equal(size(data), MAX_CAREER_BYTES);
  assert.deepEqual(parseCareerStorage(serializeCareerSnapshot(data)), data);
  const backup = createCareerBackup(data, stamp);
  assert.ok(size(backup) > MAX_CAREER_BYTES);
  assert.deepEqual(parseCareerBackup(JSON.parse(JSON.stringify(backup))), backup);
  const oversizedSnapshot = { ...data, projects: data.projects.map((p, index) => index === 0 ? { ...p, notes: `${p.notes}x` } : p) };
  assert.throws(() => parseCareerSnapshot(oversizedSnapshot), /2MB/);
  assert.throws(() => parseCareerBackup({ ...backup, data: oversizedSnapshot }), /2MB/);
  assert.throws(() => parseCareerBackup({ ...createCareerBackup(emptyCareerSnapshot(), stamp), ignored: 'x'.repeat(MAX_CAREER_BACKUP_BYTES) }), /4MB/);
});
