/**
 * 道路本周任务聚合：与编辑页周目标 weekKey 挂载对齐。
 * 运行：npx --yes tsx scripts/test-road-week-tasks.ts
 */
import assert from 'node:assert/strict';
import { formatWeekRangeSlash } from '../lib/life-road/road-week-tasks-core';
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

console.log('ok: road-week-tasks');
