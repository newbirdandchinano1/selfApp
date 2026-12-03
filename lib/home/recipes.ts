import { ensureLocalRowForWrite } from '@/lib/api-local-row';
import { invalidateInflightApiTableFetch, readApiRecord, readApiTable } from '@/lib/api-read';
import { addDaysToYmd, compareDatetimeDesc, isYmdInRange, sortByNameAsc, sortBySortOrderAsc, sortByUpdatedDesc, ymdFromDatetime } from '@/lib/api-read-helpers';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { getDatabase } from '@/lib/database';
import {
    beginCloudSqliteDirtyIgnoreBatch,
    endCloudSqliteDirtyIgnoreBatch,
    markCloudSqliteTableDirty,
} from '@/lib/cloud-sql-dirty-track';
import {
  deleteStoredImageById,
  deleteStoredImageByUri,
  isStoredImageUri,
  readLocalImageDataUrl,
  uploadStoredImage,
} from '@/lib/stored-images';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type * as SQLite from 'expo-sqlite';

const RECIPE_STORE_KEY = 'recipe_store_v2';
const LEGACY_RECIPE_LIST_KEY = 'recipe_list_v1';
const RECIPES_SQLITE_MIGRATED_KEY = 'recipes_sqlite_migrated_v1';

export const RECIPE_TITLE_MAX = 120;
export const RECIPE_NOTES_MAX = 2000;
export const CATEGORY_NAME_MAX = 40;

export type RecipeCategory = {
  id: string;
  name: string;
  created_at: string;
};

export type RecipeIngredient = {
  name: string;
  amount: string;
  remark?: string;
};

export type RecipeItem = {
  id: string;
  category_id: string;
  title: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  notes?: string;
  finished_image_uri?: string;
  /** 做过次数 */
  times_cooked: number;
  /** 最近制作时间 ISO；未做过则为 undefined */
  last_cooked_at?: string;
  created_at: string;
  updated_at: string;
};

export type RecipeStore = {
  version: 2;
  categories: RecipeCategory[];
  recipes: RecipeItem[];
};

type CategoryRow = {
  id: string;
  name: string;
  created_at: string;
};

type RecipeRow = {
  id: string;
  category_id: string;
  title: string;
  ingredients_json: string;
  steps_json: string;
  notes: string | null;
  finished_image_uri: string | null;
  times_cooked?: number | null;
  last_cooked_at?: string | null;
  created_at: string;
  updated_at: string;
};

function normalizeTimesCooked(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : 0;
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(Math.floor(n), 999_999);
}

function newId(prefix: string): string {
  return makeTimestampEntityId(`${prefix}_`, 9);
}

function clampTitle(t: string): string {
  return t.length > RECIPE_TITLE_MAX ? t.slice(0, RECIPE_TITLE_MAX) : t;
}

function clampCategoryName(t: string): string {
  const s = t.trim();
  return s.length > CATEGORY_NAME_MAX ? s.slice(0, CATEGORY_NAME_MAX) : s;
}

function clampNotes(t: string): string {
  return t.length > RECIPE_NOTES_MAX ? t.slice(0, RECIPE_NOTES_MAX) : t;
}

function normalizeLineArray(raw: unknown, legacyText?: string): string[] {
  if (Array.isArray(raw)) {
    const out: string[] = [];
    for (const x of raw) {
      if (typeof x !== 'string') continue;
      const t = x.trim();
      if (!t) continue;
      out.push(t.length > 200 ? t.slice(0, 200) : t);
      if (out.length >= 80) break;
    }
    return out;
  }
  if (typeof legacyText === 'string' && legacyText.trim()) {
    return legacyText
      .split(/\n/)
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 80);
  }
  return [];
}

function encodeLines(lines: string[]): string {
  return JSON.stringify(normalizeLineArray(lines));
}

function decodeLines(json: string | null | undefined, legacyText?: string): string[] {
  if (json != null && json !== '') {
    try {
      const parsed = JSON.parse(json) as unknown;
      return normalizeLineArray(parsed);
    } catch {
      /* fall through */
    }
  }
  return normalizeLineArray(undefined, legacyText);
}

function normalizeIngredients(raw: unknown, legacyText?: string): RecipeIngredient[] {
  if (Array.isArray(raw)) {
    const out: RecipeIngredient[] = [];
    for (const x of raw) {
      if (typeof x === 'string') {
        const t = x.trim();
        if (!t) continue;
        out.push({ name: t.length > 200 ? t.slice(0, 200) : t, amount: '' });
      } else if (x && typeof x === 'object') {
        const o = x as Record<string, unknown>;
        const name = typeof o.name === 'string' ? o.name.trim() : '';
        const amount = typeof o.amount === 'string' ? o.amount.trim() : '';
        const remark = typeof o.remark === 'string' ? o.remark.trim() : '';
        if (!name && !amount && !remark) continue;
        const item: RecipeIngredient = {
          name: name.length > 200 ? name.slice(0, 200) : name,
          amount: amount.length > 200 ? amount.slice(0, 200) : amount,
        };
        if (remark) item.remark = remark.length > 200 ? remark.slice(0, 200) : remark;
        out.push(item);
      }
      if (out.length >= 80) break;
    }
    return out;
  }
  if (typeof legacyText === 'string' && legacyText.trim()) {
    return legacyText
      .split(/\n/)
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 80)
      .map(name => ({ name: name.length > 200 ? name.slice(0, 200) : name, amount: '' }));
  }
  return [];
}

function encodeIngredients(items: RecipeIngredient[]): string {
  return JSON.stringify(normalizeIngredients(items));
}

function decodeIngredients(json: string | null | undefined, legacyText?: string): RecipeIngredient[] {
  if (json != null && json !== '') {
    try {
      const parsed = JSON.parse(json) as unknown;
      return normalizeIngredients(parsed);
    } catch {
      /* fall through */
    }
  }
  return normalizeIngredients(undefined, legacyText);
}

function rowToCategory(row: CategoryRow): RecipeCategory {
  return { id: row.id, name: row.name, created_at: row.created_at };
}

function rowToRecipe(row: RecipeRow): RecipeItem {
  const lastCooked =
    typeof row.last_cooked_at === 'string' && row.last_cooked_at.trim()
      ? row.last_cooked_at.trim()
      : undefined;
  return {
    id: row.id,
    category_id: row.category_id,
    title: row.title,
    ingredients: decodeIngredients(row.ingredients_json),
    steps: decodeLines(row.steps_json),
    times_cooked: normalizeTimesCooked(row.times_cooked),
    created_at: row.created_at,
    updated_at: row.updated_at,
    ...(row.notes?.trim() ? { notes: row.notes.trim() } : {}),
    ...(row.finished_image_uri?.trim() ? { finished_image_uri: row.finished_image_uri.trim() } : {}),
    ...(lastCooked ? { last_cooked_at: lastCooked } : {}),
  };
}

/** 仅恢复/迁移旁路；主写已服务器优先，禁止靠脏表上云。 */
function markRecipesDirty(): void {
  markCloudSqliteTableDirty('recipe_categories');
  markCloudSqliteTableDirty('recipe_items');
}

function recipeItemFromServerRow(
  row: Record<string, unknown>,
  fallback?: RecipeItem | null,
): RecipeItem {
  const ingredientsRaw = row.ingredients_json;
  const stepsRaw = row.steps_json;
  const ingredientsJson =
    typeof ingredientsRaw === 'string'
      ? ingredientsRaw
      : ingredientsRaw != null
        ? JSON.stringify(ingredientsRaw)
        : fallback
          ? encodeIngredients(fallback.ingredients)
          : '[]';
  const stepsJson =
    typeof stepsRaw === 'string'
      ? stepsRaw
      : stepsRaw != null
        ? JSON.stringify(stepsRaw)
        : fallback
          ? encodeLines(fallback.steps)
          : '[]';
  return rowToRecipe({
    id:
      typeof row.id === 'string' && row.id.trim()
        ? row.id.trim()
        : fallback?.id ?? '',
    category_id:
      typeof row.category_id === 'string' && row.category_id.trim()
        ? row.category_id.trim()
        : fallback?.category_id ?? '',
    title: typeof row.title === 'string' ? row.title : fallback?.title ?? '',
    ingredients_json: ingredientsJson,
    steps_json: stepsJson,
    notes:
      typeof row.notes === 'string'
        ? row.notes
        : row.notes == null
          ? null
          : fallback?.notes ?? null,
    finished_image_uri:
      typeof row.finished_image_uri === 'string'
        ? row.finished_image_uri
        : row.finished_image_uri == null
          ? null
          : fallback?.finished_image_uri ?? null,
    times_cooked:
      row.times_cooked != null
        ? normalizeTimesCooked(row.times_cooked)
        : fallback?.times_cooked ?? 0,
    last_cooked_at:
      typeof row.last_cooked_at === 'string'
        ? row.last_cooked_at
        : fallback?.last_cooked_at ?? null,
    created_at:
      typeof row.created_at === 'string' && row.created_at.trim()
        ? row.created_at.trim()
        : fallback?.created_at ?? '',
    updated_at:
      typeof row.updated_at === 'string' && row.updated_at.trim()
        ? row.updated_at.trim()
        : fallback?.updated_at ?? '',
  });
}

async function loadStoreFromApi(): Promise<RecipeStore> {
  const [categoryRows, recipeRows] = await Promise.all([
    readApiTable<CategoryRow>('recipe_categories', { serverFallback: true }),
    readApiTable<RecipeRow>('recipe_items', { serverFallback: true }),
  ]);
  return {
    version: 2,
    categories: sortByNameAsc(categoryRows).map(rowToCategory),
    recipes: recipeRows.map(rowToRecipe),
  };
}

function parseLegacyRecipeRow(row: Record<string, unknown>): RecipeItem | null {
  const id = typeof row.id === 'string' ? row.id : '';
  const title = typeof row.title === 'string' ? row.title : '';
  const ingredientsText = typeof row.ingredients === 'string' ? row.ingredients : '';
  const stepsText = typeof row.steps === 'string' ? row.steps : '';
  const notes = typeof row.notes === 'string' ? row.notes : undefined;
  const created_at = typeof row.created_at === 'string' ? row.created_at : '';
  const updated_at = typeof row.updated_at === 'string' ? row.updated_at : '';
  const finished_image_uri =
    typeof row.finished_image_uri === 'string' && row.finished_image_uri.trim()
      ? row.finished_image_uri.trim()
      : undefined;
  if (!id || !created_at || !updated_at) return null;
  const lastCooked =
    typeof row.last_cooked_at === 'string' && row.last_cooked_at.trim()
      ? row.last_cooked_at.trim()
      : undefined;
  return {
    id,
    category_id: typeof row.category_id === 'string' ? row.category_id : '',
    title,
    ingredients: normalizeIngredients(row.ingredients, ingredientsText),
    steps: normalizeLineArray(row.steps, stepsText),
    times_cooked: normalizeTimesCooked(row.times_cooked),
    created_at,
    updated_at,
    ...(notes?.trim() ? { notes: clampNotes(notes.trim()) } : {}),
    ...(finished_image_uri ? { finished_image_uri } : {}),
    ...(lastCooked ? { last_cooked_at: lastCooked } : {}),
  };
}

function parseStoreFromAsyncJson(raw: string | null): RecipeStore | null {
  if (raw == null || raw === '') return null;
  try {
    const x = JSON.parse(raw) as unknown;
    if (x && typeof x === 'object' && !Array.isArray(x)) {
      const o = x as Record<string, unknown>;
      if (o.version !== 2) return null;
      const categories: RecipeCategory[] = [];
      if (Array.isArray(o.categories)) {
        for (const row of o.categories) {
          if (!row || typeof row !== 'object') continue;
          const r = row as Record<string, unknown>;
          const id = typeof r.id === 'string' ? r.id : '';
          const name = typeof r.name === 'string' ? clampCategoryName(r.name) : '';
          const created_at = typeof r.created_at === 'string' ? r.created_at : '';
          if (!id || !name || !created_at) continue;
          categories.push({ id, name, created_at });
        }
      }
      const recipes: RecipeItem[] = [];
      if (Array.isArray(o.recipes)) {
        for (const row of o.recipes) {
          if (!row || typeof row !== 'object') continue;
          const parsed = parseLegacyRecipeRow(row as Record<string, unknown>);
          if (parsed?.category_id) recipes.push(parsed);
        }
      }
      return { version: 2, categories, recipes };
    }
    if (Array.isArray(x)) {
      const legacyRecipes: RecipeItem[] = [];
      for (const row of x) {
        if (!row || typeof row !== 'object') continue;
        const parsed = parseLegacyRecipeRow(row as Record<string, unknown>);
        if (parsed) legacyRecipes.push(parsed);
      }
      if (legacyRecipes.length === 0) return { version: 2, categories: [], recipes: [] };
      const now = new Date().toISOString();
      const defaultCat: RecipeCategory = { id: newId('rcat'), name: '未分类', created_at: now };
      return {
        version: 2,
        categories: [defaultCat],
        recipes: legacyRecipes.map(r => ({ ...r, category_id: defaultCat.id })),
      };
    }
  } catch {
    return null;
  }
  return null;
}

async function readAsyncStorageStore(): Promise<RecipeStore | null> {
  const v2 = await AsyncStorage.getItem(RECIPE_STORE_KEY);
  const fromV2 = parseStoreFromAsyncJson(v2);
  if (fromV2) return fromV2;
  const legacy = await AsyncStorage.getItem(LEGACY_RECIPE_LIST_KEY);
  return parseStoreFromAsyncJson(legacy);
}

async function importStoreToDb(db: SQLite.SQLiteDatabase, store: RecipeStore): Promise<void> {
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.execAsync('BEGIN IMMEDIATE');
    await db.runAsync('DELETE FROM recipe_items');
    await db.runAsync('DELETE FROM recipe_categories');
    const now = new Date().toISOString();
    for (const cat of store.categories) {
      const ts = cat.created_at || now;
      await db.runAsync(
        `INSERT INTO recipe_categories (id, name, created_at, updated_at, sync_status)
         VALUES (?, ?, ?, ?, 'synced')`,
        [cat.id, cat.name, ts, ts],
      );
    }
    for (const item of store.recipes) {
      if (!store.categories.some(c => c.id === item.category_id)) continue;
      await db.runAsync(
        `INSERT INTO recipe_items (
          id, category_id, title, ingredients_json, steps_json, notes, finished_image_uri,
          times_cooked, last_cooked_at, created_at, updated_at, sync_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')`,
        [
          item.id,
          item.category_id,
          clampTitle(item.title),
          encodeIngredients(item.ingredients),
          encodeLines(item.steps),
          item.notes?.trim() ? clampNotes(item.notes.trim()) : null,
          item.finished_image_uri ?? null,
          normalizeTimesCooked(item.times_cooked),
          item.last_cooked_at ?? null,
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
}

/** 启动时：将 AsyncStorage 中的菜谱一次性迁入 SQLite */
export async function migrateRecipesStorageToSqliteIfNeeded(
  db?: SQLite.SQLiteDatabase,
): Promise<void> {
  const database = db ?? (await getDatabase());
  const flag = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    [RECIPES_SQLITE_MIGRATED_KEY],
  );
  if (flag?.value === '1') return;

  const catCount = await database.getFirstAsync<{ c: number }>(
    'SELECT COUNT(1) AS c FROM recipe_categories',
  );
  const recipeCount = await database.getFirstAsync<{ c: number }>(
    'SELECT COUNT(1) AS c FROM recipe_items',
  );
  const hasSqliteData = Number(catCount?.c ?? 0) > 0 || Number(recipeCount?.c ?? 0) > 0;

  if (!hasSqliteData) {
    const asyncStore = await readAsyncStorageStore();
    if (asyncStore && (asyncStore.categories.length > 0 || asyncStore.recipes.length > 0)) {
      await importStoreToDb(database, asyncStore);
    }
  }

  await AsyncStorage.multiRemove([RECIPE_STORE_KEY, LEGACY_RECIPE_LIST_KEY]);
  await database.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    RECIPES_SQLITE_MIGRATED_KEY,
    '1',
  ]);
}

export function recipeStoreFromBackupPayload(payload: unknown): RecipeStore {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const o = payload as Record<string, unknown>;
    if (o.version === 2) {
      const categories: RecipeCategory[] = [];
      if (Array.isArray(o.categories)) {
        for (const row of o.categories) {
          if (!row || typeof row !== 'object') continue;
          const r = row as Record<string, unknown>;
          const id = typeof r.id === 'string' ? r.id : '';
          const name = typeof r.name === 'string' ? clampCategoryName(r.name) : '';
          const created_at = typeof r.created_at === 'string' ? r.created_at : '';
          if (!id || !name || !created_at) continue;
          categories.push({ id, name, created_at });
        }
      }
      const recipes: RecipeItem[] = [];
      if (Array.isArray(o.recipes)) {
        for (const row of o.recipes) {
          if (!row || typeof row !== 'object') continue;
          const parsed = parseLegacyRecipeRow(row as Record<string, unknown>);
          if (parsed?.category_id) recipes.push(parsed);
        }
      }
      return { version: 2, categories, recipes };
    }
  }
  if (Array.isArray(payload)) {
    const legacyRecipes: RecipeItem[] = [];
    for (const row of payload) {
      if (!row || typeof row !== 'object') continue;
      const parsed = parseLegacyRecipeRow(row as Record<string, unknown>);
      if (parsed) legacyRecipes.push(parsed);
    }
    if (legacyRecipes.length === 0) return { version: 2, categories: [], recipes: [] };
    const now = new Date().toISOString();
    const defaultCat: RecipeCategory = { id: newId('rcat'), name: '未分类', created_at: now };
    return {
      version: 2,
      categories: [defaultCat],
      recipes: legacyRecipes.map(r => ({ ...r, category_id: defaultCat.id })),
    };
  }
  return { version: 2, categories: [], recipes: [] };
}

/** @deprecated 兼容旧导入名 */
export function recipeItemsFromBackupPayload(payload: unknown): RecipeItem[] {
  return recipeStoreFromBackupPayload(payload).recipes;
}

export async function loadRecipeStore(): Promise<RecipeStore> {
  const db = await getDatabase();
  await migrateRecipesStorageToSqliteIfNeeded(db);
  return loadStoreFromApi();
}

export async function replaceRecipesFromCloudRestore(payload: RecipeStore | RecipeItem[]): Promise<void> {
  const store = Array.isArray(payload) ? recipeStoreFromBackupPayload(payload) : payload;
  const db = await getDatabase();
  await importStoreToDb(db, store);
  markRecipesDirty();
}

export async function listRecipeCategories(): Promise<RecipeCategory[]> {
  const rows = await readApiTable<CategoryRow>('recipe_categories', { serverFallback: true });
  return sortByNameAsc(rows).map(rowToCategory);
}

export async function listRecipes(categoryId?: string): Promise<RecipeItem[]> {
  const rows = await readApiTable<RecipeRow>('recipe_items', { serverFallback: true });
  const filtered = categoryId ? rows.filter(r => r.category_id === categoryId) : rows;
  return sortByUpdatedDesc(filtered).map(rowToRecipe);
}

export async function getRecipeCategory(id: string): Promise<RecipeCategory | null> {
  const row = await readApiRecord<CategoryRow>('recipe_categories', id, { serverFallback: true });
  return row ? rowToCategory(row) : null;
}

export async function getRecipe(id: string): Promise<RecipeItem | null> {
  const row = await readApiRecord<RecipeRow>('recipe_items', id, { serverFallback: true });
  return row ? rowToRecipe(row) : null;
}

export async function createRecipeCategory(name: string): Promise<RecipeCategory> {
  const trimmed = clampCategoryName(name);
  if (!trimmed) throw new Error('请输入分类名称');
  const db = await getDatabase();
  const dup = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM recipe_categories WHERE name = ? AND IFNULL(sync_status,'') != 'pending_delete' LIMIT 1`,
    [trimmed],
  );
  if (dup) throw new Error('已有同名分类');

  const now = new Date().toISOString();
  const id = newId('rcat');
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
    name: trimmed,
    created_at: now,
    updated_at: now,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('recipe_categories', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>(
        'recipe_categories',
        id,
        payload,
      );
    }
    assertCrudRowPersisted(serverRow, '菜谱分类');
    await hydrateLocalFromServerRow('recipe_categories', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('菜谱分类', e);
  }
  invalidateInflightApiTableFetch('recipe_categories');
  return (await getRecipeCategory(id)) ?? { id, name: trimmed, created_at: now };
}

export async function renameRecipeCategory(id: string, name: string): Promise<RecipeCategory | null> {
  const trimmed = clampCategoryName(name);
  if (!trimmed) throw new Error('请输入分类名称');
  const db = await getDatabase();
  const existing = await db.getFirstAsync<CategoryRow>(
    `SELECT id, name, created_at FROM recipe_categories WHERE id = ?`,
    [id],
  );
  if (!existing) return null;
  const dup = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM recipe_categories WHERE name = ? AND id != ? AND IFNULL(sync_status,'') != 'pending_delete' LIMIT 1`,
    [trimmed, id],
  );
  if (dup) throw new Error('已有同名分类');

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

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM recipe_categories WHERE id = ? LIMIT 1`, [id]);

  const payload = attachPushOccFields({
    id,
    name: trimmed,
    created_at: existing.created_at,
    updated_at: now,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('recipe_categories', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'recipe_categories',
          id,
          payload,
        );
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'recipe_categories',
          id,
          payload,
        );
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('recipe_categories', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '菜谱分类');
    await hydrateLocalFromServerRow('recipe_categories', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('菜谱分类', e);
  }
  invalidateInflightApiTableFetch('recipe_categories');
  return (await getRecipeCategory(id)) ?? { id, name: trimmed, created_at: existing.created_at };
}

export async function deleteRecipeCategory(id: string): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ id: string; sync_status: string }>(
    `SELECT id, sync_status FROM recipe_categories WHERE id = ?`,
    [id],
  );
  if (!row) return false;

  if (row.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();
      try {
        await apiDeleteRecord('recipe_categories', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('菜谱分类删除', e);
    }
  }

  // 服务端级联软删其子菜谱；本地一并物理清理
  await db.runAsync(`DELETE FROM recipe_items WHERE category_id = ?`, [id]);
  await db.runAsync(`DELETE FROM recipe_categories WHERE id = ?`, [id]);
  invalidateInflightApiTableFetch('recipe_categories');
  invalidateInflightApiTableFetch('recipe_items');
  return true;
}

async function uploadRecipeFinishedImage(
  recipeId: string,
  sourceUri: string | null | undefined,
): Promise<{ uri: string; id: string } | null> {
  const raw = sourceUri?.trim();
  if (!raw) return null;
  if (isStoredImageUri(raw)) return null;
  const saved = await uploadStoredImage({
    data: await readLocalImageDataUrl(raw),
    purpose: 'recipe',
    owner_table: 'recipe_items',
    owner_id: recipeId,
    owner_field: 'finished_image_uri',
  });
  return { uri: saved.uri, id: saved.id };
}

export type CreateRecipeInput = {
  category_id: string;
  title: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  notes?: string;
  finished_image_uri?: string | null;
};

export async function createRecipe(input: CreateRecipeInput): Promise<RecipeItem> {
  const db = await getDatabase();
  const cat = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM recipe_categories WHERE id = ? AND IFNULL(sync_status,'') != 'pending_delete'`,
    [input.category_id],
  );
  if (!cat) throw new Error('分类不存在');
  const now = new Date().toISOString();
  const id = newId('recipe');
  const uploaded = await uploadRecipeFinishedImage(id, input.finished_image_uri);
  const imageUri =
    uploaded?.uri ??
    (isStoredImageUri(input.finished_image_uri) ? input.finished_image_uri.trim() : null);
  const title = clampTitle(input.title);
  const ingredients = normalizeIngredients(input.ingredients);
  const steps = normalizeLineArray(input.steps);
  const notes = input.notes?.trim() ? clampNotes(input.notes.trim()) : null;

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
    category_id: input.category_id,
    title,
    ingredients_json: encodeIngredients(ingredients),
    steps_json: encodeLines(steps),
    notes,
    finished_image_uri: imageUri,
    times_cooked: 0,
    last_cooked_at: null,
    created_at: now,
    updated_at: now,
  });
  delete payload.sync_status;

  let serverRow: Record<string, unknown>;
  try {
    await ensureApiLoggedIn();
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('recipe_items', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>('recipe_items', id, payload);
    }
    assertCrudRowPersisted(serverRow, '菜谱');
    await hydrateLocalFromServerRow('recipe_items', serverRow);
  } catch (e) {
    if (uploaded) await deleteStoredImageById(uploaded.id).catch(() => undefined);
    throw formatServerFirstWriteError('菜谱', e);
  }
  invalidateInflightApiTableFetch('recipe_items');

  const fallback: RecipeItem = {
    id,
    category_id: input.category_id,
    title,
    ingredients,
    steps,
    times_cooked: 0,
    created_at: now,
    updated_at: now,
    ...(notes ? { notes } : {}),
    ...(imageUri ? { finished_image_uri: imageUri } : {}),
  };
  return (await getRecipe(id)) ?? recipeItemFromServerRow(serverRow, fallback);
}

export type UpdateRecipeInput = {
  title?: string;
  category_id?: string;
  ingredients?: RecipeIngredient[];
  steps?: string[];
  notes?: string | null;
  finished_image_uri?: string | null;
};

export async function updateRecipe(id: string, patch: UpdateRecipeInput): Promise<RecipeItem | null> {
  const db = await getDatabase();
  const prevRow = await ensureLocalRowForWrite<RecipeRow>('recipe_items', id);
  const prev = prevRow ? rowToRecipe(prevRow) : null;
  if (!prev) return null;

  const title = patch.title !== undefined ? clampTitle(patch.title) : prev.title;
  const ingredients =
    patch.ingredients !== undefined ? normalizeIngredients(patch.ingredients) : prev.ingredients;
  const steps = patch.steps !== undefined ? normalizeLineArray(patch.steps) : prev.steps;
  let category_id = prev.category_id;
  if (patch.category_id !== undefined) {
    const cat = await db.getFirstAsync<{ id: string }>(
      `SELECT id FROM recipe_categories WHERE id = ? AND IFNULL(sync_status,'') != 'pending_delete'`,
      [patch.category_id],
    );
    if (!cat) throw new Error('分类不存在');
    category_id = patch.category_id;
  }
  const now = new Date().toISOString();

  let notes: string | null = prev.notes ?? null;
  if (patch.notes !== undefined) {
    notes = patch.notes?.trim() ? clampNotes(patch.notes.trim()) : null;
  }

  let finished_image_uri: string | null = prev.finished_image_uri ?? null;
  let uploadedImageId: string | null = null;
  if (patch.finished_image_uri !== undefined) {
    const incoming = patch.finished_image_uri?.trim() || null;
    if (!incoming || isStoredImageUri(incoming)) {
      finished_image_uri = incoming;
    } else {
      const saved = await uploadStoredImage({
        data: await readLocalImageDataUrl(incoming),
        purpose: 'recipe',
        owner_table: 'recipe_items',
        owner_id: id,
        owner_field: 'finished_image_uri',
      });
      uploadedImageId = saved.id;
      finished_image_uri = saved.uri;
    }
  }

  const previousStoredUri = prev.finished_image_uri ?? null;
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

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM recipe_items WHERE id = ? LIMIT 1`, [id]);

  const payload = attachPushOccFields({
    id,
    category_id,
    title,
    ingredients_json: encodeIngredients(ingredients),
    steps_json: encodeLines(steps),
    notes,
    finished_image_uri,
    times_cooked: prev.times_cooked,
    last_cooked_at: prev.last_cooked_at ?? null,
    created_at: prev.created_at,
    updated_at: now,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  let serverRow: Record<string, unknown>;
  try {
    await ensureApiLoggedIn();
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('recipe_items', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('recipe_items', id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('recipe_items', id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('recipe_items', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '菜谱');
    await hydrateLocalFromServerRow('recipe_items', serverRow);
  } catch (e) {
    if (uploadedImageId) {
      await deleteStoredImageById(uploadedImageId).catch(() => undefined);
    }
    throw formatServerFirstWriteError('菜谱', e);
  }

  if (
    previousStoredUri &&
    previousStoredUri !== finished_image_uri &&
    isStoredImageUri(previousStoredUri)
  ) {
    await deleteStoredImageByUri(previousStoredUri).catch(() => undefined);
  }
  invalidateInflightApiTableFetch('recipe_items');
  return (await getRecipe(id)) ?? recipeItemFromServerRow(serverRow, prev);
}

/** 记一次「做过」：次数 +1，更新最近制作时间（不改菜谱正文） */
export async function recordRecipeCooked(id: string): Promise<RecipeItem | null> {
  const db = await getDatabase();
  const prevRow = await ensureLocalRowForWrite<RecipeRow>('recipe_items', id);
  const prev = prevRow ? rowToRecipe(prevRow) : null;
  if (!prev) return null;
  const now = new Date().toISOString();
  const times = normalizeTimesCooked(prev.times_cooked) + 1;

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

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM recipe_items WHERE id = ? LIMIT 1`, [id]);

  const payload = attachPushOccFields({
    id,
    category_id: prev.category_id,
    title: prev.title,
    ingredients_json: encodeIngredients(prev.ingredients),
    steps_json: encodeLines(prev.steps),
    notes: prev.notes ?? null,
    finished_image_uri: prev.finished_image_uri ?? null,
    times_cooked: times,
    last_cooked_at: now,
    created_at: prev.created_at,
    updated_at: now,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('recipe_items', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('recipe_items', id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('recipe_items', id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('recipe_items', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '菜谱');
    await hydrateLocalFromServerRow('recipe_items', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('菜谱做过次数', e);
  }
  invalidateInflightApiTableFetch('recipe_items');
  return (
    (await getRecipe(id)) ?? {
      ...prev,
      times_cooked: times,
      last_cooked_at: now,
      updated_at: now,
    }
  );
}

export async function deleteRecipe(id: string): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ sync_status: string; finished_image_uri: string | null }>(
    `SELECT sync_status, finished_image_uri FROM recipe_items WHERE id = ? LIMIT 1`,
    [id],
  );
  if (!row) return false;

  if (row.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();
      try {
        await apiDeleteRecord('recipe_items', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('菜谱删除', e);
    }
  }

  if (isStoredImageUri(row.finished_image_uri)) {
    await deleteStoredImageByUri(row.finished_image_uri).catch(() => undefined);
  }
  await db.runAsync('DELETE FROM recipe_items WHERE id = ?', [id]);
  invalidateInflightApiTableFetch('recipe_items');
  return true;
}

export function recipeListPreviewTitle(row: RecipeItem): string {
  const t = row.title.trim();
  if (t) return t;
  const firstIng = row.ingredients[0]?.name.trim() ?? '';
  if (firstIng) return firstIng.length > 48 ? `${firstIng.slice(0, 48)}…` : firstIng;
  return '未命名菜谱';
}

export function recipeListPreviewSubtitle(row: RecipeItem): string {
  const times = normalizeTimesCooked(row.times_cooked);
  const parts: string[] = [`做过 ${times} 次`];
  if (row.steps.length > 0) parts.push(`${row.steps.length} 步`);
  if (row.ingredients.length > 0) parts.push(`${row.ingredients.length} 项食材`);
  return parts.join(' · ');
}

export function countRecipesInCategory(store: RecipeStore, categoryId: string): number {
  return store.recipes.filter(r => r.category_id === categoryId).length;
}
