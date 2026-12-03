import {
  beginCloudSqliteDirtyIgnoreBatch,
  endCloudSqliteDirtyIgnoreBatch,
  markCloudSqliteTableDirty,
} from '@/lib/cloud-sql-dirty-track';
import { ensureLocalRowForWrite } from '@/lib/api-local-row';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { getDatabase } from '@/lib/database';
import { makeTimestampEntityId } from '@/lib/entity-id';
import {
  assertMemoBodyOrThrow,
  byteLengthUtf8,
  MEMO_BODY_MAX_BYTES as RICHDOC_BODY_MAX_BYTES,
  plainTextFromBody,
} from '@/lib/memo-richdoc';
import {
  bindMemoBodyImages,
  releaseMemoBodyImages,
  releaseRemovedMemoImages,
} from '@/lib/memo/memo-images';
import type * as SQLite from 'expo-sqlite';

export const MEMO_TITLE_MAX = 120;
/**
 * @deprecated Phase 6：已废除字符截断。请用 `MEMO_BODY_MAX_BYTES` + `assertMemoBodyOrThrow`。
 * 保留导出仅防旧引用编译；禁止 `slice(0, MEMO_BODY_MAX)`。
 */
export const MEMO_BODY_MAX = 8000;
/** RichDoc 字节上限（512KB）。禁止 slice 静默截断，超限抛错。 */
export const MEMO_BODY_MAX_BYTES = RICHDOC_BODY_MAX_BYTES;

export function memoBodyByteLength(s: string): number {
  return byteLengthUtf8(s ?? '');
}

export function assertMemoBodySizeOrThrow(body: string): void {
  assertMemoBodyOrThrow(body);
}

export type MemoItem = {
  id: string;
  title: string;
  body: string;
  /** @deprecated 分类以 tags 为准；仅兼容旧备份 */
  dimension_id?: string;
  /** @deprecated 分类以 tags 为准；仅兼容旧备份 */
  dimension?: string;
  /** 置顶：1/true 置顶 */
  is_pinned?: boolean;
  created_at: string;
  updated_at: string;
  ai_evaluation?: string;
  ai_suggestions?: string;
  ai_review_at?: string;
  linked_task_id?: string;
};

export type MemoSortMode = 'updated' | 'created' | 'title';

type MemoRow = {
  id: string;
  title: string;
  body: string;
  dimension_id: string | null;
  dimension: string | null;
  is_pinned?: number | boolean | null;
  ai_evaluation: string | null;
  ai_suggestions: string | null;
  ai_review_at: string | null;
  linked_task_id: string | null;
  created_at: string;
  updated_at: string;
};

function coercePinned(v: unknown): boolean {
  if (v === true || v === 1 || v === '1') return true;
  return false;
}

function newId(): string {
  return makeTimestampEntityId('', 9);
}

function clampTitle(t: string): string {
  return t.length > MEMO_TITLE_MAX ? t.slice(0, MEMO_TITLE_MAX) : t;
}

/** 保存护栏：字节上限 + RichDoc 形态校验；禁止静默截断 */
function clampBody(t: string): string {
  assertMemoBodyOrThrow(t);
  return t;
}

function clampTagName(t: string): string {
  const x = t.trim();
  return x.length > 32 ? x.slice(0, 32) : x;
}

function rowToMemo(row: MemoRow): MemoItem {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    ...(coercePinned(row.is_pinned) ? { is_pinned: true } : {}),
    created_at: row.created_at,
    updated_at: row.updated_at,
    ...(row.ai_evaluation?.trim() ? { ai_evaluation: row.ai_evaluation.trim() } : {}),
    ...(row.ai_suggestions?.trim() ? { ai_suggestions: row.ai_suggestions.trim() } : {}),
    ...(row.ai_review_at?.trim() ? { ai_review_at: row.ai_review_at.trim() } : {}),
    ...(row.linked_task_id?.trim() ? { linked_task_id: row.linked_task_id.trim() } : {}),
  };
}

export function parseMemoItemsFromJson(raw: string | null): MemoItem[] {
  if (raw == null || raw === '') return [];
  try {
    const x = JSON.parse(raw) as unknown;
    if (!Array.isArray(x)) return [];
    const out: MemoItem[] = [];
    for (const row of x) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id : '';
      const title = typeof r.title === 'string' ? r.title : '';
      const body = typeof r.body === 'string' ? r.body : '';
      const is_pinned = coercePinned(r.is_pinned);
      const created_at = typeof r.created_at === 'string' ? r.created_at : '';
      const updated_at = typeof r.updated_at === 'string' ? r.updated_at : '';
      const ai_evaluation = typeof r.ai_evaluation === 'string' ? r.ai_evaluation : undefined;
      const ai_suggestions = typeof r.ai_suggestions === 'string' ? r.ai_suggestions : undefined;
      const ai_review_at = typeof r.ai_review_at === 'string' ? r.ai_review_at : undefined;
      const linked_task_id = typeof r.linked_task_id === 'string' ? r.linked_task_id : undefined;
      if (!id || !created_at || !updated_at) continue;
      out.push({
        id,
        title,
        body,
        ...(is_pinned ? { is_pinned: true } : {}),
        created_at,
        updated_at,
        ...(ai_evaluation != null && ai_evaluation !== '' ? { ai_evaluation } : {}),
        ...(ai_suggestions != null && ai_suggestions !== '' ? { ai_suggestions } : {}),
        ...(ai_review_at != null && ai_review_at !== '' ? { ai_review_at } : {}),
        ...(linked_task_id != null && linked_task_id !== '' ? { linked_task_id } : {}),
      });
    }
    return out;
  } catch {
    return [];
  }
}

/** 仅恢复/迁移等旁路用；主写路径已服务器优先，禁止再靠脏表上云。 */
function markMemosDirty(): void {
  markCloudSqliteTableDirty('memos');
}

function memoItemFromServerRow(row: Record<string, unknown>, fallback?: MemoItem | null): MemoItem {
  const id =
    typeof row.id === 'string' && row.id.trim()
      ? row.id.trim()
      : fallback?.id ?? '';
  const title = typeof row.title === 'string' ? row.title : fallback?.title ?? '';
  const body = typeof row.body === 'string' ? row.body : fallback?.body ?? '';
  const created_at =
    typeof row.created_at === 'string' && row.created_at.trim()
      ? row.created_at.trim()
      : fallback?.created_at ?? '';
  const updated_at =
    typeof row.updated_at === 'string' && row.updated_at.trim()
      ? row.updated_at.trim()
      : fallback?.updated_at ?? '';
  const ai_evaluation =
    typeof row.ai_evaluation === 'string' && row.ai_evaluation.trim()
      ? row.ai_evaluation.trim()
      : undefined;
  const ai_suggestions =
    typeof row.ai_suggestions === 'string' && row.ai_suggestions.trim()
      ? row.ai_suggestions.trim()
      : undefined;
  const ai_review_at =
    typeof row.ai_review_at === 'string' && row.ai_review_at.trim()
      ? row.ai_review_at.trim()
      : undefined;
  const linked_task_id =
    typeof row.linked_task_id === 'string' && row.linked_task_id.trim()
      ? row.linked_task_id.trim()
      : undefined;
  return {
    id,
    title,
    body,
    ...(coercePinned(row.is_pinned) ? { is_pinned: true } : {}),
    created_at,
    updated_at,
    ...(ai_evaluation ? { ai_evaluation } : {}),
    ...(ai_suggestions ? { ai_suggestions } : {}),
    ...(ai_review_at ? { ai_review_at } : {}),
    ...(linked_task_id ? { linked_task_id } : {}),
  };
}

async function readLocalMemoOcc(id: string): Promise<{
  server_rev: number;
  sync_status: string | null;
}> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ server_rev?: number | null; sync_status?: string | null }>(
    `SELECT server_rev, sync_status FROM memos WHERE id = ? LIMIT 1`,
    [id],
  );
  return {
    server_rev: Number(row?.server_rev ?? 0) || 0,
    sync_status: row?.sync_status ?? null,
  };
}

async function importMemosToDb(db: SQLite.SQLiteDatabase, items: MemoItem[]): Promise<void> {
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.execAsync('BEGIN IMMEDIATE');
    await db.runAsync('DELETE FROM memos');
    for (const item of items) {
      await db.runAsync(
        `INSERT INTO memos (
          id, title, body, dimension_id, dimension, is_pinned, ai_evaluation, ai_suggestions, ai_review_at, linked_task_id,
          created_at, updated_at, sync_status
        ) VALUES (?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, 'synced')`,
        [
          item.id,
          clampTitle(item.title),
          clampBody(item.body),
          item.is_pinned ? 1 : 0,
          item.ai_evaluation?.trim() || null,
          item.ai_suggestions?.trim() || null,
          item.ai_review_at?.trim() || null,
          item.linked_task_id?.trim() || null,
          item.created_at,
          item.updated_at,
        ],
      );
    }
    await db.execAsync('COMMIT');
  } catch (e) {
    try {
      await db.execAsync('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw e;
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
  markMemosDirty();
}

async function listMemosFromDb(db: SQLite.SQLiteDatabase): Promise<MemoItem[]> {
  const rows = await db.getAllAsync<MemoRow>(
    `SELECT id, title, body, dimension_id, dimension,
       COALESCE(is_pinned, 0) AS is_pinned,
       ai_evaluation, ai_suggestions, ai_review_at, linked_task_id,
       created_at, updated_at
     FROM memos
     WHERE sync_status != 'pending_delete'
     ORDER BY COALESCE(is_pinned, 0) DESC, updated_at DESC`,
  );
  return rows.map(rowToMemo);
}

/** 从云备份 kv payload 解析备忘列表。 */
export function memoItemsFromBackupPayload(payload: unknown): MemoItem[] {
  if (!Array.isArray(payload)) return [];
  return parseMemoItemsFromJson(JSON.stringify(payload));
}

/** 云恢复：用备份中的备忘列表整表覆盖本地。 */
export async function replaceMemosFromCloudRestore(items: MemoItem[]): Promise<void> {
  const db = await getDatabase();
  await importMemosToDb(db, items);
}

/**
 * 列表/详情只读本地 SQLite。
 * 远端灌库由 fetchProfileMemoList（pages/profile/memo-list）负责。
 */
export async function listMemos(): Promise<MemoItem[]> {
  const db = await getDatabase();
  return listMemosFromDb(db);
}

export async function getMemo(id: string): Promise<MemoItem | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<MemoRow>(
    `SELECT id, title, body, dimension_id, dimension,
       COALESCE(is_pinned, 0) AS is_pinned,
       ai_evaluation, ai_suggestions, ai_review_at, linked_task_id,
       created_at, updated_at
     FROM memos
     WHERE id = ? AND sync_status != 'pending_delete'
     LIMIT 1`,
    [id],
  );
  return row ? rowToMemo(row) : null;
}

export async function createMemo(input: {
  title: string;
  body: string;
  tagIds?: string[];
  is_pinned?: boolean;
}): Promise<MemoItem> {
  const id = newId();
  const now = new Date().toISOString();
  const pinned = Boolean(input.is_pinned);
  const title = clampTitle(input.title);
  const body = clampBody(input.body);

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const payload = attachPushOccFields({
    id,
    title,
    body,
    is_pinned: pinned ? 1 : 0,
    linked_task_id: null,
    created_at: now,
    updated_at: now,
  });
  delete payload.sync_status;

  let serverRow: Record<string, unknown>;
  try {
    await ensureApiLoggedIn();
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('memos', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>('memos', id, payload);
    }
    assertCrudRowPersisted(serverRow, '备忘');
    await hydrateLocalFromServerRow('memos', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('备忘', e);
  }
  invalidateInflightApiTableFetch('memos');

  if (input.tagIds && input.tagIds.length > 0) {
    const { setMemoTagIds } = await import('@/lib/repositories/tags/tag');
    await setMemoTagIds(id, input.tagIds);
  }
  const item = memoItemFromServerRow(serverRow, {
    id,
    title,
    body,
    ...(pinned ? { is_pinned: true } : {}),
    created_at: now,
    updated_at: now,
  });
  await bindMemoBodyImages(item.id, item.body);
  return (await getMemo(item.id)) ?? item;
}

export async function updateMemo(
  id: string,
  patch: {
    title?: string;
    body?: string;
    tagIds?: string[];
    is_pinned?: boolean;
    linked_task_id?: string | null;
  },
): Promise<MemoItem | null> {
  const row = await ensureLocalRowForWrite<MemoRow>('memos', id);
  const prev = row ? rowToMemo(row) : null;
  if (!prev) return null;

  const nextTitle = patch.title !== undefined ? clampTitle(patch.title) : prev.title;
  const nextBody = patch.body !== undefined ? clampBody(patch.body) : prev.body;
  const nextPinned =
    patch.is_pinned !== undefined ? Boolean(patch.is_pinned) : Boolean(prev.is_pinned);
  const nextLinked =
    patch.linked_task_id !== undefined
      ? patch.linked_task_id?.trim() || null
      : prev.linked_task_id?.trim() || null;
  const contentChanged =
    (patch.title !== undefined && nextTitle !== prev.title) ||
    (patch.body !== undefined && nextBody !== prev.body);
  const now = new Date().toISOString();

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const localOcc = await readLocalMemoOcc(id);
  const payload = attachPushOccFields({
    id,
    title: nextTitle,
    body: nextBody,
    is_pinned: nextPinned ? 1 : 0,
    linked_task_id: nextLinked,
    created_at: prev.created_at,
    updated_at: now,
    expected_rev: localOcc.server_rev,
    ...(contentChanged
      ? { ai_evaluation: null, ai_suggestions: null, ai_review_at: null }
      : {}),
  });
  delete payload.sync_status;

  let serverRow: Record<string, unknown>;
  try {
    await ensureApiLoggedIn();
    const neverSynced = localOcc.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('memos', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('memos', id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('memos', id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('memos', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '备忘');
    await hydrateLocalFromServerRow('memos', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('备忘', e);
  }
  invalidateInflightApiTableFetch('memos');

  if (patch.tagIds !== undefined) {
    const { setMemoTagIds } = await import('@/lib/repositories/tags/tag');
    await setMemoTagIds(id, patch.tagIds);
  }
  if (patch.body !== undefined) {
    await releaseRemovedMemoImages(prev.body, nextBody);
    await bindMemoBodyImages(id, nextBody);
  }

  return (await getMemo(id)) ?? memoItemFromServerRow(serverRow, prev);
}

export async function setMemoPinned(id: string, pinned: boolean): Promise<MemoItem | null> {
  return updateMemo(id, { is_pinned: pinned });
}

/** 写入 / 清空备忘与待办的关联（不改正文，不清 AI 点评）。 */
export async function setMemoLinkedTaskId(
  id: string,
  taskId: string | null,
): Promise<MemoItem | null> {
  return updateMemo(id, { linked_task_id: taskId });
}

export async function setMemoAiReview(
  id: string,
  payload: { evaluation: string; suggestions: string },
): Promise<MemoItem | null> {
  const prev = await getMemo(id);
  if (!prev) return null;
  const now = new Date().toISOString();
  const evaluation = payload.evaluation.trim();
  const suggestions = payload.suggestions.trim();

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const localOcc = await readLocalMemoOcc(id);
  const bodyPayload = attachPushOccFields({
    id,
    title: prev.title,
    body: prev.body,
    is_pinned: prev.is_pinned ? 1 : 0,
    linked_task_id: prev.linked_task_id ?? null,
    ai_evaluation: evaluation,
    ai_suggestions: suggestions,
    ai_review_at: now,
    created_at: prev.created_at,
    updated_at: now,
    expected_rev: localOcc.server_rev,
  });
  delete bodyPayload.sync_status;

  let serverRow: Record<string, unknown>;
  try {
    await ensureApiLoggedIn();
    const neverSynced = localOcc.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('memos', bodyPayload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('memos', id, bodyPayload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('memos', id, bodyPayload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('memos', bodyPayload);
      }
    }
    assertCrudRowPersisted(serverRow, '备忘 AI 点评');
    await hydrateLocalFromServerRow('memos', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('备忘 AI 点评', e);
  }
  invalidateInflightApiTableFetch('memos');
  return (await getMemo(id)) ?? memoItemFromServerRow(serverRow, prev);
}

/**
 * 推荐：`POST /api/app/memos/:id/ai-review`（服务端分析并落库），再刷新本地。
 * 失败时抛出，由调用方决定是否回退到纯分析接口。
 */
/** 服务端 ai-review 响应里可选的结构化字段（不落本地库，仅本次会话可用）。 */
export type MemoAiReviewExtras = {
  bullets?: string[];
  suggested_action?: 'todo' | 'project' | 'keep' | 'archive';
  draft_title?: string;
};

export type MemoAiReviewServerResult = MemoItem & { ai_extras?: MemoAiReviewExtras };

function pickMemoAiReviewExtras(data: Record<string, unknown>): MemoAiReviewExtras | undefined {
  const extras: MemoAiReviewExtras = {};
  if (Array.isArray(data.bullets)) {
    const bullets = data.bullets
      .filter((t): t is string => typeof t === 'string' && !!t.trim())
      .map(t => t.trim().slice(0, 80))
      .slice(0, 6);
    if (bullets.length) extras.bullets = bullets;
  }
  if (typeof data.suggested_action === 'string') {
    const a = data.suggested_action.trim().toLowerCase();
    if (a === 'todo' || a === 'project' || a === 'keep' || a === 'archive') {
      extras.suggested_action = a;
    }
  }
  if (typeof data.draft_title === 'string' && data.draft_title.trim()) {
    extras.draft_title = data.draft_title.trim().slice(0, 50);
  }
  return extras.bullets || extras.suggested_action || extras.draft_title ? extras : undefined;
}

export async function runMemoAiReviewOnServer(id: string): Promise<MemoAiReviewServerResult | null> {
  const { appMemoAiReview } = await import('@/lib/api-app-domain');
  const data = await appMemoAiReview(id);
  const evaluation =
    typeof data.ai_evaluation === 'string'
      ? data.ai_evaluation.trim()
      : typeof data.evaluation === 'string'
        ? data.evaluation.trim()
        : '';
  const suggestions =
    typeof data.ai_suggestions === 'string'
      ? data.ai_suggestions.trim()
      : typeof data.suggestions === 'string'
        ? data.suggestions.trim()
        : '';
  if (!evaluation && !suggestions) return null;

  const prev = await getMemo(id);
  if (!prev) return null;
  const now =
    typeof data.ai_review_at === 'string' && data.ai_review_at.trim()
      ? data.ai_review_at.trim()
      : new Date().toISOString();
  const updatedAt =
    typeof data.updated_at === 'string' && data.updated_at.trim()
      ? data.updated_at.trim()
      : now;

  const db = await getDatabase();
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.runAsync(
      `UPDATE memos SET ai_evaluation = ?, ai_suggestions = ?, ai_review_at = ?, updated_at = ?,
        sync_status = CASE WHEN sync_status = 'pending_create' THEN 'pending_create' ELSE 'synced' END
       WHERE id = ?`,
      [evaluation, suggestions, now, updatedAt, id],
    );
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }

  const extras = pickMemoAiReviewExtras(data);
  return {
    ...prev,
    ...(evaluation ? { ai_evaluation: evaluation } : {}),
    ...(suggestions ? { ai_suggestions: suggestions } : {}),
    ai_review_at: now,
    updated_at: updatedAt,
    ...(extras ? { ai_extras: extras } : {}),
  };
}

export async function deleteMemo(id: string): Promise<boolean> {
  const existing = await getMemo(id);
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ sync_status: string }>(
    'SELECT sync_status FROM memos WHERE id = ? LIMIT 1',
    [id],
  );
  if (!row) return false;

  if (row.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();
      try {
        await apiDeleteRecord('memos', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('备忘删除', e);
    }
  }

  if (existing) await releaseMemoBodyImages(existing.body);
  try {
    const { softDeleteTagLinksForEntity } = await import('@/lib/repositories/tags/tag');
    await softDeleteTagLinksForEntity('memo', id);
  } catch {
    /* ignore tag cleanup errors */
  }
  await db.runAsync('DELETE FROM memos WHERE id = ?', [id]);
  invalidateInflightApiTableFetch('memos');
  return true;
}

/**
 * 将旧「维度」一次性迁成全局标签并挂到备忘上（幂等）。
 * 在 DROP memo_dimensions 前由 schema 升级调用。
 */
export async function migrateMemoDimensionsToTagsIfNeeded(db?: SQLite.SQLiteDatabase): Promise<void> {
  const database = db ?? (await getDatabase());
  const flag = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['memo_dimensions_to_tags_v1'],
  );
  if (flag?.value === '1') return;

  const tableExists = await database.getFirstAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'memo_dimensions' LIMIT 1`,
  );
  if (!tableExists) {
    await database.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
      'memo_dimensions_to_tags_v1',
      '1',
    ]);
    return;
  }

  const dims = await database.getAllAsync<{ id: string; name: string }>(
    `SELECT id, name FROM memo_dimensions WHERE sync_status != 'pending_delete'`,
  );
  if (!dims.length) {
    await database.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
      'memo_dimensions_to_tags_v1',
      '1',
    ]);
    return;
  }

  const { createTag, getMemoTags, setMemoTagIds, getTagIdsByEntity } = await import(
    '@/lib/repositories/tags/tag'
  );

  const existingTags = await getMemoTags();
  const tagIdByName = new Map(existingTags.map(t => [t.name.trim().toLowerCase(), t.id]));

  const dimToTag = new Map<string, string>();
  for (const dim of dims) {
    const name = clampTagName(dim.name);
    if (!name) continue;
    const key = name.toLowerCase();
    let tagId = tagIdByName.get(key);
    if (!tagId) {
      tagId = makeTimestampEntityId('ptag_', 8);
      await createTag({ id: tagId, name, color: '#64748B', domain: 'memo' });
      tagIdByName.set(key, tagId);
    }
    dimToTag.set(dim.id, tagId);
  }

  const memos = await database.getAllAsync<{ id: string; dimension_id: string | null }>(
    `SELECT id, dimension_id FROM memos WHERE sync_status != 'pending_delete'`,
  );
  for (const memo of memos) {
    const dimId = memo.dimension_id?.trim();
    if (!dimId) continue;
    const tagId = dimToTag.get(dimId);
    if (!tagId) continue;
    const existing = await getTagIdsByEntity('memo', memo.id);
    if (existing.includes(tagId)) continue;
    await setMemoTagIds(memo.id, [...existing, tagId]);
  }

  await database.runAsync(
    `UPDATE memos SET dimension_id = NULL, dimension = NULL WHERE dimension_id IS NOT NULL OR dimension IS NOT NULL`,
  );

  await database.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'memo_dimensions_to_tags_v1',
    '1',
  ]);
  markCloudSqliteTableDirty('tags');
  markCloudSqliteTableDirty('tag_links');
  markMemosDirty();
}

export function sortMemos(items: MemoItem[], mode: MemoSortMode = 'updated'): MemoItem[] {
  const pinRank = (m: MemoItem) => (m.is_pinned ? 0 : 1);
  return [...items].sort((a, b) => {
    const pin = pinRank(a) - pinRank(b);
    if (pin !== 0) return pin;
    if (mode === 'title') {
      const ta = memoListPreviewTitle(a);
      const tb = memoListPreviewTitle(b);
      const c = ta.localeCompare(tb, 'zh-CN');
      if (c !== 0) return c;
      return b.updated_at.localeCompare(a.updated_at);
    }
    if (mode === 'created') {
      const c = b.created_at.localeCompare(a.created_at);
      if (c !== 0) return c;
      return b.updated_at.localeCompare(a.updated_at);
    }
    return b.updated_at.localeCompare(a.updated_at);
  });
}

export function memoMatchesSearch(item: MemoItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const body = plainTextFromBody(item.body);
  return item.title.toLowerCase().includes(q) || body.toLowerCase().includes(q);
}

export function memoListPreviewTitle(row: MemoItem): string {
  const t = row.title.trim();
  if (t) return t;
  const first = plainTextFromBody(row.body).trim().split(/\n/)[0]?.trim() ?? '';
  if (first) return first.length > 48 ? `${first.slice(0, 48)}…` : first;
  return '无标题';
}

export function memoListPreviewBody(row: MemoItem): string {
  const b = plainTextFromBody(row.body).trim();
  if (!b) return '（无正文）';
  const one = b.split(/\n/)[0]!.trim();
  return one.length > 80 ? `${one.slice(0, 80)}…` : one;
}

export function memoContextForAiReview(row: MemoItem): string {
  const title = row.title.trim();
  const body = plainTextFromBody(row.body).trim();
  if (!title && !body) return '';
  const parts: string[] = [];
  const bodyLines = body ? body.split(/\n/).filter((l) => l.trim().length > 0).length : 0;
  const updatedLabel = row.updated_at
    ? new Date(row.updated_at).toLocaleString('zh-CN', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '未知';
  parts.push(
    `【元信息】标题 ${title.length} 字；正文 ${body.length} 字${bodyLines > 0 ? `（约 ${bodyLines} 段/行）` : ''}；最近更新 ${updatedLabel}`,
  );
  if (title) parts.push(`【标题】\n${title}`);
  if (body) parts.push(`【正文】\n${body}`);
  return parts.join('\n\n');
}
