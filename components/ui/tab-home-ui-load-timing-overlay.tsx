/**
 * Expo Go 沙盒浮层：展示各主 Tab 界面首屏加载末次 / 三次平均。
 * 正式包不挂载（见 isTabHomeUiLoadTimingEnabled）。
 */
import { useTabHomeUiLoadTiming } from '@/hooks/use-tab-home-ui-load-timing';
import { useColorScheme } from '@/hooks/use-color-scheme';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function TabHomeUiLoadTimingOverlay() {
  const { enabled, summaries, sampleLimit, allReady, reset, toMarkdown } = useTabHomeUiLoadTiming();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [collapsed, setCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!enabled) return null;

  const bg = isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)';
  const border = isDark ? 'rgba(148,163,184,0.35)' : 'rgba(30,57,50,0.22)';
  const title = isDark ? '#E2E8F0' : '#1E2A24';
  const muted = isDark ? '#94A3B8' : '#64748B';
  const accent = isDark ? '#A9C7B9' : '#1E3932';

  const onCopy = async () => {
    try {
      await Clipboard.setStringAsync(toMarkdown());
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.root, { top: insets.top + 8, right: 8 }]}
    >
      <View style={[styles.card, { backgroundColor: bg, borderColor: border }]}>
        <Pressable
          onPress={() => setCollapsed((v) => !v)}
          style={styles.header}
          accessibilityRole="button"
          accessibilityLabel={collapsed ? '展开界面加载耗时' : '折叠界面加载耗时'}
        >
          <Text style={[styles.headerTitle, { color: title }]}>
            界面加载 {allReady ? '✓3次' : '采样中'}
          </Text>
          <Text style={[styles.headerHint, { color: muted }]}>{collapsed ? '展开' : '收起'}</Text>
        </Pressable>

        {!collapsed ? (
          <>
            {summaries.map((s) => (
              <View key={s.pageKey} style={styles.row}>
                <Text style={[styles.label, { color: title }]}>{s.label}</Text>
                <Text style={[styles.value, { color: accent }]}>
                  {s.lastMs == null ? '—' : `${s.lastMs}ms`}
                </Text>
                <Text style={[styles.avg, { color: muted }]}>
                  均{s.avgMs == null ? '—' : `${s.avgMs}`}
                  <Text style={{ color: muted }}>
                    {' '}
                    ({s.samples.length}/{sampleLimit})
                  </Text>
                </Text>
              </View>
            ))}
            <View style={styles.actions}>
              <Pressable
                onPress={() => void onCopy()}
                style={({ pressed }) => [
                  styles.btn,
                  { backgroundColor: accent, opacity: pressed ? 0.85 : 1 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="复制 Markdown 到剪贴板"
              >
                <Text style={styles.btnText}>{copied ? '已复制' : '复制MD'}</Text>
              </Pressable>
              <Pressable
                onPress={reset}
                style={({ pressed }) => [
                  styles.btnGhost,
                  { borderColor: border, opacity: pressed ? 0.85 : 1 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="清空采样"
              >
                <Text style={[styles.btnGhostText, { color: muted }]}>清空</Text>
              </Pressable>
            </View>
            <Text style={[styles.tip, { color: muted }]}>
              每 Tab 下拉刷新×3；复制后粘贴覆盖 TAB_HOME_API_LOAD_TIMING.md
            </Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    zIndex: 10000,
    elevation: 10000,
    maxWidth: 220,
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  headerHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    width: 28,
    fontSize: 11,
    fontWeight: '700',
  },
  value: {
    width: 58,
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  avg: {
    flex: 1,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  btn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  btnText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },
  btnGhost: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  btnGhostText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tip: {
    marginTop: 4,
    fontSize: 9,
    lineHeight: 12,
  },
});
