import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * 建表 DDL（3.D.1a）。体量大属允许的 schema 分区文件。
 * 补列 / 种子 / 索引见 init.ts。
 */
export async function applyBaseSchema(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS task_categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY NOT NULL,
      category_id TEXT,
      life_bet_id TEXT,
      life_month_goal_id TEXT,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      priority INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      due_date TEXT,
      inbox_entered_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      FOREIGN KEY (category_id) REFERENCES project_categories(id) ON DELETE SET NULL
    );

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

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY NOT NULL,
      project_id TEXT,
      category_id TEXT,
      parent_task_id TEXT,
      title TEXT NOT NULL,
      description TEXT,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'todo',
      priority INTEGER NOT NULL DEFAULT 0,
      due_date TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES task_categories(id) ON DELETE SET NULL,
      FOREIGN KEY (parent_task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS task_items (
      id TEXT PRIMARY KEY NOT NULL,
      task_id TEXT NOT NULL,
      title TEXT NOT NULL,
      is_done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS task_execution_events (
      id TEXT PRIMARY KEY NOT NULL,
      task_id TEXT,
      action TEXT NOT NULL,
      created_at TEXT NOT NULL,
      task_title TEXT,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS frog_completion_events (
      id TEXT PRIMARY KEY NOT NULL,
      task_id TEXT,
      assigned_ymd TEXT NOT NULL,
      action TEXT NOT NULL,
      created_at TEXT NOT NULL,
      task_title TEXT,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS project_completion_logs (
      id TEXT PRIMARY KEY NOT NULL,
      project_id TEXT,
      name TEXT NOT NULL,
      completed_ymd TEXT NOT NULL,
      completed_at TEXT NOT NULL,
      task_count INTEGER NOT NULL DEFAULT 0,
      done_task_count INTEGER NOT NULL DEFAULT 0,
      points_delta REAL NOT NULL DEFAULT 0,
      tag_names TEXT,
      note TEXT,
      source TEXT NOT NULL DEFAULT 'archive',
      created_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create'
    );

    CREATE TABLE IF NOT EXISTS finance_accounts (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      account_no TEXT,
      account_type TEXT NOT NULL DEFAULT 'asset',
      sign_rule INTEGER NOT NULL DEFAULT 1 CHECK (sign_rule IN (-1, 1)),
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS finance_account_types (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      is_liability INTEGER NOT NULL DEFAULT 0,
      icon_key TEXT NOT NULL DEFAULT 'savings',
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS finance_flow_categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      parent_id TEXT,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      is_builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      FOREIGN KEY (parent_id) REFERENCES finance_flow_categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS finance_transactions (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      happened_at TEXT NOT NULL,
      account_id TEXT NOT NULL,
      ai_comment TEXT,
      transaction_type TEXT NOT NULL DEFAULT 'expense',
      flow_category_id TEXT,
      amount REAL NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      FOREIGN KEY (account_id) REFERENCES finance_accounts(id) ON DELETE CASCADE,
      FOREIGN KEY (flow_category_id) REFERENCES finance_flow_categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS finance_scheduled_expenses (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      amount REAL NOT NULL,
      account_id TEXT NOT NULL,
      repeat_option TEXT NOT NULL DEFAULT 'daily',
      weekly_days TEXT,
      monthly_days TEXT,
      hour INTEGER NOT NULL DEFAULT 8,
      minute INTEGER NOT NULL DEFAULT 0,
      times_per_day INTEGER NOT NULL DEFAULT 1,
      flow_category_id TEXT,
      category_key TEXT,
      category_label TEXT,
      include_in_budget INTEGER NOT NULL DEFAULT 1,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      FOREIGN KEY (account_id) REFERENCES finance_accounts(id) ON DELETE CASCADE,
      FOREIGN KEY (flow_category_id) REFERENCES finance_flow_categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL DEFAULT '默认用户',
      avatar_uri TEXT,
      persona_portrait TEXT,
      gender TEXT NOT NULL DEFAULT '男',
      lifestyle TEXT NOT NULL DEFAULT '长期静坐不运动',
      goal TEXT NOT NULL DEFAULT '无',
      workout_days TEXT,
      rest_days TEXT,
      birthday TEXT,
      height REAL NOT NULL DEFAULT 0,
      weight REAL NOT NULL DEFAULT 0,
      age INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create'
    );

    CREATE TABLE IF NOT EXISTS health_records (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      hydration REAL NOT NULL DEFAULT 0,
      target_hydration REAL NOT NULL DEFAULT 0,
      protein REAL NOT NULL DEFAULT 0,
      target_protein REAL NOT NULL DEFAULT 0,
      carbohydrate REAL NOT NULL DEFAULT 0,
      target_carbohydrate REAL NOT NULL DEFAULT 0,
      calories REAL NOT NULL DEFAULT 0,
      target_calories REAL NOT NULL DEFAULT 0,
      record_date TEXT NOT NULL,
      quick_add_key TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS habits (
      id TEXT PRIMARY KEY NOT NULL,
      context TEXT NOT NULL,
      name TEXT NOT NULL,
      tag TEXT,
      icon TEXT NOT NULL,
      tone TEXT,
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS habit_contexts (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      is_builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS habit_check_ins (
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

    CREATE TABLE IF NOT EXISTS savings_plans (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      target_amount REAL NOT NULL,
      avatar_uri TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS savings_plan_deposits (
      id TEXT PRIMARY KEY NOT NULL,
      savings_plan_id TEXT NOT NULL,
      amount REAL NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      FOREIGN KEY (savings_plan_id) REFERENCES savings_plans(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cash_flow_profile (
      id TEXT PRIMARY KEY NOT NULL,
      necessary_expenses REAL NOT NULL DEFAULT 0,
      unnecessary_expenses REAL NOT NULL DEFAULT 0,
      target_passive_income REAL NOT NULL DEFAULT 0,
      target_months INTEGER NOT NULL DEFAULT 12,
      seed_version INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS cash_flow_incomes (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      amount REAL NOT NULL,
      quadrant TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS cash_flow_holdings (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      principal REAL NOT NULL DEFAULT 0,
      inflow REAL NOT NULL DEFAULT 0,
      outflow REAL NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS cash_flow_expense_lines (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      amount REAL NOT NULL,
      bucket TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS points_wallet (
      id TEXT PRIMARY KEY NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      extra_data TEXT
    );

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

    CREATE TABLE IF NOT EXISTS points_ledger (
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

    CREATE TABLE IF NOT EXISTS review_dimensions (
      id TEXT PRIMARY KEY NOT NULL,
      scope TEXT NOT NULL CHECK (scope IN ('daily', 'weekly', 'monthly')),
      title TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS review_columns (
      id TEXT PRIMARY KEY NOT NULL,
      dimension_id TEXT NOT NULL,
      title TEXT NOT NULL,
      placeholder TEXT,
      sort_order INTEGER NOT NULL DEFAULT 1000,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT,
      FOREIGN KEY (dimension_id) REFERENCES review_dimensions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS weekly_review_journal (
      id TEXT PRIMARY KEY NOT NULL,
      week_start_ymd TEXT NOT NULL UNIQUE,
      section_summary TEXT,
      section_plans TEXT,
      section_reflect TEXT,
      section_learnings TEXT,
      section_next_week TEXT,
      execution_score INTEGER NOT NULL DEFAULT 0 CHECK (execution_score >= 0 AND execution_score <= 5),
      ai_coaching TEXT,
      adjust_tasks INTEGER NOT NULL DEFAULT 0,
      adjust_savings INTEGER NOT NULL DEFAULT 0,
      adjust_plans INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS daily_review_journal (
      id TEXT PRIMARY KEY NOT NULL,
      record_date_ymd TEXT NOT NULL UNIQUE,
      body TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS monthly_review_journal (
      id TEXT PRIMARY KEY NOT NULL,
      month_start_ymd TEXT NOT NULL UNIQUE,
      body TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      extra_data TEXT
    );

    CREATE TABLE IF NOT EXISTS recipe_categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced'
    );

    CREATE TABLE IF NOT EXISTS recipe_items (
      id TEXT PRIMARY KEY NOT NULL,
      category_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      ingredients_json TEXT NOT NULL DEFAULT '[]',
      steps_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT,
      finished_image_uri TEXT,
      times_cooked INTEGER NOT NULL DEFAULT 0,
      last_cooked_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      FOREIGN KEY (category_id) REFERENCES recipe_categories(id) ON DELETE CASCADE
    );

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

    CREATE TABLE IF NOT EXISTS memos (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      dimension_id TEXT,
      dimension TEXT,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      ai_evaluation TEXT,
      ai_suggestions TEXT,
      ai_review_at TEXT,
      linked_task_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced'
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create'
    );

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
  `);
}
