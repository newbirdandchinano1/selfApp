import {
  ApiRowUploadSkippedError,
  upsertRowToApi,
  type UploadedPkRegistry,
} from '@/lib/api-row-upsert-core';
import {
  ensureProjectCategoryRefsForApiUpload,
  ensureTaskCategoryMirrorForApiUpload,
  readLocalForeignKeyRefs,
  sortProjectCategoriesForApiUpload,
} from '@/lib/cloud-sql-sync';
import { INBOX_PROJECT_CATEGORY_ID } from '@/lib/repositories/projects/constants';

export async function upsertProjectCategoriesReferencedByProjects(
  projectRows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
  pkColsByTable: Map<string, string[]>,
  uploadedPkByTable: UploadedPkRegistry,
  fkRefsByTable: Map<string, Awaited<ReturnType<typeof readLocalForeignKeyRefs>>>,
  signal?: AbortSignal,
): Promise<void> {
  await ensureProjectCategoryRefsForApiUpload(rowsByTable);
  await ensureTaskCategoryMirrorForApiUpload(rowsByTable);

  const categoryIds = new Set<string>();
  for (const project of projectRows) {
    const cid = project.category_id;
    if (cid != null && cid !== '') categoryIds.add(String(cid));
  }
  categoryIds.add(INBOX_PROJECT_CATEGORY_ID);

  const categoryRows = sortProjectCategoriesForApiUpload(rowsByTable.get('project_categories') ?? []);
  const categoryPkCols = pkColsByTable.get('project_categories') ?? ['id'];
  const uploadedCategories = uploadedPkByTable.get('project_categories') ?? new Set<string>();
  uploadedPkByTable.set('project_categories', uploadedCategories);

  for (const cid of categoryIds) {
    const categoryRow = categoryRows.find(c => String(c.id) === cid);
    if (!categoryRow) continue;
    await upsertRowToApi('project_categories', categoryRow, categoryPkCols, {
      signal,
      uploadedPkByTable,
      fkRefs: fkRefsByTable.get('project_categories') ?? [],
      rowsByTable,
      pkColsByTable,
      fkRefsByTable,
    });
    uploadedCategories.add(cid);
  }
}

export async function upsertTaskCategoriesReferencedByTasks(
  taskRows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
  pkColsByTable: Map<string, string[]>,
  uploadedPkByTable: UploadedPkRegistry,
  fkRefsByTable: Map<string, Awaited<ReturnType<typeof readLocalForeignKeyRefs>>>,
  signal?: AbortSignal,
): Promise<void> {
  await ensureProjectCategoryRefsForApiUpload(rowsByTable);
  await ensureTaskCategoryMirrorForApiUpload(rowsByTable);

  const categoryIds = new Set<string>();
  for (const task of taskRows) {
    const cid = task.category_id;
    if (cid != null && cid !== '') categoryIds.add(String(cid));
  }
  categoryIds.add(INBOX_PROJECT_CATEGORY_ID);

  const categoryRows = rowsByTable.get('task_categories') ?? [];
  const categoryPkCols = pkColsByTable.get('task_categories') ?? ['id'];
  const uploadedCategories = uploadedPkByTable.get('task_categories') ?? new Set<string>();
  uploadedPkByTable.set('task_categories', uploadedCategories);

  for (const cid of categoryIds) {
    const categoryRow = categoryRows.find(c => String(c.id) === cid);
    if (!categoryRow) continue;
    try {
      await upsertRowToApi('task_categories', categoryRow, categoryPkCols, {
        signal,
        uploadedPkByTable,
        fkRefs: fkRefsByTable.get('task_categories') ?? [],
        rowsByTable,
        pkColsByTable,
        fkRefsByTable,
      });
      uploadedCategories.add(cid);
    } catch (e) {
      if (e instanceof ApiRowUploadSkippedError) {
        if (__DEV__) console.warn('[api-sync] 预上传 task_categories 跳过', cid, e.message);
        continue;
      }
      throw e;
    }
  }
}

export async function upsertFinanceAccountsReferencedByTransactions(
  txnRows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
  pkColsByTable: Map<string, string[]>,
  uploadedPkByTable: UploadedPkRegistry,
  fkRefsByTable: Map<string, Awaited<ReturnType<typeof readLocalForeignKeyRefs>>>,
  signal?: AbortSignal,
): Promise<void> {
  const accountIds = new Set<string>();
  for (const txn of txnRows) {
    const aid = txn.account_id;
    if (aid != null && aid !== '') accountIds.add(String(aid));
  }
  if (accountIds.size === 0) return;

  const accountRows = rowsByTable.get('finance_accounts') ?? [];
  const accountPkCols = pkColsByTable.get('finance_accounts') ?? ['id'];
  const uploadedAccounts = uploadedPkByTable.get('finance_accounts') ?? new Set<string>();
  uploadedPkByTable.set('finance_accounts', uploadedAccounts);

  const { getDatabase } = await import('@/lib/database');
  const db = await getDatabase();

  for (const aid of accountIds) {
    if (uploadedAccounts.has(aid)) continue;
    let accountRow = accountRows.find(a => String(a.id) === aid);
    if (!accountRow && db) {
      // bundle 可能漏带已 synced 账户：再读一次本地，避免流水先上传导致服务端「账户不存在」
      const fresh = await db.getFirstAsync<Record<string, unknown>>(
        'SELECT * FROM finance_accounts WHERE id = ? AND sync_status != ? LIMIT 1',
        [aid, 'pending_delete'],
      );
      if (fresh) {
        accountRow = fresh;
        accountRows.push(fresh);
        rowsByTable.set('finance_accounts', accountRows);
      }
    }
    if (!accountRow) {
      // 本地缺账户行时不阻断流水上传：账户权威在服务端；余额校正等写路径已直连专用接口。
      // 若服务端也无该账户，后续 POST 流水会返回明确错误。
      if (__DEV__) {
        console.warn(
          '[api-sync] 关联账户本地不存在，假定服务端已有，跳过预传',
          aid,
        );
      }
      uploadedAccounts.add(aid);
      continue;
    }
    try {
      await upsertRowToApi('finance_accounts', accountRow, accountPkCols, {
        signal,
        uploadedPkByTable,
        fkRefs: fkRefsByTable.get('finance_accounts') ?? [],
        rowsByTable,
        pkColsByTable,
        fkRefsByTable,
      });
      uploadedAccounts.add(aid);
    } catch (e) {
      if (e instanceof ApiRowUploadSkippedError) {
        if (__DEV__) console.warn('[api-sync] 预上传 finance_accounts 跳过', aid, e.message);
        // 跳过会导致后续流水在服务端报「账户不存在」；必须失败以便重试
        throw new Error(
          `关联账户「${String(accountRow.name ?? aid)}」未能同步到服务器：${e.message}`,
        );
      }
      throw e;
    }
  }
}

export async function upsertHabitsReferencedByCheckIns(
  checkInRows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
  pkColsByTable: Map<string, string[]>,
  uploadedPkByTable: UploadedPkRegistry,
  fkRefsByTable: Map<string, Awaited<ReturnType<typeof readLocalForeignKeyRefs>>>,
  signal?: AbortSignal,
): Promise<void> {
  const habitIds = new Set<string>();
  for (const row of checkInRows) {
    const hid = row.habit_id;
    if (hid != null && hid !== '') habitIds.add(String(hid));
  }
  if (habitIds.size === 0) return;

  const habitRows = rowsByTable.get('habits') ?? [];
  const habitPkCols = pkColsByTable.get('habits') ?? ['id'];
  const uploadedHabits = uploadedPkByTable.get('habits') ?? new Set<string>();
  uploadedPkByTable.set('habits', uploadedHabits);

  for (const hid of habitIds) {
    if (uploadedHabits.has(hid)) continue;
    const habitRow = habitRows.find(h => String(h.id) === hid);
    if (!habitRow) continue;
    try {
      await upsertRowToApi('habits', habitRow, habitPkCols, {
        signal,
        uploadedPkByTable,
        fkRefs: fkRefsByTable.get('habits') ?? [],
        rowsByTable,
        pkColsByTable,
        fkRefsByTable,
      });
      uploadedHabits.add(hid);
    } catch (e) {
      if (e instanceof ApiRowUploadSkippedError) {
        if (__DEV__) console.warn('[api-sync] 预上传 habits 跳过', hid, e.message);
        continue;
      }
      throw e;
    }
  }
}

export async function upsertProjectsReferencedByTasks(
  taskRows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
  pkColsByTable: Map<string, string[]>,
  uploadedPkByTable: UploadedPkRegistry,
  fkRefsByTable: Map<string, Awaited<ReturnType<typeof readLocalForeignKeyRefs>>>,
  signal?: AbortSignal,
): Promise<void> {
  const projectIds = new Set<string>();
  for (const task of taskRows) {
    const pid = task.project_id;
    if (pid != null && pid !== '') projectIds.add(String(pid));
  }
  if (projectIds.size === 0) return;

  const projectRows = rowsByTable.get('projects') ?? [];
  const projectPkCols = pkColsByTable.get('projects') ?? ['id'];
  const uploadedProjects = uploadedPkByTable.get('projects') ?? new Set<string>();
  uploadedPkByTable.set('projects', uploadedProjects);

  for (const pid of projectIds) {
    const projectRow = projectRows.find(p => String(p.id) === pid);
    if (!projectRow) continue;
    await upsertRowToApi('projects', projectRow, projectPkCols, {
      signal,
      uploadedPkByTable,
      fkRefs: fkRefsByTable.get('projects') ?? [],
      rowsByTable,
      pkColsByTable,
      fkRefsByTable,
    });
    uploadedProjects.add(pid);
  }
}

/** 子任务上传前先确保 parent_task_id 指向的父任务已入库（含 pending 父任务） */
export async function upsertParentTasksReferencedByTasks(
  taskRows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
  pkColsByTable: Map<string, string[]>,
  uploadedPkByTable: UploadedPkRegistry,
  fkRefsByTable: Map<string, Awaited<ReturnType<typeof readLocalForeignKeyRefs>>>,
  signal?: AbortSignal,
): Promise<void> {
  const parentIds = new Set<string>();
  for (const task of taskRows) {
    const pid = task.parent_task_id;
    if (pid != null && pid !== '') parentIds.add(String(pid));
  }
  if (parentIds.size === 0) return;

  const taskTableRows = rowsByTable.get('tasks') ?? [];
  const taskPkCols = pkColsByTable.get('tasks') ?? ['id'];
  const uploadedTasks = uploadedPkByTable.get('tasks') ?? new Set<string>();
  uploadedPkByTable.set('tasks', uploadedTasks);

  for (const pid of parentIds) {
    if (uploadedTasks.has(pid)) continue;
    const parentRow = taskTableRows.find(t => String(t.id) === pid);
    if (!parentRow) continue;
    await upsertRowToApi('tasks', parentRow, taskPkCols, {
      signal,
      uploadedPkByTable,
      fkRefs: fkRefsByTable.get('tasks') ?? [],
      rowsByTable,
      pkColsByTable,
      fkRefsByTable,
    });
    uploadedTasks.add(pid);
  }
}
