/**
 * 月目标进度：按「本月绑定的全部项目」各算总进度后算术平均（与任务页项目卡同口径）。
 * Shared 纯计算 + 仓库读（仅走 tasks/progress public）；禁止 React。
 */
import { getDatabase } from '@/lib/database';
import {
  counterRatiosFromEvaluation,
  evaluateProgressCounters,
  resolveProjectOverallProgress,
} from '@/lib/repositories/progress';
import { getProjectTaskTreeMap } from '@/lib/repositories/tasks/task';
import { getProjectTreeTaskProgress } from '@/lib/tasks/project-inbox-progress';

export type MonthProjectProgress = {
  /**
   * 本月绑定项目数（与挂载列表一致；不是「有进度可计」的子集）。
   * UI 用 total>0 判断是否展示进度条。
   */
  total: number;
  /** 兼容旧字段；展示请用 percent */
  done: number;
  /** 0–100；各绑定项目 overall ratio 的算术平均（无进度燃料按 0，已完成按 1） */
  percent: number;
};

export const EMPTY_MONTH_PROJECT_PROGRESS: MonthProjectProgress = {
  done: 0,
  total: 0,
  percent: 0,
};

type ProjectProgressMeta = {
  extra_data: string | null;
  status: string;
};

function isTerminalDoneStatus(status: string): boolean {
  const s = String(status ?? '').trim().toLowerCase();
  return s === 'done' || s === 'completed';
}

async function loadProjectMetaByIds(
  projectIds: string[],
): Promise<Map<string, ProjectProgressMeta>> {
  const out = new Map<string, ProjectProgressMeta>();
  if (projectIds.length === 0) return out;
  const db = await getDatabase();
  if (!db) return out;
  const placeholders = projectIds.map(() => '?').join(',');
  const rows = await db.getAllAsync<{
    id: string;
    extra_data: string | null;
    status: string | null;
  }>(
    `SELECT id, extra_data, status FROM projects
     WHERE id IN (${placeholders}) AND sync_status != 'pending_delete'`,
    projectIds,
  );
  for (const row of rows ?? []) {
    out.set(String(row.id), {
      extra_data: row.extra_data ?? null,
      status: String(row.status ?? ''),
    });
  }
  return out;
}

function averagePercentFromRatios(ratios: number[]): MonthProjectProgress {
  if (ratios.length === 0) return EMPTY_MONTH_PROJECT_PROGRESS;
  const sum = ratios.reduce((acc, r) => acc + r, 0);
  const percent = Math.round((sum / ratios.length) * 100);
  return {
    total: ratios.length,
    done: ratios.length,
    percent: Math.min(100, Math.max(0, percent)),
  };
}

/**
 * 单个月目标：对每个绑定项目算任务页同口径总进度，再算术平均。
 * - 计数 = 绑定项目数（与本月挂载一致）
 * - 无可计入燃料：已完成项目按 100%，否则按 0%
 * 例：A 50% + B 100% + C 无任务 → (0.5+1+0)/3 = 50%
 */
export async function loadMonthProjectProgress(
  projectIds: string[],
): Promise<MonthProjectProgress> {
  const ids = [...new Set(projectIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return EMPTY_MONTH_PROJECT_PROGRESS;

  const [treeMap, metaById] = await Promise.all([
    getProjectTaskTreeMap(ids),
    loadProjectMetaByIds(ids),
  ]);

  const ratios: number[] = [];
  for (const id of ids) {
    const meta = metaById.get(id);
    const taskProgress = getProjectTreeTaskProgress(treeMap[id] ?? []);
    const counterEval = evaluateProgressCounters(meta?.extra_data ?? null);
    const overall = resolveProjectOverallProgress({
      taskProgress,
      counterRatios: counterRatiosFromEvaluation(counterEval),
    });
    if (overall.ratio != null) {
      ratios.push(overall.ratio);
    } else if (isTerminalDoneStatus(meta?.status ?? '')) {
      ratios.push(1);
    } else {
      // 已挂载但尚无任务/计数轨：按 0% 计入，保证「项数」与绑定列表一致
      ratios.push(0);
    }
  }

  return averagePercentFromRatios(ratios);
}

/**
 * 多个月目标：monthNodeId → 进度。
 * projectsByMonthId 的 key 为月节点 id。
 */
export async function loadMonthProjectProgressByMonthId(
  projectsByMonthId: Map<string, { id: string }[]>,
): Promise<Record<string, MonthProjectProgress>> {
  const entries = [...projectsByMonthId.entries()].filter(
    ([, projects]) => projects.length > 0,
  );
  if (entries.length === 0) return {};

  const pairs = await Promise.all(
    entries.map(async ([monthId, projects]) => {
      const progress = await loadMonthProjectProgress(projects.map((p) => p.id));
      return [monthId, progress] as const;
    }),
  );

  const out: Record<string, MonthProjectProgress> = {};
  for (const [monthId, progress] of pairs) {
    out[monthId] = progress;
  }
  return out;
}
