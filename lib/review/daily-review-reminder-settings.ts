import { AppSettingKey, getAppSettingRaw, removeAppSetting, setAppSetting } from '@/lib/app-settings-store';

export type DailyReviewReminderSettings = {
  enabled: boolean;
  hour: number;
  minute: number;
};

/** 日复盘开放时刻（与提醒共用 hour/minute；与通知开关无关） */
export type DailyReviewOpenClock = {
  hour: number;
  minute: number;
};

export const DEFAULT_DAILY_REVIEW_OPEN_HOUR = 21;
export const DEFAULT_DAILY_REVIEW_OPEN_MINUTE = 0;

const DEFAULT_HOUR = DEFAULT_DAILY_REVIEW_OPEN_HOUR;
const DEFAULT_MINUTE = DEFAULT_DAILY_REVIEW_OPEN_MINUTE;

function clampHour(n: number): number {
  return Math.max(0, Math.min(23, Math.floor(n)));
}

function clampMinute(n: number): number {
  return Math.max(0, Math.min(59, Math.floor(n)));
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function getDefaultDailyReviewOpenClock(): DailyReviewOpenClock {
  return { hour: DEFAULT_HOUR, minute: DEFAULT_MINUTE };
}

export function formatDailyReviewReminderClock(hour: number, minute: number): string {
  const h = clampHour(hour);
  const m = clampMinute(minute);
  return `${pad2(h)}:${pad2(m)}`;
}

/**
 * 日复盘开放截止墙钟 key（`YYYY-MM-DDTHH:mm:ss`），与任务审计 created_at 比较。
 * 开放时刻之后新建的任务 / 项目 / 习惯不计入该日复盘统计。
 */
export function dailyReviewOpenCutoffWallKey(
  ymd: string,
  clock: DailyReviewOpenClock,
): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}T${pad2(clampHour(clock.hour))}:${pad2(clampMinute(clock.minute))}:00`;
}

/** 本地墙上时钟：ymd 当天的开放时刻是否已到（含等于） */
export function hasDailyReviewOpenedOnYmd(
  ymd: string,
  clock: DailyReviewOpenClock,
  now: Date = new Date(),
): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return false;
  const openAt = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    clampHour(clock.hour),
    clampMinute(clock.minute),
    0,
    0,
  );
  return now.getTime() >= openAt.getTime();
}

/** 距 ymd 开放时刻的毫秒；已开放返回 null */
export function msUntilDailyReviewOpensOnYmd(
  ymd: string,
  clock: DailyReviewOpenClock,
  now: Date = new Date(),
): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const openAt = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    clampHour(clock.hour),
    clampMinute(clock.minute),
    0,
    0,
  );
  const ms = openAt.getTime() - now.getTime();
  return ms > 0 ? ms : null;
}

/** 读取日复盘开放时刻（与提醒时间同源；通知关着也生效） */
export async function getDailyReviewOpenClock(): Promise<DailyReviewOpenClock> {
  const settings = await getDailyReviewReminderSettings();
  return { hour: settings.hour, minute: settings.minute };
}

/** 固定本地日历日，避免 RN 时间选择器在 UTC+8 等时区把「仅时间」解析成 8:00。 */
export function dailyReviewReminderTimeToDate(hour: number, minute: number): Date {
  return new Date(2000, 0, 1, clampHour(hour), clampMinute(minute), 0, 0);
}

export function readDailyReviewReminderTimeFromDate(date: Date): { hour: number; minute: number } {
  return {
    hour: clampHour(date.getHours()),
    minute: clampMinute(date.getMinutes()),
  };
}

export async function getDailyReviewReminderSettings(): Promise<DailyReviewReminderSettings> {
  const [enabledRaw, hourRaw, minuteRaw] = await Promise.all([
    getAppSettingRaw(AppSettingKey.dailyReviewReminderEnabled),
    getAppSettingRaw(AppSettingKey.dailyReviewReminderHour),
    getAppSettingRaw(AppSettingKey.dailyReviewReminderMinute),
  ]);

  const enabled = enabledRaw === '1' || enabledRaw === 'true';
  const hourParsed = hourRaw != null && hourRaw !== '' ? Number(hourRaw) : DEFAULT_HOUR;
  const minuteParsed = minuteRaw != null && minuteRaw !== '' ? Number(minuteRaw) : DEFAULT_MINUTE;

  return {
    enabled,
    hour: Number.isFinite(hourParsed) ? clampHour(hourParsed) : DEFAULT_HOUR,
    minute: Number.isFinite(minuteParsed) ? clampMinute(minuteParsed) : DEFAULT_MINUTE,
  };
}

export async function setDailyReviewReminderSettings(
  settings: DailyReviewReminderSettings,
): Promise<void> {
  const hour = clampHour(settings.hour);
  const minute = clampMinute(settings.minute);

  if (!settings.enabled) {
    await Promise.all([
      removeAppSetting(AppSettingKey.dailyReviewReminderEnabled),
      setAppSetting(AppSettingKey.dailyReviewReminderHour, String(hour)),
      setAppSetting(AppSettingKey.dailyReviewReminderMinute, String(minute)),
    ]);
    return;
  }

  await Promise.all([
    setAppSetting(AppSettingKey.dailyReviewReminderEnabled, '1'),
    setAppSetting(AppSettingKey.dailyReviewReminderHour, String(hour)),
    setAppSetting(AppSettingKey.dailyReviewReminderMinute, String(minute)),
  ]);
}
