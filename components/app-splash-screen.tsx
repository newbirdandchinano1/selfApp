import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import type { InitialSyncProgress } from '@/lib/api-initial-sync';
import {
  hideNativeSplashWithRetry,
  isNativeSplashConfirmedHidden,
} from '@/lib/splash-hide';

/** 有本地库时只保留短品牌曝光；长等待留给真正未就绪的 exitReady */
const MIN_SPLASH_MS = 600;
/** 白底淡出（图已先卸掉，避免半透明彩图叠在首页下半） */
const WHITE_FADE_MS = 160;
/** 原生 Splash 兜底隐藏：避免 onLayout 未触发时一直盖住 JS 文案/重试 */
const NATIVE_SPLASH_FALLBACK_HIDE_MS = 800;
/** 等原生 hide 确认的最长等待，超时仍用白底盖住再卸 */
const NATIVE_HIDE_WAIT_MS = 900;
/** 收尾兜底，防止回调丢失 */
const FINISH_FORCE_MS = NATIVE_HIDE_WAIT_MS + WHITE_FADE_MS + 200;

void SplashScreen.preventAutoHideAsync().catch(() => {});

export type AppSplashScreenProps = {
  /** 数据库等业务初始化完成且无错误时可退出开屏 */
  exitReady: boolean;
  onFinish: () => void;
  dbError?: string | null;
  /** 首启全量同步进度（可选） */
  syncProgress?: InitialSyncProgress | null;
  /** 覆盖 syncProgress 的状态文案（如 pending 冲刷） */
  statusText?: string | null;
  /** 冲刷/初始化重试进行中 */
  retrying?: boolean;
  onRetry?: () => void;
  /** 错误态主按钮文案（冲刷失败用「进入应用」） */
  actionLabel?: string;
  /** 错误态补充说明 */
  actionHint?: string | null;
};

function formatSyncProgress(progress: InitialSyncProgress | null | undefined): string | null {
  if (!progress) return null;
  if (progress.phase === 'preparing') return '正在准备…';
  if (progress.phase === 'warming') return '正在加载数据…';
  if (progress.phase === 'clearing') return '正在初始化本地数据…';
  return null;
}

/**
 * 全屏开屏：原生 Splash 与 JS 层同一张图。
 * 打包后原生层会盖住 JS，必须尽快 hideAsync，
 * 否则标题、同步文案和重试按钮都看不见。
 *
 * 布局硬约束：根节点只能 absoluteFill，禁止 flex:1。
 * 主树预挂载后若开屏仍参与 flex，会与主树对半分屏（导航栏悬在屏幕中央）。
 *
 * 退出时序（修「下半彩图残影」）：
 * 1) 立刻卸掉 start.png（上白下彩，半透明时下半最显眼）
 * 2) 白底继续盖住主树，并等到原生 splash 确认 hide
 * 3) 再淡出/卸掉白底 —— 禁止带着彩图做整层 opacity 淡出
 */
export function AppSplashScreen({
  exitReady,
  onFinish,
  dbError,
  syncProgress,
  statusText,
  retrying,
  onRetry,
  actionLabel,
  actionHint,
}: AppSplashScreenProps) {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  /** 退出开始后立刻 false，避免彩图半透明叠在首页 */
  const [showBrandArt, setShowBrandArt] = useState(true);
  const mountTimeRef = useRef(Date.now());
  const hasFinishedRef = useRef(false);
  const completedRef = useRef(false);
  const fadeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const forceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const shellOpacity = useRef(new Animated.Value(1)).current;
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const primaryActionLabel = actionLabel?.trim() || '重试';
  const busyActionLabel = primaryActionLabel === '进入应用' ? '正在进入…' : '正在重试…';

  const hideNativeSplash = useCallback(() => {
    void hideNativeSplashWithRetry();
  }, []);

  const completeFinish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (forceTimerRef.current) {
      clearTimeout(forceTimerRef.current);
      forceTimerRef.current = null;
    }
    fadeAnimRef.current?.stop();
    fadeAnimRef.current = null;
    hideNativeSplash();
    shellOpacity.setValue(0);
    setShowBrandArt(false);
    setVisible(false);
    onFinishRef.current();
  }, [hideNativeSplash, shellOpacity]);

  useEffect(() => {
    hideNativeSplash();
    const fallback = setTimeout(hideNativeSplash, NATIVE_SPLASH_FALLBACK_HIDE_MS);
    return () => clearTimeout(fallback);
  }, [hideNativeSplash]);

  useEffect(() => {
    if (!exitReady || hasFinishedRef.current) return;

    const elapsed = Date.now() - mountTimeRef.current;
    const wait = Math.max(0, MIN_SPLASH_MS - elapsed);
    let cancelled = false;
    let settleRaf1 = 0;
    let settleRaf2 = 0;

    const finishSplash = () => {
      if (cancelled || hasFinishedRef.current) return;
      hasFinishedRef.current = true;
      setFading(true);
      // 关键：先卸彩图+文案，只留白底盖住主树（上白下彩图半透明时下半最明显）
      setShowBrandArt(false);
      hideNativeSplash();

      forceTimerRef.current = setTimeout(() => {
        completeFinish();
      }, FINISH_FORCE_MS);

      void (async () => {
        const nativeAlreadyGone = isNativeSplashConfirmedHidden();
        if (!nativeAlreadyGone) {
          // 白底必须不透明盖住，直到原生层确认消失；否则白底一淡，底下彩图又露下半
          await Promise.race([
            hideNativeSplashWithRetry({ attempts: 18, intervalMs: 50 }),
            new Promise<boolean>((resolve) =>
              setTimeout(() => resolve(isNativeSplashConfirmedHidden()), NATIVE_HIDE_WAIT_MS),
            ),
          ]);
        }
        if (cancelled || completedRef.current) return;

        // 原生曾未确认：直接卸白底，避免再淡出透出残留
        if (reduceMotion || !nativeAlreadyGone) {
          completeFinish();
          return;
        }

        const anim = Animated.timing(shellOpacity, {
          toValue: 0,
          duration: WHITE_FADE_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        });
        fadeAnimRef.current = anim;
        anim.start(() => {
          fadeAnimRef.current = null;
          completeFinish();
        });
      })();
    };

    // 主树刚挂在开屏下方时，先等两帧让骨架/首屏 paint，再退出
    const timer = setTimeout(() => {
      if (cancelled || !motionReady || hasFinishedRef.current) return;
      settleRaf1 = requestAnimationFrame(() => {
        settleRaf2 = requestAnimationFrame(() => {
          finishSplash();
        });
      });
    }, wait);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (settleRaf1) cancelAnimationFrame(settleRaf1);
      if (settleRaf2) cancelAnimationFrame(settleRaf2);
    };
  }, [completeFinish, exitReady, hideNativeSplash, motionReady, reduceMotion, shellOpacity]);

  useEffect(() => {
    return () => {
      fadeAnimRef.current?.stop();
      fadeAnimRef.current = null;
      if (forceTimerRef.current) {
        clearTimeout(forceTimerRef.current);
        forceTimerRef.current = null;
      }
    };
  }, []);

  if (!visible) return null;

  const syncStatusText =
    statusText?.trim() || formatSyncProgress(syncProgress) || (dbError ? null : '正在启动…');

  /**
   * 布局与透明度分层：
   * - 外层普通 View 只做 absoluteFill（不参与父级 flex，避免与主树对半分屏）
   * - 内层 Animated.View 只负责 opacity（native driver 不碰布局）
   */
  return (
    <View
      style={styles.root}
      onLayout={hideNativeSplash}
      pointerEvents={fading ? 'none' : 'auto'}
    >
      <Animated.View style={[styles.shell, { opacity: shellOpacity }]}>
        {showBrandArt ? (
          <View style={styles.imageWrap}>
            <Image
              source={require('../assets/images/start.png')}
              style={styles.image}
              resizeMode="cover"
            />
          </View>
        ) : (
          <View style={styles.imageWrap} />
        )}

        {showBrandArt ? (
          <View
            style={[
              styles.footer,
              {
                paddingBottom: Math.max(insets.bottom, 28),
              },
            ]}
          >
            <Text style={styles.appName}>小郑的自我修养</Text>
            {syncStatusText ? <Text style={styles.syncStatus}>{syncStatusText}</Text> : null}
          </View>
        ) : null}

        {dbError ? (
          <View
            style={[
              styles.errorOverlay,
              {
                paddingTop: Math.max(insets.top, 24),
                paddingBottom: Math.max(insets.bottom, 24),
              },
            ]}
            pointerEvents="box-none"
          >
            <View style={styles.errorContent}>
              <Text style={styles.errorText}>{dbError}</Text>
              {actionHint ? <Text style={styles.retryHint}>{actionHint}</Text> : null}
              {statusText ? <Text style={styles.retryHint}>{statusText}</Text> : null}
              <View style={styles.errorActions}>
                <Pressable
                  disabled={retrying}
                  onPress={onRetry}
                  style={({ pressed }) => [
                    styles.errorButton,
                    { opacity: retrying ? 0.5 : pressed ? 0.82 : 1 },
                  ]}
                >
                  <Text style={styles.errorButtonText}>
                    {retrying ? busyActionLabel : primaryActionLabel}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  /** 禁止 flex:1：与主树同为父级子节点时会抢走一半高度（导航栏悬在屏幕中央） */
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
  },
  shell: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#ffffff',
  },
  imageWrap: {
    flex: 1,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  appName: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
    color: '#131b2e',
  },
  syncStatus: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#131b2e',
    opacity: 0.55,
    textAlign: 'center',
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  errorContent: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    width: '100%',
    fontSize: 14,
    fontWeight: '700',
    color: '#131b2e',
    textAlign: 'center',
    lineHeight: 22,
    opacity: 0.85,
  },
  retryHint: {
    width: '100%',
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#131b2e',
    textAlign: 'center',
    lineHeight: 20,
    opacity: 0.55,
  },
  errorActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 14,
  },
  errorButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(19,27,46,0.18)',
    backgroundColor: '#ffffff',
  },
  errorButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#131b2e',
  },
});
