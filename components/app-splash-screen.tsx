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
import { hideNativeSplashWithRetry } from '@/lib/splash-hide';

/** 有本地库时只保留短品牌曝光；长等待留给真正未就绪的 exitReady */
const MIN_SPLASH_MS = 600;
const FADE_OUT_MS = 280;
/** 原生 Splash 兜底隐藏：避免 onLayout 未触发时一直盖住 JS 文案/重试 */
const NATIVE_SPLASH_FALLBACK_HIDE_MS = 800;
/** 淡出回调丢失时强制卸掉，避免半透明开屏图残在主界面上 */
const FINISH_FORCE_MS = FADE_OUT_MS + 120;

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
 * 注意：不要用 expo-image + 父级 opacity(native driver) 淡出——
 * 部分机型上图不跟透明，主界面会留下开屏图下半彩色残影。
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
  const mountTimeRef = useRef(Date.now());
  const hasFinishedRef = useRef(false);
  const completedRef = useRef(false);
  const fadeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const forceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const nativeHiddenRef = useRef(false);
  const shellOpacity = useRef(new Animated.Value(1)).current;
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const primaryActionLabel = actionLabel?.trim() || '重试';
  const busyActionLabel = primaryActionLabel === '进入应用' ? '正在进入…' : '正在重试…';

  const hideNativeSplash = useCallback(() => {
    // 允许多次触发：iPad 生产包上单次 hideAsync 常无效，需重试
    void hideNativeSplashWithRetry();
    nativeHiddenRef.current = true;
  }, []);

  const completeFinish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (forceTimerRef.current) {
      clearTimeout(forceTimerRef.current);
      forceTimerRef.current = null;
    }
    fadeAnimRef.current = null;
    hideNativeSplash();
    shellOpacity.setValue(0);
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
      hideNativeSplash();

      forceTimerRef.current = setTimeout(() => {
        completeFinish();
      }, FINISH_FORCE_MS);

      if (reduceMotion) {
        completeFinish();
        return;
      }

      const anim = Animated.timing(shellOpacity, {
        toValue: 0,
        duration: FADE_OUT_MS,
        easing: Easing.in(Easing.cubic),
        // JS driver：保证 RN Image 随父级透明度一起消失，避免 native 合成残影
        useNativeDriver: false,
      });
      fadeAnimRef.current = anim;
      anim.start(() => {
        fadeAnimRef.current = null;
        completeFinish();
      });
    };

    // 主树刚挂在开屏下方时，先等两帧让骨架/首屏 paint，再淡出，避免露黑/白底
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
      // 已开始淡出时不中断：由 completeFinish / 强制超时收尾，避免半透明残影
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

  return (
    <Animated.View
      style={[styles.root, { opacity: shellOpacity }]}
      onLayout={hideNativeSplash}
      pointerEvents={fading ? 'none' : 'auto'}
    >
      <View style={styles.imageWrap}>
        <Image
          source={require('../assets/images/start.png')}
          style={styles.image}
          resizeMode="cover"
        />
      </View>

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
  );
}

const styles = StyleSheet.create({
  root: {
    // flex:1 保证父级无绝对定位高度时仍撑满；absoluteFill 盖住下层主树
    flex: 1,
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#ffffff',
    zIndex: 9999,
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
