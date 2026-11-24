import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAREER_SKILL_CATEGORIES, CAREER_TECHNOLOGIES, careerSkillsFromGroups, groupCareerSkills, mergeCareerTechnologySelection, parseCareerTechnologyInput, validateCareerTechnologies } from '../src/lib/career-technologies.ts';

const empty = () => ({ languages: [], frameworks: [], databases: [], infrastructure: [], tools: [] });
test('free input separates Japanese/ASCII commas and newlines without splitting technology names', () => {
  assert.deepEqual(parseCareerTechnologyInput(' TypeScript, C++、C#\n.NET\r\n独自 FW,TypeScript、 '), ['TypeScript', 'C++', 'C#', '.NET', '独自 FW']);
  assert.deepEqual(parseCareerTechnologyInput(' ,、\n\r '), []);
});
test('catalog categories cover representative skills without duplicate candidate names', () => {
  const choices = CAREER_SKILL_CATEGORIES.flatMap(category => category.choices);
  assert.equal(CAREER_SKILL_CATEGORIES.length, 8);
  assert.ok(choices.length >= 90 && choices.length <= 110);
  assert.equal(new Set(choices).size, choices.length);
  assert.ok(CAREER_TECHNOLOGIES.infrastructure.includes('AWS CDK'));
  assert.ok(CAREER_TECHNOLOGIES.tools.includes('GitHub Actions'));
});
test('checkbox merging retains custom names and source arrays without a fixed count cap', () => {
  const current = Object.freeze(['独自言語 v2', 'Python', 'TypeScript', '社内SDK, v2']);
  assert.deepEqual(mergeCareerTechnologySelection('languages', current, ['TypeScript', 'Go']), ['独自言語 v2', 'TypeScript', '社内SDK, v2', 'Go']);
  assert.deepEqual(current, ['独自言語 v2', 'Python', 'TypeScript', '社内SDK, v2']);
  const many = Array.from({ length: 200 }, (_, index) => `スキル${index}`);
  assert.equal(validateCareerTechnologies(many).length, 200);
  assert.throws(() => validateCareerTechnologies(['a'.repeat(121)]));
  assert.throws(() => validateCareerTechnologies([' ']));
  assert.throws(() => mergeCareerTechnologySelection('languages', [], ['候補外']));
});
test('legacy arrays classify known technologies and preserve custom category after a round trip', () => {
  const source = { ...empty(), languages: ['Python', '独自言語'], infrastructure: ['AWS', 'Docker', 'Linux', '独自OS'], tools: ['Git', '独自CI'], skillCategories: { os: ['独自OS'], cicd: ['独自CI'] } };
  const before = structuredClone(source);
  const groups = groupCareerSkills(source);
  assert.deepEqual(groups.find(group => group.id === 'cloud')?.values, ['AWS']);
  assert.deepEqual(groups.find(group => group.id === 'os')?.values, ['Linux', '独自OS']);
  assert.deepEqual(groups.find(group => group.id === 'cicd')?.values, ['Git', '独自CI']);
  const restored = careerSkillsFromGroups(groups);
  assert.deepEqual(restored.skillCategories, { languages: ['独自言語'], os: ['独自OS'], cicd: ['独自CI'] });
  assert.deepEqual(groupCareerSkills(restored), groups);
  assert.deepEqual(source, before);
});
test('separate project groups and per-tag removal never alter the other project', () => {
  const projectA = { ...empty(), languages: ['Python'], infrastructure: ['AWS'] };
  const projectB = { ...empty(), languages: ['Java'], databases: ['MySQL'] };
  const groups = groupCareerSkills(projectA).map(group => group.id === 'languages' ? { ...group, values: [] } : group);
  assert.deepEqual(careerSkillsFromGroups(groups).languages, []);
  assert.deepEqual(projectA.languages, ['Python']);
  assert.deepEqual(projectB.languages, ['Java']);
});
test('unknown future category annotations survive edits while removed skills lose their annotations', () => {
  const original = { ...empty(), tools: ['独自レビュー'], skillCategories: { future: ['独自レビュー'] } };
  const groups = groupCareerSkills(original);
  assert.deepEqual(careerSkillsFromGroups(groups, original).skillCategories, { tools: ['独自レビュー'], future: ['独自レビュー'] });
  const removed = groups.map(group => ({ ...group, values: group.values.filter(skill => skill !== '独自レビュー') }));
  assert.deepEqual(careerSkillsFromGroups(removed, original).skillCategories, {});
  assert.deepEqual(original.skillCategories, { future: ['独自レビュー'] });
});
