/**
 * 复盘日事实 · 类型 / 合并 / 排版（纯 helper）。
 * 加载权威：`fetchReviewPeriodFacts` / `fetchReviewDayFacts`（review-page-api）。
 * 禁止在此复活 getTasks()/全表扫拼卡。
 */
import { getResolvedGlobalIntakeTargets } from '@/lib/home/global-intake-targets';
import {
  BUILTIN_REVIEW_COLUMN_IDS,
} from '@/lib/repositories/insights/review-template-defaults';
import type { ReviewTemplateScope } from '@/lib/repositories/insights/review-template.types';
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';
import {
  emptyReviewLifeRoadFacts,
  type ReviewLifeRoadFacts,
} from '@/lib/review/review-life-road-facts';

export type {
  ReviewLifeRoadAcceptanceItem,
  ReviewLifeRoadFacts,
  ReviewLifeRoadProgressGrain,
  ReviewLifeRoadProgressPoint,
} from '@/lib/review/review-life-road-facts';
export { emptyReviewLifeRoadFacts, reviewLifeRoadHasStructure } from '@/lib/review/review-life-road-facts';

/** 复盘一键写入 / 周月汇总排版规范（文本框纯文本，日·周·月共用）
 *
 * 统一约定：
 * - 区块标题用【】，块与块之间空一行
 * - 列表项以「· 」开头；完成/未完成分小节，标题带数量
 * - 健康：一键写入仅摄入汇总（+ 体重），不含逐条记录与 AI 点评；日详情 UI 另展示流水
 * - 任务：青蛙任务 / 待办 / 小习惯 分开，并列出未完成
 * - 财务：周期汇总 + 流水
 */

export type ReviewFactsScope = ReviewTemplateScope;

export type ReviewDayFactItem = {
  kind: 'frog' | 'todo' | 'habit';
  id: string;
  title: string;
  done: boolean;
  /** 习惯当日打卡次数（>1 时展示 ×N） */
  count?: number;
  /** 周/月：周期内应出现天数 */
  scheduledDays?: number;
  /** 周/月：周期内已打卡/已完成天数 */
  doneDays?: number;
};

/** @deprecated 兼容旧预览；优先用 frogs / todos / habits */
export type ReviewDayHealthRecord = {
  id: string;
  title: string;
  calories: number;
  /** 单条水分（ml）；饮水行用于右侧展示 */
  hydration?: number;
  comment: string;
};

export type ReviewDayFinanceTxn = {
  id: string;
  name: string;
  typeLabel: string;
  amount: number;
  category: string;
  note: string;
  /** 所属逻辑日（周/月合并后用于「最大支出（周几）」） */
  ymd?: string;
};

/** 周/月营养完成度折线：按日封顶百分比（0–100）+ 当日绝对量（点选详情） */
export type ReviewHealthDayPoint = {
  ymd: string;
  hydrationPct: number;
  proteinPct: number;
  carbohydratePct: number;
  caloriesPct: number;
  weightKg: number | null;
  hasIntake: boolean;
  /** 当日摄入绝对量；旧载荷可能缺省 */
  hydration?: number;
  protein?: number;
  carbohydrate?: number;
  calories?: number;
  targetHydration?: number;
  targetProtein?: number;
  targetCarbohydrate?: number;
  targetCalories?: number;
};

/** 周/月任务执行密度柱：按日完成 / 安排 */
export type ReviewTasksDayPoint = {
  ymd: string;
  done: number;
  total: number;
  /** 完成率 0–100；当日无安排为 0 */
  pct: number;
  /** 点选某日：三类任务明细（旧载荷可缺省） */
  frogs?: ReviewDayFactItem[];
  todos?: ReviewDayFactItem[];
  habits?: ReviewDayFactItem[];
};

/** 周/月财务净额柱：按日收入 / 支出 / 净额 */
export type ReviewFinanceDayPoint = {
  ymd: string;
  income: number;
  expense: number;
  net: number;
  /** 当日有收入/支出/转账任一条 */
  hasFlow: boolean;
};

export type ReviewDayFacts = {
  /** 当日青蛙指派任务 */
  frogs: ReviewDayFactItem[];
  /** 当日独立待办 */
  todos: ReviewDayFactItem[];
  /** 当日应打卡的小习惯（含未打卡） */
  habits: ReviewDayFactItem[];
  /**
   * 兼容旧 UI：青蛙 + 待办（标题可含状态前缀）
   * @deprecated 请用 frogs / todos
   */
  tasks: ReviewDayFactItem[];
  /** 周/月：按日任务完成率序列（柱状图） */
  tasksDailySeries?: ReviewTasksDayPoint[];
  /** 周/月：按日财务收入/支出/净额序列（分组柱 + 净额折线） */
  financeDailySeries?: ReviewFinanceDayPoint[];
  health: {
    hydration: number;
    protein: number;
    carbohydrate: number;
    calories: number;
    targetHydration: number;
    targetProtein: number;
    targetCarbohydrate: number;
    targetCalories: number;
    weightKg: number | null;
    /** 当日逐条摄入（日详情流水）；一键写入文本仍只用汇总，不含逐条 */
    records: ReviewDayHealthRecord[];
    /** 周/月合并：有摄入或体重的天数 */
    daysWithData?: number;
    /** 周/月合并：区间总天数（用于「有记 a/b 天」） */
    periodDays?: number;
    /** 周/月合并：首条 / 末条体重 */
    weightFirstKg?: number | null;
    weightLastKg?: number | null;
    /** 周/月：按日完成度序列（折线图） */
    dailySeries?: ReviewHealthDayPoint[];
  };
  finance: {
    income: number;
    expense: number;
    net: number;
    txns: ReviewDayFinanceTxn[];
    /** 周/月合并：有流水的天数（含仅转账） */
    daysWithData?: number;
    /** 周/月合并：区间总天数 */
    periodDays?: number;
  };
  /** 我的道路：本月目标 / 本周推进 / 本月项目（非按日累加） */
  lifeRoad?: ReviewLifeRoadFacts;
};

const PREVIEW_MAX = 8;

function emptyHealth(): ReviewDayFacts['health'] {
  const t = getResolvedGlobalIntakeTargets();
  return {
    hydration: 0,
    protein: 0,
    carbohydrate: 0,
    calories: 0,
    targetHydration: t.hydrationMl,
    targetProtein: t.proteinG,
    targetCarbohydrate: t.carbohydrateG,
    targetCalories: t.caloriesKcal,
    weightKg: null,
    records: [],
  };
}

/** 健康卡/详情空态；目标回落全局默认 */
export function emptyReviewDayHealth(): ReviewDayFacts['health'] {
  return emptyHealth();
}

function emptyFacts(): ReviewDayFacts {
  return {
    frogs: [],
    todos: [],
    habits: [],
    tasks: [],
    lifeRoad: emptyReviewLifeRoadFacts(),
    health: emptyHealth(),
    finance: { income: 0, expense: 0, net: 0, txns: [] },
  };
}

/** 空事实 DTO（维度卡 / coerce 默认） */
export function emptyReviewDayFacts(): ReviewDayFacts {
  return emptyFacts();
}

function asFactItems(raw: unknown): ReviewDayFactItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ReviewDayFactItem[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const o = row as Record<string, unknown>;
    const kind = o.kind;
    if (kind !== 'frog' && kind !== 'todo' && kind !== 'habit') continue;
    const id = String(o.id ?? '').trim();
    if (!id) continue;
    out.push({
      kind,
      id,
      title: String(o.title ?? ''),
      done: Boolean(o.done),
      count: typeof o.count === 'number' ? o.count : undefined,
      scheduledDays: typeof o.scheduledDays === 'number' ? o.scheduledDays : undefined,
      doneDays: typeof o.doneDays === 'number' ? o.doneDays : undefined,
    });
  }
  return out;
}

function asFinanceTxns(raw: unknown): ReviewDayFinanceTxn[] {
  if (!Array.isArray(raw)) return [];
  const out: ReviewDayFinanceTxn[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const o = row as Record<string, unknown>;
    const id = String(o.id ?? '').trim();
    if (!id) continue;
    out.push({
      id,
      name: String(o.name ?? ''),
      typeLabel: String(o.typeLabel ?? ''),
      amount: Number(o.amount ?? 0) || 0,
      category: String(o.category ?? ''),
      note: String(o.note ?? ''),
      ymd: typeof o.ymd === 'string' ? o.ymd : undefined,
    });
  }
  return out;
}

function asHealthRecords(raw: unknown): ReviewDayHealthRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: ReviewDayHealthRecord[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const o = row as Record<string, unknown>;
    const id = String(o.id ?? '').trim();
    if (!id) continue;
    const hydration = Number(o.hydration ?? 0) || 0;
    out.push({
      id,
      title: String(o.title ?? '').trim() || '摄入',
      calories: Number(o.calories ?? 0) || 0,
      ...(hydration > 0 ? { hydration } : {}),
      comment: String(o.comment ?? '').trim(),
    });
  }
  return out;
}

/**
 * 把 period-facts / day-facts 出站 JSON 收成 App `ReviewDayFacts`。
 * 缺字段回落 empty；不在此拼本地仓库。
 */
export function coerceReviewDayFacts(raw: unknown): ReviewDayFacts {
  const out = emptyFacts();
  if (!raw || typeof raw !== 'object') return out;
  const o = raw as Record<string, unknown>;

  out.frogs = asFactItems(o.frogs);
  out.todos = asFactItems(o.todos);
  out.habits = asFactItems(o.habits);
  const tasks = asFactItems(o.tasks);
  out.tasks =
    tasks.length > 0
      ? tasks
      : [
          ...out.frogs.map(f => ({
            ...f,
            title: f.done ? f.title : `[未完成] ${f.title}`,
          })),
          ...out.todos.map(t => ({
            ...t,
            title: t.done ? t.title : `[未完成] ${t.title}`,
          })),
        ];

  if (Array.isArray(o.tasksDailySeries)) {
    out.tasksDailySeries = o.tasksDailySeries
      .filter((row): row is Record<string, unknown> => !!row && typeof row === 'object')
      .map(row => {
        const ymd = String(row.ymd ?? '').trim();
        const done = Number(row.done ?? 0) || 0;
        const total = Number(row.total ?? 0) || 0;
        const pctRaw = Number(row.pct);
        const hasFrogKey = Array.isArray(row.frogs);
        const hasTodoKey = Array.isArray(row.todos);
        const hasHabitKey = Array.isArray(row.habits);
        const frogs = hasFrogKey ? asFactItems(row.frogs) : undefined;
        const todos = hasTodoKey ? asFactItems(row.todos) : undefined;
        const habits = hasHabitKey ? asFactItems(row.habits) : undefined;
        const point: ReviewTasksDayPoint = {
          ymd,
          done,
          total,
          pct:
            Number.isFinite(pctRaw) && pctRaw >= 0
              ? Math.min(100, Math.round(pctRaw))
              : total > 0
                ? Math.min(100, Math.round((done / total) * 100))
                : 0,
        };
        if (frogs) point.frogs = frogs;
        if (todos) point.todos = todos;
        if (habits) point.habits = habits;
        return point;
      })
      .filter(p => /^\d{4}-\d{2}-\d{2}$/.test(p.ymd));
  }
  if (Array.isArray(o.financeDailySeries)) {
    out.financeDailySeries = o.financeDailySeries as ReviewFinanceDayPoint[];
  }

  const h = o.health;
  if (h && typeof h === 'object') {
    const hh = h as Record<string, unknown>;
    out.health = {
      ...out.health,
      hydration: Number(hh.hydration ?? 0) || 0,
      protein: Number(hh.protein ?? 0) || 0,
      carbohydrate: Number(hh.carbohydrate ?? 0) || 0,
      calories: Number(hh.calories ?? 0) || 0,
      targetHydration:
        Number(hh.targetHydration ?? out.health.targetHydration) || out.health.targetHydration,
      targetProtein:
        Number(hh.targetProtein ?? out.health.targetProtein) || out.health.targetProtein,
      targetCarbohydrate:
        Number(hh.targetCarbohydrate ?? out.health.targetCarbohydrate) ||
        out.health.targetCarbohydrate,
      targetCalories:
        Number(hh.targetCalories ?? out.health.targetCalories) || out.health.targetCalories,
      weightKg:
        typeof hh.weightKg === 'number' && Number.isFinite(hh.weightKg) && hh.weightKg > 0
          ? hh.weightKg
          : null,
      records: asHealthRecords(hh.records),
      daysWithData: typeof hh.daysWithData === 'number' ? hh.daysWithData : undefined,
      periodDays: typeof hh.periodDays === 'number' ? hh.periodDays : undefined,
      weightFirstKg:
        typeof hh.weightFirstKg === 'number' ? hh.weightFirstKg : (hh.weightFirstKg as null),
      weightLastKg:
        typeof hh.weightLastKg === 'number' ? hh.weightLastKg : (hh.weightLastKg as null),
      dailySeries: Array.isArray(hh.dailySeries)
        ? (hh.dailySeries as ReviewHealthDayPoint[])
        : undefined,
    };
  }

  const f = o.finance;
  if (f && typeof f === 'object') {
    const ff = f as Record<string, unknown>;
    const income = Number(ff.income ?? 0) || 0;
    const expense = Number(ff.expense ?? 0) || 0;
    out.finance = {
      income,
      expense,
      net: Number(ff.net ?? income - expense) || income - expense,
      txns: asFinanceTxns(ff.txns),
      daysWithData: typeof ff.daysWithData === 'number' ? ff.daysWithData : undefined,
      periodDays: typeof ff.periodDays === 'number' ? ff.periodDays : undefined,
    };
  }

  if (o.lifeRoad && typeof o.lifeRoad === 'object') {
    out.lifeRoad = { ...emptyReviewLifeRoadFacts(), ...(o.lifeRoad as ReviewLifeRoadFacts) };
  }

  return out;
}

function formatMoney(n: number): string {
  const abs = Math.abs(n);
  const rounded = Math.round(abs * 100) / 100;
  const body = Number.isInteger(rounded) ? String(Math.round(rounded)) : rounded.toFixed(2);
  return `¥${body}`;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function itemDisplayTitle(item: ReviewDayFactItem, scope: ReviewFactsScope): string {
  if (item.kind === 'habit' && scope !== 'daily' && item.scheduledDays != null && item.doneDays != null) {
    return `${item.title}（${item.doneDays}/${item.scheduledDays}天）`;
  }
  const count = item.count != null && item.count > 1 ? ` ×${item.count}` : '';
  return `${item.title}${count}`;
}

function formatDoneSection(
  title: string,
  items: ReviewDayFactItem[],
  labelDone: string,
  labelTodo: string,
  scope: ReviewFactsScope = 'daily',
): string[] {
  const done = items.filter(i => i.done);
  const pending = items.filter(i => !i.done);
  const lines: string[] = [`【${title}】`];
  lines.push(`${labelDone}（${done.length}）`);
  if (done.length === 0) {
    lines.push('· （无）');
  } else {
    for (const i of done) lines.push(`· ${itemDisplayTitle(i, scope)}`);
  }
  lines.push(`${labelTodo}（${pending.length}）`);
  if (pending.length === 0) {
    lines.push('· （无）');
  } else {
    for (const i of pending) lines.push(`· ${itemDisplayTitle(i, scope)}`);
  }
  return lines;
}

function scopeIntakeTitle(scope: ReviewFactsScope): string {
  if (scope === 'weekly') return '本周摄入汇总';
  if (scope === 'monthly') return '本月摄入汇总';
  return '摄入汇总';
}

function scopeFinanceTitle(scope: ReviewFactsScope): string {
  if (scope === 'weekly') return '本周汇总';
  if (scope === 'monthly') return '本月汇总';
  return '当日汇总';
}

function scopeEmptyIntake(scope: ReviewFactsScope): string {
  if (scope === 'weekly') return '本周暂无摄入数据';
  if (scope === 'monthly') return '本月暂无摄入数据';
  return '今日暂无摄入数据';
}

function dayHasHealthData(part: ReviewDayFacts): boolean {
  const h = part.health;
  return (
    h.weightKg != null ||
    h.hydration > 0 ||
    h.protein > 0 ||
    h.carbohydrate > 0 ||
    h.calories > 0 ||
    h.records.length > 0
  );
}

function metricPctCapped(value: number, target: number): number {
  if (!(target > 0)) return 0;
  return Math.min(100, Math.round((value / target) * 100));
}

function healthDayPointFromPart(part: ReviewDayFacts, ymd: string): ReviewHealthDayPoint {
  const h = part.health;
  const hasIntake =
    h.hydration > 0 || h.protein > 0 || h.carbohydrate > 0 || h.calories > 0 || h.records.length > 0;
  return {
    ymd,
    hydrationPct: metricPctCapped(h.hydration, h.targetHydration),
    proteinPct: metricPctCapped(h.protein, h.targetProtein),
    carbohydratePct: metricPctCapped(h.carbohydrate, h.targetCarbohydrate),
    caloriesPct: metricPctCapped(h.calories, h.targetCalories),
    weightKg: h.weightKg,
    hasIntake,
    hydration: h.hydration,
    protein: h.protein,
    carbohydrate: h.carbohydrate,
    calories: h.calories,
    targetHydration: h.targetHydration,
    targetProtein: h.targetProtein,
    targetCarbohydrate: h.targetCarbohydrate,
    targetCalories: h.targetCalories,
  };
}

function tasksDayPointFromPart(part: ReviewDayFacts, ymd: string): ReviewTasksDayPoint {
  const frogs = part.frogs.map(i => ({ ...i }));
  const todos = part.todos.map(i => ({ ...i }));
  const habits = part.habits.map(i => ({ ...i }));
  const done =
    frogs.filter(i => i.done).length +
    todos.filter(i => i.done).length +
    habits.filter(i => i.done).length;
  const total = frogs.length + todos.length + habits.length;
  return {
    ymd,
    done,
    total,
    pct: total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0,
    frogs,
    todos,
    habits,
  };
}

function dayHasFinanceFlow(part: ReviewDayFacts): boolean {
  const f = part.finance;
  return f.txns.length > 0 || f.income > 0 || f.expense > 0;
}

function financeDayPointFromPart(part: ReviewDayFacts, ymd: string): ReviewFinanceDayPoint {
  const f = part.finance;
  return {
    ymd,
    income: f.income,
    expense: f.expense,
    net: f.net,
    hasFlow: dayHasFinanceFlow(part),
  };
}

/** 合并多日事实（周/月结构化排版用） */
export function mergeReviewDayFacts(
  parts: ReviewDayFacts[],
  opts?: { ymds?: string[] },
): ReviewDayFacts {
  const out = emptyFacts();
  const frogMap = new Map<string, ReviewDayFactItem>();
  const todoMap = new Map<string, ReviewDayFactItem>();
  const habitMap = new Map<string, ReviewDayFactItem>();
  const txnSeen = new Set<string>();
  let daysWithData = 0;
  let financeDaysWithData = 0;
  let weightFirst: number | null = null;
  let weightLast: number | null = null;
  const dailySeries: ReviewHealthDayPoint[] = [];
  const tasksDailySeries: ReviewTasksDayPoint[] = [];
  const financeDailySeries: ReviewFinanceDayPoint[] = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    const ymd = opts?.ymds?.[i] ?? '';
    out.health.hydration += part.health.hydration;
    out.health.protein += part.health.protein;
    out.health.carbohydrate += part.health.carbohydrate;
    out.health.calories += part.health.calories;
    if (part.health.targetHydration > 0) out.health.targetHydration = part.health.targetHydration;
    if (part.health.targetProtein > 0) out.health.targetProtein = part.health.targetProtein;
    if (part.health.targetCarbohydrate > 0) out.health.targetCarbohydrate = part.health.targetCarbohydrate;
    if (part.health.targetCalories > 0) out.health.targetCalories = part.health.targetCalories;
    if (part.health.weightKg != null) {
      out.health.weightKg = part.health.weightKg;
      if (weightFirst == null) weightFirst = part.health.weightKg;
      weightLast = part.health.weightKg;
    }
    if (dayHasHealthData(part)) daysWithData += 1;
    if (dayHasFinanceFlow(part)) financeDaysWithData += 1;
    if (ymd) {
      dailySeries.push(healthDayPointFromPart(part, ymd));
      tasksDailySeries.push(tasksDayPointFromPart(part, ymd));
      financeDailySeries.push(financeDayPointFromPart(part, ymd));
    }
    // records 不并入输出；仅保留聚合热量

    for (const f of part.frogs) {
      const prev = frogMap.get(f.id);
      if (!prev) {
        frogMap.set(f.id, {
          ...f,
          scheduledDays: 1,
          doneDays: f.done ? 1 : 0,
        });
      } else {
        prev.scheduledDays = (prev.scheduledDays ?? 1) + 1;
        prev.doneDays = (prev.doneDays ?? 0) + (f.done ? 1 : 0);
        prev.done = prev.done || f.done;
      }
    }
    for (const t of part.todos) {
      const prev = todoMap.get(t.id);
      if (!prev) {
        todoMap.set(t.id, {
          ...t,
          scheduledDays: 1,
          doneDays: t.done ? 1 : 0,
        });
      } else {
        prev.scheduledDays = (prev.scheduledDays ?? 1) + 1;
        prev.doneDays = (prev.doneDays ?? 0) + (t.done ? 1 : 0);
        prev.done = prev.done || t.done;
      }
    }
    for (const h of part.habits) {
      const prev = habitMap.get(h.id);
      if (!prev) {
        habitMap.set(h.id, {
          ...h,
          scheduledDays: 1,
          doneDays: h.done ? 1 : 0,
          count: h.count ?? (h.done ? 1 : 0),
        });
      } else {
        prev.scheduledDays = (prev.scheduledDays ?? 1) + 1;
        prev.doneDays = (prev.doneDays ?? 0) + (h.done ? 1 : 0);
        prev.count = (prev.count ?? 0) + (h.count ?? 0);
        prev.done = (prev.doneDays ?? 0) > 0;
      }
    }

    out.finance.income += part.finance.income;
    out.finance.expense += part.finance.expense;
    for (const txn of part.finance.txns) {
      if (txnSeen.has(txn.id)) continue;
      txnSeen.add(txn.id);
      out.finance.txns.push(ymd && !txn.ymd ? { ...txn, ymd } : txn);
    }
  }

  out.finance.net = out.finance.income - out.finance.expense;
  out.finance.daysWithData = financeDaysWithData;
  out.finance.periodDays = parts.length;
  out.frogs = [...frogMap.values()];
  out.todos = [...todoMap.values()];
  out.habits = [...habitMap.values()];
  out.tasks = [...out.frogs, ...out.todos];
  out.health.daysWithData = daysWithData;
  out.health.periodDays = parts.length;
  out.health.weightFirstKg = weightFirst;
  out.health.weightLastKg = weightLast;
  if (dailySeries.length > 0) out.health.dailySeries = dailySeries;
  if (tasksDailySeries.length > 0) out.tasksDailySeries = tasksDailySeries;
  if (financeDailySeries.length > 0) out.financeDailySeries = financeDailySeries;
  // 道路事实按锚定日加载，不从多日累加；由 period-facts 出站 lifeRoad 覆盖
  out.lifeRoad = parts[parts.length - 1]?.lifeRoad ?? emptyReviewLifeRoadFacts();
  return out;
}

/**
 * @deprecated 请用 `fetchReviewPeriodFacts`（`@/lib/review/review-page-api`）。
 * 兼容旧调用：转调 period-facts，禁止本地全表扫。
 */
export async function loadReviewPeriodFacts(
  startYmd: string,
  endYmd: string,
  opts?: { skipYmds?: ReadonlySet<string>; scope?: ReviewFactsScope },
): Promise<ReviewDayFacts> {
  const start = startYmd.trim();
  const end = endYmd.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return emptyFacts();
  }
  const inferred: ReviewFactsScope =
    opts?.scope ?? (start === end ? 'daily' : start.endsWith('-01') && end.slice(0, 7) === start.slice(0, 7) ? 'monthly' : 'weekly');
  const { fetchReviewPeriodFacts } = await import('@/lib/review/review-page-api');
  try {
    return await fetchReviewPeriodFacts({
      start,
      end,
      scope: inferred,
      skipYmds: opts?.skipYmds,
    });
  } catch {
    return emptyFacts();
  }
}

/**
 * @deprecated 请用 `fetchReviewDayFacts` / `fetchReviewPeriodFacts`。
 * 兼容旧调用：转调 period-facts 单日分支。
 */
export async function loadReviewDayFacts(
  ymd: string,
  _opts?: { includeLifeRoad?: boolean },
): Promise<ReviewDayFacts> {
  const day = ymd.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return emptyFacts();
  const { fetchReviewDayFacts } = await import('@/lib/review/review-page-api');
  return fetchReviewDayFacts(day);
}

/** 健康栏：仅摄入汇总 + 体重，不含逐条记录 / AI 点评（日/周/月同构） */
export function formatHealthFactsText(
  facts: ReviewDayFacts,
  scope: ReviewFactsScope = 'daily',
): string {
  const h = facts.health;
  const lines: string[] = [`【${scopeIntakeTitle(scope)}】`];
  const hasIntake = h.hydration > 0 || h.protein > 0 || h.carbohydrate > 0 || h.calories > 0;
  if (hasIntake) {
    if (scope === 'daily') {
      lines.push(
        `水分 ${round1(h.hydration)}/${h.targetHydration}ml · 蛋白 ${round1(h.protein)}/${h.targetProtein}g · 碳水 ${round1(h.carbohydrate)}/${h.targetCarbohydrate}g · 热量 ${Math.round(h.calories)}/${h.targetCalories}kcal`,
      );
    } else {
      lines.push(
        `水分 ${round1(h.hydration)}ml · 蛋白 ${round1(h.protein)}g · 碳水 ${round1(h.carbohydrate)}g · 热量 ${Math.round(h.calories)}kcal`,
      );
    }
  } else {
    lines.push(scopeEmptyIntake(scope));
  }
  if (h.weightKg != null) {
    lines.push(`体重：${h.weightKg}kg`);
  }
  return lines.join('\n').trim();
}

/** 任务栏：青蛙 / 待办 / 小习惯，分已完成与未完成（日/周/月同构） */
export function formatTasksFactsText(
  facts: ReviewDayFacts,
  scope: ReviewFactsScope = 'daily',
): string {
  const habitDoneLabel = scope === 'daily' ? '已打卡' : '有打卡';
  const habitTodoLabel = scope === 'daily' ? '未打卡' : '零打卡';
  const blocks = [
    formatDoneSection('任务（青蛙）', facts.frogs, '已完成', '未完成', scope),
    formatDoneSection('待办', facts.todos, '已完成', '未完成', scope),
    formatDoneSection('小习惯', facts.habits, habitDoneLabel, habitTodoLabel, scope),
  ];
  return blocks.map(b => b.join('\n')).join('\n\n').trim();
}

/** 财务栏：周期汇总 + 流水（日/周/月同构） */
export function formatFinanceFactsText(
  facts: ReviewDayFacts,
  scope: ReviewFactsScope = 'daily',
): string {
  const f = facts.finance;
  const lines: string[] = ['【财务】'];
  lines.push(
    `${scopeFinanceTitle(scope)}：收入 ${formatMoney(f.income)} · 支出 ${formatMoney(f.expense)} · 净额 ${formatMoney(f.net)}`,
  );
  if (f.txns.length > 0) {
    lines.push('');
    lines.push('流水：');
    for (const t of f.txns) {
      const cat = t.category ? ` ${t.category}` : '';
      const note = t.note ? ` · ${t.note}` : '';
      lines.push(`· ${t.typeLabel}${cat} ${t.name} ${formatMoney(t.amount)}${note}`);
    }
  } else {
    lines.push('流水：· （无）');
  }
  return lines.join('\n').trim();
}

function hasHealthFacts(facts: ReviewDayFacts): boolean {
  const h = facts.health;
  return (
    h.weightKg != null ||
    h.hydration > 0 ||
    h.protein > 0 ||
    h.carbohydrate > 0 ||
    h.calories > 0 ||
    h.records.length > 0
  );
}

function hasTaskFacts(facts: ReviewDayFacts): boolean {
  return facts.frogs.length > 0 || facts.todos.length > 0 || facts.habits.length > 0;
}

function hasFinanceFacts(facts: ReviewDayFacts): boolean {
  const f = facts.finance;
  return f.txns.length > 0 || f.income > 0 || f.expense > 0;
}

/**
 * 写入内置三栏（健康 / 任务 / 财务）：日/周/月共用排版；
 * 只写确有数据的栏，无数据的栏不进 patch。
 */
export function builtinReviewFactsFieldPatch(
  scope: ReviewFactsScope,
  facts: ReviewDayFacts,
): ReviewFieldValues {
  const ids = BUILTIN_REVIEW_COLUMN_IDS[scope];
  const patch: ReviewFieldValues = {};
  if (hasHealthFacts(facts)) {
    patch[ids.health] = formatHealthFactsText(facts, scope);
  }
  if (hasTaskFacts(facts)) {
    patch[ids.tasks] = formatTasksFactsText(facts, scope);
  }
  if (hasFinanceFacts(facts)) {
    patch[ids.finance] = formatFinanceFactsText(facts, scope);
  }
  return patch;
}

/** @deprecated 使用 builtinReviewFactsFieldPatch('daily', facts) */
export function builtinDailyReviewFieldPatch(facts: ReviewDayFacts): ReviewFieldValues {
  return builtinReviewFactsFieldPatch('daily', facts);
}

/** 单个内置栏目对应的周期事实文本；非内置栏目或无数据返回 null */
export function reviewFactsTextForColumn(
  facts: ReviewDayFacts,
  scope: ReviewFactsScope,
  columnId: string,
): string | null {
  const ids = BUILTIN_REVIEW_COLUMN_IDS[scope];
  if (columnId === ids.health) {
    return hasHealthFacts(facts) ? formatHealthFactsText(facts, scope) : null;
  }
  if (columnId === ids.tasks) {
    return hasTaskFacts(facts) ? formatTasksFactsText(facts, scope) : null;
  }
  if (columnId === ids.finance) {
    return hasFinanceFacts(facts) ? formatFinanceFactsText(facts, scope) : null;
  }
  return null;
}

/** @deprecated 使用 reviewFactsTextForColumn(facts, 'daily', columnId) */
export function dailyReviewFactsTextForColumn(
  facts: ReviewDayFacts,
  columnId: string,
): string | null {
  return reviewFactsTextForColumn(facts, 'daily', columnId);
}

/** 生成可插入复盘正文的素材文本（兼容旧「写入当前栏目」） */
export function formatReviewDayFactsInsertText(
  facts: ReviewDayFacts,
  scope: ReviewFactsScope = 'daily',
): string {
  const out: string[] = [];
  if (hasHealthFacts(facts)) out.push(formatHealthFactsText(facts, scope));
  if (hasTaskFacts(facts)) out.push(formatTasksFactsText(facts, scope));
  if (hasFinanceFacts(facts)) out.push(formatFinanceFactsText(facts, scope));
  return out.join('\n\n').trim();
}

export function reviewDayFactsIsEmpty(facts: ReviewDayFacts): boolean {
  return !hasHealthFacts(facts) && !hasTaskFacts(facts) && !hasFinanceFacts(facts);
}

/**
 * 识别「一键写入 / 旧版空栏自动汇总」灌进输入框的结构化正文。
 * 用户手写（含【小标题】）不命中。
 */
export function looksLikeAutoSeededReviewBody(text: string | null | undefined): boolean {
  const t = String(text ?? '').trim();
  if (!t) return false;
  if (t.includes('【任务（青蛙）】')) return true;
  if (/【(?:本周|本月)?摄入汇总】/.test(t)) return true;
  if (t.startsWith('【财务】') && t.includes('收入') && t.includes('支出')) return true;
  // 子周期 rollup：【12月21日】/【12月21日–12月27日】
  if (/^【\d{1,2}月\d{1,2}日/.test(t)) return true;
  if (/\n\n【\d{1,2}月\d{1,2}日/.test(t)) return true;
  return false;
}

/** 周/月刊：清掉自动汇总进输入框的正文，保留用户手写 */
export function stripAutoSeededReviewFields(
  fields: ReviewFieldValues,
  _scope: 'weekly' | 'monthly',
): { fields: ReviewFieldValues; stripped: boolean } {
  const out: ReviewFieldValues = { ...fields };
  let stripped = false;
  for (const [id, value] of Object.entries(out)) {
    if (!looksLikeAutoSeededReviewBody(value)) continue;
    out[id] = '';
    stripped = true;
  }
  return { fields: out, stripped };
}

export function reviewDayFactsPreviewLines(facts: ReviewDayFacts): string[] {
  const out: string[] = [];
  const h = facts.health;
  if (h.calories > 0 || h.hydration > 0 || h.protein > 0) {
    out.push(`健康 · 热量 ${Math.round(h.calories)}kcal`);
  } else if (h.weightKg != null) {
    out.push(`健康 · 体重 ${h.weightKg}kg`);
  }
  const frogDone = facts.frogs.filter(f => f.done).length;
  const frogPending = facts.frogs.length - frogDone;
  if (facts.frogs.length > 0) {
    out.push(`任务 · 完成 ${frogDone} · 未完成 ${frogPending}`);
  }
  const todoDone = facts.todos.filter(t => t.done).length;
  const todoPending = facts.todos.length - todoDone;
  if (facts.todos.length > 0) {
    out.push(`待办 · 完成 ${todoDone} · 未完成 ${todoPending}`);
  }
  const habitDone = facts.habits.filter(hb => hb.done).length;
  const habitPending = facts.habits.length - habitDone;
  if (facts.habits.length > 0) {
    out.push(`习惯 · 已打卡 ${habitDone} · 未打卡 ${habitPending}`);
  }
  if (facts.finance.txns.length > 0) {
    out.push(
      `财务 · 收入 ${formatMoney(facts.finance.income)} · 支出 ${formatMoney(facts.finance.expense)}`,
    );
  }
  return out.slice(0, PREVIEW_MAX);
}

/** 日复盘通知正文用的未完成摘要；全完成则 null */
export function formatReviewReminderOpenTasksHint(facts: ReviewDayFacts): string | null {
  const frogPending = facts.frogs.filter(f => !f.done).length;
  const todoPending = facts.todos.filter(t => !t.done).length;
  const habitPending = facts.habits.filter(h => !h.done).length;
  const bits: string[] = [];
  if (frogPending > 0) bits.push(`${frogPending} 只青蛙未收口`);
  if (todoPending > 0) bits.push(`${todoPending} 件待办未完`);
  if (habitPending > 0) bits.push(`${habitPending} 个习惯未打卡`);
  if (bits.length === 0) return null;
  return bits.join(' · ');
}
