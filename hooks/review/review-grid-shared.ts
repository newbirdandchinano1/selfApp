/**
 * 复盘三网格共享边界（2.F.1）：
 * - 装载生命周期（首屏 / pull register / 聚焦静默重载）
 * - 防抖自动保存
 * - AI 弹层显隐（不含具体 API 调用）
 */
import { useFocusEffect } from 'expo-router/react-navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';

export const REVIEW_GRID_AUTO_SAVE_MS = 900;

export type ReviewGridReloadOpts = {
  silent?: boolean;
  /** Hub 已拉过 home：只读本地，禁止再打网 */
  skipNetwork?: boolean;
};

export type ReviewGridReloadFn = (opts?: ReviewGridReloadOpts) => Promise<void>;

/**
 * 首屏加载 + 注册外部 pull reload + 聚焦静默重载（跳过首次 focus，避免与首屏双打）。
 * Hub 内嵌（skipMountReload）：不自动首屏 reload，等 Hub 显式 silent / 注册时补触发。
 * Hub 常驻三栏：非当前 tab（active=false）不跑 focus 重载，避免隐藏栏齐打 period-facts。
 */
export function useReviewGridLoadLifecycle(opts: {
  reload: ReviewGridReloadFn;
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  /** 首屏是否 silent；默认 false。日网格可用 readyOnce 避免快切闪骨架。 */
  getInitialSilent?: () => boolean;
  /** Hub 内嵌：跳过挂载自动 reload，避免与 Hub 双打 */
  skipMountReload?: boolean;
  /** Hub 内嵌：聚焦静默也 skipNetwork（网络只由 Hub 编排） */
  embedded?: boolean;
  /**
   * Hub 常驻栏是否为当前可见 tab。默认 true（独立路由页）。
   * 切到本栏且尚未 readyOnce 时兜底补灌，防止 register 竞态漏触发。
   */
  active?: boolean;
}): void {
  const {
    reload,
    onRegisterReload,
    getInitialSilent,
    skipMountReload = false,
    embedded = false,
    active = true,
  } = opts;
  const skipFirstFocusReloadRef = useRef(true);
  /** skipMountReload：只跳过首次挂载；切日等导致 reload 身份变化时仍静默重读 */
  const skippedInitialMountRef = useRef(false);
  const wasActiveRef = useRef(active);

  useEffect(() => {
    if (skipMountReload && !skippedInitialMountRef.current) {
      skippedInitialMountRef.current = true;
      return;
    }
    void reload({
      silent: getInitialSilent?.() ?? false,
      // Hub 内嵌后续切日：只读本地，禁止再打 home
      skipNetwork: embedded,
    });
  }, [embedded, getInitialSilent, reload, skipMountReload]);

  useEffect(() => {
    if (!onRegisterReload) return;
    onRegisterReload(opts =>
      reload({
        silent: opts?.silent ?? true,
        skipNetwork: opts?.skipNetwork === true,
      }),
    );
    return () => onRegisterReload(async () => {});
  }, [onRegisterReload, reload]);

  // 切到本栏且尚未出过刊文：兜底 silent 本地补灌（常驻栏一般已被 Hub 预热）
  useEffect(() => {
    const becameActive = active && !wasActiveRef.current;
    wasActiveRef.current = active;
    if (!becameActive || !embedded) return;
    if (getInitialSilent?.()) return;
    void reload({ silent: false, skipNetwork: true });
  }, [active, embedded, getInitialSilent, reload]);

  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      if (skipFirstFocusReloadRef.current) {
        skipFirstFocusReloadRef.current = false;
        return;
      }
      // Hub 内嵌：聚焦由 Hub usePageFocusReload 编排，网格只静默吃本地
      void reload({ silent: true, skipNetwork: embedded });
    }, [active, embedded, reload]),
  );
}

/**
 * hydrated 后、可编辑时，对 `watch` 变化做防抖自动保存。
 * 可选 `dirtyRef`：仅脏时保存，并在触发时清脏（日网格）。
 */
export function useReviewGridAutosave(opts: {
  canEdit: boolean;
  persist: () => void | Promise<void>;
  hydratedRef: MutableRefObject<boolean>;
  dirtyRef?: MutableRefObject<boolean>;
  /** 任意引用变化即触发防抖保存（通常为 fields / { fields, meta }） */
  watch: unknown;
  delayMs?: number;
}): {
  saveTimerRef: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  /** 切日/切维前：清 timer，并按需立刻落库 */
  flushPendingSave: (canFlush: boolean) => void;
} {
  const {
    canEdit,
    persist,
    hydratedRef,
    dirtyRef,
    watch,
    delayMs = REVIEW_GRID_AUTO_SAVE_MS,
  } = opts;
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hydratedRef.current || !canEdit) return;
    if (dirtyRef && !dirtyRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      if (dirtyRef) dirtyRef.current = false;
      void persist();
    }, delayMs);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [canEdit, delayMs, dirtyRef, hydratedRef, persist, watch]);

  const flushPendingSave = useCallback(
    (canFlush: boolean) => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (!canFlush) return;
      if (dirtyRef) {
        if (!dirtyRef.current) return;
        dirtyRef.current = false;
      }
      void persist();
    },
    [dirtyRef, persist],
  );

  return { saveTimerRef, flushPendingSave };
}

/**
 * AI 分析 / 辅导弹层显隐边界。具体 generate / coaching API 仍留在各网格 Hook。
 */
export function useReviewAiSheet(): {
  aiOpen: boolean;
  setAiOpen: (open: boolean) => void;
  onOpenAi: () => void;
  onCloseAi: () => void;
  /** Alert 关闭后再开 Modal，避免 Android 叠层卡住 */
  openAiAfterAlert: () => void;
} {
  const [aiOpen, setAiOpen] = useState(false);
  const onOpenAi = useCallback(() => setAiOpen(true), []);
  const onCloseAi = useCallback(() => setAiOpen(false), []);
  const openAiAfterAlert = useCallback(() => {
    setTimeout(() => setAiOpen(true), 320);
  }, []);
  return { aiOpen, setAiOpen, onOpenAi, onCloseAi, openAiAfterAlert };
}
