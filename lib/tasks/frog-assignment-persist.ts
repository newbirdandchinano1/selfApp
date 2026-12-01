/**
 * 青蛙指派落库 / API 写入（4.B.4：从 frog-assignment 迁出）。
 * 纯 extra_data 解析合并见 `@/lib/frog-assignment`。
 */
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import {
  beginCloudSqliteDirtyIgnoreBatch,
  endCloudSqliteDirtyIgnoreBatch,
} from '@/lib/cloud-sql-dirty-track';
import { getDatabase } from '@/lib/database';
import {
  clearFrogAssignedOn,
  mergeFrogAssignedOn,
  removeFrogAssignedOn,
} from '@/lib/tasks/frog-assignment';
import { persistProjectPatchToApi } from '@/lib/tasks/project-api-write';
import { persistTaskPatchToApi } from '@/lib/tasks/task-api-write';

/**
 * 服务端 frog-assign 已写入 extra_data 后回写本地。
 * 不改 sync_status（避免 synced→pending_update 再推一份过期 extra 把指派打回）。
 */
export async function applyServerFrogExtraLocally(
  kind: 'task' | 'project',
  id: string,
  extraData: string | null,
  updatedAt?: string | null,
): Promise<void> {
  const db = await getDatabase();
  if (!db) return;
  const table = kind === 'project' ? 'projects' : 'tasks';
  const now = (updatedAt && String(updatedAt).trim()) || formatTaskAuditDatetimeLocal();
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.runAsync(
      `UPDATE ${table}
          SET extra_data = ?,
              updated_at = ?
        WHERE id = ?
          AND sync_status != 'pending_delete'`,
      [extraData, now, id],
    );
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
  invalidateInflightApiTableFetch(table);
}

/** 直接 PATCH 后端更新任务 extra_data；成功后 best-effort 同步本地库 */
export async function persistTaskFrogExtraToApi(
  taskId: string,
  extraData: string | null,
  taskRowSnapshot?: Record<string, unknown> | null,
): Promise<void> {
  await persistTaskPatchToApi(taskId, { extra_data: extraData }, taskRowSnapshot);
}

/** 直接 PATCH 后端更新项目 extra_data */
export async function persistProjectFrogExtraToApi(
  projectId: string,
  extraData: string | null,
  projectRowSnapshot?: Record<string, unknown> | null,
): Promise<void> {
  await persistProjectPatchToApi(projectId, { extra_data: extraData }, projectRowSnapshot);
}

/** 指派为今日/明日青蛙（API 写入 + 本地同步；累加指派日） */
export async function assignFrogToApi(
  taskId: string,
  extraData: string | null,
  frogAssignedOn: string,
  taskRowSnapshot?: Record<string, unknown> | null,
): Promise<void> {
  await persistTaskFrogExtraToApi(
    taskId,
    mergeFrogAssignedOn(extraData, frogAssignedOn),
    taskRowSnapshot,
  );
}

/** 取消青蛙指派；传入 ymd 时仅移除该日，否则清除全部 */
export async function unassignFrogFromApi(
  taskId: string,
  extraData: string | null,
  taskRowSnapshot?: Record<string, unknown> | null,
  ymd?: string,
): Promise<void> {
  const next = ymd ? removeFrogAssignedOn(extraData, ymd) : clearFrogAssignedOn(extraData);
  await persistTaskFrogExtraToApi(taskId, next, taskRowSnapshot);
}

/** 将无子任务项目指派为今日/明日青蛙 */
export async function assignProjectFrogToApi(
  projectId: string,
  extraData: string | null,
  frogAssignedOn: string,
  projectRowSnapshot?: Record<string, unknown> | null,
): Promise<void> {
  await persistProjectFrogExtraToApi(
    projectId,
    mergeFrogAssignedOn(extraData, frogAssignedOn),
    projectRowSnapshot,
  );
}

/** 取消项目的青蛙指派；传入 ymd 时仅移除该日 */
export async function unassignProjectFrogFromApi(
  projectId: string,
  extraData: string | null,
  projectRowSnapshot?: Record<string, unknown> | null,
  ymd?: string,
): Promise<void> {
  const next = ymd ? removeFrogAssignedOn(extraData, ymd) : clearFrogAssignedOn(extraData);
  await persistProjectFrogExtraToApi(projectId, next, projectRowSnapshot);
}
