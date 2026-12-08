/**
 * 缓存灌入与失效门面（服务器权威，SQLite 仅在线缓存，无 TTL）。
 * 预热：登录/启动 bootstrapIfNeeded；失败不得标 bootstrap_done。
 * 失效：SSE / 回前台 / 轮询 pullChanges、用户下拉 refreshFromUser、本机写成功后 UPSERT。
 * 丢弃：登出清 token 时 discard 本地业务表。
 *
 * P4.2：脏表推送调度已退役——requestPush / startSyncPushScheduler 为 no-op（DEV 告警）。
 * 日常对齐 = 写时 server-first + pull/SSE；设置页残留清债见 pending-flush-gate.runManualPendingFlush（服务器优先 adopt，不再上传 pending）。
 */
import { AppState, type AppStateStatus } from 'react-native';

import { SYNC_PULL_POLL_INTERVAL_MS, type SyncPullResult } from '@/lib/sync-pull';
import { startSyncSse, stopSyncSse } from '@/lib/sync-sse';

/** 极短后台（通知栏 / 权限弹窗）回来不 pull，避免无意义闪「正在同步数据…」 */
const SHORT_BACKGROUND_SKIP_MS = 2_500;
/** 与桌面端一致：回前台 pull 冷却，防止 focus/visibility 连打 */
const FOREGROUND_PULL_COOLDOWN_MS = 4_000;
const SSE_PULL_DEBOUNCE_MS = 400;

function envFlagOn(raw: string | undefined, defaultOn: boolean): boolean {
  if (raw == null || raw.trim() === '') return defaultOn;
  const v = raw.trim().toLowerCase();
  return v !== '0' && v !== 'false' && v !== 'off' && v !== 'no';
}

/** 关 SSE 做验收：EXPO_PUBLIC_SYNC_SSE_ENABLED=0 */
export function isSyncSseEnabled(): boolean {
  return envFlagOn(process.env.EXPO_PUBLIC_SYNC_SSE_ENABLED, true);
}

export type RequestPushOpts = {
  /** @deprecated P4.2 推送已退役；保留字段兼容旧调用方 */
  awaitSync?: boolean;
  /** @deprecated P4.2 */
  quiet?: boolean;
  /** @deprecated P4.2 */
  rethrow?: boolean;
  /** @deprecated P4.2 */
  onlyTables?: string[];
};

let warnedRequestPushRetired = false;

/**
 * P4.2：遗留推送入口已退役（no-op）。
 * 漏网调用不会再上云——业务写须 server-first；历史债走设置页「同步残留」。
 */
export async function requestPush(_opts?: RequestPushOpts): Promise<void> {
  if (__DEV__ && !warnedRequestPushRetired) {
    warnedRequestPushRetired = true;
    console.warn(
      '[sync-manager] P4.2: requestPush 已退役（不应再依赖脏表推送；写路径请 server-first）',
    );
  }
}

/** @deprecated P4.2：推送退避重试已冻结 */
export function requestRetryAfterFailure(): void {
  // no-op
}

/** @deprecated P4.2：推送 backoff 已冻结 */
export function resetPushBackoff(): void {
  // no-op
}

/**
 * P4.2：启动不再扫描 pending + requestPush。
 * 保留函数名以免旧接线炸；读同步由 startSyncRuntime → startNotifyChannels 负责。
 */
export function startSyncPushScheduler(): void {
  if (__DEV__) {
    console.log('[sync-manager] P4.2: startSyncPushScheduler 已跳过');
  }
}

export async function pullChanges(opts?: { signal?: AbortSignal }): Promise<SyncPullResult> {
  const m = await import('@/lib/sync-pull');
  return m.pullChanges(opts);
}

export async function bootstrapIfNeeded(opts?: { signal?: AbortSignal }): Promise<boolean> {
  const m = await import('@/lib/sync-bootstrap');
  return m.bootstrapIfNeeded(opts);
}

/** 用户下拉 / 手动重试：先闸门与增量 apply，再由页面读 SQLite */
export async function refreshFromUser(opts?: { signal?: AbortSignal }): Promise<SyncPullResult> {
  await bootstrapIfNeeded(opts);
  return pullChanges(opts);
}

let syncRuntimeStarted = false;
let appStateSub: { remove: () => void } | null = null;
let backgroundedAtMs: number | null = null;
let lastForegroundPullAt = 0;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let sseDebounceTimer: ReturnType<typeof setTimeout> | null = null;

/** 回前台增量：静默 pull，副作用写请求也不挂全局蒙层 */
async function pullChangesQuietly(): Promise<void> {
  const { withSuppressedApiWriteOverlay } = await import('@/lib/api-loading-tracker');
  await withSuppressedApiWriteOverlay(async () => {
    await pullChanges();
  });
}

function onAppStateChange(next: AppStateStatus): void {
  if (next !== 'active') {
    if (backgroundedAtMs == null) backgroundedAtMs = Date.now();
    return;
  }
  const now = Date.now();
  const started = backgroundedAtMs;
  backgroundedAtMs = null;
  const backgroundMs = started != null ? now - started : 0;
  if (backgroundMs > 0 && backgroundMs < SHORT_BACKGROUND_SKIP_MS) return;
  if (now - lastForegroundPullAt < FOREGROUND_PULL_COOLDOWN_MS) return;
  lastForegroundPullAt = now;
  void pullChangesQuietly();
}

function schedulePullFromSse(): void {
  if (sseDebounceTimer != null) clearTimeout(sseDebounceTimer);
  sseDebounceTimer = setTimeout(() => {
    sseDebounceTimer = null;
    void pullChanges();
  }, SSE_PULL_DEBOUNCE_MS);
}

function stopNotifyChannels(): void {
  if (pollTimer != null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (sseDebounceTimer != null) {
    clearTimeout(sseDebounceTimer);
    sseDebounceTimer = null;
  }
  stopSyncSse();
}

function startNotifyChannels(): void {
  stopNotifyChannels();
  void pullChanges();
  pollTimer = setInterval(() => {
    void pullChanges();
  }, SYNC_PULL_POLL_INTERVAL_MS);
  if (!isSyncSseEnabled()) return;
  startSyncSse({
    onChanges: () => schedulePullFromSse(),
    onConnected: () => {
      void pullChanges();
    },
  });
}

/**
 * 进程级同步运行时：pull / 可选 SSE / 回前台 pull（P4.2 不再挂脏表推送调度）。
 */
export function startSyncRuntime(): void {
  if (syncRuntimeStarted) return;
  syncRuntimeStarted = true;
  startNotifyChannels();
  appStateSub?.remove();
  appStateSub = AppState.addEventListener('change', onAppStateChange);
}

export function stopSyncRuntime(): void {
  syncRuntimeStarted = false;
  stopNotifyChannels();
  appStateSub?.remove();
  appStateSub = null;
  backgroundedAtMs = null;
  lastForegroundPullAt = 0;
}

export const SyncManager = {
  requestPush,
  requestRetryAfterFailure,
  start: startSyncRuntime,
  stop: stopSyncRuntime,
  startSyncPushScheduler,
  pullChanges,
  bootstrapIfNeeded,
  refreshFromUser,
  isSyncSseEnabled,
};
