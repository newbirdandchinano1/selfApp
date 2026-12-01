/**
 * 财务页 API · 区间流水 + 日汇总（daily-summaries 依赖 range）。
 * 禁止 UI 文案/组件状态。
 */
import { aggregateTransactions } from '@/lib/finance/finance-aggregate';
import {
  apiGetFinanceDailySummaries,
  apiGetFinanceTransactionsPage,
  type FinanceDailySummariesPayload,
  type FinanceTransactionsPagePayload,
} from '@/lib/api-client';
import type {
  FinanceDailySummaryRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import { asTxnRows, upsertFinanceRows } from '@/lib/finance/finance-page-api-sync';

export type FinanceTransactionsRangeData = {
  transactions: FinanceTransactionRow[];
  fromApi: boolean;
};

export async function fetchFinanceTransactionsRange(opts: {
  start?: string;
  end?: string;
  accountId?: string;
  excludeCorrections?: boolean;
  signal?: AbortSignal;
  serverFallback?: boolean;
}): Promise<FinanceTransactionsRangeData> {
  try {
    const pageLimit = 200;
    let page = 1;
    let totalPages = 1;
    const all: FinanceTransactionRow[] = [];
    do {
      const payload: FinanceTransactionsPagePayload = await apiGetFinanceTransactionsPage({
        start: opts.start,
        end: opts.end,
        accountId: opts.accountId,
        page,
        limit: pageLimit,
        excludeCorrections: opts.excludeCorrections,
        signal: opts.signal,
      });
      const batch = asTxnRows(payload.transactions);
      all.push(...batch);
      totalPages = Math.max(1, payload.pagination?.totalPages ?? 1);
      if (batch.length === 0) break;
      page += 1;
    } while (page <= totalPages && page <= 50);

    await upsertFinanceRows('finance_transactions', all as Record<string, unknown>[]);
    return { transactions: all, fromApi: true };
  } catch (e) {
    if (opts.serverFallback === false) throw e;
    console.warn('[finance-page-api] transactions 区间失败，回退本地', e);
    const { getFinanceTransactions } = await import('@/lib/repositories/finance/finance');
    let rows = await getFinanceTransactions({ cacheOnly: true });
    if (opts.accountId) {
      rows = rows.filter((t) => t.account_id === opts.accountId);
    }
    if (opts.start || opts.end) {
      const { ymdFromDatetime } = await import('@/lib/api-read-helpers');
      rows = rows.filter((t) => {
        const day = ymdFromDatetime(t.happened_at);
        if (!day) return false;
        if (opts.start && day < opts.start) return false;
        if (opts.end && day > opts.end) return false;
        return true;
      });
    }
    return { transactions: rows, fromApi: false };
  }
}

export type FinanceDailySummariesData = {
  days: FinanceDailySummaryRow[];
  fromApi: boolean;
};

function dailySummariesHaveFlow(days: FinanceDailySummaryRow[]): boolean {
  return days.some((d) => d.income !== 0 || d.expense !== 0);
}

/** 仅解析服务端 daily-summaries 响应形状，不做本地重算/补齐 */
function parseDailySummaryDays(payload: unknown): FinanceDailySummaryRow[] {
  let list: unknown[] = [];
  if (Array.isArray(payload)) {
    list = payload;
  } else if (payload && typeof payload === 'object') {
    const o = payload as Record<string, unknown>;
    const candidate = o.days ?? o.items ?? o.summaries ?? o.list ?? o.data;
    if (Array.isArray(candidate)) list = candidate;
  }

  const out: FinanceDailySummaryRow[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const rawDay = row.day ?? row.date ?? row.ymd ?? row.dayKey;
    const s = rawDay == null ? '' : String(rawDay).trim();
    const day = /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
    if (!day) continue;
    const income = Math.abs(Number(row.income) || 0);
    const expense = Math.abs(Number(row.expense) || 0);
    const netRaw = row.net;
    const net =
      typeof netRaw === 'number' && Number.isFinite(netRaw)
        ? netRaw
        : Number(netRaw) || income - expense;
    out.push({ day, income, expense, net });
  }
  return out;
}

/**
 * 三级 fallback：专口 → 交易列表灌库后 aggregateTransactions → 本地 SQLite 再聚合。
 * 本地重算只走 `aggregateTransactions`。
 */
export async function fetchFinanceDailySummaries(opts: {
  start: string;
  end: string;
  signal?: AbortSignal;
  serverFallback?: boolean;
}): Promise<FinanceDailySummariesData> {
  let apiDays: FinanceDailySummaryRow[] | null = null;
  try {
    const payload: FinanceDailySummariesPayload = await apiGetFinanceDailySummaries({
      start: opts.start,
      end: opts.end,
      signal: opts.signal,
    });
    apiDays = parseDailySummaryDays(payload);
    if (dailySummariesHaveFlow(apiDays)) {
      return { days: apiDays, fromApi: true };
    }
  } catch (e) {
    if (opts.serverFallback === false) throw e;
    console.warn('[finance-page-api] daily-summaries 失败，回退流水聚合', e);
  }

  if (opts.serverFallback === false) {
    return { days: apiDays ?? [], fromApi: true };
  }

  try {
    const { transactions } = await fetchFinanceTransactionsRange({
      start: opts.start,
      end: opts.end,
      signal: opts.signal,
      serverFallback: true,
    });
    const fromTxns = aggregateTransactions(transactions, {
      start: opts.start,
      end: opts.end,
    }).days;
    if (dailySummariesHaveFlow(fromTxns)) {
      if (apiDays) {
        console.warn('[finance-page-api] daily-summaries 无有效流水，改用 transactions 聚合');
      }
      return { days: fromTxns, fromApi: true };
    }
  } catch (e) {
    console.warn('[finance-page-api] transactions 区间聚合失败，再试本地', e);
  }

  const { getFinanceDailySummariesByDateRange } = await import('@/lib/repositories/finance/finance');
  const localDays = await getFinanceDailySummariesByDateRange(opts.start, opts.end, { cacheOnly: true });
  if (dailySummariesHaveFlow(localDays)) {
    console.warn('[finance-page-api] daily-summaries 改用本地 SQLite 聚合');
    return { days: localDays, fromApi: false };
  }

  return { days: apiDays ?? localDays, fromApi: apiDays != null };
}
