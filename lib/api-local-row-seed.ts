import { readLocalRowForWrite } from '@/lib/api-local-row';
import { isApiRecordKnownMissing } from '@/lib/api-record-missing-cache';
import { ensureTaskCategoryMirrorLocally } from '@/lib/repositories/tasks/task-category-mirror';

function strId(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export type SanitizeSeedOptions = {
  /**
   * 为 false 时不按需拉父行（同步 apply 用），避免增量风暴打满请求队列。
   * 默认 true，供 REST 落库写路径补齐外键。
   */
  allowNetwork?: boolean;
};

async function ensureFkPresent(
  table: string,
  pkValue: string,
  allowNetwork: boolean,
): Promise<boolean> {
  if (isApiRecordKnownMissing(table, pkValue)) return false;
  if (!allowNetwork) {
    return (await readLocalRowForWrite(table, pkValue)) != null;
  }
  const { ensureLocalRowPresent } = await import('@/lib/api-local-row');
  return ensureLocalRowPresent(table, pkValue);
}

/**
 * 父行确认缺失（负缓存或本轮已联网拉取失败）时置空 FK；
 * 仅本地未命中且未联网时仍保留，避免离线/批量 apply 误清。
 */
function shouldNullifyMissingFk(
  parentTable: string,
  pkValue: string,
  allowNetwork: boolean,
): boolean {
  if (!pkValue) return true;
  if (isApiRecordKnownMissing(parentTable, pkValue)) return true;
  return allowNetwork;
}

/** 将 REST 行写入本地前，先确保外键目标存在并修正无效引用，避免 FK 约束失败。 */
export async function sanitizeRowForLocalSeed(
  table: string,
  row: Record<string, unknown>,
  opts?: SanitizeSeedOptions,
): Promise<Record<string, unknown>> {
  const allowNetwork = opts?.allowNetwork !== false;
  if (table === 'tasks') {
    return sanitizeTaskRowForLocalSeed(row, allowNetwork);
  }
  if (table === 'projects') {
    return sanitizeProjectRowForLocalSeed(row, allowNetwork);
  }
  if (table === 'finance_transactions') {
    return sanitizeFinanceTransactionRowForLocalSeed(row, allowNetwork);
  }
  if (table === 'finance_scheduled_expenses') {
    return sanitizeFinanceScheduledExpenseRowForLocalSeed(row, allowNetwork);
  }
  if (table === 'memos') {
    return sanitizeMemoRowForLocalSeed(row);
  }
  if (table === 'recipe_items') {
    return sanitizeRecipeItemRowForLocalSeed(row, allowNetwork);
  }
  if (table === 'wardrobe_items') {
    return sanitizeWardrobeItemRowForLocalSeed(row);
  }
  if (
    table === 'wardrobe_outfits' ||
    table === 'wardrobe_closets' ||
    table === 'wardrobe_categories' ||
    table === 'wardrobe_occasions' ||
    table === 'wardrobe_outfit_items' ||
    table === 'wardrobe_wear_logs' ||
    table === 'wardrobe_option_values' ||
    table === 'wardrobe_body_profile'
  ) {
    return sanitizeWardrobeGenericRowForLocalSeed(row);
  }
  if (table === 'health_records') {
    return sanitizeHealthRecordRowForLocalSeed(row, allowNetwork);
  }
  if (table === 'habit_check_ins') {
    return sanitizeHabitCheckInRowForLocalSeed(row, allowNetwork);
  }
  if (table === 'wish_board_items') {
    return sanitizeWishBoardItemRowForLocalSeed(row);
  }
  return row;
}

async function sanitizeTaskRowForLocalSeed(
  row: Record<string, unknown>,
  allowNetwork: boolean,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  const parentId = strId(next.parent_task_id);
  const projectId = strId(next.project_id);
  const categoryId = strId(next.category_id);

  if (parentId) {
    const parentReady = await ensureFkPresent('tasks', parentId, allowNetwork);
    if (!parentReady && shouldNullifyMissingFk('tasks', parentId, allowNetwork)) {
      next.parent_task_id = null;
    }
  } else {
    next.parent_task_id = null;
  }

  if (projectId) {
    const projectReady = await ensureFkPresent('projects', projectId, allowNetwork);
    if (!projectReady) {
      next.project_id = shouldNullifyMissingFk('projects', projectId, allowNetwork)
        ? null
        : projectId;
    }
  } else {
    next.project_id = null;
  }

  if (categoryId) {
    let categoryReady = await ensureFkPresent('task_categories', categoryId, allowNetwork);
    if (
      !categoryReady &&
      allowNetwork &&
      !isApiRecordKnownMissing('project_categories', categoryId)
    ) {
      // task 表可能 404，权威分类仍在 project_categories
      categoryReady = await ensureTaskCategoryMirrorLocally(categoryId);
    }
    if (!categoryReady) {
      const projectSideGone = isApiRecordKnownMissing('project_categories', categoryId);
      // 双侧确认缺失，或本轮已联网仍补不齐 → 置空；离线仅本地未命中则保留
      if (projectSideGone || allowNetwork) {
        next.category_id = null;
      } else {
        next.category_id = categoryId;
      }
    }
  } else {
    next.category_id = null;
  }

  return next;
}

async function sanitizeProjectRowForLocalSeed(
  row: Record<string, unknown>,
  allowNetwork: boolean,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  const categoryId = strId(next.category_id);

  if (categoryId) {
    const categoryReady = await ensureFkPresent('project_categories', categoryId, allowNetwork);
    if (!categoryReady) {
      next.category_id = shouldNullifyMissingFk('project_categories', categoryId, allowNetwork)
        ? null
        : categoryId;
    }
  } else {
    next.category_id = null;
  }

  const priorityRaw = next.priority;
  const priorityNum =
    typeof priorityRaw === 'number'
      ? priorityRaw
      : typeof priorityRaw === 'string' && priorityRaw.trim() !== ''
        ? Number(priorityRaw)
        : 0;
  next.priority = Number.isFinite(priorityNum) ? Math.max(0, Math.min(4, Math.trunc(priorityNum))) : 0;

  return next;
}

async function preserveFkColumnWhenMissing(
  next: Record<string, unknown>,
  column: string,
  parentTable: string,
  allowNetwork: boolean,
): Promise<void> {
  const id = strId(next[column]);
  if (!id) {
    next[column] = null;
    return;
  }
  const ready = await ensureFkPresent(parentTable, id, allowNetwork);
  if (!ready) {
    next[column] = shouldNullifyMissingFk(parentTable, id, allowNetwork) ? null : id;
  }
}

async function sanitizeFinanceTransactionRowForLocalSeed(
  row: Record<string, unknown>,
  allowNetwork: boolean,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  await preserveFkColumnWhenMissing(next, 'flow_category_id', 'finance_flow_categories', allowNetwork);
  await preserveFkColumnWhenMissing(next, 'account_id', 'finance_accounts', allowNetwork);
  return next;
}

async function sanitizeFinanceScheduledExpenseRowForLocalSeed(
  row: Record<string, unknown>,
  allowNetwork: boolean,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  await preserveFkColumnWhenMissing(next, 'flow_category_id', 'finance_flow_categories', allowNetwork);
  await preserveFkColumnWhenMissing(next, 'account_id', 'finance_accounts', allowNetwork);
  return next;
}

async function sanitizeMemoRowForLocalSeed(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const next = { ...row };
  next.dimension_id = null;
  next.dimension = null;
  delete next.dimension_detail;
  return next;
}

async function sanitizeRecipeItemRowForLocalSeed(
  row: Record<string, unknown>,
  allowNetwork: boolean,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  await preserveFkColumnWhenMissing(next, 'category_id', 'recipe_categories', allowNetwork);
  // 专用接口 formatRecipe 常返回已 parse 的数组；本地列是 TEXT
  if ('ingredients_json' in next) next.ingredients_json = stringifyJsonField(next.ingredients_json);
  if ('steps_json' in next) next.steps_json = stringifyJsonField(next.steps_json);
  delete next.category;
  delete next.version;
  delete next.deleted_at;
  return next;
}

function stringifyJsonField(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

async function sanitizeWardrobeItemRowForLocalSeed(
  row: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  if ('tags_json' in next) next.tags_json = stringifyJsonField(next.tags_json);
  if ('extra_data' in next) next.extra_data = stringifyJsonField(next.extra_data);
  delete next.category;
  delete next.wear_history_28d;
  delete next.version;
  delete next.deleted_at;
  return next;
}

async function sanitizeWardrobeGenericRowForLocalSeed(
  row: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  if ('extra_data' in next) next.extra_data = stringifyJsonField(next.extra_data);
  delete next.occasion;
  delete next.outfit_items;
  delete next.items;
  delete next.version;
  delete next.deleted_at;
  return next;
}

async function sanitizeHealthRecordRowForLocalSeed(
  row: Record<string, unknown>,
  allowNetwork: boolean,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  const userId = strId(next.user_id) || 'default';
  next.user_id = userId;
  await ensureFkPresent('users', userId, allowNetwork);
  if (typeof next.record_date === 'string' && next.record_date.length >= 10) {
    const ymd = next.record_date.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) next.record_date = ymd;
  }
  // 与本地 schema 对齐：服务端可能仍带 sodium / target_sodium
  if (next.sodium != null) {
    const cal = Number(next.calories);
    const sod = Number(next.sodium);
    if ((!Number.isFinite(cal) || cal === 0) && Number.isFinite(sod)) {
      next.calories = sod;
    }
    delete next.sodium;
  }
  if (next.target_sodium != null) {
    const cal = Number(next.target_calories);
    const sod = Number(next.target_sodium);
    if ((!Number.isFinite(cal) || cal === 0) && Number.isFinite(sod)) {
      next.target_calories = sod;
    }
    delete next.target_sodium;
  }
  return next;
}

async function sanitizeHabitCheckInRowForLocalSeed(
  row: Record<string, unknown>,
  allowNetwork: boolean,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  if (typeof next.record_date === 'string' && next.record_date.length >= 10) {
    const ymd = next.record_date.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) next.record_date = ymd;
  }
  const habitId = strId(next.habit_id);
  if (habitId) {
    await ensureFkPresent('habits', habitId, allowNetwork);
  }
  return next;
}

async function sanitizeWishBoardItemRowForLocalSeed(
  row: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const next = { ...row };
  if ('extra_data' in next) next.extra_data = stringifyJsonField(next.extra_data);
  return next;
}

export async function seedApiRowToLocalForWrite(
  table: string,
  row: Record<string, unknown>,
): Promise<boolean> {
  const pk = strId(row.id);
  if (pk && (await readLocalRowForWrite(table, pk))) {
    const { clearApiRecordMissing } = await import('@/lib/api-record-missing-cache');
    clearApiRecordMissing(table, pk);
    return true;
  }

  const { applyApiRowsToLocalTable } = await import('@/lib/api-read-local-sync');
  const sanitized = await sanitizeRowForLocalSeed(table, row);
  await applyApiRowsToLocalTable(table, [sanitized]);

  if (!pk) return true;
  return (await readLocalRowForWrite(table, pk)) != null;
}
