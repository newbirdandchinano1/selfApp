import { clearDatabasePromise, getDatabase } from './connection';
import { initDatabase } from './init';

export async function resetDatabase() {
  const db = await getDatabase();

  await db.execAsync(`
    DROP TABLE IF EXISTS health_records;
    DROP TABLE IF EXISTS weight_logs;
    DROP TABLE IF EXISTS notification_inbox;
    DROP TABLE IF EXISTS finance_transactions;
    DROP TABLE IF EXISTS finance_scheduled_expenses;
    DROP TABLE IF EXISTS finance_flow_categories;
    DROP TABLE IF EXISTS finance_account_types;
    DROP TABLE IF EXISTS finance_accounts;
    DROP TABLE IF EXISTS account_transactions;
    DROP TABLE IF EXISTS accounts;
    DROP TABLE IF EXISTS frog_completion_events;
    DROP TABLE IF EXISTS project_completion_logs;
    DROP TABLE IF EXISTS task_execution_events;
    DROP TABLE IF EXISTS task_items;
    DROP TABLE IF EXISTS tasks;
    DROP TABLE IF EXISTS tag_links;
    DROP TABLE IF EXISTS tags;
    DROP TABLE IF EXISTS project_tag_links;
    DROP TABLE IF EXISTS project_tags;
    DROP TABLE IF EXISTS projects;
    DROP TABLE IF EXISTS task_categories;
    DROP TABLE IF EXISTS project_categories;
    DROP TABLE IF EXISTS habit_check_ins;
    DROP TABLE IF EXISTS habits;
    DROP TABLE IF EXISTS savings_plan_deposits;
    DROP TABLE IF EXISTS savings_plans;
    DROP TABLE IF EXISTS cash_flow_expense_lines;
    DROP TABLE IF EXISTS cash_flow_incomes;
    DROP TABLE IF EXISTS cash_flow_holdings;
    DROP TABLE IF EXISTS cash_flow_profile;
    DROP TABLE IF EXISTS weekly_task_schedule_cells;
    DROP TABLE IF EXISTS weekly_task_schedule_slots;
    DROP TABLE IF EXISTS schedule_placements;
    DROP TABLE IF EXISTS schedule_week_axis_snapshot;
    DROP TABLE IF EXISTS app_settings;
    DROP TABLE IF EXISTS user_desired_skills;
    DROP TABLE IF EXISTS user_skill_items;
    DROP TABLE IF EXISTS user_skills_meta;
    DROP TABLE IF EXISTS user_weaknesses;
    DROP TABLE IF EXISTS memos;
    DROP TABLE IF EXISTS memo_dimensions;
    DROP TABLE IF EXISTS recipe_items;
    DROP TABLE IF EXISTS recipe_categories;
    DROP TABLE IF EXISTS wardrobe_wear_logs;
    DROP TABLE IF EXISTS wardrobe_outfit_items;
    DROP TABLE IF EXISTS wardrobe_outfits;
    DROP TABLE IF EXISTS wardrobe_items;
    DROP TABLE IF EXISTS wardrobe_option_values;
    DROP TABLE IF EXISTS wardrobe_body_profile;
    DROP TABLE IF EXISTS wardrobe_categories;
    DROP TABLE IF EXISTS wardrobe_occasions;
    DROP TABLE IF EXISTS wardrobe_closets;
    DROP TABLE IF EXISTS earned_rewards;
    DROP TABLE IF EXISTS points_ledger;
    DROP TABLE IF EXISTS wish_board_items;
    DROP TABLE IF EXISTS life_bets;
    DROP TABLE IF EXISTS life_road_nodes;
    DROP TABLE IF EXISTS life_directions;
    DROP TABLE IF EXISTS points_wallet;
    DROP TABLE IF EXISTS wish_items;
    DROP TABLE IF EXISTS review_columns;
    DROP TABLE IF EXISTS review_dimensions;
    DROP TABLE IF EXISTS weekly_review_journal;
    DROP TABLE IF EXISTS daily_review_journal;
    DROP TABLE IF EXISTS monthly_review_journal;
    DROP TABLE IF EXISTS persona_portrait_cache;
    DROP TABLE IF EXISTS goal_dimensions;
    DROP TABLE IF EXISTS visions;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS app_meta;
  `);

  clearDatabasePromise();
  return initDatabase();
}

export async function getSchemaVersion() {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_meta WHERE key = ?', ['schema_version']);
  return row ? Number(row.value) : null;
}
