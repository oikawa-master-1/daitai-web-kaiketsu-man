export type CareerTechnologyKind = 'languages' | 'frameworks' | 'databases' | 'infrastructure' | 'tools';
export const MAX_CAREER_TECHNOLOGY_LENGTH = 120;
export const CAREER_SKILL_CATEGORIES: readonly { id: string; label: string; field: CareerTechnologyKind; choices: readonly string[] }[] = [
  { id: 'languages', label: 'プログラミング言語・マークアップ言語', field: 'languages', choices: ['Java', 'Python', 'JavaScript', 'TypeScript', 'C', 'C++', 'C#', 'PHP', 'Ruby', 'Go', 'Rust', 'Kotlin', 'Swift', 'Scala', 'VB.NET', 'VBA', 'COBOL', 'Perl', 'R', 'Dart', 'HTML', 'CSS', 'SQL', 'Bash / Shell', 'PowerShell'] },
  { id: 'frameworks', label: 'フレームワーク・ライブラリ', field: 'frameworks', choices: ['React', 'Next.js', 'Vue.js', 'Nuxt', 'Angular', 'Svelte', 'jQuery', 'Node.js', 'Express', 'NestJS', 'Spring', 'Spring Boot', 'Laravel', 'Symfony', 'Django', 'Flask', 'FastAPI', 'Ruby on Rails', '.NET', 'ASP.NET', 'Flutter', 'React Native'] },
  { id: 'databases', label: 'データベース・データストア', field: 'databases', choices: ['MySQL', 'PostgreSQL', 'SQL Server', 'Oracle Database', 'SQLite', 'MariaDB', 'DynamoDB', 'MongoDB', 'Redis', 'Elasticsearch', 'Amazon Aurora'] },
  { id: 'cloud', label: 'クラウド', field: 'infrastructure', choices: ['AWS', 'Microsoft Azure', 'Google Cloud', 'Firebase', 'Oracle Cloud'] },
  { id: 'infrastructure', label: 'インフラ・コンテナ・IaC', field: 'infrastructure', choices: ['Docker', 'Kubernetes', 'Terraform', 'AWS CDK', 'AWS CloudFormation', 'AWS SAM', 'Ansible', 'Nginx', 'Apache HTTP Server', 'IIS'] },
  { id: 'os', label: 'OS', field: 'infrastructure', choices: ['Windows', 'Windows Server', 'Linux', 'Ubuntu', 'Amazon Linux', 'Red Hat Enterprise Linux', 'macOS', 'Android', 'iOS'] },
  { id: 'cicd', label: 'バージョン管理・CI/CD', field: 'tools', choices: ['Git', 'GitHub', 'GitLab', 'Bitbucket', 'Subversion', 'GitHub Actions', 'GitLab CI/CD', 'Jenkins', 'AWS CodePipeline', 'AWS CodeBuild'] },
  { id: 'tools', label: '開発・プロジェクト管理ツール', field: 'tools', choices: ['Visual Studio Code', 'Visual Studio', 'IntelliJ IDEA', 'Eclipse', 'Xcode', 'Android Studio', 'Postman', 'Swagger / OpenAPI', 'Jira', 'Backlog', 'Redmine'] },
];
export const CAREER_TECHNOLOGIES = Object.fromEntries((['languages', 'frameworks', 'databases', 'infrastructure', 'tools'] as const).map(field => [field, CAREER_SKILL_CATEGORIES.filter(category => category.field === field).flatMap(category => category.choices)])) as unknown as Record<CareerTechnologyKind, readonly string[]>;
export type CareerSkillValues = Record<CareerTechnologyKind, string[]> & { skillCategories?: Record<string, string[]> };
export type CareerSkillGroup = { id: string; label: string; field: CareerTechnologyKind; values: string[] };
export function parseCareerTechnologyInput(raw: string): string[] {
  return [...new Set(raw.split(/[,、\r\n]/).map(value => value.trim()).filter(Boolean))];
}
export function validateCareerTechnologies(values: readonly string[]): string[] {
  if (values.some(value => typeof value !== 'string' || !value.trim() || value.length > MAX_CAREER_TECHNOLOGY_LENGTH)) throw new Error('スキル名は1件につき1〜120文字で入力してください。');
  return [...new Set(values.map(value => value.trim()))];
}
export function mergeCareerTechnologySelection(kind: CareerTechnologyKind, current: readonly string[], selected: readonly string[]): string[] {
  const existing = validateCareerTechnologies(current);
  const catalog = CAREER_TECHNOLOGIES[kind];
  const catalogSet = new Set(catalog);
  if (selected.some(value => !catalogSet.has(value))) throw new Error('候補一覧にない選択項目があります。');
  const selectedSet = new Set(selected);
  return validateCareerTechnologies([...existing.filter(value => !catalogSet.has(value) || selectedSet.has(value)), ...catalog.filter(value => selectedSet.has(value))]);
}
/** Legacy arrays remain authoritative; extra categories only classify selected values. */
export function groupCareerSkills(value: CareerSkillValues): CareerSkillGroup[] {
  const groups = CAREER_SKILL_CATEGORIES.map(category => ({ ...category, values: [] as string[] }));
  for (const field of ['languages', 'frameworks', 'databases', 'infrastructure', 'tools'] as const) {
    for (const skill of validateCareerTechnologies(value[field])) {
      const possible = groups.filter(category => category.field === field);
      const category = possible.find(category => value.skillCategories?.[category.id]?.includes(skill))
        ?? possible.find(category => category.choices.includes(skill))
        ?? possible.find(category => category.id === field)!;
      category.values.push(skill);
    }
  }
  return groups;
}
export function careerSkillsFromGroups(groups: readonly CareerSkillGroup[], previous?: CareerSkillValues): CareerSkillValues {
  const result: CareerSkillValues = { languages: [], frameworks: [], databases: [], infrastructure: [], tools: [], skillCategories: {} };
  for (const category of CAREER_SKILL_CATEGORIES) {
    const values = validateCareerTechnologies(groups.find(group => group.id === category.id)?.values ?? []);
    result[category.field] = validateCareerTechnologies([...result[category.field], ...values]);
    const custom = values.filter(skill => !category.choices.includes(skill));
    if (custom.length) result.skillCategories![category.id] = custom;
  }
  // Preserve future/unknown category annotations only for values still selected.
  for (const [id, values] of Object.entries(previous?.skillCategories ?? {})) {
    if (CAREER_SKILL_CATEGORIES.some(category => category.id === id)) continue;
    const retained = values.filter(skill => Object.entries(result).some(([field, selected]) => field !== 'skillCategories' && Array.isArray(selected) && selected.includes(skill)));
    if (retained.length) result.skillCategories![id] = [...new Set(retained)];
  }
  return result;
}
