/**
 * 首页滚动壳：下拉刷新 + 云端失败条 + 内容区（纯展示壳）。
 */
import { Radius, Spacing } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type RefreshControlProps,
} from 'react-native';

export type HomeScrollShellProps = {
  refreshControl: React.ReactElement<RefreshControlProps>;
  contentPaddingBottom: number;
  onScrollOffset: (y: number) => void;
  pageLoadError: boolean | string | null;
  pageLoadRetrying: boolean;
  onRetryLoad: () => void;
  children: React.ReactNode;
};

export function HomeScrollShell({
  refreshControl,
  contentPaddingBottom,
  onScrollOffset,
  pageLoadError,
  pageLoadRetrying,
  onRetryLoad,
  children,
}: HomeScrollShellProps) {
  return (
    <ScrollView
      refreshControl={refreshControl}
      style={styles.scroll}
      contentContainerStyle={[styles.scrollContent, { paddingBottom: contentPaddingBottom }]}
      showsVerticalScrollIndicator={false}
      directionalLockEnabled
      keyboardShouldPersistTaps="handled"
      onScroll={(e) => onScrollOffset(e.nativeEvent.contentOffset.y)}
      scrollEventThrottle={16}>
      {pageLoadError ? (
        <View style={[styles.loadErrorBanner, { backgroundColor: 'rgba(197, 78, 78, 0.1)' }]}>
          <MaterialIcons name="cloud-off" size={20} color="#A54E4E" />
          <View style={styles.loadErrorTextCol}>
            <Text style={[styles.loadErrorTitle, { color: '#A54E4E' }]}>云端数据加载失败</Text>
            <Text style={[styles.loadErrorText, { color: '#A54E4E' }]}>
              已展示本地缓存 · 摄入与快捷卡
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.75}
            disabled={pageLoadRetrying}
            onPress={onRetryLoad}
            style={[styles.loadErrorRetryBtn, { borderColor: 'rgba(165, 78, 78, 0.45)' }]}
            accessibilityRole="button"
            accessibilityLabel="重试加载健康数据">
            {pageLoadRetrying ? (
              <ActivityIndicator size="small" color="#A54E4E" />
            ) : (
              <Text style={[styles.loadErrorRetryText, { color: '#A54E4E' }]}>重试</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.healthBodyStack}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: {
    width: '100%',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing['6xl'],
  },
  loadErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: Spacing.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radius.lg,
  },
  loadErrorTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  loadErrorTitle: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 18,
  },
  loadErrorText: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  loadErrorRetryBtn: {
    minWidth: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  loadErrorRetryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  healthBodyStack: {
    position: 'relative',
  },
});
