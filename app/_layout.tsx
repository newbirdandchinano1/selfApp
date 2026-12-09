import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, AppState, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { AppSplashScreen } from '@/components/app-splash-screen';
import { useAppFonts } from '@/hooks/use-app-fonts';
import { ApiLoadingShell } from '@/components/ui/api-loading-shell';
import { AppErrorBoundary } from '@/components/app-error-boundary';
import { AutoLedgerCoordinator } from '@/components/finance/auto-ledger-coordinator';
import { ScheduledExpenseCoordinator } from '@/components/finance/scheduled-expense-coordinator';
import { CompletionCelebrationHost } from '@/components/completion-celebration-host';
import { AppDialogHost } from '@/components/app-dialog-host';
import { AppToastHost } from '@/components/app-toast-host';
import { PointsEarnedToastHost } from '@/components/points-earned-toast-host';
import { FinanceTransactionSheet } from '@/components/finance/finance-transaction-sheet';
import { AssistantDeepLinkListener } from '@/components/assistant/assistant-deeplink-listener';
import { GlobalAssistantHost } from '@/components/assistant/global-assistant-host';
import { GlobalFoodIntakeSheet } from '@/components/assistant/global-food-intake-sheet';
import { ScreenshotDeepLinkListener } from '@/components/screenshot-deeplink-listener';
import { NotificationRouter } from '@/components/notifications/notification-router';
import {
  shouldSuppressDailyReviewReminderNotification,
} from '@/hooks/bridges/daily-review-reminder-notifications';
import {
  shouldSuppressWeeklyReviewReminderNotification,
} from '@/hooks/bridges/weekly-review-reminder-notifications';
import {
  shouldSuppressHabitReminderNotification,
} from '@/hooks/bridges/habit-reminder-notifications';
import { shouldSuppressHealthIntakeReminderNotification } from '@/hooks/bridges/health-intake-reminder-notifications';
import { shouldSuppressTaskDeadlineReminderNotification } from '@/hooks/bridges/task-deadline-reminder-notifications';
import { shouldSuppressProjectProgressReminderNotification } from '@/hooks/bridges/project-progress-reminder-notifications';
import { resyncAppNotificationsAfterPreferenceChange } from '@/hooks/bridges/notification-center';
import { DayBoundaryProvider } from '@/contexts/day-boundary-context';
import { ThemePreferenceProvider } from '@/contexts/theme-preference-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useDayBoundarySessionRefresh } from '@/hooks/use-day-boundary-session-refresh';
import { initDatabase } from '@/hooks/bridges/database';
import { loadCloudBackupTokenCache } from '@/hooks/bridges/cloud-backup-config';
import { hydrateCloudDirtyFromStorage } from '@/hooks/bridges/cloud-sql-dirty-track';
import { hydrateApiDirtyFromStorage } from '@/hooks/bridges/api-incremental-sync';
import { startCloudPeriodicAlignScheduler } from '@/hooks/bridges/cloud-sync-scheduler';
import { loadPersistedIntakeTargets } from '@/hooks/bridges/global-intake-targets';
import { loadPersistedIntakeAssistantSelections } from '@/hooks/bridges/intake-assistant-selection';
import { loadThemePreference } from '@/hooks/bridges/theme-preference';
import { runInitialRestSyncIfNeeded, type InitialSyncProgress } from '@/hooks/bridges/api-initial-sync';
import { hydratePageApiSession } from '@/hooks/bridges/page-api-session';
import {
  clearExpoSandboxNotifications,
  isExpoSandboxNotificationDisabled,
} from '@/hooks/bridges/notification-policy';
import {
  getNotificationCenterSettings,
  isNotificationCategoryAllowed,
} from '@/hooks/bridges/notification-center-settings';
import { recordNotificationSystemDelivered } from '@/hooks/bridges/notification-daily-budget';
import {
  resolveNotificationCategoryFromData,
} from '@/hooks/bridges/notification-catalog';
import { resyncReminderAfterAcknowledge } from '@/hooks/bridges/notification-navigate';
import {
  acknowledgeStrongReminder,
  stripReminderAccessorySuffix,
} from '@/hooks/bridges/notification-strong-reminder';
import { isSoftForegroundDeliveryPreferred } from '@/hooks/bridges/notification-foreground-delivery';
import {
  clearLocalAndMarkForServerResync,
  isStaleLocalBootstrapError,
} from '@/lib/bootstrap-stale-local-recover';
import { hideNativeSplashWithRetry } from '@/lib/splash-hide';

/** 本地初始化超过此时长则强制进入主界面，避免启动页无限等待 */
const BOOTSTRAP_MAX_MS = 15_000;
/** 整段启动兜底：仍无结果则展示可重试错误，避免哑卡开屏 */
const STARTUP_WATCHDOG_MS = 45_000;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      if (isExpoSandboxNotificationDisabled()) {
        return {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }

      const data = notification.request.content.data;
      const category = resolveNotificationCategoryFromData(data);
      if (category && !(await isNotificationCategoryAllowed(category))) {
        return {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }

      let suppress = false;
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const record = data as Record<string, unknown>;
        if (record.type === 'habit-reminder' && typeof record.habitId === 'string') {
          suppress = await shouldSuppressHabitReminderNotification(record.habitId);
        } else if (record.type === 'task-deadline-reminder' && typeof record.taskId === 'string') {
          suppress = await shouldSuppressTaskDeadlineReminderNotification(record.taskId);
        } else if (
          record.type === 'project-progress-reminder' &&
          typeof record.projectId === 'string'
        ) {
          suppress = await shouldSuppressProjectProgressReminderNotification(record.projectId);
        } else if (record.type === 'daily-review-reminder') {
          suppress = await shouldSuppressDailyReviewReminderNotification();
        } else if (record.type === 'weekly-review-reminder') {
          suppress = await shouldSuppressWeeklyReviewReminderNotification();
        } else if (record.type === 'health-intake-reminder') {
          suppress = await shouldSuppressHealthIntakeReminderNotification();
        }
      }
      if (suppress) {
        // 已完成/无需提醒时清掉主提醒与升级链，并重排下一次
        const record =
          data && typeof data === 'object' && !Array.isArray(data)
            ? (data as Record<string, unknown>)
            : null;
        const base =
          typeof record?.baseIdentifier === 'string' && record.baseIdentifier
            ? record.baseIdentifier
            : notification.request.identifier;
        void acknowledgeStrongReminder(stripReminderAccessorySuffix(base)).then(() => {
          resyncReminderAfterAcknowledge(record);
        });
        return {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }
      const record =
        data && typeof data === 'object' && !Array.isArray(data)
          ? (data as Record<string, unknown>)
          : null;
      const strong =
        record?.strong === true || record?.strong === 1 || record?.strong === 'true';

      // 安静模式：仍触发 received → Inbox，但不弹系统 UI
      let inboxOnly = false;
      try {
        const settings = await getNotificationCenterSettings();
        inboxOnly = settings.delivery.inboxOnly === true;
      } catch {
        inboxOnly = false;
      }
      if (inboxOnly) {
        return {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }

      // 前台非强提醒：不弹系统横幅/声音，改由 NotificationRouter 软送达 Toast + Inbox
      if (isSoftForegroundDeliveryPreferred({ strong: Boolean(strong) })) {
        return {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }
      void recordNotificationSystemDelivered();
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      };
    },
  });
}

export const unstable_settings = {
  anchor: '(tabs)',
};

function RootLayoutInner() {
  useDayBoundarySessionRefresh();
  const colorScheme = useColorScheme();
  const { ready: fontsReady } = useAppFonts();
  const [isDbReady, setIsDbReady] = useState(false);
  /** 主界面已挂载（可在开屏之下预挂载，避免淡出后空窗） */
  const [showMainApp, setShowMainApp] = useState(false);
  /** 开屏淡出结束；与 showMainApp 分离，避免互斥导致黑/白屏 */
  const [splashDone, setSplashDone] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [syncProgress, setSyncProgress] = useState<InitialSyncProgress | null>(null);
  /** P4.1：本地就绪即可放行（不再等 pending 冲刷） */
  const [bootReady, setBootReady] = useState(false);
  const deferredStartedRef = useRef(false);
  const bootReadyRef = useRef(false);
  const blockingErrorRef = useRef(false);

  /** 本地就绪后启动 SyncManager（pull/SSE）与其它后台初始化。 */
  const runDeferredBootstrapOnce = () => {
    if (deferredStartedRef.current) return;
    deferredStartedRef.current = true;
    requestIdleCallback(() => {
      void (async () => {
        try {
          await loadPersistedIntakeTargets();
          await loadPersistedIntakeAssistantSelections();
          await loadThemePreference();
          await loadCloudBackupTokenCache();
          if (Platform.OS !== 'web') {
            startCloudPeriodicAlignScheduler();
            void import('@/hooks/bridges/sync-manager').then((m) => m.SyncManager.start());
            if (isExpoSandboxNotificationDisabled()) {
              await clearExpoSandboxNotifications();
            } else {
              // 先清旧版本地 DATE 预约，再重登记到服务端（避免本地+推送双弹）
              await import('@/hooks/bridges/notification-scheduler')
                .then(m => m.clearAllLegacyLocalScheduledNotifications())
                .catch(() => undefined);
              void resyncAppNotificationsAfterPreferenceChange();
              void import('@/hooks/bridges/reminder-push-token').then(m =>
                m.registerReminderPushToken(),
              );
              void import('@/hooks/bridges/api/reminder-inbox-sync').then(m =>
                m.syncReminderInboxFromServer(),
              );
            }
          } else {
            void import('@/hooks/bridges/sync-manager').then((m) => m.SyncManager.start());
          }
        } catch (e) {
          console.warn('后台初始化失败', e);
        }
      })();
    });
  };

  /** P4.1：立刻放行主界面（不再后台冲刷 pending）。 */
  const admitApp = () => {
    blockingErrorRef.current = false;
    bootReadyRef.current = true;
    setBootReady(true);
    runDeferredBootstrapOnce();
  };

  const finishBootstrapOk = () => {
    setSyncProgress(null);
    setDbError(null);
    setIsDbReady(true);
    admitApp();
  };

  /**
   * OCC / expected_rev / 未确认落库等：清空本地后重跑一次，仍失败也放行（禁止拦死进应用）。
   * 返回 true 表示已按冲突策略处理完毕。
   */
  const recoverStaleLocalOrAdmit = async (e: unknown, mounted = true): Promise<boolean> => {
    if (!isStaleLocalBootstrapError(e)) return false;
    console.warn('[bootstrap] 本地版本冲突，清空本地并重拉服务器数据', e);
    try {
      await clearLocalAndMarkForServerResync();
      await initDatabase();
      if (Platform.OS !== 'web') {
        await runInitialRestSyncIfNeeded({
          onProgress: progress => {
            if (mounted) setSyncProgress(progress);
          },
        });
      }
      await hydratePageApiSession();
      await hydrateCloudDirtyFromStorage();
      await hydrateApiDirtyFromStorage();
    } catch (e2) {
      console.warn('[bootstrap] 清库重拉后仍失败，仍放行主界面', e2);
    }
    if (mounted) finishBootstrapOk();
    else admitApp();
    return true;
  };

  const handleDbRetry = async () => {
    setDbError(null);
    blockingErrorRef.current = false;
    try {
      await initDatabase();
      await hydratePageApiSession();
      await hydrateCloudDirtyFromStorage();
      await hydrateApiDirtyFromStorage();
      setIsDbReady(true);
      admitApp();
    } catch (e) {
      if (await recoverStaleLocalOrAdmit(e, true)) return;
      const detail = e instanceof Error ? e.message : String(e);
      console.warn('数据库初始化失败', detail, e);
      blockingErrorRef.current = true;
      const short = detail.trim().slice(0, 320);
      setDbError(
        short
          ? `数据库初始化失败，请重试。\n${short}`
          : '数据库初始化失败，请重试。',
      );
    }
  };

  useEffect(() => {
    let mounted = true;

    const bootstrapWork = async () => {
      await initDatabase();

      if (Platform.OS !== 'web') {
        const syncResult = await runInitialRestSyncIfNeeded({
          onProgress: (progress) => {
            if (mounted) setSyncProgress(progress);
          },
        });
        if (!syncResult.ok && syncResult.error) {
          console.warn('[bootstrap] 首启准备未完成', syncResult.error);
        }
      }

      await hydratePageApiSession();
      // P3.3/P3.4：历史 Worker 脏键一次性迁入 API Outbox；日常 SQL 旁路不再自动 markApiTableDirty
      await hydrateCloudDirtyFromStorage();
      await hydrateApiDirtyFromStorage();
    };

    const run = async () => {
      try {
        await Promise.race([
          bootstrapWork(),
          new Promise<never>((_, reject) => {
            setTimeout(() => reject(new Error('BOOTSTRAP_TIMEOUT')), BOOTSTRAP_MAX_MS);
          }),
        ]);

        if (mounted) finishBootstrapOk();
        else admitApp();
      } catch (e) {
        if (e instanceof Error && e.message === 'BOOTSTRAP_TIMEOUT') {
          console.warn('启动初始化超时，仍放行主界面');
          if (mounted) {
            setSyncProgress(null);
            setIsDbReady(true);
          }
          admitApp();
          return;
        }

        if (await recoverStaleLocalOrAdmit(e, mounted)) return;

        const detail = e instanceof Error ? e.message : String(e);
        console.warn('数据库初始化失败', detail, e);
        if (mounted) {
          blockingErrorRef.current = true;
          const short = detail.trim().slice(0, 320);
          setDbError(
            short
              ? `数据库初始化失败，请重试。\n${short}`
              : '数据库初始化失败，请重试。',
          );
          setIsDbReady(false);
        }
      }
    };
    void run();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', next => {
      if (next !== 'active') return;
      // 通知与桌面组件解耦：Expo Go 沙盒可跳过通知，但仍应刷新小组件（真机 development 包）
      if (!isExpoSandboxNotificationDisabled()) {
        void resyncAppNotificationsAfterPreferenceChange();
        void import('@/hooks/bridges/reminder-push-token').then(m => m.registerReminderPushToken());
        void import('@/hooks/bridges/api/reminder-inbox-sync').then(m =>
          m.syncReminderInboxFromServer(),
        );
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (bootReadyRef.current || blockingErrorRef.current) return;
      setIsDbReady(true);
      blockingErrorRef.current = true;
      setDbError('启动超时，请检查网络后重试');
    }, STARTUP_WATCHDOG_MS);
    return () => clearTimeout(timer);
  }, []);

  const splashExitReady = fontsReady && isDbReady && bootReady && !dbError;
  const handleSplashFinish = useCallback(() => setSplashDone(true), []);

  // 开屏仍可退出前先挂主界面，让首页骨架/首屏请求在遮罩下跑完，淡出时不再露空底
  useEffect(() => {
    if (splashExitReady) setShowMainApp(true);
  }, [splashExitReady]);

  return (
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        {/* flex:1 容器：开屏 absoluteFill 需要有界父高，否则错误文案会顶在上边 */}
        <View style={{ flex: 1, backgroundColor: colorScheme === 'dark' ? '#0b1220' : '#ffffff' }}>
        {showMainApp && isDbReady ? (
          <View style={{ flex: 1, backgroundColor: colorScheme === 'dark' ? '#0b1220' : '#ffffff' }}>
            <ScreenshotDeepLinkListener />
            <AssistantDeepLinkListener />
            <AutoLedgerCoordinator dbReady={isDbReady} />
            <ScheduledExpenseCoordinator dbReady={isDbReady} />
            <NotificationRouter />
            <FinanceTransactionSheet />
            <GlobalFoodIntakeSheet />
            <GlobalAssistantHost />
            <AppErrorBoundary>
            <ApiLoadingShell>
            <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen
              name="(tabs)"
              options={{ contentStyle: { backgroundColor: 'transparent' } }}
            />
            <Stack.Screen name="(tasks)/add-task" />
            <Stack.Screen name="(tasks)/add-standalone-todo" />
            <Stack.Screen
              name="(tasks)/edit-task"
              options={{ gestureEnabled: false, headerBackButtonMenuEnabled: false }}
            />
            <Stack.Screen name="(tasks)/add-project" />
            <Stack.Screen name="(tasks)/pick-parent-task" />
            <Stack.Screen name="(finance)/add-account" />
            <Stack.Screen name="(finance)/account-detail" />
            <Stack.Screen name="(finance)/assets" />
            <Stack.Screen
              name="(tasks)/task/[id]"
              options={{ gestureEnabled: false, headerBackButtonMenuEnabled: false }}
            />
            <Stack.Screen name="(health)/intake-history" />
            <Stack.Screen name="(health)/health-analysis" />
            <Stack.Screen name="(finance)/finance-calendar" />
            <Stack.Screen name="(finance)/finance-stats" />
            <Stack.Screen name="(finance)/finance-stats-detail" />
            <Stack.Screen name="(finance)/scheduled-expenses" />
            <Stack.Screen name="(finance)/add-scheduled-expense" />
            <Stack.Screen name="(tasks)/tasks-calendar" />
            <Stack.Screen name="(tasks)/completion-heatmap" />
            <Stack.Screen name="(tasks)/tasks-overview" />
            <Stack.Screen name="(finance)/edit-finance-transaction/[id]" />
            <Stack.Screen name="(finance)/cash-flow" />
            <Stack.Screen name="(tasks)/schedule-picker" />
            <Stack.Screen name="(profile)/edit-profile" />
            <Stack.Screen name="(tasks)/quick-add-edit" />
            <Stack.Screen name="(tasks)/task-settings" />
            <Stack.Screen name="(tasks)/habit-detail" />
            <Stack.Screen name="(tasks)/habit-manage" />
            <Stack.Screen name="(tasks)/habit-context" />
            <Stack.Screen name="(tasks)/add-habit" />
            <Stack.Screen name="(health)/add-item" />
            <Stack.Screen name="(profile)/points-ledger" />
            <Stack.Screen name="(profile)/project-completion-logs" />
            <Stack.Screen name="(profile)/project-completion-log/[id]" />
            <Stack.Screen name="(profile)/wish-board" />
            <Stack.Screen name="(profile)/wish-board/[id]" />
            <Stack.Screen name="(profile)/wish-board-footprints" />
            <Stack.Screen name="(profile)/wish-board-redeemed" />
            <Stack.Screen name="(profile)/add-wish-board-item" />
            <Stack.Screen name="(profile)/edit-wish-board-item/[id]" />
            <Stack.Screen name="(profile)/life-road" />
            <Stack.Screen name="(profile)/edit-life-direction" />
            <Stack.Screen name="(profile)/edit-life-road-node/[id]" />
            <Stack.Screen name="(profile)/edit-life-road-acceptance" />
            <Stack.Screen name="(profile)/add-life-bet" />
            <Stack.Screen name="(profile)/edit-life-bet/[id]" />
            <Stack.Screen name="(profile)/memo-list" />
            <Stack.Screen name="(profile)/memo-view/[id]" />
            <Stack.Screen name="(profile)/memo-edit/[id]" />
            <Stack.Screen name="(profile)/messages" />
            <Stack.Screen name="(profile)/notification-center" />
            <Stack.Screen name="(profile)/notification-center-scheduled" />
            <Stack.Screen name="(profile)/notification-channel/[id]" />
            <Stack.Screen
              name="reminder-dispose"
              options={{
                presentation: 'fullScreenModal',
                animation: 'fade',
                gestureEnabled: true,
              }}
            />
            <Stack.Screen name="(review)/weekly-review" />
            <Stack.Screen name="(review)/weekly-review-form" />
            <Stack.Screen name="(review)/weekly-review/[weekStartYmd]/[dimensionId]" />
            <Stack.Screen name="(review)/monthly-review/[monthStartYmd]/[dimensionId]" />
            <Stack.Screen name="(review)/daily-review" />
            <Stack.Screen name="(review)/daily-review/[ymd]" />
            <Stack.Screen name="(review)/daily-review/[ymd]/[dimensionId]" />
            <Stack.Screen name="(review)/review-settings" />
            <Stack.Screen name="(review)/review-calendar" />
            <Stack.Screen name="(review)/review-template-settings" />
            <Stack.Screen name="(health)/my-recipes" />
            <Stack.Screen name="(profile)/my-wardrobe" />
            <Stack.Screen name="(profile)/blog" />
            <Stack.Screen name="(health)/recipe-view/[id]" />
            <Stack.Screen name="(health)/recipe-edit/[id]" />
            <Stack.Screen name="(health)/recipe-categories" />
            <Stack.Screen name="(health)/recipe-basket" />
            <Stack.Screen name="(profile)/weather-location" options={{ headerShown: false }} />
            <Stack.Screen name="(profile)/horoscope-detail" options={{ headerShown: false }} />
            <Stack.Screen name="(tasks)/category-sort" />
            <Stack.Screen name="(tasks)/project-tags" />
            <Stack.Screen name="(finance)/screenshot" />
            <Stack.Screen name="(finance)/auto-ledger" />
            <Stack.Screen name="assistant" options={{ headerShown: false, animation: 'slide_from_right' }} />
          </Stack>
            </ApiLoadingShell>
            </AppErrorBoundary>
            <AppToastHost />
            <AppDialogHost />
            <PointsEarnedToastHost />
            <CompletionCelebrationHost />
          </View>
        ) : null}
        {!splashDone ? (
          // 独立 absolute 层挂开屏，避免与主树 flex:1 对半分屏
          <View style={styles.splashHost} pointerEvents="box-none">
            <AppSplashScreen
              // 等主界面已挂上再开始淡出，避免「开屏卸掉 ↔ 主树首帧」之间的空窗
              exitReady={splashExitReady && showMainApp}
              onFinish={handleSplashFinish}
              dbError={dbError}
              syncProgress={syncProgress}
              statusText={null}
              retrying={false}
              actionLabel="重试"
              actionHint={null}
              onRetry={() => {
                void handleDbRetry();
              }}
            />
          </View>
        ) : null}
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        </View>
      </ThemeProvider>
  );
}

export default function RootLayout() {
  useEffect(() => {
    // 尽早揭开原生 Splash；iPad 生产包常需多次 hideAsync 才真正消失
    void hideNativeSplashWithRetry();
    const t = setTimeout(() => {
      void hideNativeSplashWithRetry();
    }, 600);
    return () => clearTimeout(t);
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <AppErrorBoundary>
        <ThemePreferenceProvider>
          <DayBoundaryProvider>
            <RootLayoutInner />
          </DayBoundaryProvider>
        </ThemePreferenceProvider>
      </AppErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splashHost: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
  },
});
