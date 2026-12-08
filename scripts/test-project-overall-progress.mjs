/**
 * 项目总进度（计数轨 + 子任务）纯函数契约自测。
 * 运行：node scripts/test-project-overall-progress.mjs
 */
import assert from 'node:assert/strict';

function clampRatio(raw) {
  if (!Number.isFinite(raw)) return 0;
  return Math.min(1, Math.max(0, raw));
}

function resolveProjectOverallProgress({ taskProgress, counterRatios }) {
  const task = {
    total: Math.max(0, Math.floor(Number(taskProgress.total) || 0)),
    done: Math.max(0, Math.floor(Number(taskProgress.done) || 0)),
    ratio: clampRatio(taskProgress.ratio),
  };
  const hasTaskFuel = task.total > 0;
  const counterParts = (counterRatios ?? []).map((r) => clampRatio(r)).filter((r) => Number.isFinite(r));
  const hasCounterFuel = counterParts.length > 0;

  const parts = [];
  if (hasCounterFuel) parts.push(...counterParts);
  if (hasTaskFuel) parts.push(task.ratio);

  if (parts.length === 0) {
    return { ratio: null, task, hasCounterFuel: false, hasTaskFuel: false };
  }

  const sum = parts.reduce((s, r) => s + r, 0);
  return {
    ratio: clampRatio(sum / parts.length),
    task,
    hasCounterFuel,
    hasTaskFuel,
  };
}

function counterRatiosFromEvaluation(evaluation) {
  if (!evaluation?.checks?.length) return [];
  return evaluation.checks.filter((c) => c.target > 0).map((c) => clampRatio(c.ratio));
}

// 无轨
assert.equal(
  resolveProjectOverallProgress({ taskProgress: { total: 0, done: 0, ratio: 0 } }).ratio,
  null,
);

// 仅单计数目标 → 即项目进度
{
  const r = resolveProjectOverallProgress({
    taskProgress: { total: 0, done: 0, ratio: 0 },
    counterRatios: [0.5],
  });
  assert.equal(r.ratio, 0.5);
  assert.equal(r.hasCounterFuel, true);
  assert.equal(r.hasTaskFuel, false);
}

// 多计数、无子任务 → 计数平均
{
  const r = resolveProjectOverallProgress({
    taskProgress: { total: 0, done: 0, ratio: 0 },
    counterRatios: [1, 0],
  });
  assert.equal(r.ratio, 0.5);
}

// 单计数 + 子任务 → 与子任务完成率平均
{
  const r = resolveProjectOverallProgress({
    taskProgress: { total: 4, done: 2, ratio: 0.5 },
    counterRatios: [1],
  });
  assert.equal(r.ratio, 0.75);
}

// 多计数 + 子任务 → 各轨与子任务一并平均
{
  const r = resolveProjectOverallProgress({
    taskProgress: { total: 2, done: 0, ratio: 0 },
    counterRatios: [1, 1],
  });
  assert.equal(r.ratio, clampRatio((1 + 1 + 0) / 3));
}

// 仅子任务
{
  const r = resolveProjectOverallProgress({
    taskProgress: { total: 3, done: 1, ratio: 1 / 3 },
    counterRatios: [],
  });
  assert.equal(r.ratio, clampRatio(1 / 3));
}

assert.deepEqual(
  counterRatiosFromEvaluation({
    checks: [
      { target: 3, ratio: 1 },
      { target: 0, ratio: 0.9 },
      { target: 2, ratio: 0.5 },
    ],
  }),
  [1, 0.5],
);

console.log('project-overall-progress contract ok');
