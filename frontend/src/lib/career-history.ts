/** Career records are separate from the existing tools' IndexedDB data. */
export const CAREER_STORAGE_KEY = 'web-kaiketsu-career-history-v1';
export const MAX_CAREER_BYTES = 2_000_000;
export const MAX_CAREER_BACKUP_BYTES = 4_000_000;
export const MAX_CAREER_COMPANIES = 200;
export const MAX_CAREER_PROJECTS = 1000;
export const EMPLOYMENT_TYPES = ['正社員', '契約社員', '派遣', '業務委託', 'その他'] as const;
export const CAREER_PHASES = ['要件定義', '基本設計', '詳細設計', '実装', 'テスト', '運用保守'] as const;
export type EmploymentType = '' | typeof EMPLOYMENT_TYPES[number];
export type CareerPhase = typeof CAREER_PHASES[number];
type CareerDates = { id: string; name: string; startMonth: string; endMonth: string; current: boolean; createdAt: string; updatedAt: string };
export type CareerCompany = CareerDates & {
  employmentType: EmploymentType;
  department: string;
  position: string;
  business: string;
  notes: string;
};
export type CareerProject = CareerDates & {
  companyId: string | null;
  overview: string;
  responsibilities: string;
  phases: CareerPhase[];
  role: string;
  teamSize: number | null;
  languages: string[];
  frameworks: string[];
  databases: string[];
  infrastructure: string[];
  tools: string[];
  skillCategories?: Record<string, string[]>;
  achievements: string;
  innovations: string;
  challenges: string;
  learnings: string;
  notes: string;
};
export type CareerSnapshot = { schemaVersion: 1; companies: CareerCompany[]; projects: CareerProject[] };
export type CareerBackup = {
  app: 'daitai-web-kaiketsu-man';
  kind: 'career-history';
  version: 1;
  exportedAt: string;
  data: CareerSnapshot;
};

export function emptyCareerSnapshot(): CareerSnapshot {
  return { schemaVersion: 1, companies: [], projects: [] };
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('職務経歴データの形式が正しくありません。');
  return value as Record<string, unknown>;
}
function text(value: unknown, label: string, max = 10000, required = false): string {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error(`${label}を${required ? '1〜' : ''}${max}文字以内で入力してください。`);
  return value;
}
function id(value: unknown): string {
  const result = text(value, 'ID', 120, true);
  if (result !== result.trim()) throw new Error('IDの前後に空白は使えません。');
  return result;
}
function timestamp(value: unknown): string {
  const result = text(value, '日時', 40, true);
  const time = Date.parse(result);
  if (!Number.isFinite(time) || new Date(time).toISOString() !== result) throw new Error('作成日時・更新日時が正しくありません。');
  return result;
}
function month(value: unknown, label: string, required: boolean): string {
  const result = text(value, label, 7, required);
  if (result && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(result) || Number(result.slice(0, 4)) === 0)) throw new Error(`${label}を有効な年月で入力してください。`);
  return result;
}
function dates(source: Record<string, unknown>): CareerDates {
  const startMonth = month(source.startMonth, '開始年月', true);
  const endMonth = month(source.endMonth, '終了年月', false);
  if (source.current !== undefined && typeof source.current !== 'boolean') throw new Error('在籍中・参画中の指定が正しくありません。');
  const current = source.current === true;
  if (current && endMonth) throw new Error('在籍中・参画中の場合は終了年月を空欄にしてください。');
  if (endMonth && endMonth < startMonth) throw new Error('終了年月は開始年月以降を指定してください。');
  return { id: id(source.id), name: text(source.name, '勤務先名・案件名', 200, true).trim(), startMonth, endMonth, current, createdAt: timestamp(source.createdAt), updatedAt: timestamp(source.updatedAt) };
}
function tags(value: unknown, label: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error(`${label}の形式が正しくありません。`);
  const result = value.map(item => text(item, label, 120, true).trim());
  return [...new Set(result)];
}
function skillCategories(value: unknown): Record<string, string[]> | undefined {
  if (value === undefined) return undefined;
  const source = object(value);
  const entries: [string, string[]][] = [];
  for (const [key, values] of Object.entries(source)) {
    if (!key.trim() || key !== key.trim() || key.length > 120) throw new Error('スキルカテゴリの形式が正しくありません。');
    entries.push([key, tags(values, '使用スキル')]);
  }
  return Object.fromEntries(entries);
}
export function parseCareerCompany(value: unknown): CareerCompany {
  const source = object(value);
  const employmentType = text(source.employmentType, '雇用形態', 20);
  if (employmentType && !EMPLOYMENT_TYPES.includes(employmentType as typeof EMPLOYMENT_TYPES[number])) throw new Error('雇用形態の指定が正しくありません。');
  return { ...dates(source), employmentType: employmentType as EmploymentType, department: text(source.department, '所属部署', 200), position: text(source.position, '役職', 200), business: text(source.business, '事業内容'), notes: text(source.notes, '備考') };
}
export function parseCareerProject(value: unknown): CareerProject {
  const source = object(value);
  const phases = tags(source.phases, '担当工程');
  if (phases.some(phase => !CAREER_PHASES.includes(phase as CareerPhase))) throw new Error('担当工程の指定が正しくありません。');
  const categories = skillCategories(source.skillCategories);
  const teamSize = source.teamSize ?? null;
  if (teamSize !== null && (typeof teamSize !== 'number' || !Number.isSafeInteger(teamSize) || teamSize < 1 || teamSize > 100000)) throw new Error('チーム人数は1〜100,000の整数で入力してください。');
  return {
    ...dates(source), companyId: source.companyId == null ? null : id(source.companyId),
    overview: text(source.overview, 'プロジェクト概要'), responsibilities: text(source.responsibilities, '担当業務'),
    phases: phases as CareerPhase[], role: text(source.role, '役割・ポジション', 200), teamSize,
    languages: tags(source.languages, '使用言語'), frameworks: tags(source.frameworks, 'フレームワーク'),
    databases: tags(source.databases, 'データベース'), infrastructure: tags(source.infrastructure, 'クラウド・インフラ'), tools: tags(source.tools, '開発ツール'),
    ...(categories === undefined ? {} : { skillCategories: categories }),
    achievements: text(source.achievements, '成果・実績'), innovations: text(source.innovations, '工夫したこと'),
    challenges: text(source.challenges, '課題・苦労したこと'), learnings: text(source.learnings, '学んだこと'), notes: text(source.notes, '備考'),
  };
}
function records<T extends { id: string }>(value: unknown, parse: (value: unknown) => T, max: number): T[] {
  if (!Array.isArray(value) || value.length > max) throw new Error(`登録件数は${max}件以内にしてください。`);
  const result = value.map(parse);
  if (new Set(result.map(record => record.id)).size !== result.length) throw new Error('同じIDの職務経歴が重複しています。');
  return result;
}
function checkSize(raw: string, max = MAX_CAREER_BYTES): void {
  if (new TextEncoder().encode(raw).byteLength > max) throw new Error(`職務経歴データは${max / 1_000_000}MB以内にしてください。`);
}
export function parseCareerSnapshot(value: unknown): CareerSnapshot {
  checkSize(JSON.stringify(value) ?? '');
  const source = object(value);
  if (source.schemaVersion !== 1) throw new Error('対応していない職務経歴データのバージョンです。');
  const companies = records(source.companies, parseCareerCompany, MAX_CAREER_COMPANIES);
  const projects = records(source.projects, parseCareerProject, MAX_CAREER_PROJECTS);
  const companyIds = new Set(companies.map(company => company.id));
  if (projects.some(project => project.companyId !== null && !companyIds.has(project.companyId))) throw new Error('プロジェクトの勤務先が見つかりません。勤務先を含むJSONを選択してください。');
  return { schemaVersion: 1, companies, projects };
}
export function parseCareerStorage(raw: string): CareerSnapshot {
  checkSize(raw);
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error('職務経歴のJSONを読み取れません。'); }
  return parseCareerSnapshot(value);
}
export function serializeCareerSnapshot(value: CareerSnapshot): string {
  return JSON.stringify(parseCareerSnapshot(value));
}
export function createCareerBackup(value: CareerSnapshot, exportedAt = new Date().toISOString()): CareerBackup {
  return { app: 'daitai-web-kaiketsu-man', kind: 'career-history', version: 1, exportedAt: timestamp(exportedAt), data: parseCareerSnapshot(value) };
}
export function parseCareerBackup(value: unknown): CareerBackup {
  // The envelope has its own limit; the contained snapshot still must fit in 2MB.
  checkSize(JSON.stringify(value) ?? '', MAX_CAREER_BACKUP_BYTES);
  const source = object(value);
  if (source.app !== 'daitai-web-kaiketsu-man' || source.kind !== 'career-history' || source.version !== 1) throw new Error('職務経歴管理のバージョン1のバックアップJSONを選択してください。');
  return createCareerBackup(parseCareerSnapshot(source.data), timestamp(source.exportedAt));
}
export function mergeCareerSnapshots(existing: CareerSnapshot, incoming: CareerSnapshot): CareerSnapshot {
  const current = parseCareerSnapshot(existing);
  const next = parseCareerSnapshot(incoming);
  const merge = <T extends { id: string }>(old: T[], added: T[]) => [...new Map([...old, ...added].map(record => [record.id, record])).values()];
  return parseCareerSnapshot({ schemaVersion: 1, companies: merge(current.companies, next.companies), projects: merge(current.projects, next.projects) });
}
/** Atomically replace one company's draft and all its projects; preserve unrelated records. */
export function saveCareerCompanyWithProjects(value: CareerSnapshot, company: CareerCompany, projects: readonly CareerProject[]): CareerSnapshot {
  const snapshot = parseCareerSnapshot(value);
  const nextCompany = parseCareerCompany(company);
  const nextProjects = projects.map(parseCareerProject);
  if (nextProjects.some(project => project.companyId !== nextCompany.id)) throw new Error('案件の勤務先が編集中の勤務先と一致しません。');
  const otherProjects = snapshot.projects.filter(project => project.companyId !== nextCompany.id);
  const otherIds = new Set(otherProjects.map(project => project.id));
  if (nextProjects.some(project => otherIds.has(project.id))) throw new Error('ほかの勤務先・独立案件と同じIDの案件は追加できません。');
  return parseCareerSnapshot({
    schemaVersion: 1,
    companies: snapshot.companies.some(item => item.id === nextCompany.id)
      ? snapshot.companies.map(item => item.id === nextCompany.id ? nextCompany : item)
      : [...snapshot.companies, nextCompany],
    projects: [...otherProjects, ...nextProjects],
  });
}
/** Removing a company preserves its projects as independent records. */
export function removeCareerCompany(value: CareerSnapshot, companyId: string): CareerSnapshot {
  const snapshot = parseCareerSnapshot(value);
  return { ...snapshot, companies: snapshot.companies.filter(company => company.id !== companyId), projects: snapshot.projects.map(project => project.companyId === companyId ? { ...project, companyId: null } : project) };
}
export function removeCareerProject(value: CareerSnapshot, projectId: string): CareerSnapshot {
  const snapshot = parseCareerSnapshot(value);
  return { ...snapshot, projects: snapshot.projects.filter(project => project.id !== projectId) };
}
export function sortCareerEntries<T extends { startMonth: string }>(entries: readonly T[], order: 'asc' | 'desc' = 'desc'): T[] {
  return [...entries].sort((a, b) => a.startMonth.localeCompare(b.startMonth) * (order === 'asc' ? 1 : -1));
}
