/**
 * app_settings 键值持久化门面（含 AsyncStorage → SQLite 迁移）。
 * 2.H.1：跨页共享数据门面（日界/提醒/偏好等）；非页 Hook，禁止塞入 UI 态。
 * P2.8：可同步键服务器优先（通用 data CRUD）；设备本地缓存键不走脏表推送。
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchApiRecordByPk } from '@/lib/api-read';
import {
  beginCloudSqliteDirtyIgnoreBatch,
  endCloudSqliteDirtyIgnoreBatch,
} from '@/lib/cloud-sql-dirty-track';
import { getDatabase } from '@/lib/database';

/** 云端已确认缺失的 key → 过期时间；避免可选偏好反复 GET 404 挤兑队列 */
const MISSING_SETTING_TTL_MS = 30 * 60 * 1000;
const missingAppSettingUntil = new Map<string, number>();

function isKnownMissingAppSetting(key: string): boolean {
  const until = missingAppSettingUntil.get(key);
  if (until == null) return false;
  if (Date.now() >= until) {
    missingAppSettingUntil.delete(key);
    return false;
  }
  return true;
}

function markAppSettingMissing(key: string): void {
  missingAppSettingUntil.set(key, Date.now() + MISSING_SETTING_TTL_MS);
}

function clearAppSettingMissing(key: string): void {
  missingAppSettingUntil.delete(key);
}

/** 与历史 AsyncStorage 键一致，便于迁移与排查 */
export const AppSettingKey = {
  theme: '@selfapp/theme_preference_v1',
  tasksProjectExpanded: '@tasks_project_expanded_v1',
  tasksHideCompletedProjectTasks: '@tasks_hide_completed_project_tasks_v1',
  tasksMainListView: '@tasks_main_list_view_v1',
  quickAddSelected: '@quick_add_cards_v1',
  quickAddCustomItems: '@quick_add_custom_items_v1',
  /** 用户主动删除的内置快捷卡片 key 列表 */
  quickAddHiddenBuiltIn: '@quick_add_hidden_builtin_v1',
  wishCustomCategories: '@wish_custom_categories_v1',
  wishDefaultCategoryPriorities: '@wish_default_category_priorities_v1',
  wishDefaultCategoryNames: '@wish_default_category_names_v1',
  wishHiddenDefaultCategoryIds: '@wish_hidden_default_category_ids_v1',
  financeDefaultAccounts: '@finance_default_accounts_v1',
  financeLastUsedAccount: '@finance_last_used_account_v1',
  financeMonthlyBudget: '@finance_monthly_budget_settings_v2',
  financeBudgetRefreshDay: '@finance_budget_refresh_day_v1',
  /** 刷新日自动 AI 设预算：{ enabled, appliedPeriodKey } */
  financeBudgetAiAutoApply: '@finance_budget_ai_auto_apply_v1',
  financeMonthlyBudgetLegacy: '@finance_monthly_budget_override_v1',
  financeScheduledExpenses: '@finance_scheduled_expenses_v1',
  /** 财务页预期存款目标（金额 + 截止日期） */
  financeSavingsGoal: '@finance_savings_goal_v1',
  savingsOverview: '@selfapp/savings_overview_settings_v2',
  savingsOverviewLegacy: '@selfapp/savings_overview_settings_v1',
  globalIntakeTargets: '@global_intake_targets_v1',
  healthMetricPoints: '@health_metric_points_v1',
  /** 日复盘：每日奖励 + 连续七天总奖励 */
  reviewPoints: '@review_points_v1',
  dailyIntakeAiTargets: '@daily_intake_ai_targets_v1',
  intakeAssistantSelection: '@intake_assistant_selection_v1',
  tasksCompletionDayStart: '@tasks_completion_day_start_v1',
  /** 哪些页面采用自定义日界；未选中的页面按本地 0:00 自然日 */
  dayBoundaryPages: '@selfapp/day_boundary_pages_v1',
  weeklyReviewWeekday: 'weekly_review_weekday_dow',
  dailyReviewReminderEnabled: 'daily_review_reminder_enabled_v1',
  dailyReviewReminderHour: 'daily_review_reminder_hour_v1',
  dailyReviewReminderMinute: 'daily_review_reminder_minute_v1',
  weeklyReviewReminderEnabled: 'weekly_review_reminder_enabled_v1',
  weeklyReviewReminderHour: 'weekly_review_reminder_hour_v1',
  weeklyReviewReminderMinute: 'weekly_review_reminder_minute_v1',
  /** 日复盘极简默认模板迁移标记 */
  reviewMinimalDailyTemplateV1: 'review_minimal_daily_template_v1',
  /** 日复盘内置健康/任务/财务模块迁移标记 */
  reviewBuiltinDailyModulesV1: 'review_builtin_daily_modules_v1',
  /** 日/周/月五大内置模块 + 层层汇总迁移标记 */
  reviewBuiltinCascadeModulesV1: 'review_builtin_cascade_modules_v1',
  /** 全局通知中心：总开关、频道开关、单条静音、健康/课程表偏好 */
  notificationsCenter: '@selfapp/notifications_center_v1',
  /** 通知 AI 文案缓存（identifier + fingerprint） */
  notificationAiCopyCache: '@selfapp/notification_ai_copy_cache_v1',
  /** 今日系统通知已推计数（ymd + deliveredCount） */
  notificationDailyBudget: '@selfapp/notification_daily_budget_v1',
  /** 服务端提醒收件箱增量同步游标（updatedAt ISO） */
  reminderInboxUpdatedSince: '@selfapp/reminder_inbox_updated_since_v1',
  /** 本机通知收件箱一键清除水位（ISO）：createdAt ≤ 此值的历史项不再回写展示 */
  notificationInboxClearedAt: '@selfapp/notification_inbox_cleared_at_v1',
  /** 单条左滑删除的送达指纹（dedupeKey\\tcreatedAt[]），避免同步把已删项拉回 */
  notificationInboxDismissedDeliveries: '@selfapp/notification_inbox_dismissed_deliveries_v1',
  /** 饮食偏好与禁忌（过敏、忌口、预设标签） */
  dietaryPrefs: '@selfapp/dietary_prefs_v1',
  /** 菜谱用餐计划（按日+餐次） */
  recipeMealPlan: '@selfapp/recipe_meal_plan_v1',
  /** 菜谱采购清单状态（待购/库存/已购） */
  recipeShopList: '@selfapp/recipe_shop_list_v1',
  /** 菜谱菜单篮（待整理：可批量采购 / 安排计划） */
  recipeMenuBasket: '@selfapp/recipe_menu_basket_v1',
  /** 菜谱制作记录与评分 */
  recipeCookLogs: '@selfapp/recipe_cook_logs_v1',
  /** 菜谱模块触觉反馈开关（默认开） */
  recipeHaptic: '@selfapp/recipe_haptic_v1',
  /** 菜谱分类顺序与图标（同步到首页侧栏 / 分类选择器） */
  recipeCategoryMeta: '@selfapp/recipe_category_meta_v1',
  /** 任务设置：下拉 / 聚焦时增量同步（默认开） */
  tasksFocusSync: '@selfapp/tasks_focus_sync_v1',
  /** 任务设置：仅 Wi-Fi 同步附件（默认开） */
  tasksWifiOnlyAttachments: '@selfapp/tasks_wifi_only_attachments_v1',
  /** 任务设置：本机加密开关展示态（默认开） */
  tasksLocalEncrypt: '@selfapp/tasks_local_encrypt_v1',
  /** 任务设置：减弱动效（覆盖系统偏好，默认关） */
  tasksPreferReduceMotion: '@selfapp/tasks_prefer_reduce_motion_v1',
  /** 日程表时间线：是否展示新日视图（默认关 → 旧课表） */
  scheduleTimelineUiV1: '@selfapp/schedule_timeline_ui_v1',
  /** 日程表时间线：是否允许按分钟写入（默认关 → 旧选格） */
  scheduleTimelineWriteV1: '@selfapp/schedule_timeline_write_v1',
  /** 阶段 D：存量 placement 分钟回填版本号（值为迁移版本字符串，如 "1"） */
  schedulePlacementMinutesBackfillV1: '@selfapp/schedule_placement_minutes_backfill_v1',
  /** 阶段 I：日程提醒按分钟重注册版本号（值为迁移版本字符串，如 "1"） */
  scheduleSlotReminderMinutesResyncV1: '@selfapp/schedule_slot_reminder_minutes_resync_v1',
  /** 天气位置：auto 定位 / manual 手填经纬度与城市名 */
  weatherLocation: '@selfapp/weather_location_v1',
  /** 天气氛围 WebP 动图作为 App 背景（默认关） */
  weatherAtmosphereWebpBg: '@selfapp/weather_atmosphere_webp_bg_v1',
  /** 天气氛围 WebP：auto 跟随天气 / 具体 webp id 手动预览 */
  weatherAtmosphereWebpPick: '@selfapp/weather_atmosphere_webp_pick_v1',
} as const;

const MIGRATION_ASYNC_KEYS: string[] = Object.values(AppSettingKey);

const APP_SETTINGS_ASYNC_MIGRATED_META = 'app_settings_async_migrated_v1';

/**
 * 仅本机缓存：不同步上云、不打脏表。
 * （投递计数 / AI 文案缓存 / inbox 游标 / 日程迁移标记等）
 */
const LOCAL_ONLY_APP_SETTING_KEYS = new Set<string>([
  AppSettingKey.notificationAiCopyCache,
  AppSettingKey.notificationDailyBudget,
  AppSettingKey.reminderInboxUpdatedSince,
  AppSettingKey.notificationInboxClearedAt,
  AppSettingKey.notificationInboxDismissedDeliveries,
  AppSettingKey.schedulePlacementMinutesBackfillV1,
  AppSettingKey.scheduleSlotReminderMinutesResyncV1,
]);

function serializeValue(value: unknown): string {
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function coerceValueJsonForLocal(raw: unknown): string {
  if (typeof raw === 'string') return raw;
  if (raw == null) return '';
  return serializeValue(raw);
}

/** 接口成功后 / 本地-only：写入 synced，不触发脏表推送 */
export async function writeAppSettingLocalSynced(
  key: string,
  value: unknown,
): Promise<void> {
  clearAppSettingMissing(key);
  await migrateAppSettingsFromAsyncStorageIfNeeded();
  const db = await getDatabase();
  const value_json = serializeValue(value);
  const now = new Date().toISOString();
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.runAsync(
      `INSERT INTO app_settings (key, value_json, updated_at, sync_status) VALUES (?, ?, ?, 'synced')
       ON CONFLICT(key) DO UPDATE SET
         value_json = excluded.value_json,
         updated_at = excluded.updated_at,
         sync_status = 'synced'`,
      [key, value_json, now],
    );
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
}

function parseStoredValue(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed === 'light' || trimmed === 'dark' || trimmed === 'system') return trimmed;
  if (trimmed === 'projects' || trimmed === 'tasks') return trimmed;
  if (trimmed === '0' || trimmed === '1') {
    if (/^\d$/.test(trimmed)) return trimmed;
  }
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return trimmed;
  }
}

/** 启动时：将设置类 AsyncStorage 键一次性迁入 `app_settings` */
export async function migrateAppSettingsFromAsyncStorageIfNeeded(): Promise<void> {
  const db = await getDatabase();
  const flag = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    [APP_SETTINGS_ASYNC_MIGRATED_META],
  );
  if (flag?.value === '1') return;

  const now = new Date().toISOString();
  await db.execAsync('BEGIN IMMEDIATE');
  try {
    for (const key of MIGRATION_ASYNC_KEYS) {
      const existing = await db.getFirstAsync<{ key: string }>(
        'SELECT key FROM app_settings WHERE key = ? LIMIT 1',
        [key],
      );
      if (existing) continue;

      const raw = await AsyncStorage.getItem(key);
      if (raw == null || raw === '') continue;

      // 一次性本机迁入：写 synced，不造 pending（后续 setAppSetting 走 server-first）
      await db.runAsync(
        `INSERT INTO app_settings (key, value_json, updated_at, sync_status) VALUES (?, ?, ?, 'synced')
         ON CONFLICT(key) DO UPDATE SET
           value_json = excluded.value_json,
           updated_at = excluded.updated_at,
           sync_status = CASE
             WHEN app_settings.sync_status = 'pending_delete' THEN 'pending_delete'
             ELSE app_settings.sync_status
           END`,
        [key, raw, now],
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
  }

  await AsyncStorage.multiRemove(MIGRATION_ASYNC_KEYS);
  await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [
    APP_SETTINGS_ASYNC_MIGRATED_META,
    '1',
  ]);
}

async function readAppSettingRawFromCache(key: string): Promise<string | null> {
  await migrateAppSettingsFromAsyncStorageIfNeeded();
  const db = await getDatabase();
  const localRow = await db.getFirstAsync<{ value_json: string; sync_status: string }>(
    'SELECT value_json, sync_status FROM app_settings WHERE key = ? LIMIT 1',
    [key],
  );
  if (!localRow || localRow.sync_status === 'pending_delete') return null;
  return localRow.value_json != null && localRow.value_json !== '' ? localRow.value_json : null;
}

export async function getAppSettingRaw(key: string): Promise<string | null> {
  const cachedRaw = await readAppSettingRawFromCache(key);
  if (cachedRaw != null) {
    clearAppSettingMissing(key);
    return coerceValueJsonForLocal(cachedRaw);
  }
  // 已确认云端无行：同会话 / TTL 内不再打 REST（可选偏好默认值场景）
  if (isKnownMissingAppSetting(key)) return null;
  if (LOCAL_ONLY_APP_SETTING_KEYS.has(key)) return null;

  try {
    const row = await fetchApiRecordByPk<{ value_json: unknown }>('app_settings', key);
    if (row?.value_json == null || row.value_json === '') {
      markAppSettingMissing(key);
      return null;
    }
    clearAppSettingMissing(key);
    return coerceValueJsonForLocal(row.value_json);
  } catch {
    // 网络失败不记负缓存，下次仍可再探
    return null;
  }
}

/** 读取本地设置缓存；适用于不应因缓存未命中而访问服务器的可选数据。 */
export async function getAppSettingFromCache<T>(key: string): Promise<T | null> {
  const raw = await readAppSettingRawFromCache(key);
  if (raw == null) return null;
  return parseStoredValue(coerceValueJsonForLocal(raw)) as T;
}

export async function getAppSetting<T>(key: string): Promise<T | null> {
  const raw = await getAppSettingRaw(key);
  if (raw == null) return null;
  return parseStoredValue(raw) as T;
}

/**
 * 可同步键：先 REST 拉云端并 hydrate 本地；网络失败才回落本地缓存。
 * local-only 键仍只读本机。用于预算/储蓄目标等必须跟他端对齐的设置。
 */
export async function getAppSettingServerFirst<T>(key: string): Promise<T | null> {
  if (LOCAL_ONLY_APP_SETTING_KEYS.has(key)) {
    return getAppSettingFromCache<T>(key);
  }
  clearAppSettingMissing(key);
  await migrateAppSettingsFromAsyncStorageIfNeeded();
  try {
    const { clearApiRecordMissing } = await import('@/lib/api-record-missing-cache');
    clearApiRecordMissing('app_settings', key);
    const row = await fetchApiRecordByPk<{ value_json: unknown }>('app_settings', key);
    if (row?.value_json == null || row.value_json === '') {
      markAppSettingMissing(key);
      return null;
    }
    clearAppSettingMissing(key);
    return parseStoredValue(coerceValueJsonForLocal(row.value_json)) as T;
  } catch {
    return getAppSettingFromCache<T>(key);
  }
}

/**
 * 写入设置：可同步键先 REST 落库再 hydrate；本机缓存键只写本地 synced。
 * 失败抛错，不允许「本地假成功 + dirty push」。
 */
export async function setAppSetting(key: string, value: unknown): Promise<void> {
  clearAppSettingMissing(key);
  await migrateAppSettingsFromAsyncStorageIfNeeded();
  const db = await getDatabase();
  const value_json = serializeValue(value);
  const existing = await db.getFirstAsync<{ value_json: string; sync_status: string }>(
    'SELECT value_json, sync_status FROM app_settings WHERE key = ? LIMIT 1',
    [key],
  );
  // 值未变且非删除态：跳过，避免 ensure* / 偏好回写反复打接口
  if (
    existing &&
    existing.sync_status !== 'pending_delete' &&
    existing.value_json === value_json
  ) {
    return;
  }

  if (LOCAL_ONLY_APP_SETTING_KEYS.has(key)) {
    await writeAppSettingLocalSynced(key, value);
    return;
  }

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertAppSettingRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const neverSynced =
    !existing ||
    existing.sync_status === 'pending_create' ||
    existing.sync_status === 'pending_delete';
  const now = new Date().toISOString();
  const payload = attachPushOccFields({
    key,
    value_json,
    updated_at: now,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('app_settings', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'app_settings',
          key,
          payload,
        );
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'app_settings',
          key,
          payload,
        );
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('app_settings', payload);
      }
    }
    assertAppSettingRowPersisted(serverRow, '设置');
    await hydrateLocalFromServerRow('app_settings', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('设置', e);
  }
}

export async function removeAppSetting(key: string): Promise<void> {
  await migrateAppSettingsFromAsyncStorageIfNeeded();
  const db = await getDatabase();

  if (LOCAL_ONLY_APP_SETTING_KEYS.has(key)) {
    beginCloudSqliteDirtyIgnoreBatch();
    try {
      await db.runAsync('DELETE FROM app_settings WHERE key = ?', [key]);
    } finally {
      endCloudSqliteDirtyIgnoreBatch();
    }
    markAppSettingMissing(key);
    return;
  }

  const existing = await db.getFirstAsync<{ sync_status: string }>(
    'SELECT sync_status FROM app_settings WHERE key = ? LIMIT 1',
    [key],
  );

  const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import(
    '@/lib/api-client'
  );
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');

  try {
    if (existing && existing.sync_status !== 'pending_create') {
      await ensureApiLoggedIn();
      try {
        await apiDeleteRecord('app_settings', key);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) throw e;
      }
    }
    beginCloudSqliteDirtyIgnoreBatch();
    try {
      await db.runAsync('DELETE FROM app_settings WHERE key = ?', [key]);
    } finally {
      endCloudSqliteDirtyIgnoreBatch();
    }
    markAppSettingMissing(key);
  } catch (e) {
    throw formatServerFirstWriteError('设置删除', e);
  }
}
