/**
 * D1/本地 schema、FK 图、建表与行序准备（3.A.4）。
 */
import { shouldPreserveForeignKeyOnUpload } from '@/lib/api-fk-preserve';
import { executeCloudSql } from '@/lib/cloud-sql-client';
import { getDatabase } from '@/lib/database';
import {
  isAppSyncTableName,
  isSafeSqliteTableName,
  quoteIdent,
} from '@/lib/cloud-sql-sync-util';
import { filterHabitCheckInsForCloudUpload } from '@/lib/cloud-sql-sync-refs';

function toCreateTableIfNotExists(sql: string): string {
  if (/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS/i.test(sql)) return sql;
  return sql.replace(/^CREATE\s+TABLE\s+/i, 'CREATE TABLE IF NOT EXISTS ');
}

/** 云端镜像库不启用外键，避免 D1 批量同步时顺序/历史表结构导致 CONSTRAINT 失败 */
function stripForeignKeysFromCreateTableSql(sql: string): string {
  let s = sql;
  s = s.replace(
    /,?\s*FOREIGN\s+KEY\s*\([^)]*\)\s*REFERENCES\s+(?:[`"]?\w+[`"]?\.)?[`"]?\w+[`"]?\s*\([^)]*\)(?:\s+ON\s+(?:DELETE|UPDATE)\s+(?:SET\s+NULL|SET\s+DEFAULT|CASCADE|RESTRICT|NO\s+ACTION))*/gi,
    '',
  );
  s = s.replace(/,(\s*,)+/g, ',');
  s = s.replace(/,(\s*\))/g, '$1');
  return s;
}

/** 云端镜像表：无外键，且永不因「表已存在」失败 */
export function toCloudMirrorCreateSql(localCreateSql: string): string {
  return toCreateTableIfNotExists(stripForeignKeysFromCreateTableSql(localCreateSql));
}

async function cloudTableExists(table: string, signal?: AbortSignal): Promise<boolean> {
  const r = await executeCloudSql<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type='table' AND name=?`,
    [table],
    { signal },
  );
  if (!r.ok) return false;
  return r.data.some(row => String(row.name) === table);
}



export async function listLocalUserTables(): Promise<string[]> {
  const db = await getDatabase();
  const meta = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type='table' AND substr(name,1,7) != 'sqlite_' ORDER BY name`,
  );
  return meta.map(r => r.name).filter(n => isAppSyncTableName(n));
}

export async function listCloudUserTables(signal?: AbortSignal): Promise<string[]> {
  const r = await executeCloudSql<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type='table' AND substr(name,1,7) != 'sqlite_' ORDER BY name`,
    undefined,
    { signal },
  );
  if (!r.ok) throw new Error(r.message);
  return r.data.map(row => row.name).filter(n => isAppSyncTableName(n));
}

export async function getLocalCreateTableSql(table: string): Promise<string | null> {
  // 优先用 PRAGMA 实列重建：sqlite_master.sql 不含后续 ALTER 加的列（如 memos.is_pinned）
  const fromLive = await buildCreateTableSqlFromPragma(table);
  if (fromLive) return fromLive;
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ sql: string }>(
    `SELECT sql FROM sqlite_master WHERE type='table' AND name=?`,
    [table],
  );
  return row?.sql ?? null;
}

type SqlitePragmaColumn = {
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
};

/** 按本地实列生成 CREATE TABLE，保证云端镜像与 PRAGMA 一致 */
async function buildCreateTableSqlFromPragma(table: string): Promise<string | null> {
  if (!isSafeSqliteTableName(table)) return null;
  const db = await getDatabase();
  const cols = await db.getAllAsync<SqlitePragmaColumn>(`PRAGMA table_info(${quoteIdent(table)})`);
  if (!cols?.length) return null;

  const pkCols = cols.filter(c => Number(c.pk) > 0).sort((a, b) => Number(a.pk) - Number(b.pk));
  const singlePk = pkCols.length === 1 ? pkCols[0]!.name : null;

  const lines: string[] = [];
  for (const c of cols) {
    const type = (c.type ?? '').trim() || 'TEXT';
    let line = `${quoteIdent(c.name)} ${type}`;
    if (singlePk && c.name === singlePk) {
      line += ' PRIMARY KEY';
    }
    if (Number(c.notnull) === 1) {
      line += ' NOT NULL';
    }
    if (c.dflt_value != null && String(c.dflt_value).length > 0) {
      line += ` DEFAULT ${c.dflt_value}`;
    }
    lines.push(line);
  }
  if (pkCols.length > 1) {
    lines.push(`PRIMARY KEY (${pkCols.map(c => quoteIdent(c.name)).join(', ')})`);
  }

  return `CREATE TABLE ${quoteIdent(table)} (\n  ${lines.join(',\n  ')}\n)`;
}

async function listCloudTableColumns(table: string, signal?: AbortSignal): Promise<string[]> {
  const r = await executeCloudSql<{ name: string }>(
    `PRAGMA table_info(${quoteIdent(table)})`,
    undefined,
    { signal },
  );
  if (!r.ok) return [];
  return r.data.map(row => String(row.name)).filter(Boolean);
}

/** 云端表已存在但缺本地实列时，逐列 ALTER 补齐（避免整表 DROP） */
async function ensureCloudColumnsMatchLocal(table: string, signal?: AbortSignal): Promise<void> {
  const db = await getDatabase();
  const localCols = await db.getAllAsync<SqlitePragmaColumn>(`PRAGMA table_info(${quoteIdent(table)})`);
  if (!localCols?.length) return;
  const cloudNames = new Set(await listCloudTableColumns(table, signal));
  if (cloudNames.size === 0) return;

  for (const c of localCols) {
    if (cloudNames.has(c.name)) continue;
    const type = (c.type ?? '').trim() || 'TEXT';
    let sql = `ALTER TABLE ${quoteIdent(table)} ADD COLUMN ${quoteIdent(c.name)} ${type}`;
    if (c.dflt_value != null && String(c.dflt_value).length > 0) {
      sql += ` DEFAULT ${c.dflt_value}`;
    }
    const add = await executeCloudSql(sql, undefined, { signal });
    if (!add.ok && !/duplicate column/i.test(add.message)) {
      throw new Error(`云端表 ${table} 补列 ${c.name} 失败：${add.message}`);
    }
  }
}

export async function getCloudCreateTableSql(table: string, signal?: AbortSignal): Promise<string | null> {
  const r = await executeCloudSql<{ sql: string }>(
    `SELECT sql FROM sqlite_master WHERE type='table' AND name=?`,
    [table],
    { signal },
  );
  if (!r.ok) return null;
  return r.data[0]?.sql ?? null;
}

type LocalForeignKeyGraph = {
  tables: string[];
  parents: Map<string, string[]>;
  children: Map<string, string[]>;
};

let localForeignKeyGraphCache: LocalForeignKeyGraph | null = null;

export type ForeignKeyRef = {
  parentTable: string;
  fromColumn: string;
  toColumn: string;
};

export async function readLocalForeignKeyRefs(table: string): Promise<ForeignKeyRef[]> {
  const db = await getDatabase();
  const safe = quoteIdent(table);
  const fks = await db.getAllAsync<{ table: string; from: string; to: string }>(
    `PRAGMA foreign_key_list(${safe})`,
  );
  return fks
    .filter(fk => fk.table && isSafeSqliteTableName(fk.table) && fk.from && fk.to)
    .map(fk => ({ parentTable: fk.table, fromColumn: fk.from, toColumn: fk.to }));
}

async function readLocalForeignKeyParents(table: string): Promise<string[]> {
  const refs = await readLocalForeignKeyRefs(table);
  return [...new Set(refs.map(r => r.parentTable))];
}

function sortRowsBySelfForeignKey(
  rows: Record<string, unknown>[],
  idColumn: string,
  parentColumn: string,
): Record<string, unknown>[] {
  const byId = new Map<string, Record<string, unknown>>();
  const noId: Record<string, unknown>[] = [];

  for (const row of rows) {
    const id = row[idColumn];
    if (id == null || id === '') {
      noId.push(row);
      continue;
    }
    byId.set(String(id), row);
  }

  const sorted: Record<string, unknown>[] = [];
  const done = new Set<string>();
  const visiting = new Set<string>();

  const visit = (id: string): void => {
    if (done.has(id)) return;
    if (visiting.has(id)) return;
    visiting.add(id);
    const row = byId.get(id);
    if (!row) {
      visiting.delete(id);
      return;
    }
    const parentId = row[parentColumn];
    if (parentId != null && parentId !== '') {
      const pid = String(parentId);
      if (byId.has(pid)) visit(pid);
    }
    visiting.delete(id);
    if (!done.has(id)) {
      done.add(id);
      sorted.push(row);
    }
  };

  for (const id of byId.keys()) visit(id);
  return [...sorted, ...noId];
}

/** 打断自引用环，避免插入时 FK 失败 */
function breakSelfForeignKeyCycles(
  rows: Record<string, unknown>[],
  idColumn: string,
  parentColumn: string,
): Record<string, unknown>[] {
  const byId = new Map<string, Record<string, unknown>>();
  for (const row of rows) {
    const id = row[idColumn];
    if (id != null && id !== '') byId.set(String(id), row);
  }

  const visiting = new Set<string>();
  const breakParent = (id: string): void => {
    if (visiting.has(id)) return;
    visiting.add(id);
    const row = byId.get(id);
    if (!row) {
      visiting.delete(id);
      return;
    }
    const parentId = row[parentColumn];
    if (parentId != null && parentId !== '') {
      const pid = String(parentId);
      if (visiting.has(pid)) {
        row[parentColumn] = null;
      } else if (byId.has(pid)) {
        breakParent(pid);
      }
    }
    visiting.delete(id);
  };

  for (const id of byId.keys()) breakParent(id);
  return rows;
}

export async function prepareRowsForCloudInsert(
  table: string,
  rows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
): Promise<Record<string, unknown>[]> {
  const fks = await readLocalForeignKeyRefs(table);
  let prepared = rows.map(r => ({ ...r }));

  for (const fk of fks) {
    if (fk.parentTable === table) continue;
    if (shouldPreserveForeignKeyOnUpload(table, fk)) continue;
    const parentRows = rowsByTable.get(fk.parentTable) ?? [];
    const parentIds = new Set<string>();
    for (const pr of parentRows) {
      const pid = pr[fk.toColumn];
      if (pid != null && pid !== '') parentIds.add(String(pid));
    }
    for (const row of prepared) {
      const val = row[fk.fromColumn];
      if (val == null || val === '') continue;
      if (!parentIds.has(String(val))) {
        row[fk.fromColumn] = null;
      }
    }
  }

  for (const fk of fks.filter(f => f.parentTable === table)) {
    const ids = new Set<string>();
    for (const row of prepared) {
      const id = row[fk.toColumn];
      if (id != null && id !== '') ids.add(String(id));
    }
    for (const row of prepared) {
      const parentId = row[fk.fromColumn];
      if (parentId == null || parentId === '') continue;
      if (!ids.has(String(parentId))) {
        row[fk.fromColumn] = null;
      }
    }
    prepared = breakSelfForeignKeyCycles(prepared, fk.toColumn, fk.fromColumn);
    prepared = sortRowsBySelfForeignKey(prepared, fk.toColumn, fk.fromColumn);
  }

  if (table === 'habit_check_ins') {
    prepared = filterHabitCheckInsForCloudUpload(prepared, rowsByTable);
  }

  return prepared;
}

export async function buildLocalForeignKeyGraph(): Promise<LocalForeignKeyGraph> {
  if (localForeignKeyGraphCache) return localForeignKeyGraphCache;

  const tables = await listLocalUserTables();
  const parents = new Map<string, string[]>();
  const children = new Map<string, string[]>();
  const tableSet = new Set(tables);

  for (const t of tables) {
    parents.set(t, []);
    children.set(t, []);
  }

  for (const t of tables) {
    const ps = (await readLocalForeignKeyParents(t)).filter(p => tableSet.has(p));
    parents.set(t, ps);
    for (const p of ps) {
      children.get(p)!.push(t);
    }
  }

  localForeignKeyGraphCache = { tables, parents, children };
  return localForeignKeyGraphCache;
}

export function invalidateLocalForeignKeyGraphCache(): void {
  localForeignKeyGraphCache = null;
}

/** 上传前扩展：包含所有外键父表 + 子表（避免只同步父表时云端 DELETE 被子表 FK 拦住） */
export function expandTablesForCloudUpload(seedTables: string[], graph: LocalForeignKeyGraph): string[] {
  const allSet = new Set(graph.tables);
  const set = new Set<string>();
  for (const t of seedTables) {
    if (allSet.has(t) && isSafeSqliteTableName(t)) set.add(t);
  }
  const queue = [...set];
  while (queue.length > 0) {
    const t = queue.shift()!;
    for (const p of graph.parents.get(t) ?? []) {
      if (!set.has(p)) {
        set.add(p);
        queue.push(p);
      }
    }
    for (const c of graph.children.get(t) ?? []) {
      if (!set.has(c)) {
        set.add(c);
        queue.push(c);
      }
    }
  }
  return graph.tables.filter(t => set.has(t));
}

/** 从云写入本机时扩展：仅补全外键父表（不主动清空未下载的子表） */
export function expandTablesForCloudApply(seedTables: string[], graph: LocalForeignKeyGraph): string[] {
  const allSet = new Set(graph.tables);
  const set = new Set<string>();
  for (const t of seedTables) {
    if (allSet.has(t) && isSafeSqliteTableName(t)) set.add(t);
  }
  const queue = [...set];
  while (queue.length > 0) {
    const t = queue.shift()!;
    for (const p of graph.parents.get(t) ?? []) {
      if (!set.has(p)) {
        set.add(p);
        queue.push(p);
      }
    }
  }
  return graph.tables.filter(t => set.has(t));
}

/** 父表在前、子表在后（API Outbox 与 Worker 备份共用同一拓扑排序） */
export function sortTablesForCloudInsert(tables: string[], graph: LocalForeignKeyGraph): string[] {
  const tableSet = new Set(tables);
  const sorted: string[] = [];
  const visited = new Set<string>();
  const visiting = new Set<string>();

  const visit = (table: string): void => {
    if (visited.has(table) || !tableSet.has(table)) return;
    if (visiting.has(table)) {
      sorted.push(table);
      visited.add(table);
      return;
    }
    visiting.add(table);
    for (const parent of graph.parents.get(table) ?? []) {
      if (tableSet.has(parent)) visit(parent);
    }
    visiting.delete(table);
    if (!visited.has(table)) {
      visited.add(table);
      sorted.push(table);
    }
  };

  for (const table of tables) visit(table);
  return sorted;
}

export function sortTablesForCloudDelete(insertOrder: string[]): string[] {
  return [...insertOrder].reverse();
}

/**
 * REST 增量推送外键顺序（P0-03 唯一在线权威路径）。
 * 仅扩展父表 + 共用 sortTablesForCloudInsert；Worker 全量备份另用 expandTablesForCloudUpload（含子女表），但排序同一套。
 */
export async function resolveApiPushInsertOrder(seedTables: string[]): Promise<string[]> {
  if (seedTables.length === 0) return [];
  const graph = await buildLocalForeignKeyGraph();
  const tables = expandTablesForCloudApply(seedTables, graph);
  return sortTablesForCloudInsert(tables, graph);
}

export async function trySetCloudForeignKeys(enabled: boolean, signal?: AbortSignal): Promise<void> {
  const sql = enabled ? 'PRAGMA foreign_keys = ON' : 'PRAGMA foreign_keys = OFF';
  await executeCloudSql(sql, undefined, { signal });
}

/** 云端无表时按本地实列建表；已有表则补齐缺失列 */
export async function ensureCloudTableExists(
  table: string,
  localCreateSql: string,
  signal?: AbortSignal,
): Promise<void> {
  if (await cloudTableExists(table, signal)) {
    await ensureCloudColumnsMatchLocal(table, signal);
    return;
  }

  await trySetCloudForeignKeys(false, signal);
  try {
    const createSql = toCloudMirrorCreateSql(localCreateSql);
    const create = await executeCloudSql(createSql, undefined, { signal });
    if (!create.ok) {
      throw new Error(`云端建表 ${table} 失败：${create.message}`);
    }
  } finally {
    await trySetCloudForeignKeys(true, signal);
  }
}

/** 仅重建单张云端表（DROP + CREATE），用于常规同步失败后的兜底 */
export async function recreateSingleCloudTableFromLocal(
  table: string,
  localCreateSql: string,
  signal?: AbortSignal,
): Promise<void> {
  await trySetCloudForeignKeys(false, signal);
  try {
    const drop = await executeCloudSql(`DROP TABLE IF EXISTS ${quoteIdent(table)}`, undefined, { signal });
    if (!drop.ok && !/no such table/i.test(drop.message)) {
      throw new Error(`云端删表 ${table} 失败：${drop.message}`);
    }
    const createSql = toCloudMirrorCreateSql(localCreateSql);
    const create = await executeCloudSql(createSql, undefined, { signal });
    if (!create.ok) {
      throw new Error(`云端建表 ${table} 失败：${create.message}`);
    }
  } finally {
    await trySetCloudForeignKeys(true, signal);
  }
}

