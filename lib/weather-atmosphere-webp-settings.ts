/**
 * 天气氛围 WebP 动图背景：总开关 + 跟随天气 / 手动选图。
 */
import { AppSettingKey, getAppSettingRaw, setAppSetting } from '@/lib/app-settings-store';
import {
  isWeatherAtmosphereWebpPick,
  type WeatherAtmosphereWebpPick,
} from '@/lib/weather-atmosphere-webp-assets';

const listeners = new Set<() => void>();

let cachedEnabled = false;
let cachedPick: WeatherAtmosphereWebpPick = 'auto';
let hydrated = false;
/** 防止「先点选、后 hydrate 读库」把内存里的新选景盖回旧值 */
let writeEpoch = 0;

function notify(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      /* ignore */
    }
  }
}

function parseEnabled(raw: string | null): boolean {
  if (raw == null || raw === '') return false;
  const trimmed = raw.trim();
  if (trimmed === '1' || trimmed === 'true') return true;
  if (trimmed === '0' || trimmed === 'false') return false;
  try {
    return JSON.parse(trimmed) === true;
  } catch {
    return false;
  }
}

function parsePick(raw: string | null): WeatherAtmosphereWebpPick {
  if (raw == null || raw === '') return 'auto';
  const trimmed = raw.trim();
  if (isWeatherAtmosphereWebpPick(trimmed)) return trimmed;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (isWeatherAtmosphereWebpPick(parsed)) return parsed;
  } catch {
    /* ignore */
  }
  return 'auto';
}

export function getWeatherAtmosphereWebpBgEnabledSync(): boolean {
  return cachedEnabled;
}

export function getWeatherAtmosphereWebpPickSync(): WeatherAtmosphereWebpPick {
  return cachedPick;
}

export function subscribeWeatherAtmosphereWebpBg(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function loadWeatherAtmosphereWebpBgSettings(): Promise<{
  enabled: boolean;
  pick: WeatherAtmosphereWebpPick;
}> {
  const epochAtStart = writeEpoch;
  try {
    const [enabledRaw, pickRaw] = await Promise.all([
      getAppSettingRaw(AppSettingKey.weatherAtmosphereWebpBg),
      getAppSettingRaw(AppSettingKey.weatherAtmosphereWebpPick),
    ]);
    // 读库期间用户已手动改过：保留内存值，避免把刚点的场景冲掉
    if (epochAtStart === writeEpoch) {
      cachedEnabled = parseEnabled(enabledRaw);
      cachedPick = parsePick(pickRaw);
    }
  } catch {
    if (epochAtStart === writeEpoch) {
      cachedEnabled = false;
      cachedPick = 'auto';
    }
  }
  hydrated = true;
  notify();
  return { enabled: cachedEnabled, pick: cachedPick };
}

/** @deprecated 用 loadWeatherAtmosphereWebpBgSettings */
export async function loadWeatherAtmosphereWebpBgEnabled(): Promise<boolean> {
  const { enabled } = await loadWeatherAtmosphereWebpBgSettings();
  return enabled;
}

export async function saveWeatherAtmosphereWebpBgEnabled(enabled: boolean): Promise<void> {
  const prev = cachedEnabled;
  writeEpoch += 1;
  cachedEnabled = enabled;
  hydrated = true;
  // 先通知 UI / Skia，再等落库；否则接口慢时开关和选景都像「没生效」
  notify();
  try {
    await setAppSetting(AppSettingKey.weatherAtmosphereWebpBg, enabled);
  } catch (e) {
    cachedEnabled = prev;
    notify();
    throw e;
  }
}

export async function saveWeatherAtmosphereWebpPick(pick: WeatherAtmosphereWebpPick): Promise<void> {
  const next = isWeatherAtmosphereWebpPick(pick) ? pick : 'auto';
  const prev = cachedPick;
  writeEpoch += 1;
  cachedPick = next;
  hydrated = true;
  notify();
  try {
    await setAppSetting(AppSettingKey.weatherAtmosphereWebpPick, next);
  } catch (e) {
    cachedPick = prev;
    notify();
    throw e;
  }
}

export async function ensureWeatherAtmosphereWebpBgHydrated(): Promise<boolean> {
  if (hydrated) return cachedEnabled;
  const { enabled } = await loadWeatherAtmosphereWebpBgSettings();
  return enabled;
}
