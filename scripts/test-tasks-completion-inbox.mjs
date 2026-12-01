/**
 * 8.B.2：任务完成 / 积分 / 收集箱迁移纯函数门禁。
 * 只 import 无 RN 依赖的纯模块。
 *
 * 运行：npx --yes tsx scripts/test-tasks-completion-inbox.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  INBOX_PROJECT_CATEGORY_ID,
  isProjectInInboxCategory,
  projectBelongsToTab,
} from '../lib/repositories/projects/constants.ts';
import {
  isTaskActiveStatus,
  isTaskShelvedStatus,
  isTaskTerminalStatus,
  normalizeTaskPriority,
} from '../lib/repositories/tasks/task.types.ts';
import { isHabitDayGoalMet } from '../lib/repositories/habits/habit-goal.ts';
import { normalizeRewardPoints } from '../lib/reward-points/format.ts';
import {
  mergeRewardPointsIntoExtraData,
  parseRewardPointsFromExtraData,
} from '../lib/reward-points/extra-data.ts';
import {
  areAllLeafTasksInTreeDone,
  areAllTasksInProjectTreeDone,
  collectIncompleteTasksFromProjectTree,
  getProjectInboxAutoArchiveDueYmd,
  getProjectTreeTaskProgress,
  isProjectInboxProgressComplete,
  isProjectListProgressComplete,
  pickFirstNonInboxProjectCategoryId,
  shouldReactivateInboxCompletedProject,
} from '../lib/tasks/project-inbox-progress.ts';
import { getDeadlineEffectivePriority } from '../lib/tasks/due-soon-priority-bump.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`✓ ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`✗ ${name}`);
    console.error(e);
  }
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function node(partial) {
  return {
    id: partial.id ?? 't1',
    status: partial.status ?? 'todo',
    children: partial.children ?? [],
  };
}

function project(partial) {
  return {
    id: partial.id ?? 'p1',
    category_id: partial.category_id ?? null,
    name: partial.name ?? 'proj',
    status: partial.status ?? 'todo',
    priority: 0,
    note: null,
    due_date: partial.due_date ?? null,
    inbox_entered_at: null,
    created_at: '',
    updated_at: '',
    sync_status: 'synced',
    extra_data: partial.extra_data ?? null,
  };
}

console.log('=== tasks completion / points / inbox ===\n');

check('任务状态口径', () => {
  assert.equal(isTaskTerminalStatus('done'), true);
  assert.equal(isTaskTerminalStatus('cancelled'), true);
  assert.equal(isTaskTerminalStatus('todo'), false);
  assert.equal(isTaskShelvedStatus('shelved'), true);
  assert.equal(isTaskActiveStatus('doing'), true);
  assert.equal(isTaskActiveStatus('done'), false);
  assert.equal(normalizeTaskPriority('3'), 3);
  assert.equal(normalizeTaskPriority(-1), 0);
  assert.equal(normalizeTaskPriority(99), 4);
});

check('收集箱分类判定 / Tab 归属', () => {
  assert.equal(isProjectInInboxCategory(null), true);
  assert.equal(isProjectInInboxCategory(INBOX_PROJECT_CATEGORY_ID), true);
  assert.equal(isProjectInInboxCategory('cat_work'), false);
  assert.equal(projectBelongsToTab({ category_id: null }, 'all'), false);
  assert.equal(projectBelongsToTab({ category_id: 'cat_work' }, 'all'), true);
  assert.equal(
    projectBelongsToTab({ category_id: INBOX_PROJECT_CATEGORY_ID }, INBOX_PROJECT_CATEGORY_ID),
    true,
  );
  assert.equal(
    pickFirstNonInboxProjectCategoryId([{ id: INBOX_PROJECT_CATEGORY_ID }, { id: 'c2' }]),
    'c2',
  );
  assert.equal(pickFirstNonInboxProjectCategoryId([{ id: INBOX_PROJECT_CATEGORY_ID }]), null);
});

check('任务树完成度 / 进度', () => {
  const open = [node({ id: 'a', status: 'todo' })];
  const done = [node({ id: 'a', status: 'done' }), node({ id: 'b', status: 'cancelled' })];
  const nested = [
    node({
      id: 'p',
      status: 'done',
      children: [node({ id: 'c', status: 'todo' })],
    }),
  ];
  assert.equal(areAllTasksInProjectTreeDone([]), true);
  assert.equal(areAllTasksInProjectTreeDone(open), false);
  assert.equal(areAllTasksInProjectTreeDone(done), true);
  assert.equal(areAllTasksInProjectTreeDone(nested), false);
  assert.equal(isProjectListProgressComplete([]), false);
  assert.equal(isProjectListProgressComplete(done), true);
  assert.equal(areAllLeafTasksInTreeDone(nested), false);
  assert.equal(areAllLeafTasksInTreeDone([node({ id: 'p', status: 'todo', children: done })]), true);
  const prog = getProjectTreeTaskProgress(nested);
  assert.equal(prog.total, 2);
  assert.equal(prog.done, 1);
  assert.equal(collectIncompleteTasksFromProjectTree(nested).map((t) => t.id).join(','), 'c');
});

check('inbox 自动归档 due + 完成度门槛', () => {
  const withDue = project({ due_date: '2026-03-01' });
  assert.equal(getProjectInboxAutoArchiveDueYmd(withDue), '2026-03-01');
  const withRange = project({
    extra_data: JSON.stringify({
      schedule: { mode: 'time', range: { start: '2026-01-01', end: '2026-01-31' } },
    }),
  });
  assert.equal(getProjectInboxAutoArchiveDueYmd(withRange), '2026-01-31');
  assert.equal(getProjectInboxAutoArchiveDueYmd(project({})), null);

  const doneTree = [node({ id: 'a', status: 'done' })];
  const openTree = [node({ id: 'a', status: 'todo' })];
  assert.equal(isProjectInboxProgressComplete(withDue, []), false);
  assert.equal(isProjectInboxProgressComplete(withDue, doneTree), true);
  assert.equal(isProjectInboxProgressComplete(withDue, openTree), false);
  assert.equal(isProjectInboxProgressComplete(project({}), doneTree), true);
});

check('收集箱已完成项目遇未完结任务 → 应恢复', () => {
  const inboxDone = project({
    status: 'done',
    category_id: INBOX_PROJECT_CATEGORY_ID,
  });
  const openTree = [node({ id: 'a', status: 'todo' })];
  const doneTree = [node({ id: 'a', status: 'done' })];
  assert.equal(shouldReactivateInboxCompletedProject(inboxDone, openTree), true);
  assert.equal(shouldReactivateInboxCompletedProject(inboxDone, doneTree), false);
  assert.equal(shouldReactivateInboxCompletedProject(inboxDone, []), false);
  assert.equal(
    shouldReactivateInboxCompletedProject(
      project({ status: 'todo', category_id: INBOX_PROJECT_CATEGORY_ID }),
      openTree,
    ),
    false,
  );
  assert.equal(
    shouldReactivateInboxCompletedProject(project({ status: 'done', category_id: 'cat_work' }), openTree),
    false,
  );
});

check('完成积分 extra_data 解析 / 合并', () => {
  assert.equal(parseRewardPointsFromExtraData(null), 0);
  assert.equal(parseRewardPointsFromExtraData('{"reward_points":12.5}'), 12.5);
  assert.equal(parseRewardPointsFromExtraData('{"reward_points":-3}'), -3);
  assert.equal(parseRewardPointsFromExtraData('{bad'), 0);
  assert.equal(normalizeRewardPoints('8'), 8);
  const merged = mergeRewardPointsIntoExtraData('{"title":"t","completion_reward":1}', 5);
  const obj = JSON.parse(merged);
  assert.equal(obj.reward_points, 5);
  assert.equal(obj.title, 't');
  assert.equal(obj.completion_reward, undefined);
});

check('习惯日目标达成（完成发奖边界）', () => {
  assert.equal(isHabitDayGoalMet({ kind: 'build', todayCount: 0, dailyGoal: null }), false);
  assert.equal(isHabitDayGoalMet({ kind: 'build', todayCount: 1, dailyGoal: null }), true);
  assert.equal(isHabitDayGoalMet({ kind: 'build', todayCount: 1, dailyGoal: 2 }), false);
  assert.equal(isHabitDayGoalMet({ kind: 'build', todayCount: 2, dailyGoal: 2 }), true);
  assert.equal(isHabitDayGoalMet({ kind: 'break', todayCount: 0, hasDayRecord: true }), true);
  assert.equal(isHabitDayGoalMet({ kind: 'break', todayCount: 0, hasDayRecord: false }), false);
});

check('临期有效优先级（完成列表展示口径）', () => {
  assert.equal(
    getDeadlineEffectivePriority(1, { todayYmd: '2026-03-01', dueYmd: '2026-03-02', overdue: false }),
    3,
  );
  assert.equal(
    getDeadlineEffectivePriority(2, { todayYmd: '2026-03-01', dueYmd: '2026-03-20', overdue: false }),
    2,
  );
});

check('源码：完成积分 / inbox 恢复仍挂在写路径', () => {
  const grant = read('lib/repositories/habits/habit-points-grant.ts');
  assert.match(grant, /applyTaskCompletionPointsReward/);
  assert.match(grant, /applyProjectCompletionPointsReward/);
  assert.match(grant, /applyCompletionPointsReward/);

  const svc = read('lib/services/points-grant.ts');
  assert.match(svc, /grantTaskCompletionPointsSafe/);
  assert.match(svc, /grantProjectCompletionPointsSafe/);
  assert.match(svc, /applyTaskCompletionPointsReward/);
  assert.ok(
    !/from ['"]@\/hooks\//.test(svc) &&
      !/from ['"]@\/components\//.test(svc) &&
      !/from ['"]@\/screens\//.test(svc),
    'points-grant 不得反向依赖 UI',
  );

  const mutations = read('hooks/tasks/tasks-project-mutations.ts');
  assert.match(mutations, /shouldReactivateInboxCompletedProject/);
  assert.match(mutations, /reactivateInboxCompletedProjectsWithOpenTasks/);
  assert.match(mutations, /grantProjectCompletionPointsSafe/);
  assert.match(mutations, /from ['"]@\/lib\/tasks\/project-inbox-progress['"]/);

  const load = read('hooks/tasks/use-tasks-screen-load.ts');
  assert.match(load, /reactivateInboxCompletedProjectsWithOpenTasks/);

  const helpers = read('hooks/tasks/tasks-screen-helpers.ts');
  assert.match(helpers, /from ['"]@\/lib\/tasks\/project-inbox-progress['"]/);
});

console.log(`\n=== 结果：${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
