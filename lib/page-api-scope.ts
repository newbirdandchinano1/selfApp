/**
 * 页面 API 范围与脏标记映射的唯一来源（3.A.2）。
 * page-api-session / ancestry / page-sync 均从此处引用，勿再各维护一份。
 * 契约总览：PAGE_API_CONTRACT.md（dirty 映射只改本文件）。
 */

/** 底部 Tab 主页面 pageKey，与 app/(tabs) 中 PAGE_API_KEY 一致 */
export const TAB_PAGE_KEYS = {
  health: 'tabs/index',
  tasks: 'tabs/tasks',
  finance: 'tabs/finance',
  review: 'tabs/review',
  profile: 'tabs/profile',
} as const;

export type TabPageKey = (typeof TAB_PAGE_KEYS)[keyof typeof TAB_PAGE_KEYS];

/**
 * 本地表变更后需标记刷新的 Tab 主页面。
 * server-authoritative 下仅用于清会话加载标记、重读 SQLite；
 * 任务 / 财务 / 复盘 / 我的 REST 走专用 page API，禁止由本映射触发通用 List。
 */
export const TABLE_TAB_DIRTY_MAP: Record<string, TabPageKey[]> = {
  app_settings: [TAB_PAGE_KEYS.health, TAB_PAGE_KEYS.profile, TAB_PAGE_KEYS.tasks, TAB_PAGE_KEYS.finance, TAB_PAGE_KEYS.review],
  health_records: [TAB_PAGE_KEYS.health, TAB_PAGE_KEYS.profile],
  health_daily_targets: [TAB_PAGE_KEYS.health],
  weight_logs: [TAB_PAGE_KEYS.health, TAB_PAGE_KEYS.profile],
  users: [TAB_PAGE_KEYS.health, TAB_PAGE_KEYS.profile],
  projects: [TAB_PAGE_KEYS.tasks],
  project_categories: [TAB_PAGE_KEYS.tasks],
  tasks: [TAB_PAGE_KEYS.tasks],
  task_items: [TAB_PAGE_KEYS.tasks],
  task_categories: [TAB_PAGE_KEYS.tasks],
  habits: [TAB_PAGE_KEYS.tasks],
  habit_contexts: [TAB_PAGE_KEYS.tasks],
  habit_check_ins: [TAB_PAGE_KEYS.tasks],
  task_execution_events: [TAB_PAGE_KEYS.tasks],
  frog_completion_events: [TAB_PAGE_KEYS.tasks],
  project_completion_logs: [TAB_PAGE_KEYS.tasks],
  schedule_placements: [TAB_PAGE_KEYS.tasks],
  schedule_week_axis_snapshot: [TAB_PAGE_KEYS.tasks],
  finance_accounts: [TAB_PAGE_KEYS.finance],
  finance_account_types: [TAB_PAGE_KEYS.finance],
  finance_flow_categories: [TAB_PAGE_KEYS.finance],
  finance_scheduled_expenses: [TAB_PAGE_KEYS.finance],
  finance_transactions: [TAB_PAGE_KEYS.finance],
  cash_flow_profile: [TAB_PAGE_KEYS.finance],
  cash_flow_incomes: [TAB_PAGE_KEYS.finance],
  cash_flow_holdings: [TAB_PAGE_KEYS.finance],
  cash_flow_expense_lines: [TAB_PAGE_KEYS.finance],
  savings_plans: [TAB_PAGE_KEYS.profile],
  savings_plan_deposits: [TAB_PAGE_KEYS.profile],
  points_wallet: [TAB_PAGE_KEYS.profile, TAB_PAGE_KEYS.tasks],
  points_ledger: [TAB_PAGE_KEYS.profile],
  wish_board_items: [TAB_PAGE_KEYS.profile],
  life_directions: [TAB_PAGE_KEYS.profile],
  /** 道路归属名出现在任务列表；变更需刷新任务 Tab */
  life_bets: [TAB_PAGE_KEYS.profile, TAB_PAGE_KEYS.tasks],
  life_road_nodes: [TAB_PAGE_KEYS.profile, TAB_PAGE_KEYS.tasks],
  weekly_review_journal: [TAB_PAGE_KEYS.review],
  daily_review_journal: [TAB_PAGE_KEYS.review],
  monthly_review_journal: [TAB_PAGE_KEYS.review],
  memos: [TAB_PAGE_KEYS.profile],
  tags: [TAB_PAGE_KEYS.profile],
  tag_links: [TAB_PAGE_KEYS.profile],
  memo_dimensions: [TAB_PAGE_KEYS.profile],
  review_dimensions: [TAB_PAGE_KEYS.review],
  review_columns: [TAB_PAGE_KEYS.review],
  recipe_categories: [TAB_PAGE_KEYS.profile],
  recipe_items: [TAB_PAGE_KEYS.profile],
  wardrobe_closets: [TAB_PAGE_KEYS.profile],
  wardrobe_categories: [TAB_PAGE_KEYS.profile],
  wardrobe_items: [TAB_PAGE_KEYS.profile],
  wardrobe_occasions: [TAB_PAGE_KEYS.profile],
  wardrobe_outfits: [TAB_PAGE_KEYS.profile],
  wardrobe_outfit_items: [TAB_PAGE_KEYS.profile],
  wardrobe_wear_logs: [TAB_PAGE_KEYS.profile],
  wardrobe_option_values: [TAB_PAGE_KEYS.profile],
  wardrobe_body_profile: [TAB_PAGE_KEYS.profile],
};

/** 本地表写入后需刷新的子页面（非 Tab 主页面） */
export const TABLE_CHILD_PAGE_DIRTY_MAP: Record<string, string[]> = {
  habit_check_ins: ['habit-detail', 'habit-manage', 'tasks-calendar'],
  habits: ['habit-detail', 'habit-manage'],
  health_records: ['intake-history', 'intake-record-detail', 'health-analysis'],
  health_daily_targets: ['intake-history', 'health-analysis'],
  weight_logs: ['health-analysis', 'edit-profile'],
  points_wallet: ['points-ledger', 'wish-board', 'wish-board-detail'],
  points_ledger: ['points-ledger', 'wish-board', 'wish-board-detail'],
  wish_board_items: ['wish-board', 'wish-board-detail'],
  life_directions: ['life-road', 'edit-life-bet', 'edit-life-road-node'],
  life_bets: ['life-road', 'edit-life-bet', 'edit-project', 'add-project'],
  life_road_nodes: ['life-road', 'edit-life-road-node', 'edit-project', 'add-project'],
  projects: ['life-road', 'edit-life-road-node'],
  /** 本周推进挂载任务；变更需静默重读道路 Hub */
  tasks: ['life-road', 'edit-life-road-node'],
  memos: ['memo-list', 'memo-view', 'memo-edit'],
  tags: ['memo-list', 'memo-view', 'memo-edit', 'project-tags'],
  tag_links: ['memo-list', 'memo-view', 'memo-edit', 'project-tags'],
  memo_dimensions: ['memo-list', 'memo-view', 'memo-edit'],
  wardrobe_closets: ['my-wardrobe'],
  wardrobe_categories: ['my-wardrobe'],
  wardrobe_items: ['my-wardrobe'],
  wardrobe_occasions: ['my-wardrobe'],
  wardrobe_outfits: ['my-wardrobe'],
  wardrobe_outfit_items: ['my-wardrobe'],
  wardrobe_wear_logs: ['my-wardrobe'],
  wardrobe_option_values: ['my-wardrobe'],
  wardrobe_body_profile: ['my-wardrobe'],
};

/**
 * 走专用读路径、禁止通用 List 全表同步的 Tab。
 * 健康首页也列入：首次 focus 不再串行 List 多表（可拖数秒骨架）；数据靠 bootstrap / SyncManager。
 */
const PAGE_API_ONLY_TABS: ReadonlySet<string> = new Set([
  TAB_PAGE_KEYS.health,
  TAB_PAGE_KEYS.tasks,
  TAB_PAGE_KEYS.finance,
  TAB_PAGE_KEYS.review,
  TAB_PAGE_KEYS.profile,
]);

export function isPageApiOnlyTab(pageKey: string): boolean {
  return PAGE_API_ONLY_TABS.has(pageKey.trim());
}

const PAGE_SCOPE_TABLES: Record<string, string[]> = (() => {
  const map = new Map<string, Set<string>>();
  for (const [table, pages] of Object.entries(TABLE_TAB_DIRTY_MAP)) {
    for (const pageKey of pages) {
      if (isPageApiOnlyTab(pageKey)) continue;
      if (!map.has(pageKey)) map.set(pageKey, new Set());
      map.get(pageKey)!.add(table);
    }
  }
  const out: Record<string, string[]> = {};
  for (const [pageKey, tables] of map.entries()) {
    out[pageKey] = [...tables];
  }
  return out;
})();

export function listPageScopeTables(pageKey: string): string[] {
  const key = pageKey.trim();
  if (!key || isPageApiOnlyTab(key)) return [];
  return PAGE_SCOPE_TABLES[key] ? [...PAGE_SCOPE_TABLES[key]!] : [];
}

export function listAllTabPageKeys(): string[] {
  return Object.values(TAB_PAGE_KEYS);
}

/** 该 pageKey 应对哪些本地表的 SQLite 变更重读 UI（不是同步判定） */
export function listUiRefreshTables(pageKey: string): string[] {
  const key = pageKey.trim();
  if (!key) return [];
  const out: string[] = [];
  for (const [table, pages] of Object.entries(TABLE_TAB_DIRTY_MAP)) {
    if (pages?.some((p) => p === key)) out.push(table);
  }
  for (const [table, pages] of Object.entries(TABLE_CHILD_PAGE_DIRTY_MAP)) {
    if (pages?.some((p) => p === key)) out.push(table);
  }
  return out;
}

/** Change Log 脏表是否会影响该 pageKey（Tab 或子页） */
export function pageKeyAffectedByDirtyTables(pageKey: string, tables: string[]): boolean {
  const key = pageKey.trim();
  if (!key || tables.length === 0) return false;
  for (const raw of tables) {
    const table = raw.trim();
    if (!table) continue;
    const tabs = TABLE_TAB_DIRTY_MAP[table];
    if (tabs?.some((p) => p === key)) return true;
    const children = TABLE_CHILD_PAGE_DIRTY_MAP[table];
    if (children?.some((p) => p === key)) return true;
  }
  return false;
}
