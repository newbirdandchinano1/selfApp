/**
 * 财务 Tab 账本 reload / 历史按日加载纯辅助。
 * 无 React；由 use-finance-screen-load 编排调用。
 */
import { compareDatetimeDesc } from '@/lib/api-read-helpers';
import { parseStoredDatetime } from '@/lib/api-mysql-datetime';
import type { FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';

/** 收支明细：除「今天」外，初次最多再展示的历史日数（2 → 今天+前两日共三天） */
export const INITIAL_HISTORY_DAY_SLICES = 2;
/** 每次「加载更多」追加的历史日切片数 */
export const LOAD_MORE_HISTORY_DAY_STEP = 3;
/** 距底部多少 px 内触发加载更多 */
export const HISTORY_LOAD_MORE_SCROLL_THRESHOLD_PX = 80;

/** 合并流水：同 id 以后写入为准（本地 pending 覆盖 API 窗口） */
export function mergeFinanceTransactionsById(
  existing: FinanceTransactionRow[],
  incoming: FinanceTransactionRow[],
): FinanceTransactionRow[] {
  const byId = new Map<string, FinanceTransactionRow>();
  for (const row of existing) {
    const id = String(row?.id ?? '').trim();
    if (id) byId.set(id, row);
  }
  for (const row of incoming) {
    const id = String(row?.id ?? '').trim();
    if (!id) continue;
    byId.set(id, row);
  }
  return [...byId.values()];
}

/** 按 updated_at / happened_at 降序 */
export function sortFinanceTransactionsDesc(
  rows: FinanceTransactionRow[],
): FinanceTransactionRow[] {
  return [...rows].sort((a, b) => {
    const u = compareDatetimeDesc(a.updated_at, b.updated_at);
    if (u !== 0) return u;
    return compareDatetimeDesc(a.happened_at, b.happened_at);
  });
}

/** 收集 ≤ 今天的逻辑日键，近→远 */
export function collectSortedDayKeys(
  transactions: FinanceTransactionRow[],
  getDayKey: (value: Date) => string,
  calendarTodayYmd: string,
): string[] {
  const keys = new Set<string>();
  for (const txn of transactions) {
    const happenedAt = parseStoredDatetime(txn.happened_at);
    if (Number.isNaN(happenedAt.getTime())) continue;
    const dayKey = getDayKey(happenedAt);
    if (dayKey <= calendarTodayYmd) keys.add(dayKey);
  }
  return Array.from(keys).sort((a, b) => b.localeCompare(a));
}

export function filterHistoryDayKeys(sortedDayKeys: string[], todayDayKey: string): string[] {
  return sortedDayKeys.filter((k) => k !== todayDayKey);
}

export function computeHasMoreHistoryDays(
  visibleDayCount: number,
  historyDayKeysLength: number,
  historyHasMoreRemote: boolean,
): boolean {
  return visibleDayCount < historyDayKeysLength || historyHasMoreRemote;
}

export function sliceVisibleDayKeySet(
  historyDayKeys: string[],
  visibleDayCount: number,
): Set<string> {
  if (historyDayKeys.length === 0) return new Set();
  return new Set(historyDayKeys.slice(0, visibleDayCount));
}

export function nextVisibleDayCount(
  prev: number,
  step: number,
  max: number,
): number {
  return Math.min(prev + step, max);
}

export type MainScrollNativeEvent = {
  contentOffset: { y: number };
  layoutMeasurement: { height: number };
  contentSize: { height: number };
};

/** 是否距底部近到应触发历史加载更多 */
export function shouldTriggerHistoryLoadMore(
  event: MainScrollNativeEvent,
  thresholdPx: number = HISTORY_LOAD_MORE_SCROLL_THRESHOLD_PX,
): boolean {
  const { contentOffset, contentSize, layoutMeasurement } = event;
  const distanceToBottom = contentSize.height - (contentOffset.y + layoutMeasurement.height);
  return distanceToBottom < thresholdPx;
}

/** 当天流水（按逻辑日） */
export function filterTransactionsForDay(
  transactions: FinanceTransactionRow[],
  dayKey: string,
  getDayKey: (value: Date) => string,
): FinanceTransactionRow[] {
  return transactions.filter((txn) => {
    const happenedAt = parseStoredDatetime(txn.happened_at);
    if (Number.isNaN(happenedAt.getTime())) return false;
    return getDayKey(happenedAt) === dayKey;
  });
}
