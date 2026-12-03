import { getDatabase } from '../../database.native';
import {
  legacyWeeklyColumnsFromFields,
  serializeWeeklyReviewExtraData,
} from './review-journal-body';
import {
  getReviewJournalByPeriod,
  journalIdForPeriod,
  listReviewJournalsBetween,
} from './review-journal-store';
import type { UpsertWeeklyReviewJournalInput, WeeklyReviewJournalRow } from './weekly-review-journal.types';

/** 读路径已改走 `/api/pages/review/*`；仓库层只读 SQLite，禁止 List 全表。 */
export async function getWeeklyReviewJournalByWeek(weekStartYmd: string): Promise<WeeklyReviewJournalRow | null> {
  return getReviewJournalByPeriod('weekly', weekStartYmd);
}

export async function listWeeklyReviewsBetween(
  startYmd: string,
  endYmd: string,
): Promise<WeeklyReviewJournalRow[]> {
  return listReviewJournalsBetween('weekly', startYmd, endYmd);
}

const WEEKLY_TABLE = 'weekly_review_journal';

type LocalWeeklyOcc = {
  id: string;
  created_at?: string | null;
  server_rev?: number | null;
  sync_status?: string | null;
};

/** P2.6：周刊写路径服务器优先；禁止 pending_* 成功态。 */
export async function upsertWeeklyReviewJournal(input: UpsertWeeklyReviewJournalInput): Promise<void> {
  const db = await getDatabase();
  if (!db) throw new Error('database not available');
  const id = journalIdForPeriod('weekly', input.week_start_ymd);
  const legacy = legacyWeeklyColumnsFromFields(input.fields);
  const extra_data = serializeWeeklyReviewExtraData(input.fields);
  const adjustTasks = input.adjust_tasks ? 1 : 0;
  const adjustSavings = input.adjust_savings ? 1 : 0;
  const adjustPlans = input.adjust_plans ? 1 : 0;

  const existing = await db.getFirstAsync<LocalWeeklyOcc>(
    `SELECT id, created_at, server_rev, sync_status FROM ${WEEKLY_TABLE} WHERE week_start_ymd = ? LIMIT 1`,
    [input.week_start_ymd],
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
  const payloadBase: Record<string, unknown> = {
    id: rowId,
    week_start_ymd: input.week_start_ymd,
    section_summary: legacy.section_summary || null,
    section_plans: legacy.section_plans || null,
    section_reflect: legacy.section_reflect || null,
    section_learnings: legacy.section_learnings || null,
    section_next_week: legacy.section_next_week || null,
    execution_score: input.execution_score,
    adjust_tasks: adjustTasks,
    adjust_savings: adjustSavings,
    adjust_plans: adjustPlans,
    extra_data,
    created_at: existing?.created_at ?? nowLocal,
    updated_at: nowLocal,
    expected_rev: Number(existing?.server_rev ?? 0) || 0,
  };
  if (input.ai_coaching !== undefined) {
    payloadBase.ai_coaching = input.ai_coaching ?? null;
  } else if (!existing) {
    payloadBase.ai_coaching = null;
  }

  const payload = attachPushOccFields(payloadBase);
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = !existing || existing.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>(WEEKLY_TABLE, payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(WEEKLY_TABLE, rowId, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(WEEKLY_TABLE, existing.id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>(WEEKLY_TABLE, payload);
      }
    }
    assertCrudRowPersisted(serverRow, '周复盘');
    await hydrateLocalFromServerRow(WEEKLY_TABLE, serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('周复盘', e);
  }
  invalidateInflightApiTableFetch(WEEKLY_TABLE);
}

/** 写入 AI 建议正文（不修改调整意向勾选） */
export async function setWeeklyReviewCoachingText(weekStartYmd: string, ai_coaching: string): Promise<void> {
  const current = await getWeeklyReviewJournalByWeek(weekStartYmd);
  if (!current) return;

  const {
    ensureApiLoggedIn,
    apiUpdateRecord,
    apiCreateRecord,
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

  const db = await getDatabase();
  const localOcc = db
    ? await db.getFirstAsync<{ server_rev?: number | null; sync_status?: string | null }>(
        `SELECT server_rev, sync_status FROM ${WEEKLY_TABLE} WHERE id = ? LIMIT 1`,
        [current.id],
      )
    : null;

  const nowLocal = formatTaskAuditDatetimeLocal();
  const payload = attachPushOccFields({
    id: current.id,
    week_start_ymd: current.week_start_ymd,
    section_summary: current.section_summary,
    section_plans: current.section_plans,
    section_reflect: current.section_reflect,
    section_learnings: current.section_learnings,
    section_next_week: current.section_next_week,
    execution_score: current.execution_score,
    ai_coaching,
    adjust_tasks: current.adjust_tasks,
    adjust_savings: current.adjust_savings,
    adjust_plans: current.adjust_plans,
    extra_data: current.extra_data,
    created_at: current.created_at,
    updated_at: nowLocal,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiUpdateRecord<Record<string, unknown>>(WEEKLY_TABLE, current.id, payload);
    } catch (updateErr) {
      if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
        throw updateErr;
      }
      serverRow = await apiCreateRecord<Record<string, unknown>>(WEEKLY_TABLE, payload);
    }
    assertCrudRowPersisted(serverRow, '周复盘 AI 建议');
    await hydrateLocalFromServerRow(WEEKLY_TABLE, serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('周复盘 AI 建议', e);
  }
  invalidateInflightApiTableFetch(WEEKLY_TABLE);
}

/** 仅更新「是否愿意调整…」勾选 */
export async function updateWeeklyReviewAdjustFlags(
  weekStartYmd: string,
  flags: { adjust_tasks: boolean; adjust_savings: boolean; adjust_plans: boolean },
): Promise<void> {
  const current = await getWeeklyReviewJournalByWeek(weekStartYmd);
  if (!current) return;

  const {
    ensureApiLoggedIn,
    apiUpdateRecord,
    apiCreateRecord,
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

  const db = await getDatabase();
  const localOcc = db
    ? await db.getFirstAsync<{ server_rev?: number | null }>(
        `SELECT server_rev FROM ${WEEKLY_TABLE} WHERE id = ? LIMIT 1`,
        [current.id],
      )
    : null;

  const nowLocal = formatTaskAuditDatetimeLocal();
  const payload = attachPushOccFields({
    id: current.id,
    week_start_ymd: current.week_start_ymd,
    section_summary: current.section_summary,
    section_plans: current.section_plans,
    section_reflect: current.section_reflect,
    section_learnings: current.section_learnings,
    section_next_week: current.section_next_week,
    execution_score: current.execution_score,
    ai_coaching: current.ai_coaching,
    adjust_tasks: flags.adjust_tasks ? 1 : 0,
    adjust_savings: flags.adjust_savings ? 1 : 0,
    adjust_plans: flags.adjust_plans ? 1 : 0,
    extra_data: current.extra_data,
    created_at: current.created_at,
    updated_at: nowLocal,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiUpdateRecord<Record<string, unknown>>(WEEKLY_TABLE, current.id, payload);
    } catch (updateErr) {
      if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
        throw updateErr;
      }
      serverRow = await apiCreateRecord<Record<string, unknown>>(WEEKLY_TABLE, payload);
    }
    assertCrudRowPersisted(serverRow, '周复盘调整意向');
    await hydrateLocalFromServerRow(WEEKLY_TABLE, serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('周复盘调整意向', e);
  }
  invalidateInflightApiTableFetch(WEEKLY_TABLE);
}
