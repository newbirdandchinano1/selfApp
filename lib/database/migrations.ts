import type { SQLiteDatabase } from 'expo-sqlite';
import { DB_VERSION } from './constants';
import { ensureColumn } from './migrate-util';

/**
 * 云恢复或历史数据漂移后，清理无法满足外键的孤儿行/字段。
 * 调用方应已 `PRAGMA foreign_keys = OFF`。
 */

export async function migrateDropPersonaPortraitCache(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['drop_persona_portrait_cache_v33'],
  );
  if (done) return;

  await db.execAsync('DROP TABLE IF EXISTS persona_portrait_cache');
  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'drop_persona_portrait_cache_v33',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/**
 * v58：本地通知收件箱（未读列表）。无 sync_status，不进云 / REST。
 */
/** v59：衣橱云同步本地镜像表（对齐后端 wardrobe_*） */
export async function migrateEnsureWardrobeTables(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['wardrobe_tables_v59'],
  );
  if (done) return;

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS wardrobe_closets (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      is_default INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE TABLE IF NOT EXISTS wardrobe_categories (
      id TEXT PRIMARY KEY NOT NULL,
      closet_id TEXT NOT NULL,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      tint TEXT,
      tint2 TEXT,
      tone TEXT,
      is_builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE TABLE IF NOT EXISTS wardrobe_occasions (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      is_builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE TABLE IF NOT EXISTS wardrobe_items (
      id TEXT PRIMARY KEY NOT NULL,
      closet_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      name TEXT NOT NULL,
      brand TEXT,
      color TEXT,
      season TEXT,
      price_cents INTEGER,
      currency TEXT NOT NULL DEFAULT 'CNY',
      fit TEXT,
      warmth TEXT,
      sku_code TEXT,
      art_key TEXT,
      tint TEXT,
      tint2 TEXT,
      line TEXT,
      tags_json TEXT,
      image_uri TEXT,
      cutout_uri TEXT,
      purchased_on TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      wear_count INTEGER NOT NULL DEFAULT 0,
      last_worn_on TEXT,
      note TEXT,
      extra_data TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE TABLE IF NOT EXISTS wardrobe_outfits (
      id TEXT PRIMARY KEY NOT NULL,
      closet_id TEXT NOT NULL,
      name TEXT NOT NULL,
      occasion_id TEXT,
      note TEXT,
      cover_item_id TEXT,
      wear_count INTEGER NOT NULL DEFAULT 0,
      last_worn_on TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE TABLE IF NOT EXISTS wardrobe_outfit_items (
      id TEXT PRIMARY KEY NOT NULL,
      outfit_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE TABLE IF NOT EXISTS wardrobe_wear_logs (
      id TEXT PRIMARY KEY NOT NULL,
      closet_id TEXT NOT NULL,
      worn_on TEXT NOT NULL,
      source TEXT NOT NULL,
      item_id TEXT,
      outfit_id TEXT,
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE TABLE IF NOT EXISTS wardrobe_option_values (
      id TEXT PRIMARY KEY NOT NULL,
      closet_id TEXT,
      kind TEXT NOT NULL,
      value TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      is_builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE TABLE IF NOT EXISTS wardrobe_body_profile (
      id TEXT PRIMARY KEY NOT NULL,
      closet_id TEXT,
      height_cm REAL,
      weight_kg REAL,
      shoulder_cm REAL,
      bust_cm REAL,
      waist_cm REAL,
      hip_cm REAL,
      inseam_cm REAL,
      foot_mm REAL,
      size_top TEXT,
      size_bottom TEXT,
      size_shoe TEXT,
      note TEXT,
      extra_data TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_wardrobe_closets_updated_at ON wardrobe_closets(updated_at);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_categories_closet_sort ON wardrobe_categories(closet_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_categories_updated_at ON wardrobe_categories(updated_at);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_occasions_sort ON wardrobe_occasions(sort_order);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_occasions_updated_at ON wardrobe_occasions(updated_at);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_items_closet_updated ON wardrobe_items(closet_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_items_category ON wardrobe_items(category_id);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_items_status ON wardrobe_items(status);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_outfits_closet_updated ON wardrobe_outfits(closet_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_outfits_occasion ON wardrobe_outfits(occasion_id);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_outfit_items_outfit ON wardrobe_outfit_items(outfit_id);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_outfit_items_item ON wardrobe_outfit_items(item_id);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_wear_logs_closet_day ON wardrobe_wear_logs(closet_id, worn_on);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_wear_logs_item_day ON wardrobe_wear_logs(item_id, worn_on);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_option_values_kind ON wardrobe_option_values(kind, sort_order);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_body_profile_closet ON wardrobe_body_profile(closet_id);
  `);

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'wardrobe_tables_v59',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

export async function migrateEnsureNotificationInboxLocal(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['notification_inbox_local_v58'],
  );
  if (done) return;

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS notification_inbox (
      id TEXT PRIMARY KEY NOT NULL,
      dedupe_key TEXT NOT NULL,
      category TEXT NOT NULL,
      module_tab TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      data_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      read_at TEXT NULL,
      source TEXT NOT NULL DEFAULT 'local'
    );
    CREATE UNIQUE INDEX IF NOT EXISTS ux_notification_inbox_dedupe
      ON notification_inbox(dedupe_key);
    CREATE INDEX IF NOT EXISTS ix_notification_inbox_unread
      ON notification_inbox(read_at, module_tab, created_at);
  `);

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'notification_inbox_local_v58',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/**
 * v57：我的道路 — life_directions / life_bets + projects.life_bet_id。
 * OCC 列随建表带上（sync_revision_cols_v56 不会对后续新表重跑）。
 */
export async function migrateEnsureLifeRoadTables(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['life_road_tables_v57'],
  );
  if (done) return;

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS life_directions (
      id TEXT PRIMARY KEY NOT NULL,
      body TEXT NOT NULL,
      year_theme TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );

    CREATE TABLE IF NOT EXISTS life_bets (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      horizon TEXT NOT NULL CHECK (horizon IN ('year', 'multi', 'farther')),
      year INTEGER,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'on_track' CHECK (status IN ('on_track', 'paused', 'arrived', 'dropped')),
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_life_directions_updated_at ON life_directions(updated_at);
    CREATE INDEX IF NOT EXISTS idx_life_bets_horizon_year_sort ON life_bets(horizon, year, sort_order);
    CREATE INDEX IF NOT EXISTS idx_life_bets_status ON life_bets(status);
    CREATE INDEX IF NOT EXISTS idx_life_bets_updated_at ON life_bets(updated_at);
  `);

  await ensureColumn(db, 'projects', 'life_bet_id', 'TEXT');
  await ensureColumn(db, 'life_directions', 'year_theme', 'TEXT');
  await ensureColumn(db, 'life_directions', 'server_rev', 'INTEGER NOT NULL DEFAULT 1');
  await ensureColumn(db, 'life_directions', 'mutation_id', 'TEXT');
  await ensureColumn(db, 'life_directions', 'last_pushed_mutation_id', 'TEXT');
  await ensureColumn(db, 'life_bets', 'server_rev', 'INTEGER NOT NULL DEFAULT 1');
  await ensureColumn(db, 'life_bets', 'mutation_id', 'TEXT');
  await ensureColumn(db, 'life_bets', 'last_pushed_mutation_id', 'TEXT');

  try {
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_projects_life_bet_id ON projects(life_bet_id);
    `);
  } catch (e) {
    console.warn('idx_projects_life_bet_id ensure failed', e);
  }

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'life_road_tables_v57',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/**
 * v60：道路年季月拆解 — life_road_nodes + projects.life_month_goal_id；
 * 并将旧 life_bets 迁入节点（幂等，见 life_road_nodes_v60 meta）。
 */
export async function migrateEnsureLifeRoadNodesV60(db: SQLiteDatabase): Promise<void> {
  // 幂等补列：即使 meta 已标记完成，也要保证旧库缺列时能自愈
  await ensureColumn(db, 'projects', 'life_month_goal_id', 'TEXT');
  try {
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_projects_life_month_goal_id ON projects(life_month_goal_id);
    `);
  } catch (e) {
    console.warn('idx_projects_life_month_goal_id ensure failed', e);
  }

  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['life_road_nodes_v60'],
  );
  if (done) return;

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS life_road_nodes (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('multi', 'farther', 'year', 'quarter', 'month')),
      title TEXT NOT NULL,
      note TEXT,
      calendar_year INTEGER,
      quarter INTEGER,
      month INTEGER,
      parent_id TEXT,
      status TEXT NOT NULL DEFAULT 'on_track'
        CHECK (status IN ('on_track', 'paused', 'arrived', 'dropped')),
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_life_road_nodes_kind_year
      ON life_road_nodes(kind, calendar_year, quarter, month, sort_order);
    CREATE INDEX IF NOT EXISTS idx_life_road_nodes_parent ON life_road_nodes(parent_id);
    CREATE INDEX IF NOT EXISTS idx_life_road_nodes_status ON life_road_nodes(status);
    CREATE INDEX IF NOT EXISTS idx_life_road_nodes_updated_at ON life_road_nodes(updated_at);
  `);

  // 本地一次性迁移：旧赌注 → 节点（保留 id，便于项目挂载衔接）
  try {
    await migrateLifeBetsIntoRoadNodesLocal(db);
  } catch (e) {
    console.warn('[db] life_bets → life_road_nodes migrate failed', e);
  }

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'life_road_nodes_v60',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/** 项目 status 对齐任务：active→todo，paused→shelved，completed/archived→done */
export async function migrateProjectStatusAlignTaskV61(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['project_status_align_task_v61'],
  );
  if (done) return;

  await db.runAsync(`UPDATE projects SET status = 'todo' WHERE status = 'active'`);
  await db.runAsync(`UPDATE projects SET status = 'shelved' WHERE status = 'paused'`);
  await db.runAsync(`UPDATE projects SET status = 'done' WHERE status IN ('completed', 'archived')`);

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'project_status_align_task_v61',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/** 将 life_bets 迁入 life_road_nodes，并把 projects.life_bet_id 对到月目标 */
export async function migrateLifeBetsIntoRoadNodesLocal(db: SQLiteDatabase): Promise<void> {
  const existing = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM life_road_nodes`,
  );
  if (Number(existing?.cnt ?? 0) > 0) return;

  const bets = await db.getAllAsync<{
    id: string;
    title: string;
    horizon: string;
    year: number | null;
    note: string | null;
    status: string;
    sort_order: number;
    created_at: string;
    updated_at: string;
    sync_status: string;
    extra_data: string | null;
    server_rev: number | null;
    mutation_id: string | null;
    last_pushed_mutation_id: string | null;
  }>(`SELECT * FROM life_bets WHERE sync_status != 'pending_delete'`);

  if (!bets?.length) return;

  const nowYear = new Date().getFullYear();
  const nowMonth = new Date().getMonth() + 1;
  const monthToQuarter = (m: number) =>
    m <= 3 ? 1 : m <= 6 ? 2 : m <= 9 ? 3 : 4;

  const direction = await db.getFirstAsync<{ year_theme: string | null }>(
    `SELECT year_theme FROM life_directions
     WHERE sync_status != 'pending_delete'
     ORDER BY updated_at DESC LIMIT 1`,
  );

  const yearBets = bets.filter((b) => b.horizon === 'year');
  const yearsTouched = new Set<number>();
  for (const b of yearBets) {
    yearsTouched.add(b.year ?? nowYear);
  }
  if (direction?.year_theme?.trim()) yearsTouched.add(nowYear);

  for (const y of yearsTouched) {
    const theme =
      y === nowYear && direction?.year_theme?.trim()
        ? direction.year_theme.trim().slice(0, 40)
        : `${y} 年方向`;
    const id = `lrn_y_${y}`;
    await db.runAsync(
      `INSERT OR IGNORE INTO life_road_nodes (
        id, kind, title, note, calendar_year, quarter, month, parent_id, status,
        sort_order, created_at, updated_at, sync_status, extra_data,
        server_rev, mutation_id, last_pushed_mutation_id
      ) VALUES (?, 'year', ?, NULL, ?, NULL, NULL, NULL, 'on_track',
        1000, datetime('now'), datetime('now'), 'pending_create', NULL, 1, NULL, NULL)`,
      [id, theme, y],
    );
  }

  // 多年 / 更远：原样迁入，保留 id
  for (const b of bets) {
    if (b.horizon !== 'multi' && b.horizon !== 'farther') continue;
    await db.runAsync(
      `INSERT OR IGNORE INTO life_road_nodes (
        id, kind, title, note, calendar_year, quarter, month, parent_id, status,
        sort_order, created_at, updated_at, sync_status, extra_data,
        server_rev, mutation_id, last_pushed_mutation_id
      ) VALUES (?, ?, ?, ?, NULL, NULL, NULL, NULL, ?,
        ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        b.id,
        b.horizon,
        b.title,
        b.note,
        b.status,
        b.sort_order,
        b.created_at,
        b.updated_at,
        b.sync_status === 'synced' ? 'pending_create' : b.sync_status,
        b.extra_data,
        b.server_rev ?? 1,
        b.mutation_id,
        b.last_pushed_mutation_id,
      ],
    );
  }

  // 今年赌注 → 月目标：从当前月起填空月，保留原 id 以便项目挂载
  const usedMonths = new Map<string, Set<number>>(); // year → months
  const sortedYear = [...yearBets].sort((a, b) => a.sort_order - b.sort_order);
  for (const b of sortedYear) {
    const y = b.year ?? nowYear;
    if (!usedMonths.has(String(y))) usedMonths.set(String(y), new Set());
    const used = usedMonths.get(String(y))!;
    let month = y === nowYear ? nowMonth : 1;
    for (let i = 0; i < 12; i += 1) {
      const candidate = ((month - 1 + i) % 12) + 1;
      if (!used.has(candidate)) {
        month = candidate;
        break;
      }
    }
    used.add(month);
    const q = monthToQuarter(month);
    await db.runAsync(
      `INSERT OR IGNORE INTO life_road_nodes (
        id, kind, title, note, calendar_year, quarter, month, parent_id, status,
        sort_order, created_at, updated_at, sync_status, extra_data,
        server_rev, mutation_id, last_pushed_mutation_id
      ) VALUES (?, 'month', ?, ?, ?, ?, ?, NULL, ?,
        ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        b.id,
        b.title,
        b.note,
        y,
        q,
        month,
        b.status,
        b.sort_order,
        b.created_at,
        b.updated_at,
        b.sync_status === 'synced' ? 'pending_create' : b.sync_status,
        b.extra_data,
        b.server_rev ?? 1,
        b.mutation_id,
        b.last_pushed_mutation_id,
      ],
    );
    // 项目：原挂该赌注的 → 月目标
    await db.runAsync(
      `UPDATE projects
       SET life_month_goal_id = ?, updated_at = datetime('now'),
           sync_status = CASE
             WHEN sync_status = 'synced' THEN 'pending_update'
             ELSE sync_status
           END
       WHERE life_bet_id = ?
         AND (life_month_goal_id IS NULL OR life_month_goal_id = '')
         AND sync_status != 'pending_delete'`,
      [b.id, b.id],
    );
  }
}

/** Phase 1：业务表 server_rev / mutation_id / last_pushed_mutation_id */
export async function migrateEnsureSyncRevisionColumns(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['sync_revision_cols_v56'],
  );
  if (done) return;

  const tables = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != 'app_meta'`,
  );
  for (const t of tables ?? []) {
    const table = String(t.name ?? '').trim();
    if (!table || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) continue;
    const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!columns.some(c => c.name === 'sync_status')) continue;
    await ensureColumn(db, table, 'server_rev', 'INTEGER NOT NULL DEFAULT 1');
    await ensureColumn(db, table, 'mutation_id', 'TEXT');
    await ensureColumn(db, table, 'last_pushed_mutation_id', 'TEXT');
  }

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'sync_revision_cols_v56',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

export async function migrateDropLegacyAccountsLedger(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['drop_legacy_accounts_ledger_v53'],
  );
  if (done) return;

  await db.execAsync(`
    DROP TABLE IF EXISTS account_transactions;
    DROP TABLE IF EXISTS accounts;
  `);
  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'drop_legacy_accounts_ledger_v53',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

export async function migrateDropRemovedProfileFeatures(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['drop_profile_features_v44'],
  );
  if (done) return;

  await db.execAsync(`
    DROP TABLE IF EXISTS earned_rewards;
    DROP TABLE IF EXISTS wish_items;
    DROP TABLE IF EXISTS goal_dimensions;
    DROP TABLE IF EXISTS visions;
  `);

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'drop_profile_features_v44',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/** v44 曾误删 persona_portrait；v45 补回该列（个人信息功能保留） */
export async function migrateRestorePersonaPortraitColumn(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['restore_persona_portrait_v45'],
  );
  if (done) return;

  await ensureColumn(db, 'users', 'persona_portrait', 'TEXT');
  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'restore_persona_portrait_v45',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/** 体重日志表（初建；云同步列见 weight_logs_cloud_sync_v62） */
export async function migrateEnsureWeightLogsLocal(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['weight_logs_local_v51'],
  );
  if (done) return;

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS weight_logs (
      id TEXT PRIMARY KEY NOT NULL,
      recorded_ymd TEXT NOT NULL UNIQUE,
      weight_kg REAL NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_weight_logs_ymd ON weight_logs(recorded_ymd);
  `);
  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'weight_logs_local_v51',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/** 体重日志参与云同步：补 sync_status / server_rev / mutation_id */
export async function migrateWeightLogsCloudSync(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['weight_logs_cloud_sync_v62'],
  );
  if (done) return;

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS weight_logs (
      id TEXT PRIMARY KEY NOT NULL,
      recorded_ymd TEXT NOT NULL UNIQUE,
      weight_kg REAL NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_weight_logs_ymd ON weight_logs(recorded_ymd);
  `);
  await ensureColumn(db, 'weight_logs', 'sync_status', `TEXT NOT NULL DEFAULT 'synced'`);
  await ensureColumn(db, 'weight_logs', 'server_rev', 'INTEGER NOT NULL DEFAULT 1');
  await ensureColumn(db, 'weight_logs', 'mutation_id', 'TEXT');
  await ensureColumn(db, 'weight_logs', 'last_pushed_mutation_id', 'TEXT');

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'weight_logs_cloud_sync_v62',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/**
 * 历史版本会在本地种子写入一批内置习惯情境；情境应以接口为准。
 * 一次性清掉这些本地种子行，后续由 API reconcile 写回真实数据。
 */
export async function migrateRemoveSeededHabitContexts(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['remove_seeded_habit_contexts_v40'],
  );
  if (done) return;

  const table = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='habit_contexts'",
  );
  if (table) {
    await db.runAsync(
      `DELETE FROM habit_contexts
       WHERE is_builtin = 1
         AND id IN ('起床', '晨间', '中午', '午间', '晚间', '睡前', '全天')`,
    );
  }

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'remove_seeded_habit_contexts_v40',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/** 戒除「保持戒除」需写入 count=0；旧表 CHECK (count >= 1) 会导致确认失败 */
export async function migrateHabitCheckInsAllowZeroCount(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['habit_check_ins_allow_zero_count_v36'],
  );
  if (done) return;

  const table = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='habit_check_ins'",
  );
  if (!table) {
    await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
      'habit_check_ins_allow_zero_count_v36',
      '1',
    ]);
    return;
  }

  await db.execAsync('PRAGMA foreign_keys = OFF');
  try {
    await db.execAsync(`
      CREATE TABLE habit_check_ins_new (
        id TEXT PRIMARY KEY NOT NULL,
        habit_id TEXT NOT NULL,
        record_date TEXT NOT NULL,
        count INTEGER NOT NULL DEFAULT 1 CHECK (count >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'pending_create',
        FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
        UNIQUE(habit_id, record_date)
      );

      INSERT INTO habit_check_ins_new (
        id, habit_id, record_date, count, created_at, updated_at, sync_status
      )
      SELECT
        id, habit_id, record_date, count, created_at, updated_at, sync_status
      FROM habit_check_ins;

      DROP TABLE habit_check_ins;
      ALTER TABLE habit_check_ins_new RENAME TO habit_check_ins;

      CREATE INDEX IF NOT EXISTS idx_habit_check_ins_habit_id ON habit_check_ins(habit_id);
      CREATE INDEX IF NOT EXISTS idx_habit_check_ins_record_date ON habit_check_ins(record_date);
    `);
  } finally {
    await db.execAsync('PRAGMA foreign_keys = ON');
  }

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'habit_check_ins_allow_zero_count_v36',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}


/**
 * 恢复心愿板表：若曾被 drop_wish_board_items_v43 删除，则重建。
 */
export async function migrateRestoreWishBoardItems(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['restore_wish_board_items_v46'],
  );
  if (done) return;

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS wish_board_items (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      note TEXT,
      icon_key TEXT,
      wish_type TEXT NOT NULL DEFAULT 'once' CHECK (wish_type IN ('once', 'repeat')),
      cost_points REAL NOT NULL DEFAULT 0 CHECK (cost_points >= 0),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'redeemed')),
      redeemed_at TEXT,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_wish_board_items_status ON wish_board_items(status);
    CREATE INDEX IF NOT EXISTS idx_wish_board_items_updated_at ON wish_board_items(updated_at);
    CREATE INDEX IF NOT EXISTS idx_wish_board_items_sort_order ON wish_board_items(sort_order);
  `);

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'restore_wish_board_items_v46',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

export async function migratePointsAllowDecimalAndSignedBalance(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['points_decimal_signed_balance_v42'],
  );
  if (done) return;

  await db.execAsync('PRAGMA foreign_keys = OFF');
  try {
    const hasWallet = await db.getFirstAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='points_wallet'",
    );
    if (hasWallet) {
      await db.execAsync(`
        CREATE TABLE points_wallet_new (
          id TEXT PRIMARY KEY NOT NULL,
          balance REAL NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          sync_status TEXT NOT NULL DEFAULT 'synced',
          extra_data TEXT
        );

        INSERT INTO points_wallet_new (id, balance, created_at, updated_at, sync_status, extra_data)
        SELECT id, balance, created_at, updated_at, sync_status, extra_data FROM points_wallet;

        DROP TABLE points_wallet;
        ALTER TABLE points_wallet_new RENAME TO points_wallet;
      `);
    }

    const hasLedger = await db.getFirstAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='points_ledger'",
    );
    if (hasLedger) {
      await db.execAsync(`
        CREATE TABLE points_ledger_new (
          id TEXT PRIMARY KEY NOT NULL,
          delta REAL NOT NULL,
          balance_after REAL NOT NULL,
          reason TEXT NOT NULL,
          ref_type TEXT,
          ref_id TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          sync_status TEXT NOT NULL DEFAULT 'pending_create',
          extra_data TEXT
        );

        INSERT INTO points_ledger_new (
          id, delta, balance_after, reason, ref_type, ref_id,
          created_at, updated_at, sync_status, extra_data
        )
        SELECT
          id, delta, balance_after, reason, ref_type, ref_id,
          created_at, updated_at, sync_status, extra_data
        FROM points_ledger;

        DROP TABLE points_ledger;
        ALTER TABLE points_ledger_new RENAME TO points_ledger;
      `);
    }
  } finally {
    await db.execAsync('PRAGMA foreign_keys = ON');
  }

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'points_decimal_signed_balance_v42',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/** 复盘模板 scope 支持 monthly；旧 CHECK 仅 daily/weekly */
export async function migrateReviewDimensionsAllowMonthly(db: SQLiteDatabase): Promise<void> {
  const metaKey = 'review_dimensions_allow_monthly_v37';
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    [metaKey],
  );
  if (done) return;

  const markDone = async () => {
    await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [metaKey, '1']);
    await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
  };

  const table = await db.getFirstAsync<{ name: string; sql: string | null }>(
    "SELECT name, sql FROM sqlite_master WHERE type='table' AND name='review_dimensions'",
  );
  if (!table) {
    // 可能上次中断只留下 *_new：收尾成正式表
    const orphanNew = await db.getFirstAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='review_dimensions_new'",
    );
    if (orphanNew) {
      await db.execAsync(`
        ALTER TABLE review_dimensions_new RENAME TO review_dimensions;
        CREATE INDEX IF NOT EXISTS idx_review_dimensions_scope ON review_dimensions(scope);
        CREATE INDEX IF NOT EXISTS idx_review_dimensions_sort_order ON review_dimensions(sort_order);
        CREATE INDEX IF NOT EXISTS idx_review_dimensions_updated_at ON review_dimensions(updated_at);
      `);
    }
    await markDone();
    return;
  }

  // 建表脚本已含 monthly，或旧库已迁完：无需再 rebuild
  if (/monthly/i.test(String(table.sql ?? ''))) {
    await db.execAsync('DROP TABLE IF EXISTS review_dimensions_new');
    await markDone();
    return;
  }

  const colNames = (
    await db.getAllAsync<{ name: string }>(`PRAGMA table_info(review_dimensions)`)
  ).map(c => c.name);
  const has = (name: string) => colNames.includes(name);
  const pick = (name: string, fallbackSql: string) => (has(name) ? name : fallbackSql);

  // 保留已存在的 OCC 列，避免 rebuild 后丢 server_rev
  const hasServerRev = has('server_rev');
  const hasMutationId = has('mutation_id');
  const hasLastPushed = has('last_pushed_mutation_id');

  await db.execAsync('PRAGMA foreign_keys = OFF');
  try {
    // 上次 exec 中断时常见残留，不先丢掉会报 already exists
    await db.execAsync('DROP TABLE IF EXISTS review_dimensions_new');

    await db.execAsync(`
      CREATE TABLE review_dimensions_new (
        id TEXT PRIMARY KEY NOT NULL,
        scope TEXT NOT NULL CHECK (scope IN ('daily', 'weekly', 'monthly')),
        title TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 1000,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'pending_create',
        extra_data TEXT
        ${hasServerRev ? ', server_rev INTEGER NOT NULL DEFAULT 1' : ''}
        ${hasMutationId ? ', mutation_id TEXT' : ''}
        ${hasLastPushed ? ', last_pushed_mutation_id TEXT' : ''}
      );
    `);

    const insertCols = [
      'id',
      'scope',
      'title',
      'sort_order',
      'created_at',
      'updated_at',
      'sync_status',
      'extra_data',
      ...(hasServerRev ? ['server_rev'] : []),
      ...(hasMutationId ? ['mutation_id'] : []),
      ...(hasLastPushed ? ['last_pushed_mutation_id'] : []),
    ];
    const selectExprs = [
      pick('id', `lower(hex(randomblob(8)))`),
      // 非法 scope 压成 daily，避免新 CHECK 挡死整库启动
      has('scope')
        ? `CASE WHEN scope IN ('daily', 'weekly', 'monthly') THEN scope ELSE 'daily' END`
        : `'daily'`,
      pick('title', `''`),
      pick('sort_order', '1000'),
      pick('created_at', `datetime('now')`),
      pick('updated_at', `datetime('now')`),
      pick('sync_status', `'synced'`),
      pick('extra_data', 'NULL'),
      ...(hasServerRev ? [pick('server_rev', '1')] : []),
      ...(hasMutationId ? [pick('mutation_id', 'NULL')] : []),
      ...(hasLastPushed ? [pick('last_pushed_mutation_id', 'NULL')] : []),
    ];

    await db.execAsync(`
      INSERT INTO review_dimensions_new (${insertCols.join(', ')})
      SELECT ${selectExprs.join(', ')}
      FROM review_dimensions;

      DROP TABLE review_dimensions;
      ALTER TABLE review_dimensions_new RENAME TO review_dimensions;

      CREATE INDEX IF NOT EXISTS idx_review_dimensions_scope ON review_dimensions(scope);
      CREATE INDEX IF NOT EXISTS idx_review_dimensions_sort_order ON review_dimensions(sort_order);
      CREATE INDEX IF NOT EXISTS idx_review_dimensions_updated_at ON review_dimensions(updated_at);
    `);
  } catch (e) {
    console.warn('migrateReviewDimensionsAllowMonthly failed', e);
    try {
      await db.execAsync('DROP TABLE IF EXISTS review_dimensions_new');
    } catch {
      /* ignore */
    }
    throw e;
  } finally {
    try {
      await db.execAsync('PRAGMA foreign_keys = ON');
    } catch {
      /* ignore */
    }
  }

  await markDone();
}

export async function migrateProjectTagsToGlobalTags(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['drop_legacy_project_tags_v52'],
  );
  if (done) return;

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#64748B',
      description TEXT,
      weight INTEGER NOT NULL DEFAULT 0,
      domain TEXT NOT NULL DEFAULT 'task',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS tag_links (
      id TEXT PRIMARY KEY NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );
  `);

  const hasProjectTags = await db.getFirstAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type='table' AND name='project_tags' LIMIT 1`,
  );
  if (hasProjectTags) {
    await db.execAsync(`
      INSERT OR IGNORE INTO tags (
        id, name, color, description, weight, created_at, updated_at, sync_status, extra_data
      )
      SELECT id, name, color, description, weight, created_at, updated_at, sync_status, extra_data
      FROM project_tags
    `);
  }

  const hasProjectTagLinks = await db.getFirstAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type='table' AND name='project_tag_links' LIMIT 1`,
  );
  if (hasProjectTagLinks) {
    await db.execAsync(`
      INSERT OR IGNORE INTO tag_links (
        id, entity_type, entity_id, tag_id, created_at, updated_at, sync_status
      )
      SELECT id, 'project', project_id, tag_id, created_at, updated_at, sync_status
      FROM project_tag_links
    `);
  }

  // 迁移完成后丢弃遗留表，避免双体系继续被同步/索引维护
  await db.execAsync(`
    DROP TABLE IF EXISTS project_tag_links;
    DROP TABLE IF EXISTS project_tags;
  `);

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'migrate_project_tags_to_global_tags_v1',
    '1',
  ]);
  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'drop_legacy_project_tags_v52',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/**
 * 标签按域拆分：task（项目/习惯/待办）与 memo（备忘录）互不混用。
 * 仅挂在备忘录上的旧标签归为 memo；其余（含无关联）归为 task。
 */
export async function migrateTagDomainSplit(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['tag_domain_split_v54'],
  );
  if (done) return;

  await ensureColumn(db, 'tags', 'domain', `TEXT NOT NULL DEFAULT 'task'`);

  // 先全部标为 task，再把「仅被 memo 关联」的改为 memo
  await db.runAsync(
    `UPDATE tags SET domain = 'task' WHERE domain IS NULL OR trim(domain) = '' OR domain NOT IN ('task', 'memo')`,
  );

  await db.runAsync(
    `UPDATE tags
     SET domain = 'memo',
         updated_at = datetime('now'),
         sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
     WHERE sync_status != 'pending_delete'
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
  );

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'tag_domain_split_v54',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

/**
 * v55：再次按关联修复 domain（v54 之后若同步缺 domain 又把 memo 冲成 task，在此纠正）。
 */
export async function migrateTagDomainSplitRepair(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['tag_domain_split_repair_v55'],
  );
  if (done) return;

  await ensureColumn(db, 'tags', 'domain', `TEXT NOT NULL DEFAULT 'task'`);

  await db.runAsync(
    `UPDATE tags SET domain = 'task' WHERE domain IS NULL OR trim(domain) = '' OR domain NOT IN ('task', 'memo')`,
  );

  await db.runAsync(
    `UPDATE tags
     SET domain = 'memo',
         updated_at = datetime('now'),
         sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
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
  );

  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    'tag_domain_split_repair_v55',
    '1',
  ]);
  await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
}

export async function migrateDropDeletedAtAndVersionColumns(db: SQLiteDatabase): Promise<void> {
  const done = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['drop_deleted_at_version_v31'],
  );
  if (done) return;

  const tables = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
  );

  await db.execAsync('PRAGMA foreign_keys = OFF');
  try {
    for (const { name } of tables) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) continue;
      const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${name})`);
      const colNames = cols.map(c => c.name);
      if (colNames.includes('deleted_at')) {
        await db.runAsync(`DELETE FROM ${name} WHERE deleted_at IS NOT NULL`);
      }
      if (colNames.includes('deleted_at')) {
        try {
          await db.execAsync(`ALTER TABLE ${name} DROP COLUMN deleted_at`);
        } catch (e) {
          console.warn(`DROP deleted_at on ${name} failed`, e);
        }
      }
      if (colNames.includes('version') && name !== 'app_meta') {
        try {
          await db.execAsync(`ALTER TABLE ${name} DROP COLUMN version`);
        } catch (e) {
          console.warn(`DROP version on ${name} failed`, e);
        }
      }
    }

    await db.execAsync('DROP INDEX IF EXISTS idx_habit_check_ins_deleted_at');
    const { ensureProjectToTaskCategoryMirrorTriggers } = await import(
      '@/lib/repositories/tasks/task-category-mirror'
    );
    await ensureProjectToTaskCategoryMirrorTriggers(db);

    await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
      'drop_deleted_at_version_v31',
      '1',
    ]);
    await db.runAsync('UPDATE app_meta SET value = ? WHERE key = ?', [String(DB_VERSION), 'schema_version']);
  } finally {
    await db.execAsync('PRAGMA foreign_keys = ON');
  }
}
