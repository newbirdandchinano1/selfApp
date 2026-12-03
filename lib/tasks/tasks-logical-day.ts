/**
 * 自定义日界：纯函数 + app-settings 持久化（4.B.1）。
 * 纯规则在 `@/lib/datetime/logical-day-pure`；本文件管缓存 / 订阅 / 读写设置。
 */

import {
  AppSettingKey,
  getAppSetting,
  writeAppSettingLocalSynced,
} from '@/lib/app-settings-store';
import {
  DEFAULT_DAY_BOUNDARY_PAGES,
  DEFAULT_TASKS_DAY_BOUNDARY,
  getLogicalLocalYmd,
  normalizeDayBoundaryPages,
  normalizeTasksDayBoundary,
  type DayBoundaryPageId,
  type TasksDayBoundary,
} from '@/lib/datetime/logical-day-pure';

async function persistDayBoundaryViaApi(input: {
  hour?: number;
  minute?: number;
  pages?: DayBoundaryPageId[];
  boundaryOnly?: boolean;
}): Promise<{
  configured: TasksDayBoundary;
  pages: DayBoundaryPageId[];
}> {
  const { ensureApiLoggedIn } = await import('@/lib/api-client');
  const { apiPutDayBoundarySettings } = await import('@/lib/api/endpoints/tasks');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');

  try {
    await ensureApiLoggedIn();
    const raw: Record<string, unknown> = {};
    if (input.hour != null) raw.hour = input.hour;
    if (input.minute != null) raw.minute = input.minute;
    if (input.pages) raw.pages = input.pages;
    if (input.boundaryOnly === true) raw.boundaryOnly = true;
    const body = attachPushOccFields(raw);
    const data = await apiPutDayBoundarySettings(body);
    const configured = normalizeTasksDayBoundary(data.configured);
    const pages = normalizeDayBoundaryPages(data.pages);
    const boundaryKey = data.keys?.boundary || AppSettingKey.tasksCompletionDayStart;
    const pagesKey = data.keys?.pages || AppSettingKey.dayBoundaryPages;
    await writeAppSettingLocalSynced(boundaryKey, configured);
    await writeAppSettingLocalSynced(pagesKey, pages);
    return { configured, pages };
  } catch (e) {
    throw formatServerFirstWriteError('日界设置', e);
  }
}

export {
  DEFAULT_DAY_BOUNDARY_PAGES,
  DEFAULT_TASKS_DAY_BOUNDARY,
  DAY_BOUNDARY_PAGE_OPTIONS,
  addDaysToLogicalYmd,
  formatLocalYmdFromDate,
  formatTasksDayBoundaryLabel,
  getLogicalLocalYmd,
  logicalYmdToLocalDate,
  normalizeDayBoundaryPages,
  normalizeTasksDayBoundary,
  refreshAnchorAfterLogicalDayChange,
  refreshYmdFocusAfterLogicalDayChange,
  type AppDayBoundary,
  type DayBoundaryPageId,
  type TasksDayBoundary,
} from '@/lib/datetime/logical-day-pure';

let cachedConfiguredBoundary: TasksDayBoundary | null = null;
let cachedPages: DayBoundaryPageId[] | null = null;
const listeners = new Set<() => void>();

export function getConfiguredDayBoundarySync(): TasksDayBoundary {
  return cachedConfiguredBoundary
    ? { ...cachedConfiguredBoundary }
    : { ...DEFAULT_TASKS_DAY_BOUNDARY };
}

/** 任务域有效日界（未勾选任务页时为 0:00） */
export function getDayBoundarySync(): TasksDayBoundary {
  return getDayBoundaryForPageSync('tasks');
}

export function getDayBoundaryPagesSync(): DayBoundaryPageId[] {
  return cachedPages ? [...cachedPages] : [...DEFAULT_DAY_BOUNDARY_PAGES];
}

export function isDayBoundaryPageEnabledSync(page: DayBoundaryPageId): boolean {
  return getDayBoundaryPagesSync().includes(page);
}

export function getDayBoundaryForPageSync(page: DayBoundaryPageId): TasksDayBoundary {
  if (!isDayBoundaryPageEnabledSync(page)) {
    return { ...DEFAULT_TASKS_DAY_BOUNDARY };
  }
  return getConfiguredDayBoundarySync();
}

export function subscribeDayBoundary(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyDayBoundaryListeners() {
  listeners.forEach((l) => l());
}

export function getLogicalDayKeyFromDate(at: Date, boundary?: TasksDayBoundary): string {
  return getLogicalLocalYmd(at, boundary ?? getDayBoundarySync());
}

export async function loadConfiguredDayBoundary(): Promise<TasksDayBoundary> {
  try {
    const parsed = await getAppSetting<unknown>(AppSettingKey.tasksCompletionDayStart);
    if (parsed == null) {
      cachedConfiguredBoundary = { ...DEFAULT_TASKS_DAY_BOUNDARY };
      return { ...DEFAULT_TASKS_DAY_BOUNDARY };
    }
    const b = normalizeTasksDayBoundary(parsed);
    cachedConfiguredBoundary = b;
    return b;
  } catch {
    cachedConfiguredBoundary = { ...DEFAULT_TASKS_DAY_BOUNDARY };
    return { ...DEFAULT_TASKS_DAY_BOUNDARY };
  }
}

export async function loadDayBoundaryPages(): Promise<DayBoundaryPageId[]> {
  try {
    const parsed = await getAppSetting<unknown>(AppSettingKey.dayBoundaryPages);
    if (parsed == null) {
      cachedPages = [...DEFAULT_DAY_BOUNDARY_PAGES];
      return [...DEFAULT_DAY_BOUNDARY_PAGES];
    }
    const pages = normalizeDayBoundaryPages(parsed);
    cachedPages = pages;
    return [...pages];
  } catch {
    cachedPages = [...DEFAULT_DAY_BOUNDARY_PAGES];
    return [...DEFAULT_DAY_BOUNDARY_PAGES];
  }
}

/** 某页面的有效日界：勾选则用配置时刻，否则 0:00 */
export async function resolveDayBoundaryForPage(page: DayBoundaryPageId): Promise<TasksDayBoundary> {
  const [configured, pages] = await Promise.all([loadConfiguredDayBoundary(), loadDayBoundaryPages()]);
  if (!pages.includes(page)) return { ...DEFAULT_TASKS_DAY_BOUNDARY };
  return configured;
}

/**
 * 任务域有效日界。未勾选「任务与习惯」时返回 0:00。
 * 需要读取「设置里配置的时刻」时请用 `loadConfiguredDayBoundary`。
 */
export async function loadTasksDayBoundary(): Promise<TasksDayBoundary> {
  return resolveDayBoundaryForPage('tasks');
}

/** @deprecated 使用 `loadConfiguredDayBoundary` / `resolveDayBoundaryForPage` */
export const loadAppDayBoundary = loadConfiguredDayBoundary;

export async function saveConfiguredDayBoundary(boundary: TasksDayBoundary): Promise<void> {
  const x = normalizeTasksDayBoundary(boundary);
  const data = await persistDayBoundaryViaApi({
    hour: x.hour,
    minute: x.minute,
    boundaryOnly: true,
  });
  cachedConfiguredBoundary = data.configured;
  cachedPages = data.pages;
  notifyDayBoundaryListeners();
}

export async function saveTasksDayBoundary(boundary: TasksDayBoundary): Promise<void> {
  await saveConfiguredDayBoundary(boundary);
}

/** @deprecated 使用 `saveConfiguredDayBoundary` */
export const saveAppDayBoundary = saveConfiguredDayBoundary;

export async function saveDayBoundaryPages(pages: readonly DayBoundaryPageId[]): Promise<void> {
  const next = normalizeDayBoundaryPages(pages);
  const data = await persistDayBoundaryViaApi({ pages: next });
  cachedConfiguredBoundary = data.configured;
  cachedPages = data.pages;
  notifyDayBoundaryListeners();
}

/** 远端同步灌入 app_settings 后：丢弃内存缓存并从本地 store 重读 */
export async function reloadDayBoundaryFromStore(): Promise<void> {
  cachedConfiguredBoundary = null;
  cachedPages = null;
  await Promise.all([loadConfiguredDayBoundary(), loadDayBoundaryPages()]);
  notifyDayBoundaryListeners();
}
