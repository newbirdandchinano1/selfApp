import { enableCloudSqliteMutationTrackingOnDatabase } from '@/lib/cloud-sql-dirty-track';
import { INBOX_PROJECT_CATEGORY_ID, INBOX_PROJECT_CATEGORY_NAME } from '@/lib/repositories/projects/constants';
import { getDatabase } from './connection';
import { DB_VERSION } from './constants';
import { ensureColumn } from './migrate-util';
import {
  migrateDropDeletedAtAndVersionColumns,
  migrateDropPersonaPortraitCache,
  migrateDropRemovedProfileFeatures,
  migrateRestorePersonaPortraitColumn,
  migrateEnsureWeightLogsLocal,
  migrateWeightLogsCloudSync,
  migrateHabitCheckInsAllowZeroCount,
  migrateRestoreWishBoardItems,
  migratePointsAllowDecimalAndSignedBalance,
  migrateRemoveSeededHabitContexts,
  migrateProjectTagsToGlobalTags,
  migrateTagDomainSplit,
  migrateTagDomainSplitRepair,
  migrateDropLegacyAccountsLedger,
  migrateEnsureSyncRevisionColumns,
  migrateEnsureLifeRoadTables,
  migrateEnsureLifeRoadNodesV60,
  migrateProjectStatusAlignTaskV61,
  migrateEnsureNotificationInboxLocal,
  migrateEnsureWardrobeTables,
  migrateReviewDimensionsAllowMonthly,
} from './migrations';
import { applyBaseSchema } from './schema';

/**
 * 打开库 → 建表 → 种子/补列/索引 → 跑遗留 migration（3.D.1）。
 */
export async function initDatabase() {
  const db = await getDatabase();

  await applyBaseSchema(db);

  // 必须在任何 project_categories 写入之前换掉旧镜像触发器。
  // 旧触发器用 INSERT OR REPLACE；Expo SQLite 在嵌套语句里会 UNIQUE constraint failed，
  // 而下方 inbox 种子的 UPDATE 会立刻打到 UPDATE 触发器，导致整段 initDatabase 失败（iPad 旧库尤甚）。
  try {
    const { ensureProjectToTaskCategoryMirrorTriggers } = await import(
      '@/lib/repositories/tasks/task-category-mirror'
    );
    await ensureProjectToTaskCategoryMirrorTriggers(db);
  } catch (e) {
    console.warn('启动时重建 project_categories → task_categories 触发器失败', e);
    try {
      await db.execAsync(`
        DROP TRIGGER IF EXISTS trg_project_categories_ai_to_task;
        DROP TRIGGER IF EXISTS trg_project_categories_au_to_task;
      `);
    } catch {
      /* ignore */
    }
  }

  const { migrateAppSettingsFromAsyncStorageIfNeeded } = await import('@/lib/app-settings-store');
  await migrateAppSettingsFromAsyncStorageIfNeeded();

  await db.runAsync('INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)', ['schema_version', String(DB_VERSION)]);
  try {
    await db.runAsync(
      `INSERT OR IGNORE INTO project_categories (
        id, name, created_at, updated_at, sync_status, extra_data
      ) VALUES (?, ?, datetime('now'), datetime('now'), 'synced', NULL)`,
      [INBOX_PROJECT_CATEGORY_ID, INBOX_PROJECT_CATEGORY_NAME]
    );
    await db.runAsync(
      `UPDATE project_categories
       SET name = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [INBOX_PROJECT_CATEGORY_NAME, INBOX_PROJECT_CATEGORY_ID]
    );
  } catch (e) {
    // 仍可能撞上尚未换掉的旧触发器：先卸触发器再种子，后面镜像步骤会重建安全触发器
    console.warn('inbox project_categories 种子失败，卸触发器后重试', e);
    await db.execAsync(`
      DROP TRIGGER IF EXISTS trg_project_categories_ai_to_task;
      DROP TRIGGER IF EXISTS trg_project_categories_au_to_task;
    `);
    await db.runAsync(
      `INSERT OR IGNORE INTO project_categories (
        id, name, created_at, updated_at, sync_status, extra_data
      ) VALUES (?, ?, datetime('now'), datetime('now'), 'synced', NULL)`,
      [INBOX_PROJECT_CATEGORY_ID, INBOX_PROJECT_CATEGORY_NAME]
    );
    await db.runAsync(
      `UPDATE project_categories
       SET name = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [INBOX_PROJECT_CATEGORY_NAME, INBOX_PROJECT_CATEGORY_ID]
    );
  }
  await db.execAsync(`
    INSERT OR IGNORE INTO finance_flow_categories (
      id, name, parent_id, sort_order, is_builtin, created_at, updated_at, sync_status, extra_data
    ) VALUES
      ('finance-category-snack', '零食', NULL, 1, 1, datetime('now'), datetime('now'), 'synced', NULL),
      ('finance-category-drink', '饮品', NULL, 2, 1, datetime('now'), datetime('now'), 'synced', NULL),
      ('finance-category-dining', '餐饮', NULL, 3, 1, datetime('now'), datetime('now'), 'synced', NULL);
  `);

  // 习惯情境不本地种子，一律以接口 habit_contexts 为准。

  // 数据迁移/回填可能遇到云恢复后的孤儿外键；先关 FK，末尾 repair 后再打开。
  await db.execAsync('PRAGMA foreign_keys = OFF');

  await ensureColumn(db, 'users', 'avatar_uri', 'TEXT');
  await ensureColumn(db, 'users', 'persona_portrait', 'TEXT');
  await ensureColumn(db, 'users', 'gender', 'TEXT');
  await ensureColumn(db, 'users', 'lifestyle', 'TEXT');
  await ensureColumn(db, 'users', 'goal', 'TEXT');
  await ensureColumn(db, 'users', 'workout_days', 'TEXT');
  await ensureColumn(db, 'users', 'rest_days', 'TEXT');
  await ensureColumn(db, 'users', 'birthday', 'TEXT');
  // Some SQLite builds don't allow adding a NOT NULL column via ALTER TABLE reliably.
  // Keep it nullable on migration and treat NULL as "unsorted" in queries.
  await ensureColumn(db, 'project_categories', 'sort_order', 'INTEGER');
  await ensureColumn(db, 'task_categories', 'sort_order', 'INTEGER');
  await ensureColumn(db, 'projects', 'category_id', 'TEXT');
  await ensureColumn(db, 'projects', 'life_bet_id', 'TEXT');
  // 须在下方 idx_projects_life_month_goal_id 之前补齐，否则旧库整段建索引会因缺列失败
  await ensureColumn(db, 'projects', 'life_month_goal_id', 'TEXT');
  await ensureColumn(db, 'projects', 'priority', 'INTEGER NOT NULL DEFAULT 0');
  await ensureColumn(db, 'projects', 'note', 'TEXT');
  await ensureColumn(db, 'projects', 'extra_data', 'TEXT');
  await ensureColumn(db, 'projects', 'inbox_entered_at', 'TEXT');
  await db.runAsync(`UPDATE projects SET priority = 0 WHERE priority IS NULL`);
  await db.runAsync(
    `UPDATE projects
     SET inbox_entered_at = COALESCE(updated_at, created_at)
     WHERE category_id = ?
       AND inbox_entered_at IS NULL`,
    [INBOX_PROJECT_CATEGORY_ID]
  );
  await ensureColumn(db, 'tasks', 'project_id', 'TEXT');
  await ensureColumn(db, 'tasks', 'category_id', 'TEXT');
  await ensureColumn(db, 'tasks', 'parent_task_id', 'TEXT');
  await ensureColumn(db, 'tasks', 'note', 'TEXT');
  await ensureColumn(db, 'tasks', 'extra_data', 'TEXT');
  await ensureColumn(db, 'tasks', 'sort_order', 'INTEGER');
  await db.runAsync(
    `UPDATE tasks SET sort_order = 1000 WHERE sort_order IS NULL`
  );
  // 项目任务 category_id 为空时，与所属项目分类对齐（须同时存在于 task_categories 镜像表）
  try {
    await db.runAsync(
      `UPDATE tasks
       SET category_id = (
         SELECT p.category_id FROM projects p
         WHERE p.id = tasks.project_id
       ),
       updated_at = datetime('now')
       WHERE project_id IS NOT NULL
         AND TRIM(project_id) != ''
         AND category_id IS NULL
         AND EXISTS (
           SELECT 1 FROM projects p
           WHERE p.id = tasks.project_id
            
             AND p.category_id IS NOT NULL
             AND p.category_id != ?
         )
         AND EXISTS (
           SELECT 1 FROM task_categories tc
           WHERE tc.id = (
             SELECT p.category_id FROM projects p
             WHERE p.id = tasks.project_id
           )
         )`,
      [INBOX_PROJECT_CATEGORY_ID],
    );
  } catch (e) {
    console.warn('tasks.category_id 与项目分类对齐失败', e);
  }
  await ensureColumn(db, 'habits', 'note', 'TEXT');
  await ensureColumn(db, 'finance_accounts', 'account_no', 'TEXT');
  await ensureColumn(db, 'finance_accounts', 'account_type', 'TEXT');
  await ensureColumn(db, 'finance_accounts', 'sign_rule', 'INTEGER');
  await ensureColumn(db, 'finance_accounts', 'note', 'TEXT');
  await ensureColumn(db, 'finance_accounts', 'extra_data', 'TEXT');
  await ensureColumn(db, 'finance_account_types', 'is_liability', 'INTEGER');
  await ensureColumn(db, 'finance_account_types', 'icon_key', 'TEXT');
  await ensureColumn(db, 'finance_account_types', 'sort_order', 'INTEGER');
  await ensureColumn(db, 'finance_account_types', 'extra_data', 'TEXT');
  await ensureColumn(db, 'finance_flow_categories', 'parent_id', 'TEXT');
  await ensureColumn(db, 'finance_flow_categories', 'sort_order', 'INTEGER');
  await ensureColumn(db, 'finance_flow_categories', 'is_builtin', 'INTEGER');
  await ensureColumn(db, 'health_records', 'quick_add_key', 'TEXT');
  await ensureColumn(db, 'health_records', 'carbohydrate', 'REAL NOT NULL DEFAULT 0');
  await ensureColumn(db, 'health_records', 'target_carbohydrate', 'REAL NOT NULL DEFAULT 0');
  await ensureColumn(db, 'health_records', 'source_image_uri', 'TEXT');
  await ensureColumn(db, 'health_records', 'intake_display_title', 'TEXT');
  await ensureColumn(db, 'health_records', 'intake_ai_comment', 'TEXT');
  await ensureColumn(db, 'health_records', 'calories', 'REAL NOT NULL DEFAULT 0');
  await ensureColumn(db, 'health_records', 'target_calories', 'REAL NOT NULL DEFAULT 0');
  try {
    await db.runAsync(
      `UPDATE health_records
       SET calories = sodium,
           target_calories = target_sodium
       WHERE calories = 0 AND target_calories = 0 AND (sodium != 0 OR target_sodium != 0)`,
    );
  } catch {
    /* 旧库无 sodium 列时忽略 */
  }
  await ensureColumn(db, 'finance_flow_categories', 'extra_data', 'TEXT');
  await ensureColumn(db, 'finance_transactions', 'name', 'TEXT');
  await ensureColumn(db, 'finance_transactions', 'happened_at', 'TEXT');
  await ensureColumn(db, 'finance_transactions', 'ai_comment', 'TEXT');
  await ensureColumn(db, 'finance_transactions', 'transaction_type', 'TEXT');
  await ensureColumn(db, 'finance_transactions', 'flow_category_id', 'TEXT');
  await ensureColumn(db, 'finance_transactions', 'amount', 'REAL');
  await ensureColumn(db, 'finance_transactions', 'note', 'TEXT');
  await ensureColumn(db, 'finance_transactions', 'extra_data', 'TEXT');
  await ensureColumn(db, 'recipe_items', 'times_cooked', 'INTEGER');
  await ensureColumn(db, 'recipe_items', 'last_cooked_at', 'TEXT');
  await db.runAsync(`UPDATE recipe_items SET times_cooked = 0 WHERE times_cooked IS NULL`);

  await ensureColumn(db, 'memos', 'dimension_id', 'TEXT');
  await ensureColumn(db, 'memos', 'dimension', 'TEXT');
  await ensureColumn(db, 'memos', 'is_pinned', 'INTEGER NOT NULL DEFAULT 0');
  await ensureColumn(db, 'wish_board_items', 'description', 'TEXT');
  await ensureColumn(db, 'wish_board_items', 'icon_key', 'TEXT');
  await ensureColumn(db, 'wish_board_items', 'wish_type', "TEXT NOT NULL DEFAULT 'once'");

  await ensureColumn(db, 'task_execution_events', 'task_title', 'TEXT');
  // 增量同步依赖 sync_status；缺列时会把全表当作待推送并反复上传
  await ensureColumn(db, 'task_execution_events', 'sync_status', "TEXT NOT NULL DEFAULT 'synced'");
  await ensureColumn(db, 'frog_completion_events', 'sync_status', "TEXT NOT NULL DEFAULT 'synced'");
  await ensureColumn(db, 'project_completion_logs', 'sync_status', "TEXT NOT NULL DEFAULT 'synced'");
  await ensureColumn(db, 'app_settings', 'sync_status', "TEXT NOT NULL DEFAULT 'synced'");

  // Ensure legacy rows have a default category_id once column exists
  await db.runAsync(
    `UPDATE projects
     SET category_id = ?, updated_at = datetime('now')
     WHERE category_id IS NULL`,
    [INBOX_PROJECT_CATEGORY_ID]
  );

  // backfill sort_order for existing rows (portable across SQLite builds)
  await db.execAsync(
    `
    UPDATE project_categories
    SET sort_order = CASE
      WHEN id = '${INBOX_PROJECT_CATEGORY_ID}' THEN 0
      ELSE COALESCE(sort_order, 1000)
    END;
    `
  );
  await db.execAsync(
    `
    UPDATE task_categories
    SET sort_order = COALESCE(sort_order, 1000);
    `
  );

  // Unify category source of truth:
  // App UI uses project_categories only. We keep task_categories as an internal mirror
  // to satisfy the existing tasks(category_id) foreign key on older DBs.
  try {
    await db.execAsync(`
      INSERT INTO task_categories (
        id, name, sort_order, created_at, updated_at, sync_status, extra_data
      )
      SELECT
        id, name, sort_order, created_at, updated_at, sync_status, extra_data
      FROM project_categories
      WHERE NOT EXISTS (SELECT 1 FROM task_categories WHERE task_categories.id = project_categories.id);
      UPDATE task_categories
         SET name = (SELECT name FROM project_categories WHERE project_categories.id = task_categories.id),
             sort_order = (SELECT sort_order FROM project_categories WHERE project_categories.id = task_categories.id),
             created_at = (SELECT created_at FROM project_categories WHERE project_categories.id = task_categories.id),
             updated_at = (SELECT updated_at FROM project_categories WHERE project_categories.id = task_categories.id),
             sync_status = (SELECT sync_status FROM project_categories WHERE project_categories.id = task_categories.id),
             extra_data = (SELECT extra_data FROM project_categories WHERE project_categories.id = task_categories.id)
       WHERE id IN (SELECT id FROM project_categories);
    `);
  } catch (e) {
    console.warn('project_categories → task_categories 镜像同步失败（云恢复后偶发外键冲突时可忽略）', e);
  }
  // 必须在吞掉镜像失败之后仍重建触发器，否则设备上会一直留着会 UNIQUE 崩的旧触发器
  try {
    const { ensureProjectToTaskCategoryMirrorTriggers } = await import(
      '@/lib/repositories/tasks/task-category-mirror'
    );
    await ensureProjectToTaskCategoryMirrorTriggers(db);
  } catch (e) {
    console.warn('重建 project_categories → task_categories 触发器失败', e);
  }

  // Create indexes after ensureColumn migrations (old DBs might miss columns)
  await db.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_project_categories_updated_at ON project_categories(updated_at);
    CREATE INDEX IF NOT EXISTS idx_task_categories_updated_at ON task_categories(updated_at);
    CREATE INDEX IF NOT EXISTS idx_projects_category_id ON projects(category_id);
    CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
    CREATE INDEX IF NOT EXISTS idx_projects_due_date ON projects(due_date);
    CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects(updated_at);
    CREATE INDEX IF NOT EXISTS idx_tags_weight ON tags(weight);
    CREATE INDEX IF NOT EXISTS idx_tags_updated_at ON tags(updated_at);
    CREATE INDEX IF NOT EXISTS idx_tag_links_entity ON tag_links(entity_type, entity_id);
    CREATE INDEX IF NOT EXISTS idx_tag_links_tag_id ON tag_links(tag_id);
    CREATE INDEX IF NOT EXISTS idx_tag_links_updated_at ON tag_links(updated_at);
    CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON tasks(project_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_category_id ON tasks(category_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_parent_task_id ON tasks(parent_task_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
    CREATE INDEX IF NOT EXISTS idx_tasks_updated_at ON tasks(updated_at);
    CREATE INDEX IF NOT EXISTS idx_task_items_task_id ON task_items(task_id);
    CREATE INDEX IF NOT EXISTS idx_task_execution_events_created_at ON task_execution_events(created_at);
    CREATE INDEX IF NOT EXISTS idx_task_execution_events_task_id ON task_execution_events(task_id);
    CREATE INDEX IF NOT EXISTS idx_frog_completion_events_assigned_ymd ON frog_completion_events(assigned_ymd);
    CREATE INDEX IF NOT EXISTS idx_frog_completion_events_task_id ON frog_completion_events(task_id);
    CREATE INDEX IF NOT EXISTS idx_project_completion_logs_completed_ymd ON project_completion_logs(completed_ymd);
    CREATE INDEX IF NOT EXISTS idx_project_completion_logs_project_id ON project_completion_logs(project_id);
    CREATE INDEX IF NOT EXISTS idx_finance_accounts_updated_at ON finance_accounts(updated_at);
    CREATE INDEX IF NOT EXISTS idx_finance_account_types_sort_order ON finance_account_types(sort_order);
    CREATE INDEX IF NOT EXISTS idx_finance_account_types_updated_at ON finance_account_types(updated_at);
    CREATE INDEX IF NOT EXISTS idx_finance_flow_categories_parent_id ON finance_flow_categories(parent_id);
    CREATE INDEX IF NOT EXISTS idx_finance_flow_categories_sort_order ON finance_flow_categories(sort_order);
    CREATE INDEX IF NOT EXISTS idx_finance_transactions_account_id ON finance_transactions(account_id);
    CREATE INDEX IF NOT EXISTS idx_finance_transactions_flow_category_id ON finance_transactions(flow_category_id);
    CREATE INDEX IF NOT EXISTS idx_finance_transactions_happened_at ON finance_transactions(happened_at);
    CREATE INDEX IF NOT EXISTS idx_finance_scheduled_expenses_account_id ON finance_scheduled_expenses(account_id);
    CREATE INDEX IF NOT EXISTS idx_finance_scheduled_expenses_updated_at ON finance_scheduled_expenses(updated_at);
    CREATE INDEX IF NOT EXISTS idx_users_updated_at ON users(updated_at);
    CREATE INDEX IF NOT EXISTS idx_health_records_user_id ON health_records(user_id);
    CREATE INDEX IF NOT EXISTS idx_health_records_record_date ON health_records(record_date);

    CREATE INDEX IF NOT EXISTS idx_habits_context ON habits(context);
    CREATE INDEX IF NOT EXISTS idx_habits_updated_at ON habits(updated_at);
    CREATE INDEX IF NOT EXISTS idx_habit_check_ins_habit_id ON habit_check_ins(habit_id);
    CREATE INDEX IF NOT EXISTS idx_habit_check_ins_record_date ON habit_check_ins(record_date);
    CREATE INDEX IF NOT EXISTS idx_savings_plans_updated_at ON savings_plans(updated_at);
    CREATE INDEX IF NOT EXISTS idx_savings_plan_deposits_plan_id ON savings_plan_deposits(savings_plan_id);
    CREATE INDEX IF NOT EXISTS idx_savings_plan_deposits_updated_at ON savings_plan_deposits(updated_at);

    CREATE INDEX IF NOT EXISTS idx_cash_flow_profile_updated_at ON cash_flow_profile(updated_at);
    CREATE INDEX IF NOT EXISTS idx_cash_flow_incomes_sort_order ON cash_flow_incomes(sort_order);
    CREATE INDEX IF NOT EXISTS idx_cash_flow_incomes_updated_at ON cash_flow_incomes(updated_at);
    CREATE INDEX IF NOT EXISTS idx_cash_flow_holdings_sort_order ON cash_flow_holdings(sort_order);
    CREATE INDEX IF NOT EXISTS idx_cash_flow_holdings_updated_at ON cash_flow_holdings(updated_at);

    CREATE INDEX IF NOT EXISTS idx_points_ledger_created_at ON points_ledger(created_at);
    CREATE INDEX IF NOT EXISTS idx_points_ledger_ref ON points_ledger(ref_type, ref_id);

    CREATE INDEX IF NOT EXISTS idx_wish_board_items_status ON wish_board_items(status);
    CREATE INDEX IF NOT EXISTS idx_wish_board_items_updated_at ON wish_board_items(updated_at);
    CREATE INDEX IF NOT EXISTS idx_wish_board_items_sort_order ON wish_board_items(sort_order);

    CREATE INDEX IF NOT EXISTS idx_life_directions_updated_at ON life_directions(updated_at);
    CREATE INDEX IF NOT EXISTS idx_life_bets_horizon_year_sort ON life_bets(horizon, year, sort_order);
    CREATE INDEX IF NOT EXISTS idx_life_bets_status ON life_bets(status);
    CREATE INDEX IF NOT EXISTS idx_life_bets_updated_at ON life_bets(updated_at);
    CREATE INDEX IF NOT EXISTS idx_projects_life_bet_id ON projects(life_bet_id);
    CREATE INDEX IF NOT EXISTS idx_life_road_nodes_kind_year
      ON life_road_nodes(kind, calendar_year, quarter, month, sort_order);
    CREATE INDEX IF NOT EXISTS idx_life_road_nodes_parent ON life_road_nodes(parent_id);
    CREATE INDEX IF NOT EXISTS idx_life_road_nodes_status ON life_road_nodes(status);
    CREATE INDEX IF NOT EXISTS idx_life_road_nodes_updated_at ON life_road_nodes(updated_at);
    CREATE INDEX IF NOT EXISTS idx_projects_life_month_goal_id ON projects(life_month_goal_id);

    CREATE INDEX IF NOT EXISTS idx_review_dimensions_scope ON review_dimensions(scope);
    CREATE INDEX IF NOT EXISTS idx_review_dimensions_sort_order ON review_dimensions(sort_order);
    CREATE INDEX IF NOT EXISTS idx_review_dimensions_updated_at ON review_dimensions(updated_at);

    CREATE INDEX IF NOT EXISTS idx_review_columns_dimension_id ON review_columns(dimension_id);
    CREATE INDEX IF NOT EXISTS idx_review_columns_sort_order ON review_columns(sort_order);
    CREATE INDEX IF NOT EXISTS idx_review_columns_updated_at ON review_columns(updated_at);

    CREATE INDEX IF NOT EXISTS idx_weekly_review_journal_week ON weekly_review_journal(week_start_ymd);
    CREATE INDEX IF NOT EXISTS idx_weekly_review_journal_updated ON weekly_review_journal(updated_at);

    CREATE INDEX IF NOT EXISTS idx_daily_review_journal_record_date ON daily_review_journal(record_date_ymd);
    CREATE INDEX IF NOT EXISTS idx_daily_review_journal_updated ON daily_review_journal(updated_at);
    CREATE INDEX IF NOT EXISTS idx_monthly_review_journal_month ON monthly_review_journal(month_start_ymd);
    CREATE INDEX IF NOT EXISTS idx_monthly_review_journal_updated ON monthly_review_journal(updated_at);

    CREATE INDEX IF NOT EXISTS idx_recipe_categories_updated_at ON recipe_categories(updated_at);
    CREATE INDEX IF NOT EXISTS idx_recipe_items_category_id ON recipe_items(category_id);
    CREATE INDEX IF NOT EXISTS idx_recipe_items_updated_at ON recipe_items(updated_at);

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

    CREATE INDEX IF NOT EXISTS idx_memos_updated_at ON memos(updated_at);
    CREATE INDEX IF NOT EXISTS idx_memos_dimension_id ON memos(dimension_id);
  `);
  await db.runAsync(
    'INSERT OR IGNORE INTO users (id, height, weight, age, created_at, updated_at) VALUES (?, 0, 0, 0, datetime("now"), datetime("now"))',
    ['default']
  );
  await db.runAsync(
    `INSERT OR IGNORE INTO points_wallet (id, balance, created_at, updated_at, sync_status)
     VALUES (?, 0, datetime('now'), datetime('now'), 'synced')`,
    ['default'],
  );
  await db.runAsync(
    `UPDATE users
     SET gender = COALESCE(NULLIF(gender, ''), '男'),
         lifestyle = COALESCE(NULLIF(lifestyle, ''), '长期静坐不运动'),
         goal = COALESCE(NULLIF(goal, ''), '无')
     WHERE id = ?`,
    ['default']
  );

  /** 将 habits.extra_data.checkIns 迁入 habit_check_ins，并去掉 JSON 中的 checkIns（一次性） */
  const hciBackfill = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['habit_check_ins_extra_backfill_v12']
  );
  if (!hciBackfill) {
    try {
      await db.execAsync('BEGIN IMMEDIATE');
      const habitRows = await db.getAllAsync<{ id: string; extra_data: string | null }>(
        'SELECT id, extra_data FROM habits'
      );
      for (const h of habitRows) {
        if (!h.extra_data) continue;
        let parsed: Record<string, unknown>;
        try {
          const raw = JSON.parse(h.extra_data) as unknown;
          if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
          parsed = raw as Record<string, unknown>;
        } catch {
          continue;
        }
        if (!('checkIns' in parsed)) continue;
        const ci = parsed.checkIns;
        if (ci && typeof ci === 'object' && !Array.isArray(ci)) {
          for (const [ymd, v] of Object.entries(ci as Record<string, unknown>)) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) continue;
            let cnt = 0;
            if (typeof v === 'number' && Number.isFinite(v)) cnt = Math.max(0, Math.floor(v));
            else if (v === true) cnt = 1;
            if (cnt < 1) continue;
            const { habitCheckInRowId } = await import('@/lib/repositories/habits/habit-check-in');
            const rid = habitCheckInRowId(h.id, ymd);
            await db.runAsync(
              `INSERT INTO habit_check_ins (
                id, habit_id, record_date, count,
                created_at, updated_at, sync_status
              ) VALUES (?, ?, ?, ?, datetime('now'), datetime('now'), 'pending_create')
              ON CONFLICT(habit_id, record_date) DO UPDATE SET
                id = excluded.id,
                count = excluded.count,
                updated_at = datetime('now'),
                sync_status = CASE WHEN habit_check_ins.sync_status = 'synced' THEN 'pending_update' ELSE habit_check_ins.sync_status END`,
              [rid, h.id, ymd, cnt]
            );
          }
        }
        delete parsed.checkIns;
        const nextExtra = JSON.stringify(parsed);
        await db.runAsync(
          `UPDATE habits SET extra_data = ?, updated_at = datetime('now'),
            sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
          WHERE id = ?`,
          [nextExtra === '{}' ? null : nextExtra, h.id]
        );
      }
      await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
        'habit_check_ins_extra_backfill_v12',
        '1',
      ]);
      await db.execAsync('COMMIT');
    } catch (e) {
      console.warn('habit_check_ins 从 extra_data 迁移失败', e);
      try {
        await db.execAsync('ROLLBACK');
      } catch {
        /* ignore */
      }
    }
  }

  /** 一次性清除旧版自动写入的现金流演示数据（cf-seed-*），并复位未改动的演示型 profile */
  const cfDemoPurged = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['cash_flow_legacy_demo_purged_v10']
  );
  if (!cfDemoPurged) {
    try {
      await db.execAsync(`
        DELETE FROM cash_flow_incomes WHERE id LIKE 'cf-seed-%';
        DELETE FROM cash_flow_holdings WHERE id LIKE 'cf-seed-%';
      `);
      await db.runAsync(
        `UPDATE cash_flow_profile
         SET necessary_expenses = 0, unnecessary_expenses = 0, target_passive_income = 0,
             updated_at = datetime('now'),
             sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
         WHERE id = 'default'
           AND necessary_expenses = 4000
           AND unnecessary_expenses = 1500
           AND target_passive_income = 20000
           AND target_months = 60`
      );
      await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
        'cash_flow_legacy_demo_purged_v10',
        '1',
      ]);
    } catch {
      /* 旧库可能尚无 cash_flow 表；忽略 */
    }
  }

  const { migrateRecipesStorageToSqliteIfNeeded } = await import('@/lib/home/recipes');
  await migrateRecipesStorageToSqliteIfNeeded(db);

  const { migrateMemoDimensionsToTagsIfNeeded } = await import('@/lib/memo/memos');
  await migrateMemoDimensionsToTagsIfNeeded(db);
  // P1-05：维度已迁 tags；本地表下线
  await db.execAsync(`DROP TABLE IF EXISTS memo_dimensions;`);

  // 已下线功能：清理本地遗留表（本周任务表 / 我的缺点）
  await db.execAsync(`
    DROP TABLE IF EXISTS weekly_task_schedule_cells;
    DROP TABLE IF EXISTS weekly_task_schedule_slots;
    DROP TABLE IF EXISTS user_weaknesses;
  `);

  // 周课程表（青蛙排程）：确保索引（CREATE TABLE 已在建库脚本）
  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS schedule_week_axis_snapshot (
        week_start_ymd TEXT PRIMARY KEY NOT NULL,
        start_minutes INTEGER NOT NULL,
        end_minutes INTEGER NOT NULL,
        slot_hours INTEGER NOT NULL,
        breaks_json TEXT,
        created_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'pending_create'
      );
      CREATE TABLE IF NOT EXISTS schedule_placements (
        id TEXT PRIMARY KEY NOT NULL,
        week_start_ymd TEXT NOT NULL,
        weekday INTEGER NOT NULL,
        start_slot_index INTEGER,
        span_slots INTEGER NOT NULL DEFAULT 1,
        start_minutes INTEGER,
        end_minutes INTEGER,
        all_day INTEGER,
        subject_kind TEXT NOT NULL,
        subject_id TEXT NOT NULL,
        orphaned INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'pending_create'
      );
      CREATE INDEX IF NOT EXISTS idx_schedule_placements_week
        ON schedule_placements(week_start_ymd, weekday);
      CREATE INDEX IF NOT EXISTS idx_schedule_placements_subject
        ON schedule_placements(subject_kind, subject_id);
    `);
    await ensureColumn(db, 'schedule_week_axis_snapshot', 'breaks_json', 'TEXT');
    await ensureColumn(db, 'schedule_placements', 'start_minutes', 'INTEGER');
    await ensureColumn(db, 'schedule_placements', 'end_minutes', 'INTEGER');
    await ensureColumn(db, 'schedule_placements', 'all_day', 'INTEGER');
  } catch (e) {
    console.warn('schedule tables ensure failed', e);
  }

  // 阶段 D：存量 placement 分钟回填（版本号防重入；失败下次启动可重试）
  try {
    const { migratePlacementMinutesBackfillIfNeeded } = await import(
      '@/lib/schedule/timeline/backfill-minutes'
    );
    await migratePlacementMinutesBackfillIfNeeded();
  } catch (e) {
    console.warn('schedule placement minutes backfill failed', e);
  }

  // 阶段 I：提醒触发改分钟后强制重注册一次（须在回填之后）
  try {
    const { migrateScheduleSlotRemindersMinutesResyncIfNeeded } = await import(
      '@/lib/tasks/schedule-slot-reminder-notifications'
    );
    await migrateScheduleSlotRemindersMinutesResyncIfNeeded();
  } catch (e) {
    console.warn('schedule slot reminder minutes resync failed', e);
  }

  const {
    ensureBuiltinCascadeReviewModules,
    ensureReviewTemplateDefaults,
    migrateDailyTemplateToMinimalIfNeeded,
  } = await import('@/lib/repositories/insights/review-template');
  await migrateReviewDimensionsAllowMonthly(db);
  // 复盘模板种子走 server-first；单行 OCC 会在 ensure* 内尝试灌服务器行。
  // 仍失败则上抛，由 _layout 清空本地并重拉（禁止拦死进应用）。
  await ensureReviewTemplateDefaults();
  await migrateDailyTemplateToMinimalIfNeeded();
  await ensureBuiltinCascadeReviewModules();

  await migrateDropDeletedAtAndVersionColumns(db);
  await migrateDropPersonaPortraitCache(db);
  await migrateDropRemovedProfileFeatures(db);
  await migrateRestorePersonaPortraitColumn(db);
  await migrateEnsureWeightLogsLocal(db);
  await migrateWeightLogsCloudSync(db);
  await migrateHabitCheckInsAllowZeroCount(db);
  await migrateRestoreWishBoardItems(db);
  await migratePointsAllowDecimalAndSignedBalance(db);
  await migrateRemoveSeededHabitContexts(db);
  await migrateProjectTagsToGlobalTags(db);
  await migrateTagDomainSplit(db);
  await migrateTagDomainSplitRepair(db);
  await migrateDropLegacyAccountsLedger(db);
  await migrateEnsureSyncRevisionColumns(db);
  await migrateEnsureLifeRoadTables(db);
  await migrateEnsureLifeRoadNodesV60(db);
  await migrateProjectStatusAlignTaskV61(db);
  await migrateEnsureNotificationInboxLocal(db);
  await migrateEnsureWardrobeTables(db);

  const { migrateLocalEntityIdsForMysqlCompatIfNeeded } = await import('@/lib/entity-id-migrate');
  await migrateLocalEntityIdsForMysqlCompatIfNeeded(db);

  enableCloudSqliteMutationTrackingOnDatabase(db as never);

  void import('@/lib/cloud-sql-sync').then(m => {
    m.invalidateLocalForeignKeyGraphCache();
  });

  return db;

}
