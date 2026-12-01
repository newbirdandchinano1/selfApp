/**
 * 财务页 API · insights + stats（含本地聚合兜底）。
 * 禁止 UI 文案/组件状态。
 */
import { ymdFromDatetime } from '@/lib/api-read-helpers';
import { rememberFinanceNetWorth } from '@/lib/finance/finance-account-balance-cache';
import {
  aggregateTransactions,
  isAggregatableFinanceTxn,
  listMonthKeysInclusive,
  listYmdInclusive,
  resolveStatsGranularity,
  roundFinanceMoney,
} from '@/lib/finance/finance-aggregate';
import type { PageApiFetchOpts } from '@/lib/page-api-types';
import {
  apiGetFinanceInsights,
  apiGetFinancePredictedSavings,
  apiGetFinanceStats,
  type FinanceInsightsPayload,
  type FinancePredictedSavingsPayload,
  type FinanceStatsCategoryItem,
  type FinanceStatsPayload,
  type FinanceStatsRankItem,
  type FinanceStatsSampleTxn,
  type FinanceStatsTrendPoint,
} from '@/lib/api-client';
import { fetchFinanceTransactionsRange } from '@/lib/finance/finance-page-api-transactions';

export type FinanceInsightsData = FinanceInsightsPayload & { fromApi: boolean };

export type FinancePredictedSavingsData = FinancePredictedSavingsPayload & {
  fromApi: boolean;
};

/** 储蓄目标：到目标日预测存款（只读专口，不灌库） */
export async function fetchFinancePredictedSavings(opts: {
  targetDate: string;
  logicalToday?: string;
  lookbackDays?: number;
  dayBoundaryHour?: number;
  dayBoundaryMinute?: number;
  signal?: AbortSignal;
  serverFallback?: boolean;
}): Promise<FinancePredictedSavingsData | null> {
  try {
    const payload = await apiGetFinancePredictedSavings({
      targetDate: opts.targetDate,
      logicalToday: opts.logicalToday,
      lookbackDays: opts.lookbackDays,
      dayBoundaryHour: opts.dayBoundaryHour,
      dayBoundaryMinute: opts.dayBoundaryMinute,
      signal: opts.signal,
    });
    return { ...payload, fromApi: true };
  } catch (e) {
    if (opts.serverFallback === false) throw e;
    console.warn('[finance-page-api] predicted-savings 失败', e);
    return null;
  }
}

export async function fetchFinanceInsights(opts?: PageApiFetchOpts & {
  months?: number;
}): Promise<FinanceInsightsData | null> {
  try {
    const payload = await apiGetFinanceInsights({
      months: opts?.months ?? 6,
      signal: opts?.signal,
    });
    if (typeof payload.netWorth === 'number') {
      rememberFinanceNetWorth(payload.netWorth);
    }
    return { ...payload, fromApi: true };
  } catch (e) {
    if (opts?.serverFallback === false) throw e;
    console.warn('[finance-page-api] insights 失败', e);
    return null;
  }
}

export type FinanceStatsData = FinanceStatsPayload & { fromApi: boolean };

async function buildFinanceStatsLocally(opts: {
  start: string;
  end: string;
  granularity?: 'day' | 'month' | 'auto';
  rankLimit?: number;
  recentDaysLimit?: number;
}): Promise<FinanceStatsPayload> {
  const {
    isInitialBalanceFinanceTransaction,
    parseFinanceTransactionExtra,
    BUILTIN_SHEET_CATEGORY_LABELS,
    getFinanceTransactionCategoryLabel,
  } = await import('@/lib/repositories/finance/finance-transaction-extra');
  const { getFinanceTransactions, getFinanceFlowCategories } = await import(
    '@/lib/repositories/finance/finance'
  );

  const granularity = resolveStatsGranularity(opts.granularity, opts.start, opts.end);
  const rankLimit = Math.min(20, Math.max(1, opts.rankLimit ?? 5));
  const recentDaysLimit = Math.min(31, Math.max(1, opts.recentDaysLimit ?? 6));
  const dayList = listYmdInclusive(opts.start, opts.end);
  const days = Math.max(1, dayList.length);

  const [allTxns, categories] = await Promise.all([
    getFinanceTransactions({ cacheOnly: true }),
    getFinanceFlowCategories({ cacheOnly: true }),
  ]);
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const categoryByName = new Map(categories.map((c) => [c.name, c]));
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const agg = aggregateTransactions(allTxns, { start: opts.start, end: opts.end });

  type LocalTxn = {
    id: string;
    name: string;
    happenedAt: string;
    type: 'income' | 'expense';
    amount: number;
    note: string | null;
    aiComment: string | null;
    extraData: string | null;
    flowCategoryId: string | null;
    logicalDay: string;
    isInitialBalance: boolean;
    categoryName: string;
    iconKey: string | null;
  };

  const txns: LocalTxn[] = [];
  for (const row of allTxns) {
    if (!isAggregatableFinanceTxn(row)) continue;
    const day = ymdFromDatetime(row.happened_at);
    if (!day || day < opts.start || day > opts.end) continue;

    let iconKey: string | null = null;
    let categoryName =
      getFinanceTransactionCategoryLabel(row, categoryNameById) ?? '未分类';
    if (row.flow_category_id) {
      const cat = categoryById.get(row.flow_category_id);
      if (cat) {
        categoryName = cat.name;
        try {
          const extra = cat.extra_data ? (JSON.parse(cat.extra_data) as { icon?: string; icon_key?: string }) : null;
          iconKey = extra?.icon ?? extra?.icon_key ?? null;
        } catch {
          iconKey = null;
        }
      }
    } else {
      const extra = parseFinanceTransactionExtra(row.extra_data);
      const label =
        extra.category_label?.trim() ||
        (extra.category_key ? BUILTIN_SHEET_CATEGORY_LABELS[extra.category_key] : undefined);
      if (label) {
        const byName = categoryByName.get(label);
        if (byName) {
          categoryName = byName.name;
          try {
            const e = byName.extra_data
              ? (JSON.parse(byName.extra_data) as { icon?: string; icon_key?: string })
              : null;
            iconKey = e?.icon ?? e?.icon_key ?? null;
          } catch {
            iconKey = null;
          }
        } else {
          categoryName = label;
        }
      }
    }

    txns.push({
      id: row.id,
      name: row.name,
      happenedAt: row.happened_at,
      type: row.transaction_type === 'income' ? 'income' : 'expense',
      amount: Math.abs(Number(row.amount) || 0),
      note: row.note,
      aiComment: row.ai_comment,
      extraData: row.extra_data,
      flowCategoryId: row.flow_category_id,
      logicalDay: day,
      isInitialBalance: isInitialBalanceFinanceTransaction(row),
      categoryName,
      iconKey,
    });
  }

  const expenseCats = new Map<string, FinanceStatsCategoryItem & { key: string }>();
  const incomeCats = new Map<string, FinanceStatsCategoryItem & { key: string }>();

  for (const txn of txns) {
    const side = txn.type === 'income' ? incomeCats : expenseCats;
    const key = txn.flowCategoryId ? `id:${txn.flowCategoryId}` : `name:${txn.categoryName}`;
    const cur = side.get(key) ?? {
      key,
      categoryId: txn.flowCategoryId,
      name: txn.categoryName,
      amount: 0,
      count: 0,
      percent: 0,
      iconKey: txn.iconKey,
    };
    cur.amount += txn.amount;
    cur.count += 1;
    if (!cur.iconKey && txn.iconKey) cur.iconKey = txn.iconKey;
    side.set(key, cur);
  }

  const income = agg.income;
  const expense = agg.expense;
  const balance = agg.net;

  const toSide = (map: Map<string, FinanceStatsCategoryItem & { key: string }>, total: number) =>
    Array.from(map.values())
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'zh-CN'))
      .map(({ key: _k, ...item }) => ({
        ...item,
        amount: roundFinanceMoney(item.amount),
        percent: total > 0 ? roundFinanceMoney((item.amount / total) * 100) : 0,
      }));

  const trendSource = granularity === 'month' ? agg.byMonth : agg.byDay;
  const trendKeys =
    granularity === 'month' ? listMonthKeysInclusive(opts.start, opts.end) : dayList;
  const points: FinanceStatsTrendPoint[] = trendKeys.map((key) => {
    const found = trendSource.get(key) ?? { income: 0, expense: 0, net: 0 };
    const pointIncome = roundFinanceMoney(found.income);
    const pointExpense = roundFinanceMoney(found.expense);
    const label =
      granularity === 'month'
        ? `${Number(key.slice(5, 7))}月`
        : `${Number(key.slice(5, 7))}.${Number(key.slice(8, 10))}`;
    return {
      key,
      label,
      income: pointIncome,
      expense: pointExpense,
      balance: roundFinanceMoney(pointIncome - pointExpense),
    };
  });

  const recentDays = Array.from(agg.byDay.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, recentDaysLimit)
    .map(([day, item]) => {
      const dayIncome = roundFinanceMoney(item.income);
      const dayExpense = roundFinanceMoney(item.expense);
      return {
        day,
        expense: dayExpense,
        income: dayIncome,
        balance: roundFinanceMoney(dayIncome - dayExpense),
      };
    });

  const buildRank = (side: 'income' | 'expense'): FinanceStatsRankItem[] =>
    txns
      .filter((t) => !t.isInitialBalance && t.type === side)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, rankLimit)
      .map((t) => ({
        id: t.id,
        name: t.categoryName === '未分类' ? t.name : `${t.categoryName}-${t.name}`,
        categoryName: t.categoryName === '未分类' ? null : t.categoryName,
        note: t.note ?? t.aiComment,
        amount: roundFinanceMoney(t.amount),
        happenedAt: t.happenedAt,
      }));

  const sampleTransactions: FinanceStatsSampleTxn[] = [...txns]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 50)
    .map((t) => ({
      id: t.id,
      name: t.name,
      happened_at: t.happenedAt,
      transaction_type: t.type,
      flow_category_id: t.flowCategoryId,
      amount: roundFinanceMoney(t.amount),
      note: t.note,
      ai_comment: t.aiComment,
      extra_data: t.extraData,
    }));

  return {
    summary: { income, expense, balance, days, txnCount: agg.txnCount },
    categories: {
      expense: toSide(expenseCats, expense),
      income: toSide(incomeCats, income),
    },
    trend: { granularity, points },
    billTable: {
      total: { expense, income, balance },
      dailyAvg: {
        expense: roundFinanceMoney(expense / days),
        income: roundFinanceMoney(income / days),
        balance: roundFinanceMoney(balance / days),
      },
      recentDays,
    },
    ranking: {
      expense: buildRank('expense'),
      income: buildRank('income'),
    },
    sampleTransactions,
    meta: { start: opts.start, end: opts.end, granularity },
  };
}

export async function fetchFinanceStats(opts: {
  start: string;
  end: string;
  granularity?: 'day' | 'month' | 'auto';
  categoryMode?: 'expense' | 'income' | 'both';
  rankMode?: 'expense' | 'income' | 'both';
  rankLimit?: number;
  recentDaysLimit?: number;
  excludeCorrections?: boolean;
  signal?: AbortSignal;
  serverFallback?: boolean;
}): Promise<FinanceStatsData> {
  /** 仅补空结构，不做本地重算 */
  const asStatsData = (payload: FinanceStatsPayload, fromApi: boolean): FinanceStatsData => ({
    summary: payload.summary ?? { income: 0, expense: 0, balance: 0, days: 1, txnCount: 0 },
    categories: {
      expense: Array.isArray(payload.categories?.expense) ? payload.categories.expense : [],
      income: Array.isArray(payload.categories?.income) ? payload.categories.income : [],
    },
    trend: {
      granularity: payload.trend?.granularity === 'month' ? 'month' : 'day',
      points: Array.isArray(payload.trend?.points) ? payload.trend.points : [],
    },
    billTable: {
      total: payload.billTable?.total ?? { expense: 0, income: 0, balance: 0 },
      dailyAvg: payload.billTable?.dailyAvg ?? { expense: 0, income: 0, balance: 0 },
      recentDays: Array.isArray(payload.billTable?.recentDays) ? payload.billTable.recentDays : [],
    },
    ranking: {
      expense: Array.isArray(payload.ranking?.expense) ? payload.ranking.expense : [],
      income: Array.isArray(payload.ranking?.income) ? payload.ranking.income : [],
    },
    sampleTransactions: Array.isArray(payload.sampleTransactions) ? payload.sampleTransactions : [],
    meta: payload.meta,
    fromApi,
  });

  try {
    const wantExclude = opts.excludeCorrections !== false;
    const payload = await apiGetFinanceStats({
      start: opts.start,
      end: opts.end,
      granularity: opts.granularity ?? 'auto',
      categoryMode: opts.categoryMode ?? 'both',
      rankMode: opts.rankMode ?? 'both',
      rankLimit: opts.rankLimit ?? 5,
      recentDaysLimit: opts.recentDaysLimit ?? 6,
      excludeCorrections: wantExclude,
      signal: opts.signal,
    });
    const normalized = asStatsData(payload, true);
    const empty =
      (normalized.summary.txnCount ?? 0) === 0 &&
      (normalized.summary.income ?? 0) === 0 &&
      (normalized.summary.expense ?? 0) === 0;

    // 兼容后端 balanceCorrectionSql 的 MySQL NULL 三值逻辑 bug：
    // excludeCorrections=true 时会把普通流水也滤光。若专口为空，改拉流水并本地聚合。
    if (empty && wantExclude) {
      try {
        await fetchFinanceTransactionsRange({
          start: opts.start,
          end: opts.end,
          excludeCorrections: false,
          signal: opts.signal,
          serverFallback: true,
        });
        const local = await buildFinanceStatsLocally({
          start: opts.start,
          end: opts.end,
          granularity: opts.granularity,
          rankLimit: opts.rankLimit,
          recentDaysLimit: opts.recentDaysLimit,
        });
        if ((local.summary.txnCount ?? 0) > 0) {
          console.warn('[finance-page-api] stats 专口为空，已用 aggregateTransactions 兜底');
          return { ...local, fromApi: false };
        }
      } catch (fallbackErr) {
        console.warn('[finance-page-api] stats 空结果兜底失败', fallbackErr);
      }
    }

    return normalized;
  } catch (e) {
    if (opts.serverFallback === false) throw e;
    console.warn('[finance-page-api] stats 失败，回退本地聚合', e);
    const local = await buildFinanceStatsLocally({
      start: opts.start,
      end: opts.end,
      granularity: opts.granularity,
      rankLimit: opts.rankLimit,
      recentDaysLimit: opts.recentDaysLimit,
    });
    return { ...local, fromApi: false };
  }
}
