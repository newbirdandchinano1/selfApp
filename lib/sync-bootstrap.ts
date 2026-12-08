import { apiRequest } from '@/lib/api/http';
import type { SyncSnapshotMeta as SnapshotMeta } from '@/lib/api/types/sync';
import type { ApiRequestPriority } from '@/lib/api-request-queue';
import { readAppMeta, writeAppMeta } from '@/lib/api-local-bootstrap';
import { sqliteBindingFromJson } from '@/lib/cloud-sql-sync-util';
import { getDatabase } from '@/lib/database.native';
import { allowAlignCursor, allowBootstrapDone } from '@/lib/sync-apply-core';
import { setSyncChangeCursor } from '@/lib/sync-cursor';

export const BOOTSTRAP_DONE_KEY = 'sync_bootstrap_done_v1';
export const BOOTSTRAP_PHASE_KEY = 'sync_bootstrap_phase_v1';
export const BOOTSTRAP_CURSOR0_KEY = 'sync_bootstrap_cursor0_v1';

export type BootstrapPhase =
  | 'idle' | 'snapshot_streaming' | 'snapshot_complete'
  | 'cursor_aligned' | 'window_pulling' | 'bootstrap_done' | 'failed';

export type BootstrapOptions = {
  signal?: AbortSignal;
  /** Phase 4+：首组（home/health）灌完后回调，供开屏提前进主界面 */
  onCoreReady?: () => void;
};

let cachedBootstrapDone: boolean | null = null;

export async function getBootstrapPhase(): Promise<BootstrapPhase> {
  const v = await readAppMeta(BOOTSTRAP_PHASE_KEY);
  return (v as BootstrapPhase) || 'idle';
}
export async function isBootstrapDone(): Promise<boolean> {
  const done = (await readAppMeta(BOOTSTRAP_DONE_KEY)) === '1'
    && (await getBootstrapPhase()) === 'bootstrap_done';
  cachedBootstrapDone = done;
  return done;
}

export function isBootstrapDoneCached(): boolean {
  return cachedBootstrapDone === true;
}

export async function hydrateBootstrapDoneCache(): Promise<void> {
  await isBootstrapDone();
}

/** 登出 / 清库：丢弃 bootstrap 就绪标记，下次有网必须重新灌缓存。 */
export async function resetBootstrapCache(): Promise<void> {
  cachedBootstrapDone = false;
  await writeAppMeta(BOOTSTRAP_DONE_KEY, '');
  await writeAppMeta(BOOTSTRAP_PHASE_KEY, 'idle');
  await writeAppMeta(BOOTSTRAP_CURSOR0_KEY, '');
}
async function setPhase(p: BootstrapPhase): Promise<void> {
  await writeAppMeta(BOOTSTRAP_PHASE_KEY, p);
}

type SnapshotPage = {
  table: string;
  rows: Record<string, unknown>[];
  nextAfter: string | null;
  done: boolean;
  meta: { syncCursor: number };
};

type SnapshotGroup = {
  id: string;
  priority: ApiRequestPriority;
  tables: readonly string[];
};

/**
 * Phase 4+：snapshot 表分组。
 * 组间串行；组内并发；**首组完成后** onCoreReady 进主界面。
 * 默认 Tab 是健康首页，故 G1 先灌 home/health（再 tasks），避免开屏放行后仍空骨架。
 */
const SNAPSHOT_GROUPS: readonly SnapshotGroup[] = [
  {
    id: 'home',
    priority: 'high',
    tables: [
      'users', 'app_settings',
      'health_records', 'health_daily_targets', 'weight_logs',
    ],
  },
  {
    id: 'tasks',
    priority: 'high',
    tables: [
      'tasks', 'task_items', 'habits', 'habit_contexts', 'habit_check_ins',
      'projects', 'project_categories', 'task_categories',
      'frog_completion_events', 'task_execution_events', 'project_completion_logs',
      'schedule_placements', 'schedule_week_axis_snapshot',
      'points_wallet', 'points_ledger', 'wish_board_items',
      'tags', 'tag_links',
    ],
  },
  {
    id: 'finance',
    priority: 'low',
    tables: [
      'finance_transactions', 'finance_accounts', 'finance_account_types',
      'finance_flow_categories', 'finance_scheduled_expenses',
      'cash_flow_profile', 'cash_flow_incomes', 'cash_flow_holdings',
      'cash_flow_expense_lines', 'savings_plans', 'savings_plan_deposits',
    ],
  },
  {
    id: 'wardrobe_recipes',
    priority: 'low',
    tables: [
      'recipe_categories', 'recipe_items',
      'wardrobe_closets', 'wardrobe_categories', 'wardrobe_occasions',
      'wardrobe_items', 'wardrobe_outfits', 'wardrobe_outfit_items',
      'wardrobe_wear_logs', 'wardrobe_option_values', 'wardrobe_body_profile',
    ],
  },
  {
    id: 'review_other',
    priority: 'low',
    tables: [
      'life_directions', 'life_bets', 'life_road_nodes',
      'memos', 'memo_dimensions',
      'daily_review_journal', 'weekly_review_journal', 'monthly_review_journal',
      'review_dimensions', 'review_columns',
    ],
  },
];

/** 组内并发表数（仍受全局 api-request-queue 约束） */
const GROUP_TABLE_CONCURRENCY = 3;
/** 同表翻页预取：同时最多再拉 1 页（apply 仍按序） */
const TABLE_PAGE_PREFETCH = 1;
const DEFAULT_SNAPSHOT_LIMIT = 200;
const LARGE_SNAPSHOT_LIMIT = 500;
const DELETE_CHUNK = 80;
const UPSERT_CHUNK = 80;

const LARGE_SNAPSHOT_TABLES = new Set([
  'tasks',
  'task_items',
  'habit_check_ins',
  'frog_completion_events',
  'task_execution_events',
  'finance_transactions',
  'wardrobe_items',
  'wardrobe_wear_logs',
  'memos',
  'points_ledger',
  'tags',
  'tag_links',
]);

function snapshotLimitFor(table: string): number {
  return LARGE_SNAPSHOT_TABLES.has(table) ? LARGE_SNAPSHOT_LIMIT : DEFAULT_SNAPSHOT_LIMIT;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
}

async function mapPool(
  items: readonly string[],
  concurrency: number,
  worker: (item: string) => Promise<void>,
): Promise<boolean> {
  if (items.length === 0) return true;
  let next = 0;
  let failed = false;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (!failed) {
      const i = next;
      next += 1;
      if (i >= items.length) return;
      try {
        await worker(items[i]!);
      } catch (e) {
        failed = true;
        throw e;
      }
    }
  });
  try {
    await Promise.all(runners);
    return !failed;
  } catch (e) {
    console.warn('[sync-bootstrap] group worker failed', e);
    return false;
  }
}

async function fetchSnapshotPage(
  table: string,
  cursor0: number,
  after: string | null,
  priority: ApiRequestPriority,
  signal?: AbortSignal,
): Promise<SnapshotPage> {
  const limit = snapshotLimitFor(table);
  const qs =
    `table=${encodeURIComponent(table)}&limit=${limit}` +
    `${after ? `&after=${encodeURIComponent(after)}` : ''}` +
    `&cursor0=${cursor0}`;
  return apiRequest<SnapshotPage>(`/api/app/sync/snapshot?${qs}`, {
    method: 'GET',
    skipGlobalLoading: true,
    perAttemptTimeoutMs: 20_000,
    priority,
    signal: signal as never,
  });
}

/** 组内多表并发拉网，但同一 SQLite 连接上事务必须串行，否则 BEGIN 嵌套失败 */
let snapshotTxnTail: Promise<void> = Promise.resolve();

async function withDbTransaction(fn: () => Promise<void>): Promise<void> {
  const prev = snapshotTxnTail;
  let release!: () => void;
  snapshotTxnTail = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev.catch(() => {});
  try {
    const db = await getDatabase();
    await db.execAsync('BEGIN IMMEDIATE');
    try {
      await fn();
      await db.execAsync('COMMIT');
    } catch (e) {
      try {
        await db.execAsync('ROLLBACK');
      } catch {
        /* ignore */
      }
      throw e;
    }
  } finally {
    release();
  }
}

/**
 * 服务端 health_records 已 drop user_id（单用户）；本地仍保留 NOT NULL + FK。
 * 灌库时补 default，避免 NOT NULL constraint failed。
 * 另：服务端仍可能下发旧列 sodium；本地 schema 已迁到 calories。
 */
function remapHealthRecordSnapshotRow(
  row: Record<string, unknown>,
  colSet: Set<string>,
): Record<string, unknown> {
  const next = { ...row };
  if (colSet.has('user_id')) {
    const uid = typeof next.user_id === 'string' ? next.user_id.trim() : '';
    if (!uid) next.user_id = 'default';
  }
  if (colSet.has('calories') && !colSet.has('sodium') && next.sodium != null) {
    const cal = Number(next.calories);
    const sod = Number(next.sodium);
    if ((!Number.isFinite(cal) || cal === 0) && Number.isFinite(sod)) {
      next.calories = sod;
    }
    delete next.sodium;
  }
  if (colSet.has('target_calories') && !colSet.has('target_sodium') && next.target_sodium != null) {
    const cal = Number(next.target_calories);
    const sod = Number(next.target_sodium);
    if ((!Number.isFinite(cal) || cal === 0) && Number.isFinite(sod)) {
      next.target_calories = sod;
    }
    delete next.target_sodium;
  }
  return next;
}

/** Phase 4：同表一批 upsert 进事务；deleteSyncedAbsent 在整表拉完后单独调用 */
async function applySnapshotRows(
  table: string,
  rows: Record<string, unknown>[],
  pkCol: string,
  colSet: Set<string>,
): Promise<void> {
  if (!rows.length) return;
  const hasRev = colSet.has('server_rev');
  const db = await getDatabase();

  await withDbTransaction(async () => {
    for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
      const chunk = rows.slice(i, i + UPSERT_CHUNK);
      for (const raw of chunk) {
        const row = table === 'health_records' ? remapHealthRecordSnapshotRow(raw, colSet) : raw;
        const pk = String(row[pkCol] ?? row.id ?? '');
        if (!pk) continue;
        // 只写本地已有列，避免服务端多字段（如 sodium）导致 SQLite "no column named …"
        const keys = Object.keys(row).filter(
          (k) =>
            k !== 'sync_status' &&
            k !== 'last_pushed_mutation_id' &&
            k !== 'mutation_id' &&
            colSet.has(k),
        );
        if (!keys.includes(pkCol)) continue;
        // sync_status 必须进 INSERT：表默认 pending_create；若只写在 DO UPDATE，
        // 首次灌库会整表变成「假 pending」，侧边栏同步残留暴涨且 merge 会 skip。
        // （与 sync-apply upsertRowFromServer 同口径）
        const insertKeys = [...keys, 'sync_status'];
        const insertVals = [
          ...keys.map((k) => sqliteBindingFromJson(row[k])),
          'synced',
        ];
        if (colSet.has('mutation_id')) {
          insertKeys.push('mutation_id');
          insertVals.push(null);
        }
        if (colSet.has('last_pushed_mutation_id')) {
          insertKeys.push('last_pushed_mutation_id');
          insertVals.push(null);
        }
        const placeholders = insertKeys.map(() => '?').join(',');
        const updates = keys.filter((k) => k !== pkCol).map((k) => `\`${k}\`=excluded.\`${k}\``).join(',');
        const extra =
          `, \`sync_status\`='synced'` +
          (colSet.has('mutation_id') ? `, \`mutation_id\`=NULL` : '') +
          (colSet.has('last_pushed_mutation_id') ? `, \`last_pushed_mutation_id\`=NULL` : '') +
          (hasRev ? `, \`server_rev\`=COALESCE(excluded.\`server_rev\`, \`server_rev\`)` : '');
        if (!updates && !extra) continue;
        await db.runAsync(
          `INSERT INTO \`${table}\` (\`${insertKeys.join('`,`')}\`) VALUES (${placeholders}) ON CONFLICT(\`${pkCol}\`) DO UPDATE SET ${updates}${extra}`,
          insertVals,
        );
      }
    }
  });
}

async function resolveTablePkAndCols(
  table: string,
): Promise<{ pkCol: string; colSet: Set<string> } | null> {
  const db = await getDatabase();
  let pkCol = 'id';
  try {
    const info = await db.getAllAsync<{ name: string; pk: number }>(`PRAGMA table_info(\`${table}\`)`);
    const pk = (info ?? []).find((c) => Number(c.pk) === 1);
    if (pk?.name) pkCol = String(pk.name);
    const colSet = new Set((info ?? []).map((c) => String(c.name)));
    if (!colSet.has('sync_status')) return null;
    return { pkCol, colSet };
  } catch {
    return null;
  }
}

async function deleteSyncedAbsent(table: string, present: Set<string>, pkCol = 'id'): Promise<void> {
  const db = await getDatabase();
  try {
    const locals = await db.getAllAsync<{ pk: string }>(
      `SELECT \`${pkCol}\` AS pk FROM \`${table}\``,
    );
    const absent: string[] = [];
    for (const r of locals ?? []) {
      const pk = String(r.pk);
      if (!present.has(pk)) absent.push(pk);
    }
    if (absent.length === 0) return;

    await withDbTransaction(async () => {
      for (let i = 0; i < absent.length; i += DELETE_CHUNK) {
        const chunk = absent.slice(i, i + DELETE_CHUNK);
        const placeholders = chunk.map(() => '?').join(',');
        await db.runAsync(
          `DELETE FROM \`${table}\` WHERE \`${pkCol}\` IN (${placeholders})`,
          chunk,
        );
      }
    });
  } catch {
    /* 表不存在则跳过 */
  }
}

/**
 * 拉齐单表：页间预取下一页；apply 按序；整表结束再 deleteSyncedAbsent（避免分页中误删后续页）。
 */
async function pullAndApplySnapshotTable(
  table: string,
  cursor0: number,
  priority: ApiRequestPriority,
  signal?: AbortSignal,
): Promise<void> {
  const { beginCloudSqliteDirtyIgnoreBatch, endCloudSqliteDirtyIgnoreBatch } = await import(
    '@/lib/cloud-sql-dirty-track'
  );
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    throwIfAborted(signal);
    const schema = await resolveTablePkAndCols(table);
    if (!schema) return;
    const { pkCol, colSet } = schema;
    const present = new Set<string>();

    let after: string | null = null;
    let pending: Promise<SnapshotPage> | null = fetchSnapshotPage(
      table,
      cursor0,
      after,
      priority,
      signal,
    );

    for (let pages = 0; pages < 500; pages++) {
      throwIfAborted(signal);
      if (!pending) break;
      const page = await pending;
      pending = null;

      const rows = page.rows ?? [];
      for (const row of rows) {
        const pk = String(row[pkCol] ?? row.id ?? '');
        if (pk) present.add(pk);
      }

      const shouldContinue = !page.done && !!page.nextAfter;
      if (shouldContinue && TABLE_PAGE_PREFETCH > 0) {
        after = page.nextAfter;
        pending = fetchSnapshotPage(table, cursor0, after, priority, signal);
      }

      try {
        await applySnapshotRows(table, rows, pkCol, colSet);
      } catch (e) {
        console.warn('[sync-bootstrap] snapshot apply 失败', table, e);
        throw e;
      }

      if (!shouldContinue) break;
      if (!pending) {
        after = page.nextAfter;
        pending = fetchSnapshotPage(table, cursor0, after, priority, signal);
      }
    }

    await deleteSyncedAbsent(table, present, pkCol);
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
}

/** 全量快照：分组并行；首组（home）完成后触发 onCoreReady */
async function runFullSnapshot(
  cursor0: number,
  opts?: { signal?: AbortSignal; onCoreReady?: () => void },
): Promise<boolean> {
  for (let gi = 0; gi < SNAPSHOT_GROUPS.length; gi++) {
    const group = SNAPSHOT_GROUPS[gi]!;
    throwIfAborted(opts?.signal);
    const ok = await mapPool(group.tables, GROUP_TABLE_CONCURRENCY, (table) =>
      pullAndApplySnapshotTable(table, cursor0, group.priority, opts?.signal),
    );
    if (!ok) return false;
    if (gi === 0) {
      try {
        opts?.onCoreReady?.();
      } catch (e) {
        console.warn('[sync-bootstrap] onCoreReady 回调异常', e);
      }
    }
  }
  return true;
}

let bootstrapInFlight: Promise<boolean> | null = null;

async function finishWindowPullAndDone(): Promise<boolean> {
  await setPhase('window_pulling');
  try {
    const { pullChanges } = await import('@/lib/sync-manager');
    const res = await pullChanges();
    if (!allowBootstrapDone({
      snapshotComplete: true,
      cursorAligned: true,
      windowPullSucceeded: true,
      needFullSync: res.needFullSync,
    })) {
      await setPhase('failed');
      return false;
    }
  } catch (e) {
    await setPhase('failed');
    console.warn('[sync-bootstrap] window pull 失败', e);
    return false;
  }
  await writeAppMeta(BOOTSTRAP_DONE_KEY, '1');
  await setPhase('bootstrap_done');
  cachedBootstrapDone = true;
  return true;
}

/** snapshotComplete 之后才允许 SET cursor，再抽干 window pull 才 bootstrap_done */
async function alignCursorThenPull(cursor0: number): Promise<boolean> {
  if (!allowAlignCursor(true)) {
    await setPhase('failed');
    return false;
  }
  await setPhase('snapshot_complete');
  await writeAppMeta(BOOTSTRAP_CURSOR0_KEY, String(Math.floor(cursor0)));
  await setSyncChangeCursor(Math.floor(cursor0));
  await setPhase('cursor_aligned');
  return finishWindowPullAndDone();
}

/** Phase 3 四段闸门：snapshotComplete → SET cursor=cursor0 → pull → bootstrap_done */
export async function runBootstrapGate(opts?: BootstrapOptions): Promise<boolean> {
  if (bootstrapInFlight) return bootstrapInFlight;
  bootstrapInFlight = (async () => {
    await setPhase('snapshot_streaming');
    // 会话开始：cursor0 读一次，后续分页原样回传
    let cursor0 = NaN;
    try {
      const meta = await apiRequest<SnapshotMeta>('/api/app/sync/snapshot-meta', {
        method: 'GET',
        skipGlobalLoading: true,
        perAttemptTimeoutMs: 15_000,
        priority: 'high',
        signal: opts?.signal as never,
      });
      cursor0 = Number(meta?.syncCursor ?? NaN);
    } catch {
      cursor0 = NaN;
    }
    if (Number.isFinite(cursor0) && (cursor0 as number) >= 0) {
      const ok = await runFullSnapshot(Math.floor(cursor0 as number), {
        signal: opts?.signal,
        onCoreReady: opts?.onCoreReady,
      });
      if (ok) return alignCursorThenPull(Math.floor(cursor0 as number));
      await setPhase('failed');
      console.warn('[sync-bootstrap] snapshot 灌库失败，已中止 bootstrap');
      return false;
    }
    // B1：不再回退到裸 GET /pages/tasks 危险大包（服务端默认 410）。
    // 无 snapshot-meta 时失败，需升级后端以提供 /sync/snapshot-*。
    await setPhase('failed');
    console.warn(
      '[sync-bootstrap] 缺少 snapshot-meta，已取消危险 tasks bootstrap 回退；请升级后端',
    );
    return false;
  })();
  try {
    return await bootstrapInFlight;
  } finally {
    bootstrapInFlight = null;
  }
}

export async function bootstrapIfNeeded(opts?: BootstrapOptions): Promise<boolean> {
  if (await isBootstrapDone()) {
    opts?.onCoreReady?.();
    return true;
  }
  const phase = await getBootstrapPhase();
  if (phase === 'failed' || phase === 'idle') return runBootstrapGate(opts);
  // window_pulling 失败重试：cursor 已是 cursor0，只重试 pull
  if (phase === 'window_pulling' || phase === 'cursor_aligned') {
    opts?.onCoreReady?.();
    return finishWindowPullAndDone();
  }
  // 已在 snapshot 中途（如进程被杀）：整段重跑
  if (
    phase === 'snapshot_streaming' ||
    phase === 'snapshot_complete'
  ) {
    return runBootstrapGate(opts);
  }
  return runBootstrapGate(opts);
}

/** needFullSync → bootstrap（禁止把 cursor 先跳到 max；禁止另开 /sync/full） */
export async function handleNeedFullSync(): Promise<boolean> {
  cachedBootstrapDone = false;
  await writeAppMeta(BOOTSTRAP_DONE_KEY, '');
  return runBootstrapGate();
}
