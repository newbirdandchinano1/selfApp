import {
  ensureLocalRowPresent,
  readLocalRowForWrite,
  requireLocalRowForWrite,
} from '@/lib/api-local-row';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { getDatabase } from '../../database.native';
import type {
  CreateTagInput,
  TagDomain,
  TagEntityType,
  TagLinkRow,
  TagRow,
  UpdateTagInput,
} from './tag.types';
import { DEFAULT_TAG_COLOR } from './tag.types';

function sqlLocalNow(): string {
  return formatTaskAuditDatetimeLocal();
}

const ENTITY_TABLE: Record<TagEntityType, string> = {
  project: 'projects',
  habit: 'habits',
  task: 'tasks',
  memo: 'memos',
};

function normalizeTagName(name: string): string {
  return name.trim();
}

/** 保证返回 #RRGGBB；非法/空值回退默认色（读库与芯片渲染共用） */
export function normalizeTagColor(color: string | null | undefined): string {
  const raw = (color ?? '').trim();
  // 已是 #RRGGBBAA 时只取 RGB，避免 UI 再拼 alpha 变成非法色
  if (/^#[0-9A-Fa-f]{8}$/.test(raw)) return raw.slice(0, 7).toUpperCase();
  if (/^#[0-9A-Fa-f]{6}$/.test(raw)) return raw.toUpperCase();
  return DEFAULT_TAG_COLOR;
}

/** 在规范化后的 #RRGGBB 上追加两位 hex alpha，供芯片半透明底/边 */
export function tagColorWithAlpha(color: string | null | undefined, alphaHex: string): string {
  const base = normalizeTagColor(color);
  const a = String(alphaHex ?? '')
    .replace(/[^0-9A-Fa-f]/g, '')
    .slice(0, 2)
    .padEnd(2, '0')
    .toUpperCase();
  return `${base}${a}`;
}

function normalizeTagWeight(weight: number | null | undefined): number {
  if (typeof weight !== 'number' || !Number.isFinite(weight)) return 0;
  return Math.max(-9999, Math.min(9999, Math.round(weight)));
}

export function normalizeTagDomain(domain: string | null | undefined): TagDomain {
  return domain === 'memo' ? 'memo' : 'task';
}

/**
 * 按关联实体修复 domain：仅挂在备忘录上的标签归为 memo；
 * 已挂项目/习惯/待办的保持 task。幂等，可在同步灌库后调用。
 * 启动超时未迁完 domain 列时会先补列；补列失败则静默跳过，不阻断备忘列表打开。
 */
export async function repairTagDomainsFromLinks(): Promise<number> {
  const db = await getDatabase();
  try {
    const { ensureColumn } = await import('@/lib/database/migrate-util');
    await ensureColumn(db, 'tags', 'domain', `TEXT NOT NULL DEFAULT 'task'`);
  } catch (e) {
    if (__DEV__) console.warn('[tags] ensure domain column failed', e);
    return 0;
  }

  try {
    await db.runAsync(
      `UPDATE tags SET domain = 'task'
       WHERE domain IS NULL OR trim(domain) = '' OR domain NOT IN ('task', 'memo')`,
    );
  } catch (e) {
    if (__DEV__) console.warn('[tags] normalize domain failed', e);
    return 0;
  }

  // P3.5：需要改 domain 的走 updateTag（A），禁止本地翻 pending_update
  let rows: { id: string }[] = [];
  try {
    rows =
      (await db.getAllAsync<{ id: string }>(
        `SELECT id FROM tags
         WHERE sync_status != 'pending_delete'
           AND (domain IS NULL OR domain != 'memo')
           AND id IN (
             SELECT DISTINCT tl.tag_id
             FROM tag_links tl
             WHERE tl.sync_status != 'pending_delete'
               AND tl.entity_type = 'memo'
               AND tl.tag_id NOT IN (
                 SELECT DISTINCT tl2.tag_id
                 FROM tag_links tl2
                 WHERE tl2.sync_status != 'pending_delete'
                   AND tl2.entity_type IN ('project', 'habit', 'task')
               )
           )`,
      )) ?? [];
  } catch (e) {
    if (__DEV__) console.warn('[tags] select domain repair candidates failed', e);
    return 0;
  }

  let changed = 0;
  for (const row of rows) {
    try {
      await updateTag(row.id, { domain: 'memo' });
      changed += 1;
    } catch (e) {
      if (__DEV__) console.warn('[tags] repair domain via API failed', row.id, e);
    }
  }
  return changed;
}

function sortTagsByWeightDesc(rows: TagRow[]): TagRow[] {
  return [...rows].sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    const nameCmp = a.name.localeCompare(b.name, 'zh-CN');
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });
}

function coerceTagRow(row: TagRow): TagRow {
  return {
    ...row,
    color: normalizeTagColor(row.color),
    domain: normalizeTagDomain(row.domain),
    weight: typeof row.weight === 'number' ? row.weight : Number(row.weight) || 0,
  };
}

async function readLocalTagsVisible(): Promise<TagRow[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TagRow>(
    `SELECT * FROM tags WHERE sync_status != 'pending_delete'`,
  );
  return (rows ?? []).map(coerceTagRow);
}

export async function createTag(input: CreateTagInput) {
  const name = normalizeTagName(input.name);
  if (!name) throw new Error('标签名称不能为空');

  const existing = await readLocalRowForWrite<TagRow>('tags', input.id);
  if (existing) return;

  const domain = normalizeTagDomain(input.domain);
  const nowLocal = sqlLocalNow();
  const payloadBase = {
    id: input.id,
    name,
    color: normalizeTagColor(input.color),
    description: input.description?.trim() || null,
    weight: normalizeTagWeight(input.weight),
    domain,
    created_at: nowLocal,
    updated_at: nowLocal,
    extra_data: input.extra_data ?? null,
  };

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

  const payload = attachPushOccFields(payloadBase);
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('tags', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>('tags', input.id, payload);
    }
    assertCrudRowPersisted(serverRow, '标签');
    await hydrateLocalFromServerRow('tags', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('标签', e);
  }
  invalidateInflightApiTableFetch('tags');
}

/** @param domain 传入则只返回该域；不传则返回全部（兼容旧调用） */
export async function getTags(domain?: TagDomain) {
  const rows = await readLocalTagsVisible();
  const filtered =
    domain === undefined ? rows : rows.filter((t) => normalizeTagDomain(t.domain) === domain);
  return sortTagsByWeightDesc(filtered);
}

/** 按域过滤标签列表（选择器防御：避免误传跨域标签） */
export function filterTagsByDomain(tags: TagRow[], domain: TagDomain): TagRow[] {
  const target = normalizeTagDomain(domain);
  return tags.filter((t) => normalizeTagDomain(t.domain) === target);
}

export async function getTagById(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<TagRow>(
    `SELECT * FROM tags WHERE id = ? AND sync_status != 'pending_delete' LIMIT 1`,
    [id],
  );
  return row ? coerceTagRow(row) : null;
}

export async function getTagsByIds(ids: string[]): Promise<TagRow[]> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  if (unique.length === 0) return [];
  const db = await getDatabase();
  const placeholders = unique.map(() => '?').join(',');
  const rows = await db.getAllAsync<TagRow>(
    `SELECT * FROM tags WHERE id IN (${placeholders}) AND sync_status != 'pending_delete'`,
    unique,
  );
  return sortTagsByWeightDesc((rows ?? []).map(coerceTagRow));
}

export async function isTagNameDuplicate(
  name: string,
  excludeId?: string,
  domain: TagDomain = 'task',
) {
  const normalized = normalizeTagName(name).toLowerCase();
  if (!normalized) return false;
  const rows = await readLocalTagsVisible();
  const targetDomain = normalizeTagDomain(domain);
  return rows.some(
    (t) =>
      t.id !== excludeId &&
      normalizeTagDomain(t.domain) === targetDomain &&
      String(t.name ?? '')
        .trim()
        .toLowerCase() === normalized,
  );
}

export async function updateTag(id: string, input: UpdateTagInput) {
  const db = await getDatabase();
  const current = await requireLocalRowForWrite<TagRow>('tags', id);
  const nextName = input.name !== undefined ? normalizeTagName(input.name) : current.name;
  if (!nextName) throw new Error('标签名称不能为空');

  const nowLocal = sqlLocalNow();
  const nextColor =
    input.color !== undefined ? normalizeTagColor(input.color) : current.color;
  const nextDescription =
    input.description !== undefined
      ? input.description?.trim() || null
      : current.description;
  const nextWeight =
    input.weight !== undefined ? normalizeTagWeight(input.weight) : current.weight;
  const nextDomain =
    input.domain !== undefined
      ? normalizeTagDomain(input.domain)
      : normalizeTagDomain(current.domain);
  const nextExtra =
    input.extra_data !== undefined ? input.extra_data : current.extra_data;

  const {
    ensureApiLoggedIn,
    apiUpdateRecord,
    apiCreateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM tags WHERE id = ? LIMIT 1`, [id]);

  const payload = attachPushOccFields({
    id,
    name: nextName,
    color: nextColor,
    description: nextDescription,
    weight: nextWeight,
    domain: nextDomain,
    extra_data: nextExtra,
    created_at: current.created_at,
    updated_at: nowLocal,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('tags', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('tags', id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('tags', id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('tags', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '标签');
    await hydrateLocalFromServerRow('tags', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('标签', e);
  }
  invalidateInflightApiTableFetch('tags');
}

export async function deleteTag(id: string) {
  const current = await requireLocalRowForWrite<TagRow>('tags', id);
  const db = await getDatabase();

  if (current.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();
      // 后端删 tags 会级联硬删 tag_links
      try {
        await apiDeleteRecord('tags', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('标签删除', e);
    }
  }

  await db.runAsync(`DELETE FROM tag_links WHERE tag_id = ?`, [id]);
  await db.runAsync(`DELETE FROM tags WHERE id = ?`, [id]);
  invalidateInflightApiTableFetch('tags');
  invalidateInflightApiTableFetch('tag_links');
}

/** 删除实体时同步删标签关联（server-first） */
export async function softDeleteTagLinksForEntity(
  entityType: TagEntityType,
  entityId: string,
): Promise<void> {
  const db = await getDatabase();
  const links =
    (await db.getAllAsync<TagLinkRow>(
      `SELECT * FROM tag_links
       WHERE entity_type = ? AND entity_id = ? AND sync_status != 'pending_delete'`,
      [entityType, entityId],
    )) ?? [];

  if (links.length === 0) return;

  const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');

  try {
    await ensureApiLoggedIn();
    for (const link of links) {
      if (link.sync_status === 'pending_create') continue;
      try {
        await apiDeleteRecord('tag_links', link.id);
      } catch (e) {
        if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
        throw e;
      }
    }
  } catch (e) {
    throw formatServerFirstWriteError('标签关联删除', e);
  }

  await db.runAsync(
    `DELETE FROM tag_links WHERE entity_type = ? AND entity_id = ?`,
    [entityType, entityId],
  );
  invalidateInflightApiTableFetch('tag_links');
}

export async function getTagIdsByEntity(
  entityType: TagEntityType,
  entityId: string,
): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ tag_id: string }>(
    `SELECT tag_id FROM tag_links
     WHERE entity_type = ? AND entity_id = ? AND sync_status != 'pending_delete'`,
    [entityType, entityId],
  );
  return (rows ?? []).map((r) => r.tag_id);
}

export async function getTagsByEntity(
  entityType: TagEntityType,
  entityId: string,
): Promise<TagRow[]> {
  const ids = await getTagIdsByEntity(entityType, entityId);
  if (ids.length === 0) return [];
  return getTagsByIds(ids);
}

export async function getTagsByEntityIds(
  entityType: TagEntityType,
  entityIds: string[],
): Promise<Map<string, TagRow[]>> {
  const result = new Map<string, TagRow[]>();
  const unique = [...new Set(entityIds.map((id) => id.trim()).filter(Boolean))];
  for (const id of unique) result.set(id, []);
  if (unique.length === 0) return result;

  const db = await getDatabase();
  const placeholders = unique.map(() => '?').join(',');
  const links = await db.getAllAsync<TagLinkRow>(
    `SELECT * FROM tag_links
     WHERE entity_type = ? AND entity_id IN (${placeholders}) AND sync_status != 'pending_delete'`,
    [entityType, ...unique],
  );
  if (!links?.length) return result;

  const tagIds = [...new Set(links.map((l) => l.tag_id))];
  const tags = await getTagsByIds(tagIds);
  const tagById = new Map(tags.map((t) => [t.id, t]));

  for (const link of links) {
    const tag = tagById.get(link.tag_id);
    if (!tag) continue;
    const list = result.get(link.entity_id) ?? [];
    // 重复 tag_links 会导致列表 key 冲突并在原生侧抛渲染错误
    if (list.some((t) => t.id === tag.id)) continue;
    list.push(tag);
    result.set(link.entity_id, list);
  }

  for (const [entityId, list] of result) {
    result.set(entityId, sortTagsByWeightDesc(list));
  }
  return result;
}

export async function setEntityTagIds(
  entityType: TagEntityType,
  entityId: string,
  tagIds: string[],
): Promise<void> {
  await ensureLocalRowPresent(ENTITY_TABLE[entityType], entityId);
  const db = await getDatabase();
  const desiredDomain: TagDomain = entityType === 'memo' ? 'memo' : 'task';

  const uniqueDesired = [...new Set(tagIds.map((id) => id.trim()).filter(Boolean))];

  const existingLinks =
    (await db.getAllAsync<TagLinkRow>(
      `SELECT * FROM tag_links
       WHERE entity_type = ? AND entity_id = ? AND sync_status != 'pending_delete'`,
      [entityType, entityId],
    )) ?? [];
  const existingByTagId = new Map(existingLinks.map((l) => [l.tag_id, l]));

  const candidateTags = await getTagsByIds(uniqueDesired);
  const tagById = new Map(candidateTags.map((t) => [t.id, t]));

  // 严格分域：只保留本域标签；跨域历史关联在保存时摘掉
  const finalIds = uniqueDesired.filter((id) => {
    const tag = tagById.get(id);
    if (!tag) return false;
    return normalizeTagDomain(tag.domain) === desiredDomain;
  });
  const finalSet = new Set(finalIds);

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiDeleteRecord,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  try {
    await ensureApiLoggedIn();

    for (const link of existingLinks) {
      if (finalSet.has(link.tag_id)) continue;
      if (link.sync_status !== 'pending_create') {
        try {
          await apiDeleteRecord('tag_links', link.id);
        } catch (e) {
          if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) throw e;
        }
      }
      await db.runAsync(`DELETE FROM tag_links WHERE id = ?`, [link.id]);
    }

    for (const tagId of finalIds) {
      if (existingByTagId.has(tagId)) continue;
      await ensureLocalRowPresent('tags', tagId);
      const nowLocal = sqlLocalNow();
      const linkId = makeTimestampEntityId('tl_', 8);
      const payload = attachPushOccFields({
        id: linkId,
        entity_type: entityType,
        entity_id: entityId,
        tag_id: tagId,
        created_at: nowLocal,
        updated_at: nowLocal,
      });
      delete payload.sync_status;
      const serverRow = await apiCreateRecord<Record<string, unknown>>('tag_links', payload);
      assertCrudRowPersisted(serverRow, '标签关联');
      await hydrateLocalFromServerRow('tag_links', serverRow);
    }
  } catch (e) {
    throw formatServerFirstWriteError('标签关联', e);
  }

  invalidateInflightApiTableFetch('tag_links');
}

// —— 项目侧薄封装（保持旧调用方 API）——

export async function createProjectTag(input: CreateTagInput) {
  return createTag({ ...input, domain: 'task' });
}

export async function getProjectTags() {
  return getTags('task');
}

export async function getMemoTags() {
  return getTags('memo');
}

export async function createMemoTag(input: CreateTagInput) {
  return createTag({ ...input, domain: 'memo' });
}

export async function getProjectTagById(id: string) {
  return getTagById(id);
}

export async function isProjectTagNameDuplicate(name: string, excludeId?: string) {
  return isTagNameDuplicate(name, excludeId, 'task');
}

export async function isMemoTagNameDuplicate(name: string, excludeId?: string) {
  return isTagNameDuplicate(name, excludeId, 'memo');
}

export async function updateProjectTag(id: string, input: UpdateTagInput) {
  return updateTag(id, input);
}

export async function deleteProjectTag(id: string) {
  return deleteTag(id);
}

export async function softDeleteProjectTagLinksForProject(projectId: string) {
  return softDeleteTagLinksForEntity('project', projectId);
}

export async function getTagIdsByProjectId(projectId: string): Promise<string[]> {
  return getTagIdsByEntity('project', projectId);
}

export async function getTagsByProjectId(projectId: string): Promise<TagRow[]> {
  return getTagsByEntity('project', projectId);
}

export async function getTagsByProjectIds(
  projectIds: string[],
): Promise<Map<string, TagRow[]>> {
  return getTagsByEntityIds('project', projectIds);
}

export async function setProjectTagIds(projectId: string, tagIds: string[]) {
  return setEntityTagIds('project', projectId, tagIds);
}

export async function setHabitTagIds(habitId: string, tagIds: string[]) {
  return setEntityTagIds('habit', habitId, tagIds);
}

export async function setTaskTagIds(taskId: string, tagIds: string[]) {
  return setEntityTagIds('task', taskId, tagIds);
}

export async function setMemoTagIds(memoId: string, tagIds: string[]) {
  return setEntityTagIds('memo', memoId, tagIds);
}
