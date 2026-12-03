/**
 * 日 / 周 / 月复盘 journal 的同构存储层。
 * 差别主要是表名与主键列（哪一天 / 哪周 / 哪月）；日·月 body 同构，周刊走 extra_data + legacy 列。
 *
 * 2.H.1：名是 store、实为 repository（复盘域数据层）；业务经 review hooks / page-api，勿当跨页 UI Store。
 * P2.6：日/月刊写路径服务器优先（通用 data CRUD + hydrate）；禁止 pending_* 成功态。
 */
import { getDatabase } from '../../database.native';
import type { DailyReviewJournalRow } from './daily-review-journal.types';
import type { MonthlyReviewJournalRow } from './monthly-review-journal.types';
import type { WeeklyReviewJournalRow } from './weekly-review-journal.types';

export type ReviewJournalScope = 'daily' | 'weekly' | 'monthly';

export type ReviewJournalRowByScope = {
  daily: DailyReviewJournalRow;
  weekly: WeeklyReviewJournalRow;
  monthly: MonthlyReviewJournalRow;
};

type ScopeConfig = {
  table: string;
  periodColumn: string;
  idPrefix: string;
};

export const REVIEW_JOURNAL_SCOPE: Record<ReviewJournalScope, ScopeConfig> = {
  daily: {
    table: 'daily_review_journal',
    periodColumn: 'record_date_ymd',
    idPrefix: 'drj_',
  },
  weekly: {
    table: 'weekly_review_journal',
    periodColumn: 'week_start_ymd',
    idPrefix: 'wrj_',
  },
  monthly: {
    table: 'monthly_review_journal',
    periodColumn: 'month_start_ymd',
    idPrefix: 'mrj_',
  },
};

export function journalIdForPeriod(scope: ReviewJournalScope, periodYmd: string): string {
  return `${REVIEW_JOURNAL_SCOPE[scope].idPrefix}${periodYmd.replace(/-/g, '')}`;
}

/** 按区间列出 journal（读路径经 page API 灌库后读 SQLite） */
export async function listReviewJournalsBetween<S extends ReviewJournalScope>(
  scope: S,
  startYmd: string,
  endYmd: string,
): Promise<ReviewJournalRowByScope[S][]> {
  const db = await getDatabase();
  if (!db) return [];
  const { table, periodColumn } = REVIEW_JOURNAL_SCOPE[scope];
  const rows = await db.getAllAsync<ReviewJournalRowByScope[S]>(
    `SELECT * FROM ${table}
     WHERE ${periodColumn} >= ? AND ${periodColumn} <= ?
       AND sync_status != 'pending_delete'
     ORDER BY ${periodColumn} ASC`,
    [startYmd, endYmd],
  );
  return rows ?? [];
}

/** 按周期主键取一条 */
export async function getReviewJournalByPeriod<S extends ReviewJournalScope>(
  scope: S,
  periodYmd: string,
): Promise<ReviewJournalRowByScope[S] | null> {
  const db = await getDatabase();
  if (!db) return null;
  const { table, periodColumn } = REVIEW_JOURNAL_SCOPE[scope];
  return db.getFirstAsync<ReviewJournalRowByScope[S]>(
    `SELECT * FROM ${table}
     WHERE ${periodColumn} = ? AND sync_status != 'pending_delete'
     LIMIT 1`,
    [periodYmd],
  );
}

type LocalJournalOcc = {
  id: string;
  created_at?: string | null;
  server_rev?: number | null;
  sync_status?: string | null;
};

/**
 * 日 / 月 body 同构写入。周刊请用 upsertWeeklyReviewJournal（含 legacy 列与 adjust 标志）。
 */
export async function upsertBodyReviewJournal(
  scope: 'daily' | 'monthly',
  periodYmd: string,
  body: string,
): Promise<void> {
  const db = await getDatabase();
  if (!db) throw new Error('database not available');
  const { table, periodColumn } = REVIEW_JOURNAL_SCOPE[scope];
  const id = journalIdForPeriod(scope, periodYmd);
  const label = scope === 'daily' ? '日复盘' : '月复盘';

  const existing = await db.getFirstAsync<LocalJournalOcc>(
    `SELECT id, created_at, server_rev, sync_status FROM ${table} WHERE ${periodColumn} = ? LIMIT 1`,
    [periodYmd],
  );

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const { formatTaskAuditDatetimeLocal } = await import('@/lib/api-mysql-datetime');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');
  const { invalidateInflightApiTableFetch } = await import('@/lib/api-read');

  const nowLocal = formatTaskAuditDatetimeLocal();
  const rowId = existing?.id ?? id;
  const payload = attachPushOccFields({
    id: rowId,
    [periodColumn]: periodYmd,
    body: body || null,
    created_at: existing?.created_at ?? nowLocal,
    updated_at: nowLocal,
    expected_rev: Number(existing?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = !existing || existing.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>(table, payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(table, rowId, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(table, existing.id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>(table, payload);
      }
    }
    assertCrudRowPersisted(serverRow, label);
    await hydrateLocalFromServerRow(table, serverRow);
  } catch (e) {
    throw formatServerFirstWriteError(label, e);
  }
  invalidateInflightApiTableFetch(table);
}
