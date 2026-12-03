/**
 * useGlobalSettingsPanel（2.I.7）：无 JSX。
 * 云备份 token / full backup·restore、日界重置、主题与天气背景编排。
 */
import { useDayBoundary } from '@/contexts/day-boundary-context';
import { useThemePreference } from '@/contexts/theme-preference-context';
import { useWeatherAtmosphereWebpBgSetting } from '@/hooks/use-weather-atmosphere-webp';
import { resetLocalDatabaseForDebug } from '@/hooks/bridges/api-local-clear';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import type { WeatherAtmosphereWebpPick } from '@/lib/weather-atmosphere-webp-assets';
import {
  clearCloudUserToken,
  getCloudUserCustomToken,
  hasCloudUserTokenSync,
  loadCloudBackupTokenCache,
  setCloudUserToken,
} from '@/hooks/bridges/cloud-backup-config';
import { getLastFullCloudBackupAtIso } from '@/hooks/bridges/cloud-backup-meta';
import {
  triggerCloudFullBackup,
  triggerCloudFullRestore,
  type CloudSyncProgress,
} from '@/hooks/bridges/cloud-sql-sync';
import {
  DEFAULT_TASKS_DAY_BOUNDARY,
  type DayBoundaryPageId,
  type TasksDayBoundary,
} from '@/hooks/bridges/tasks-logical-day';
import type { ThemePreference } from '@/lib/theme-preference';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import type { SettingsSection } from '@/contexts/settings-drawer-context';
import { useSettingsDrawer } from '@/contexts/settings-drawer-context';
import { useProfileIncentiveCard } from '@/hooks/profile/use-profile-incentive-card';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import {
  CLOUD_BACKUP_PRESS_DEBOUNCE_MS,
  formatCloudBackupProgressLine,
  formatZhFullBackupTime,
} from '@/hooks/settings/global-settings-panel-helpers';
import {
  collectPendingFlushInventory,
  formatPendingFlushInventoryLine,
  runManualPendingFlush,
  type PendingFlushInventory,
} from '@/hooks/bridges/pending-flush-gate';
import type {
  GlobalSettingsPanelProps,
  ScrollHandle,
} from '@/components/settings-drawer/global-settings-panel/types';

export type GlobalSettingsPanelModel = ReturnType<typeof useGlobalSettingsPanel>;

const EMPTY_PENDING_INVENTORY: PendingFlushInventory = { tableCounts: {}, total: 0 };

export function useGlobalSettingsPanel({
  initialSection,
  onSectionScrolled,
  panCloseGesture,
}: GlobalSettingsPanelProps) {
  const router = useRouter();
  const { isOpen: settingsDrawerOpen, close: closeSettingsDrawer } = useSettingsDrawer();
  const incentive = useProfileIncentiveCard();
  const { preference, colorScheme, setPreference } = useThemePreference();
  const { palette, fold, isDark } = useFoldTheme();
  const isNight = colorScheme === 'dark';
  const {
    enabled: weatherWebpBgEnabled,
    pick: weatherWebpPick,
    setEnabled: setWeatherWebpBgEnabled,
    setPick: setWeatherWebpPick,
  } = useWeatherAtmosphereWebpBgSetting();

  const scrollRef = useRef<ScrollHandle | null>(null);
  const sectionOffsets = useRef<Partial<Record<SettingsSection, number>>>({});
  const pendingScroll = useRef(initialSection);

  const {
    boundary: dayBoundary,
    pages: dayBoundaryPages,
    setBoundary: persistDayBoundary,
    setPages: persistDayBoundaryPages,
  } = useDayBoundary();
  const [draftBoundary, setDraftBoundary] = useState<TasksDayBoundary>(() => ({
    ...DEFAULT_TASKS_DAY_BOUNDARY,
  }));
  const [dayBoundaryPickerVisible, setDayBoundaryPickerVisible] = useState(false);

  const [cloudTokenDraft, setCloudTokenDraft] = useState('');
  const [cloudTokenConfigured, setCloudTokenConfigured] = useState(() => hasCloudUserTokenSync());
  const [cloudTokenSaving, setCloudTokenSaving] = useState(false);

  const [cloudBackupBusy, setCloudBackupBusy] = useState(false);
  const [cloudBackupProgress, setCloudBackupProgress] = useState<CloudSyncProgress | null>(null);
  const [cloudRestoreBusy, setCloudRestoreBusy] = useState(false);
  const [localDbClearBusy, setLocalDbClearBusy] = useState(false);
  const [pendingResidual, setPendingResidual] = useState<PendingFlushInventory>(EMPTY_PENDING_INVENTORY);
  const [pendingResidualBusy, setPendingResidualBusy] = useState(false);
  const cloudOpAbortRef = useRef<AbortController | null>(null);
  /** 同步标记：备份/同步进行中（不依赖 setState，避免连点竞态） */
  const cloudOpInFlightRef = useRef(false);
  const lastCloudBackupPressAtRef = useRef(0);

  const cloudOpBusy =
    cloudBackupBusy || cloudRestoreBusy || localDbClearBusy || pendingResidualBusy;
  const [lastFullCloudBackupAtIso, setLastFullCloudBackupAtIso] = useState<string | null>(null);
  const [cloudDiagModal, setCloudDiagModal] = useState<{
    visible: boolean;
    title: string;
    subtitle: string;
    body: string;
  }>({ visible: false, title: '', subtitle: '', body: '' });

  const loadLastFullCloudBackupMeta = useCallback(async () => {
    try {
      const iso = await getLastFullCloudBackupAtIso();
      setLastFullCloudBackupAtIso(iso);
    } catch {
      setLastFullCloudBackupAtIso(null);
    }
  }, []);

  useEffect(() => {
    setDraftBoundary(dayBoundary);
  }, [dayBoundary]);

  const refreshCloudTokenFromStorage = useCallback(async () => {
    await loadCloudBackupTokenCache();
    const custom = await getCloudUserCustomToken();
    setCloudTokenConfigured(hasCloudUserTokenSync());
    setCloudTokenDraft(custom ?? '');
  }, []);

  const refreshPendingResidual = useCallback(async () => {
    try {
      const inventory = await collectPendingFlushInventory();
      setPendingResidual(inventory);
    } catch {
      setPendingResidual(EMPTY_PENDING_INVENTORY);
    }
  }, []);

  useEffect(() => {
    void loadLastFullCloudBackupMeta();
    void refreshCloudTokenFromStorage();
  }, [loadLastFullCloudBackupMeta, refreshCloudTokenFromStorage]);

  useEffect(() => {
    if (!settingsDrawerOpen) return;
    void refreshPendingResidual();
  }, [settingsDrawerOpen, refreshPendingResidual]);

  const saveCloudToken = useCallback(async () => {
    setCloudTokenSaving(true);
    try {
      if (cloudTokenDraft.length === 0) {
        await clearCloudUserToken();
        setCloudTokenConfigured(true);
        toast.success('已恢复默认密钥');
        return;
      }
      await setCloudUserToken(cloudTokenDraft);
      setCloudTokenConfigured(true);
      toast.success('自定义密钥已保存');
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      setCloudTokenSaving(false);
    }
  }, [cloudTokenDraft]);

  const clearCloudToken = useCallback(() => {
    Alert.alert('清除自定义密钥', '清除后将使用应用内置默认密钥；也可重新填写自定义密钥。', [
      { text: '取消', style: 'cancel' },
      {
        text: '清除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            await clearCloudUserToken();
            setCloudTokenConfigured(false);
            setCloudTokenDraft('');
          })();
        },
      },
    ]);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'background') cloudOpAbortRef.current?.abort();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    pendingScroll.current = initialSection;
    if (initialSection && sectionOffsets.current[initialSection] != null) {
      scrollRef.current?.scrollTo({ y: sectionOffsets.current[initialSection]!, animated: true });
      onSectionScrolled?.();
      pendingScroll.current = null;
    }
  }, [initialSection, onSectionScrolled]);

  const scrollToPendingSection = useCallback(() => {
    const target = pendingScroll.current;
    if (!target) return;
    const y = sectionOffsets.current[target];
    if (y == null) return;
    scrollRef.current?.scrollTo({ y, animated: true });
    pendingScroll.current = null;
    onSectionScrolled?.();
  }, [onSectionScrolled]);

  const onSectionLayout = useCallback(
    (section: SettingsSection, y: number) => {
      sectionOffsets.current[section] = y;
      if (pendingScroll.current === section) scrollToPendingSection();
    },
    [scrollToPendingSection],
  );

  const startCloudOp = useCallback(() => {
    cloudOpAbortRef.current?.abort();
    const ac = new AbortController();
    cloudOpAbortRef.current = ac;
    return ac;
  }, []);

  const endCloudOp = useCallback((ac: AbortController) => {
    if (cloudOpAbortRef.current === ac) cloudOpAbortRef.current = null;
  }, []);

  const runCloudBackup = useCallback(async () => {
    if (cloudOpInFlightRef.current) return;
    cloudOpInFlightRef.current = true;

    const ac = startCloudOp();
    setCloudBackupBusy(true);
    setCloudBackupProgress({ phase: 'preparing' });
    try {
      const r = await triggerCloudFullBackup({
        signal: ac.signal,
        onProgress: setCloudBackupProgress,
      });
      if (r.ok) {
        setLastFullCloudBackupAtIso(r.lastUpdated);
        Alert.alert(
          '云备份',
          `已将本地 ${r.tableCount} 张表、共 ${r.rowCount} 行写入云端 D1。\n\n备份时间：${formatZhFullBackupTime(r.lastUpdated)}`,
        );
      } else if (r.reason === 'aborted') {
        Alert.alert('云备份已中止', r.message);
      } else if (r.reason === 'unsupported_platform') {
        Alert.alert('云备份不可用', r.message);
      } else {
        setCloudDiagModal({
          visible: true,
          title: '云备份失败',
          subtitle: r.message,
          body: r.diagnosticText,
        });
      }
    } finally {
      endCloudOp(ac);
      setCloudBackupBusy(false);
      setCloudBackupProgress(null);
      cloudOpInFlightRef.current = false;
    }
  }, [endCloudOp, startCloudOp]);

  const requestCloudBackup = useCallback(() => {
    const now = Date.now();
    if (
      cloudOpInFlightRef.current ||
      cloudOpBusy ||
      now - lastCloudBackupPressAtRef.current < CLOUD_BACKUP_PRESS_DEBOUNCE_MS
    ) {
      return;
    }
    lastCloudBackupPressAtRef.current = now;
    void runCloudBackup();
  }, [cloudOpBusy, runCloudBackup]);

  const runCloudRestore = useCallback(async () => {
    if (cloudOpInFlightRef.current) return;
    cloudOpInFlightRef.current = true;

    const ac = startCloudOp();
    setCloudRestoreBusy(true);
    setCloudBackupProgress({ phase: 'preparing' });
    try {
      const r = await triggerCloudFullRestore({
        signal: ac.signal,
        onProgress: setCloudBackupProgress,
      });
      if (r.ok) {
        setLastFullCloudBackupAtIso(r.cloudLastUpdated);
        const warnBlock =
          r.warnings.length > 0 ? `\n\n注意：\n${r.warnings.map(w => `· ${w}`).join('\n')}` : '';
        Alert.alert(
          '从云同步完成',
          `已用云端数据覆盖本地。\nSQLite：${r.sqliteTables} 张表，共 ${r.sqliteRows} 行。\n\n同步时间：${formatZhFullBackupTime(r.cloudLastUpdated)}${warnBlock}`,
        );
      } else if (r.reason === 'aborted') {
        Alert.alert('从云同步已中止', r.message);
      } else {
        setCloudDiagModal({
          visible: true,
          title: '从云同步失败',
          subtitle: r.message,
          body: r.diagnosticText,
        });
      }
    } finally {
      endCloudOp(ac);
      setCloudRestoreBusy(false);
      setCloudBackupProgress(null);
      cloudOpInFlightRef.current = false;
    }
  }, [endCloudOp, startCloudOp]);

  const requestCloudRestore = useCallback(() => {
    if (cloudOpInFlightRef.current || cloudOpBusy) return;
    Alert.alert(
      '从云同步',
      '将用云端 D1 数据库中的全部表数据覆盖本机 SQLite。未备份的本地改动将丢失。确定继续？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确定覆盖并同步',
          style: 'destructive',
          onPress: () => {
            if (cloudOpInFlightRef.current || cloudOpBusy) return;
            void runCloudRestore();
          },
        },
      ],
    );
  }, [cloudOpBusy, runCloudRestore]);

  const runLocalDatabaseClear = useCallback(async () => {
    if (Platform.OS === 'web') {
      Alert.alert('不可用', 'Web 环境无本地 SQLite，请在手机或模拟器上使用。');
      return;
    }
    if (cloudOpInFlightRef.current || localDbClearBusy) return;
    cloudOpInFlightRef.current = true;
    setLocalDbClearBusy(true);
    try {
      await resetLocalDatabaseForDebug();
      Alert.alert(
        '本地数据库已清空',
        '全部业务数据已删除，表结构已重建。请完全退出应用后重新打开，各 Tab 将重新从后端拉取数据。',
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert('清空失败', msg);
    } finally {
      setLocalDbClearBusy(false);
      cloudOpInFlightRef.current = false;
    }
  }, [localDbClearBusy]);

  const requestLocalDatabaseClear = useCallback(() => {
    if (cloudOpInFlightRef.current || cloudOpBusy) return;
    Alert.alert(
      '清空本地数据库',
      '将删除本机全部 SQLite 业务数据（任务、项目、习惯、记账等），表结构会重建。此操作不可恢复，仅用于调试。\n\n完成后请完全退出并重新打开应用。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确认清空',
          style: 'destructive',
          onPress: () => void runLocalDatabaseClear(),
        },
      ],
    );
  }, [cloudOpBusy, runLocalDatabaseClear]);

  const runPendingResidualFlushRef = useRef<() => void>(() => {});

  const runPendingResidualFlush = useCallback(async () => {
    if (cloudOpInFlightRef.current || pendingResidualBusy) return;
    cloudOpInFlightRef.current = true;
    setPendingResidualBusy(true);
    try {
      const result = await runManualPendingFlush();
      setPendingResidual(result.inventoryAfter);
      if (result.inventoryAfter.total === 0) {
        toast.success(result.skipped ? '没有待上传的本地修改' : '残留已全部同步');
        return;
      }
      const leftover = formatPendingFlushInventoryLine(result.inventoryAfter);
      Alert.alert(
        result.ok ? '仍有残留未清零' : '同步残留未完成',
        `${result.error ? `${result.error}\n\n` : ''}仍待上传：${leftover}\n\n请保持网络后重试。成功归零前不要拆旧推送引擎。`,
        [
          { text: '稍后', style: 'cancel' },
          { text: '重试', onPress: () => runPendingResidualFlushRef.current() },
        ],
      );
    } catch (e) {
      Alert.alert('同步残留失败', toUserMessage(e, '请检查网络后重试'));
      void refreshPendingResidual();
    } finally {
      setPendingResidualBusy(false);
      cloudOpInFlightRef.current = false;
    }
  }, [pendingResidualBusy, refreshPendingResidual]);

  runPendingResidualFlushRef.current = () => {
    void runPendingResidualFlush();
  };

  const requestPendingResidualFlush = useCallback(() => {
    if (cloudOpInFlightRef.current || cloudOpBusy) return;
    if (pendingResidual.total <= 0) {
      void (async () => {
        await refreshPendingResidual();
        toast.success('没有待上传的本地修改');
      })();
      return;
    }
    Alert.alert(
      '同步残留',
      `将把本机尚未上传的修改推到服务器（${formatPendingFlushInventoryLine(pendingResidual)}）。\n日常新建/保存已走服务器优先；自动脏表推送已退役，此项为手动清历史债。`,
      [
        { text: '取消', style: 'cancel' },
        { text: '开始同步', onPress: () => void runPendingResidualFlush() },
      ],
    );
  }, [cloudOpBusy, pendingResidual, refreshPendingResidual, runPendingResidualFlush]);

  const saveDayBoundary = useCallback(async () => {
    try {
      await persistDayBoundary(draftBoundary);
      setDayBoundaryPickerVisible(false);
      toast.success('已保存');
    } catch (e) {
      toast.error(toUserMessage(e, '未能保存日界设置，请稍后重试。'));
    }
  }, [draftBoundary, persistDayBoundary]);

  const toggleDayBoundaryPage = useCallback(
    (page: DayBoundaryPageId, enabled: boolean) => {
      const next = enabled
        ? [...new Set([...dayBoundaryPages, page])]
        : dayBoundaryPages.filter(p => p !== page);
      void persistDayBoundaryPages(next).catch(e => {
        toast.error(toUserMessage(e, '未能更新日界作用页面，请稍后重试。'));
      });
    },
    [dayBoundaryPages, persistDayBoundaryPages],
  );

  const onNightModeSwitch = useCallback(
    (enabled: boolean) => {
      void setPreference(enabled ? 'dark' : 'light');
    },
    [setPreference],
  );

  const onWeatherWebpBgSwitch = useCallback(
    (enabled: boolean) => {
      void setWeatherWebpBgEnabled(enabled).catch(e => {
        toast.error(toUserMessage(e, '未能保存天气背景设置'));
      });
    },
    [setWeatherWebpBgEnabled],
  );

  const onWeatherWebpPick = useCallback(
    (pick: WeatherAtmosphereWebpPick) => {
      void setWeatherWebpPick(pick).catch(e => {
        toast.error(toUserMessage(e, '未能保存背景选图'));
      });
    },
    [setWeatherWebpPick],
  );

  const setThemeMode = useCallback(
    (pref: ThemePreference) => {
      void setPreference(pref);
    },
    [setPreference],
  );

  const go = useCallback(
    (href: string | { pathname: string; params?: Record<string, string> }) => {
      closeSettingsDrawer();
      router.push(href as never);
    },
    [closeSettingsDrawer, router],
  );

  const scrollGesture = panCloseGesture
    ? Gesture.Simultaneous(Gesture.Native(), panCloseGesture as never)
    : Gesture.Native();

  const backupProgress = cloudBackupBusy ? formatCloudBackupProgressLine(cloudBackupProgress) : null;
  const restoreProgress = cloudRestoreBusy ? formatCloudBackupProgressLine(cloudBackupProgress) : null;
  const pendingResidualStatus =
    pendingResidual.total > 0
      ? `待上传：${formatPendingFlushInventoryLine(pendingResidual)}`
      : '无待上传残留';

  return {
    scrollGesture,
    scrollRef,
    palette,
    fold,
    isDark,
    go,
    incentive,
    onSectionLayout,
    isNight,
    onNightModeSwitch,
    preference,
    setThemeMode,
    weatherWebpBgEnabled,
    onWeatherWebpBgSwitch,
    weatherWebpPick,
    onWeatherWebpPick,
    dayBoundary,
    draftBoundary,
    setDraftBoundary,
    dayBoundaryPages,
    toggleDayBoundaryPage,
    dayBoundaryPickerVisible,
    setDayBoundaryPickerVisible,
    saveDayBoundary,
    cloudTokenDraft,
    setCloudTokenDraft,
    cloudTokenConfigured,
    cloudTokenSaving,
    clearCloudToken,
    saveCloudToken,
    cloudBackupBusy,
    cloudRestoreBusy,
    localDbClearBusy,
    pendingResidualBusy,
    pendingResidualStatus,
    cloudOpBusy,
    backupProgress,
    restoreProgress,
    lastFullCloudBackupAtIso,
    requestCloudBackup,
    requestCloudRestore,
    requestLocalDatabaseClear,
    requestPendingResidualFlush,
    cloudDiagModal,
    setCloudDiagModal,
  };
}
