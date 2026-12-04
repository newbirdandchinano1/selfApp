import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { useApiLoadingOverlay } from '@/hooks/use-api-loading-overlay';
import { useActivePageApiKey } from '@/hooks/use-active-page-api-key';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { isSkeletonLoadingTabPageKey } from '@/hooks/bridges/page-api-health-ui';
import { TabHomeUiLoadTimingOverlay } from '@/components/ui/tab-home-ui-load-timing-overlay';
import { isTabHomeUiLoadTimingEnabled } from '@/hooks/bridges/page-api-ui-load-timing';
import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SCREEN_WIDTH = Dimensions.get('window').width;
const BAR_SEGMENT_WIDTH = Math.round(SCREEN_WIDTH * 0.42);
const LOADING_TIMEOUT_MS = 10000;
/** 减少动态时进度条停在轨道中段，不再来回滑动。 */
const STATIC_BAR_PROGRESS =
  ((SCREEN_WIDTH - BAR_SEGMENT_WIDTH) / 2 + BAR_SEGMENT_WIDTH) / (SCREEN_WIDTH + BAR_SEGMENT_WIDTH);

type ApiLoadingShellProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * 统一全局 API 加载壳：同步中仅顶部进度条 + 非阻塞提示，不遮罩、不拦截操作；
 * 超时 / 失败仍弹可操作卡片。骨架屏 Tab 仅顶部进度条。
 */
export function ApiLoadingShell({ children, style }: ApiLoadingShellProps) {
  return (
    <View style={styles.root}>
      <View style={[styles.content, style]}>{children}</View>
      <ApiLoadingOverlay />
      {isTabHomeUiLoadTimingEnabled() ? <TabHomeUiLoadTimingOverlay /> : null}
    </View>
  );
}

/** @deprecated 使用 ApiLoadingShell；保留别名兼容旧 import */
export function ApiContentTransition({ children, style }: ApiLoadingShellProps) {
  return <ApiLoadingShell style={style}>{children}</ApiLoadingShell>;
}

/** @deprecated 已并入 ApiLoadingShell；单独挂载时仅渲染蒙层 */
export function ApiLoadingIndicator() {
  return <ApiLoadingOverlay />;
}

function ApiLoadingOverlay() {
  const { visible, timedOut, error, blocking, retry, dismiss } = useApiLoadingOverlay(480, LOADING_TIMEOUT_MS);
  const activePageKey = useActivePageApiKey();
  const suppressForSkeletonTab = isSkeletonLoadingTabPageKey(activePageKey);
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const isDark = colorScheme === 'dark';
  const primary = isDark ? '#A9C7B9' : '#1E3932';
  const textColor = isDark ? '#F2EEE4' : '#1E2A24';

  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const slide = useRef(new Animated.Value(0)).current;
  const pillOpacity = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  const barTranslateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [-BAR_SEGMENT_WIDTH, SCREEN_WIDTH],
  });

  useEffect(() => {
    const stopLoop = () => {
      loopRef.current?.stop();
      loopRef.current = null;
      slide.stopAnimation();
    };

    if (!visible) {
      stopLoop();
      if (!motionReady || reduceMotion) {
        pillOpacity.setValue(0);
        return;
      }
      const hide = Animated.timing(pillOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      });
      hide.start();
      return () => hide.stop();
    }

    if (!motionReady || reduceMotion) {
      stopLoop();
      slide.setValue(STATIC_BAR_PROGRESS);
      pillOpacity.setValue(1);
      return;
    }

    pillOpacity.setValue(0);
    const show = Animated.timing(pillOpacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    });
    show.start();

    slide.setValue(0);
    const loop = Animated.loop(
      Animated.timing(slide, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loopRef.current = loop;
    loop.start();

    return () => {
      show.stop();
      stopLoop();
    };
  }, [motionReady, pillOpacity, reduceMotion, slide, visible]);

  if (!blocking) return null;

  const progressBar = (
    <View
      style={[styles.topBar, { top: suppressForSkeletonTab ? 0 : insets.top }]}
      pointerEvents="none"
      accessibilityRole="progressbar"
      accessibilityLabel="加载中"
    >
      <View style={[styles.track, { backgroundColor: isDark ? 'rgba(169,199,185,0.22)' : 'rgba(30,57,50,0.14)' }]}>
        <Animated.View
          style={[
            styles.bar,
            {
              width: BAR_SEGMENT_WIDTH,
              backgroundColor: primary,
              transform: [{ translateX: barTranslateX }],
            },
          ]}
        />
      </View>
    </View>
  );

  // 同步进行中：仅后台提示，不遮罩、不拦截触摸
  if (!error && !timedOut) {
    if (!visible) return null;
    return (
      <View style={styles.hintRoot} pointerEvents="none">
        {progressBar}
        {!suppressForSkeletonTab ? (
          <Animated.View
            style={[
              styles.pill,
              {
                opacity: pillOpacity,
                top: insets.top + 15,
                backgroundColor: isDark ? 'rgba(31,41,55,0.96)' : 'rgba(255,255,255,0.98)',
                borderColor: isDark ? 'rgba(169,199,185,0.45)' : 'rgba(30,57,50,0.28)',
              },
            ]}
          >
            <ActivityIndicator size="small" color={primary} />
            <Text style={[styles.pillText, { color: primary }]}>正在同步数据…</Text>
          </Animated.View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.blocker} pointerEvents="auto" accessibilityViewIsModal>
      <View
        style={[
          styles.scrim,
          { backgroundColor: isDark ? 'rgba(0,0,0,0.42)' : 'rgba(15,23,42,0.28)' },
        ]}
      />

      {error ? (
        <View
          style={[
            styles.timeoutCard,
            {
              backgroundColor: isDark ? 'rgba(31,41,55,0.98)' : 'rgba(255,255,255,0.98)',
              borderColor: isDark ? 'rgba(169,199,185,0.45)' : 'rgba(30,57,50,0.28)',
            },
          ]}
        >
          <Text style={[styles.timeoutTitle, { color: textColor }]}>加载失败</Text>
          <Text style={[styles.timeoutHint, { color: isDark ? '#94a3b8' : '#64748b' }]}>
            {error.message || '请求失败，请稍后重试'}
          </Text>
          {error.retryable ? (
            <Pressable
              onPress={() => void retry()}
              style={({ pressed }) => [
                styles.retryBtn,
                { backgroundColor: primary, opacity: pressed ? 0.85 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="重试加载"
            >
              <Text style={styles.retryBtnText}>重试</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={dismiss}
              style={({ pressed }) => [
                styles.retryBtn,
                { backgroundColor: primary, opacity: pressed ? 0.85 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="知道了"
            >
              <Text style={styles.retryBtnText}>知道了</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View
          style={[
            styles.timeoutCard,
            {
              backgroundColor: isDark ? 'rgba(31,41,55,0.98)' : 'rgba(255,255,255,0.98)',
              borderColor: isDark ? 'rgba(169,199,185,0.45)' : 'rgba(30,57,50,0.28)',
            },
          ]}
        >
          <Text style={[styles.timeoutTitle, { color: textColor }]}>加载超时</Text>
          <Text style={[styles.timeoutHint, { color: isDark ? '#94a3b8' : '#64748b' }]}>
            数据加载超过 10 秒，请检查网络后重试
          </Text>
          <Pressable
            onPress={() => void retry()}
            style={({ pressed }) => [
              styles.retryBtn,
              { backgroundColor: primary, opacity: pressed ? 0.85 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="重试加载"
          >
            <Text style={styles.retryBtnText}>重试</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  hintRoot: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    elevation: 9999,
  },
  blocker: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    elevation: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  track: {
    width: '100%',
    height: 5,
    overflow: 'hidden',
  },
  bar: {
    height: 5,
    borderRadius: 3,
  },
  pill: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 6,
  },
  pillText: {
    fontSize: 14,
    fontWeight: '700',
  },
  timeoutCard: {
    width: '84%',
    maxWidth: 320,
    paddingHorizontal: 20,
    paddingVertical: 22,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 8,
  },
  timeoutTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  timeoutHint: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 18,
    minWidth: 120,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});
