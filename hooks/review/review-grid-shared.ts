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

export type ReviewGridReloadFn = (opts?: { silent?: boolean }) => Promise<void>;

/**
 * 首屏加载 + 注册外部 pull reload + 聚焦静默重载（跳过首次 focus，避免与首屏双打）。
 */
export function useReviewGridLoadLifecycle(opts: {
  reload: ReviewGridReloadFn;
  onRegisterReload?: (reload: () => Promise<void>) => void;
  /** 首屏是否 silent；默认 false。日网格可用 readyOnce 避免快切闪骨架。 */
  getInitialSilent?: () => boolean;
}): void {
  const { reload, onRegisterReload, getInitialSilent } = opts;
  const skipFirstFocusReloadRef = useRef(true);

  useEffect(() => {
    void reload({ silent: getInitialSilent?.() ?? false });
  }, [getInitialSilent, reload]);

  useEffect(() => {
    if (!onRegisterReload) return;
    onRegisterReload(() => reload({ silent: true }));
    return () => onRegisterReload(async () => {});
  }, [onRegisterReload, reload]);

  useFocusEffect(
    useCallback(() => {
      if (skipFirstFocusReloadRef.current) {
        skipFirstFocusReloadRef.current = false;
        return;
      }
      void reload({ silent: true });
    }, [reload]),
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
