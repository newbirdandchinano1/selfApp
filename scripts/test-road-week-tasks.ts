/**
 * 道路本周任务聚合：与编辑页周目标 weekKey 挂载对齐。
 * 运行：npx --yes tsx scripts/test-road-week-tasks.ts
 */
import assert from 'node:assert/strict';
import {
  resolveWeekSlotByKey,
  shiftLifeRoadWeekSlot,
} from '../lib/life-road/life-road-weeks';
import {
  formatWeekRangeSlash,
  groupRoadWeekTasksAsTree,
} from '../lib/life-road/road-week-tasks-core';
import {
  isMountedToWeekGoal,
  resolveCurrentMonthWeekSlot,
  selectCurrentMonthWeekTasks,
} from '../lib/life-road/road-week-tasks-mounted';
import type { TaskRow } from '../lib/repositories/tasks/task.types';

function task(partial: Partial<TaskRow> & { id: string; title: string }): TaskRow {
  return {
    project_id: null,
    category_id: null,
    parent_task_id: null,
    description: null,
    note: null,
    status: 'todo',
    priority: 0,
    due_date: null,
    completed_at: null,
    sort_order: 0,
    created_at: '2026-01-01T00:00:00',
    updated_at: '2026-01-01T00:00:00',
    sync_status: 'synced',
    extra_data: null,
    ...partial,
  };
}

assert.equal(formatWeekRangeSlash('2026-11-24', '2026-11-30'), '11/24–11/30');

{
  const r = selectCurrentMonthWeekTasks({
    monthGoalId: null,
    projects: [{ id: 'p1', name: 'A', status: 'active' }],
    tasks: [],
    now: new Date(2026, 10, 25),
  });
  assert.equal(r.emptyReason, 'no_month_goal');
  assert.equal(r.tasks.length, 0);
}

{
  const r = selectCurrentMonthWeekTasks({
    monthGoalId: 'm1',
    projects: [],
    tasks: [
      task({
        id: 't1',
        title: 'x',
        project_id: 'p1',
        extra_data: JSON.stringify({ life_week_key: '2026-11-24' }),
      }),
    ],
    now: new Date(2026, 10, 25),
  });
  assert.equal(r.emptyReason, 'no_projects');
}

// 2026-11-25 周三 → 本月周栏 Nov 23–29（weekKey=2026-11-23）
{
  const weekKey = '2026-11-23';
  const projects = [
    {
      id: 'p1',
      name: 'Proj',
      status: 'doing',
      weekKey: null,
      extraData: null,
    },
    {
      id: 'p2',
      name: '整挂',
      status: 'doing',
      weekKey,
      extraData: JSON.stringify({ life_week_key: weekKey }),
    },
  ];
  const tasks = [
    task({ id: 'solo', title: '独立待办', project_id: null, due_date: '2026-11-25' }),
    task({
      id: 'pinned',
      title: '显式挂周',
      project_id: 'p1',
      extra_data: JSON.stringify({ life_week_key: weekKey }),
    }),
    task({
      id: 'due-only',
      title: '仅有截止日期',
      project_id: 'p1',
      due_date: '2026-11-25',
    }),
    task({
      id: 'under-project',
      title: '随项目整挂',
      project_id: 'p2',
    }),
    task({
      id: 'other-week',
      title: '挂其他周',
      project_id: 'p1',
      extra_data: JSON.stringify({ life_week_key: '2026-12-01' }),
    }),
  ];
  const r = selectCurrentMonthWeekTasks({
    monthGoalId: 'm1',
    projects,
    tasks,
    now: new Date(2026, 10, 25),
  });
  const ids = r.tasks.map((t) => t.taskId).sort();
  assert.deepEqual(ids, ['pinned', 'under-project']);
  assert.ok(!ids.includes('due-only'), '不应再按 due_date 推断');
  assert.ok(!ids.includes('solo'));
  assert.ok(!ids.includes('other-week'));
  assert.equal(r.emptyReason, null);
  assert.equal(r.weekStart, '2026-11-23');
  assert.equal(r.weekEnd, '2026-11-29');
}

// Dec 2026: Dec 1 = Tuesday → 第一周 Dec 1–6（残段到周日）, weekKey=2026-12-01
{
  const slot = resolveCurrentMonthWeekSlot(new Date(2026, 11, 2));
  assert.ok(slot);
  assert.equal(slot!.weekKey, '2026-12-01');
  assert.equal(slot!.startYmd, '2026-12-01');
  assert.equal(slot!.endYmd, '2026-12-06');
}

assert.equal(
  isMountedToWeekGoal(
    { extra_data: JSON.stringify({ life_week_key: '2026-12-01' }) },
    '2026-12-01',
    { weekKey: null },
  ),
  true,
);
assert.equal(
  isMountedToWeekGoal(
    { extra_data: null },
    '2026-12-01',
    { weekKey: '2026-12-01' },
  ),
  true,
);
assert.equal(
  isMountedToWeekGoal({ extra_data: null }, '2026-12-01', { weekKey: null }),
  false,
);

// 月初周栏再往前 → 上月最后一周（2026-11-30 周一残段）；指定 weekSlot 取数
{
  const decFirst = resolveWeekSlotByKey('2026-12-01');
  assert.ok(decFirst);
  const prev = shiftLifeRoadWeekSlot(decFirst!, -1);
  assert.ok(prev);
  assert.equal(prev!.weekKey, '2026-11-30');
  assert.equal(prev!.endYmd, '2026-11-30');
  const next = shiftLifeRoadWeekSlot(decFirst!, 1);
  assert.ok(next);
  assert.equal(next!.weekKey, '2026-12-07');

  const r = selectCurrentMonthWeekTasks({
    monthGoalId: 'm1',
    projects: [{ id: 'p1', name: 'A', status: 'active', weekKey: '2026-11-30' }],
    tasks: [
      task({
        id: 't1',
        title: '上月任务',
        project_id: 'p1',
        extra_data: JSON.stringify({ life_week_key: '2026-11-30' }),
      }),
    ],
    now: new Date(2026, 11, 2),
    weekSlot: prev,
  });
  assert.equal(r.tasks.length, 1);
  assert.equal(r.weekStart, '2026-11-30');
}

// 本周推进应带出上级周目标名 + 上上级月达标文案
{
  const weekKey = '2026-11-23';
  const monthExtra = JSON.stringify({
    acceptance_criteria: [{ id: 'acc1', text: '月达标·交付方案', done: false, priority: 'p1' }],
    week_goals: {
      [weekKey]: [{ id: 'wg1', text: '本周写完初稿', done: false, link_item_id: 'acc1' }],
    },
  });
  const r = selectCurrentMonthWeekTasks({
    monthGoalId: 'm1',
    projects: [
      {
        id: 'p1',
        name: '写作项目',
        status: 'doing',
        weekKey,
        weekGoalId: 'wg1',
        extraData: JSON.stringify({ life_week_key: weekKey, life_week_goal_id: 'wg1' }),
      },
    ],
    tasks: [
      task({
        id: 't-lineage',
        title: '写大纲',
        project_id: 'p1',
      }),
    ],
    now: new Date(2026, 10, 25),
    monthExtraData: monthExtra,
  });
  assert.equal(r.tasks.length, 1);
  assert.equal(r.tasks[0]!.weekGoalId, 'wg1');
  assert.equal(r.tasks[0]!.weekGoalName, '本周写完初稿');
  assert.equal(r.tasks[0]!.acceptanceText, '月达标·交付方案');
  assert.equal(r.tasks[0]!.projectName, '写作项目');

  const tree = groupRoadWeekTasksAsTree(r.tasks);
  assert.equal(tree.length, 1);
  assert.equal(tree[0]!.acceptanceText, '月达标·交付方案');
  assert.equal(tree[0]!.goals.length, 1);
  assert.equal(tree[0]!.goals[0]!.weekGoalName, '本周写完初稿');
  assert.equal(tree[0]!.goals[0]!.projects.length, 1);
  assert.equal(tree[0]!.goals[0]!.projects[0]!.projectName, '写作项目');
  assert.equal(tree[0]!.goals[0]!.projects[0]!.tasks[0]!.taskId, 't-lineage');
}

// 整挂本周但尚无任务：本周推进仍应展示项目壳
{
  const weekKey = '2026-12-07';
  const monthExtra = JSON.stringify({
    acceptance_criteria: [{ id: 'acc1', text: '月达标·上线', done: false, priority: 'p1' }],
    week_goals: {
      [weekKey]: [{ id: 'wg1', text: '推进空壳项目', done: false, link_item_id: 'acc1' }],
    },
  });
  const r = selectCurrentMonthWeekTasks({
    monthGoalId: 'm1',
    projects: [
      {
        id: 'p-empty',
        name: '空壳项目',
        status: 'doing',
        weekKey,
        weekGoalId: 'wg1',
        extraData: JSON.stringify({ life_week_key: weekKey, life_week_goal_id: 'wg1' }),
      },
    ],
    tasks: [],
    now: new Date(2026, 11, 7),
    monthExtraData: monthExtra,
  });
  assert.equal(r.tasks.length, 0);
  assert.equal(r.mountedProjects.length, 1);
  assert.equal(r.mountedProjects[0]!.projectName, '空壳项目');
  assert.equal(r.mountedProjects[0]!.status, 'doing');
  assert.equal(r.mountedProjects[0]!.weekGoalName, '推进空壳项目');
  assert.equal(r.emptyReason, null);

  const tree = groupRoadWeekTasksAsTree(r.tasks, r.mountedProjects);
  assert.equal(tree.length, 1);
  assert.equal(tree[0]!.goals[0]!.projects[0]!.projectName, '空壳项目');
  assert.equal(tree[0]!.goals[0]!.projects[0]!.status, 'doing');
  assert.equal(tree[0]!.goals[0]!.projects[0]!.tasks.length, 0);
}

// 已指派周目标但尚未挂载项目：本周推进仍应展示达标 → 周目标骨架
{
  const weekKey = '2026-12-07';
  const monthExtra = JSON.stringify({
    acceptance_criteria: [{ id: 'acc1', text: '月达标·方案评审', done: false, priority: 'p1' }],
    week_goals: {
      [weekKey]: [{ id: 'wg-bare', text: '本周先定范围', done: false, link_item_id: 'acc1' }],
    },
  });
  const r = selectCurrentMonthWeekTasks({
    monthGoalId: 'm1',
    projects: [],
    tasks: [],
    now: new Date(2026, 11, 7),
    monthExtraData: monthExtra,
  });
  assert.equal(r.tasks.length, 0);
  assert.equal(r.mountedProjects.length, 0);
  assert.equal(r.weekGoalShells.length, 1);
  assert.equal(r.weekGoalShells[0]!.weekGoalName, '本周先定范围');
  assert.equal(r.weekGoalShells[0]!.acceptanceText, '月达标·方案评审');
  assert.equal(r.emptyReason, null);

  const tree = groupRoadWeekTasksAsTree(r.tasks, r.mountedProjects, r.weekGoalShells);
  assert.equal(tree.length, 1);
  assert.equal(tree[0]!.acceptanceText, '月达标·方案评审');
  assert.equal(tree[0]!.goals.length, 1);
  assert.equal(tree[0]!.goals[0]!.weekGoalName, '本周先定范围');
  assert.equal(tree[0]!.goals[0]!.projects.length, 0);
}

console.log('ok: road-week-tasks');
