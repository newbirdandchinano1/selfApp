/**
 * 项目总进度：计数目标与子任务完成率挂钩。
 *
 * - 仅有计数轨、无子任务 → 计数轨进度即项目进度（单轨=该轨，多轨平均）
 * - 有子任务 → 各计数轨 ratio + 子任务完成率 一并平均
 * - 仅有子任务 → 子任务完成率
 */
export type ProjectTaskProgressSlice = {
  total: number;
  done: number;
  ratio: number;
};

export type ProjectCounterProgressSlice = {
  /** target>0 的各计数轨 ratio（0–1） */
  ratios: readonly number[];
};

export type ProjectOverallProgress = {
  /** 进度环/条用；无可计入轨时为 null */
  ratio: number | null;
  task: ProjectTaskProgressSlice;
  hasCounterFuel: boolean;
  hasTaskFuel: boolean;
};

function clampRatio(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.min(1, Math.max(0, raw));
}

export function resolveProjectOverallProgress(params: {
  taskProgress: ProjectTaskProgressSlice;
  /** 已过滤的计数轨 ratio；也可传 evaluateProgressCounters 的 checks */
  counterRatios?: readonly number[] | null;
}): ProjectOverallProgress {
  const task: ProjectTaskProgressSlice = {
    total: Math.max(0, Math.floor(Number(params.taskProgress.total) || 0)),
    done: Math.max(0, Math.floor(Number(params.taskProgress.done) || 0)),
    ratio: clampRatio(params.taskProgress.ratio),
  };
  const hasTaskFuel = task.total > 0;
  const counterParts = (params.counterRatios ?? [])
    .map((r) => clampRatio(r))
    .filter((r) => Number.isFinite(r));
  const hasCounterFuel = counterParts.length > 0;

  const parts: number[] = [];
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

/** 从 evaluateProgressCounters 结果取可计入 ratio 列表 */
export function counterRatiosFromEvaluation(evaluation: {
  checks: readonly { target: number; ratio: number }[];
} | null | undefined): number[] {
  if (!evaluation?.checks?.length) return [];
  return evaluation.checks.filter((c) => c.target > 0).map((c) => clampRatio(c.ratio));
}
