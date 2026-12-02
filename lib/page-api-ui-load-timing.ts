/**
 * 主 Tab 首页「界面首屏可交互」耗时采集。
 *
 * 口径：reload 开始 → 骨架/loading 结束（内容已可显示），含 HTTP + 灌库 + setState，
 * 不含骨架淡出动画时长。
 *
 * 可见性：仅 Expo Go 沙盒；正式包 / 独立 development 包默认关闭。
 * 与纯 HTTP bench（scripts/bench-tab-home-api-load.mjs）不同：本模块反映用户看见的时间。
 */
import { TAB_PAGE_KEYS, type TabPageKey } from '@/lib/page-api-scope';
import Constants from 'expo-constants';

export const TAB_HOME_UI_LOAD_SAMPLE_LIMIT = 3;

/**
 * 调试浮层 / 采样开关。
 * - 正式包（Release，`__DEV__=false`）：永不开启
 * - Expo Go 沙盒（`appOwnership === 'expo'`）：开启
 * - 真机独立 development / preview / production 包：关闭
 */
export function isTabHomeUiLoadTimingEnabled(): boolean {
  if (typeof __DEV__ === 'undefined' || !__DEV__) return false;
  try {
    return Constants.appOwnership === 'expo';
  } catch {
    return false;
  }
}

export type TabHomeUiLoadSample = {
  pageKey: TabPageKey;
  label: string;
  ms: number;
  at: number;
  forceRefresh: boolean;
};

export type TabHomeUiLoadSummary = {
  pageKey: TabPageKey;
  label: string;
  samples: number[];
  lastMs: number | null;
  avgMs: number | null;
  ready: boolean;
};

type Listener = () => void;

const LABEL_BY_KEY: Record<TabPageKey, string> = {
  [TAB_PAGE_KEYS.health]: '健康',
  [TAB_PAGE_KEYS.tasks]: '任务',
  [TAB_PAGE_KEYS.finance]: '财务',
  [TAB_PAGE_KEYS.review]: '复盘',
  [TAB_PAGE_KEYS.profile]: '我的',
};

const samplesByKey = new Map<TabPageKey, number[]>();
const inflight = new Map<string, { startedAt: number; forceRefresh: boolean }>();
const listeners = new Set<Listener>();

function isTabPageKey(pageKey: string): pageKey is TabPageKey {
  return (Object.values(TAB_PAGE_KEYS) as string[]).includes(pageKey);
}

function notify(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      /* ignore listener errors */
    }
  }
}

function pushSample(pageKey: TabPageKey, ms: number): void {
  const prev = samplesByKey.get(pageKey) ?? [];
  const next = [...prev, Math.max(0, Math.round(ms))].slice(-TAB_HOME_UI_LOAD_SAMPLE_LIMIT);
  samplesByKey.set(pageKey, next);
  notify();
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

/** 订阅样本变化（供 DEV 浮层） */
export function subscribeTabHomeUiLoadTiming(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function listTabHomeUiLoadSummaries(): TabHomeUiLoadSummary[] {
  return (Object.values(TAB_PAGE_KEYS) as TabPageKey[]).map((pageKey) => {
    const samples = [...(samplesByKey.get(pageKey) ?? [])];
    return {
      pageKey,
      label: LABEL_BY_KEY[pageKey],
      samples,
      lastMs: samples.length ? samples[samples.length - 1]! : null,
      avgMs: avg(samples),
      ready: samples.length >= TAB_HOME_UI_LOAD_SAMPLE_LIMIT,
    };
  });
}

export function getTabHomeUiLoadSummary(pageKey: string): TabHomeUiLoadSummary | null {
  if (!isTabPageKey(pageKey)) return null;
  return listTabHomeUiLoadSummaries().find((s) => s.pageKey === pageKey) ?? null;
}

/**
 * 标记一次界面加载开始。同一 pageKey 重复 start 会覆盖未结束的计时。
 */
export function markTabHomeUiLoadStart(pageKey: string, opts?: { forceRefresh?: boolean }): void {
  if (!isTabHomeUiLoadTimingEnabled()) return;
  if (!isTabPageKey(pageKey)) return;
  inflight.set(pageKey, {
    startedAt: Date.now(),
    forceRefresh: Boolean(opts?.forceRefresh),
  });
}

/**
 * 标记界面已可显示（骨架/loading 结束）。无对应 start 则忽略。
 */
export function markTabHomeUiLoadEnd(pageKey: string): TabHomeUiLoadSample | null {
  if (!isTabHomeUiLoadTimingEnabled()) return null;
  if (!isTabPageKey(pageKey)) return null;
  const started = inflight.get(pageKey);
  if (!started) return null;
  inflight.delete(pageKey);
  const ms = Date.now() - started.startedAt;
  pushSample(pageKey, ms);
  const sample: TabHomeUiLoadSample = {
    pageKey,
    label: LABEL_BY_KEY[pageKey],
    ms: Math.max(0, Math.round(ms)),
    at: Date.now(),
    forceRefresh: started.forceRefresh,
  };
  console.log(
    `[tab-ui-load] ${sample.label}(${pageKey}) ${sample.ms}ms` +
      (sample.forceRefresh ? ' forceRefresh' : '') +
      ` samples=[${(samplesByKey.get(pageKey) ?? []).join(', ')}]`,
  );
  return sample;
}

/** 清空样本（DEV 重采） */
export function resetTabHomeUiLoadTiming(pageKey?: string): void {
  if (!isTabHomeUiLoadTimingEnabled()) return;
  if (pageKey?.trim()) {
    if (!isTabPageKey(pageKey)) return;
    samplesByKey.delete(pageKey);
    inflight.delete(pageKey);
  } else {
    samplesByKey.clear();
    inflight.clear();
  }
  notify();
}

/** 生成可贴进文档的 Markdown 汇总（仅内存样本） */
export function formatTabHomeUiLoadTimingMarkdown(opts?: {
  measuredAt?: string;
  note?: string;
}): string {
  const measuredAt = opts?.measuredAt ?? new Date().toISOString().replace('T', ' ').slice(0, 19);
  const lines: string[] = [];
  lines.push('# 主 Tab 首页界面加载耗时（三次平均）');
  lines.push('');
  lines.push(`> 生成时间：${measuredAt}`);
  lines.push(
    '> 口径：**界面首屏可交互**（reload 开始 → 骨架/loading 结束），含 HTTP + 灌库 + setState；不含骨架淡出动画。',
  );
  lines.push('> 采集：Expo Go 沙盒浮层 / `markTabHomeUiLoad*`；正式包默认隐藏；每 Tab 取最近至多 3 次算术平均。');
  if (opts?.note) lines.push(`> 备注：${opts.note}`);
  lines.push('');
  lines.push('## 汇总');
  lines.push('');
  lines.push('| Tab | pageKey | 平均耗时 (ms) | 三次明细 (ms) | 样本数 |');
  lines.push('|---|---|---:|---|---:|');
  for (const s of listTabHomeUiLoadSummaries()) {
    const detail = s.samples.length ? s.samples.join(' / ') : '—';
    const avgText = s.avgMs == null ? '—' : String(s.avgMs);
    lines.push(
      `| ${s.label} | \`${s.pageKey}\` | **${avgText}** | ${detail} | ${s.samples.length} |`,
    );
  }
  lines.push('');
  lines.push('## 说明');
  lines.push('');
  lines.push('- 健康 / 任务 / 财务：`initial*LoadPending` 置 false 时记结束。');
  lines.push('- 复盘：`loading` 置 false 时记结束。');
  lines.push('- 我的：`wrapLoad` 返回且 hub 刷新完成后记结束。');
  lines.push('- 热重载或切 Tab 跳过打网时，若未 `start` 则不会产生样本。');
  lines.push('- 请对每个 Tab 冷进或下拉刷新至少 3 次，浮层显示「就绪」后再拷贝本文。');
  lines.push('');
  return lines.join('\n');
}
