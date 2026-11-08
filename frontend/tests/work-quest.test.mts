import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkQuest, MAX_QUEST_TASK_LENGTH, workQuestProgress } from '../src/lib/work-quest.ts';

test('空欄を除いて入力順に未完了のクエストを作り、入力は変更しない', () => {
  const source = Object.freeze([' 作業する ', ' ', '送信する']);
  assert.deepEqual(createWorkQuest(source), [
    { title: '作業する', completed: false },
    { title: '送信する', completed: false },
  ]);
  assert.deepEqual(source, [' 作業する ', ' ', '送信する']);
});

test('作業は1〜3件、各作業は80文字まで入力できる', () => {
  const longestTitle = '作'.repeat(MAX_QUEST_TASK_LENGTH);
  assert.equal(createWorkQuest([longestTitle])[0].title, longestTitle);
  assert.equal(createWorkQuest(['一', '二', '三']).length, 3);
  assert.throws(() => createWorkQuest([' ', '']), /1つ以上/);
  assert.throws(() => createWorkQuest(['一', '二', '三', '四']), RangeError);
  assert.throws(() => createWorkQuest([longestTitle + '業']), RangeError);
});

test('作業が1件以上あり、全件完了した場合にだけクリアになる', () => {
  const incomplete = Object.freeze({ title: '作業1', completed: false });
  const complete = Object.freeze({ title: '作業2', completed: true });
  assert.deepEqual(workQuestProgress([]), { completed: 0, total: 0, cleared: false });
  assert.deepEqual(workQuestProgress(Object.freeze([incomplete, complete])), { completed: 1, total: 2, cleared: false });
  assert.deepEqual(workQuestProgress([complete]), { completed: 1, total: 1, cleared: true });
});
