/**
 * useTaskSettingsScreen（2.G.8）：无 JSX。
 */
/**
 * 设置 · 逻辑日与同步 — 对齐设计稿 shot 27
 * 日月弧线 · 日界 knob · 同步环 · 热力色阶 · FoldRiseIn
 */
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { useSettingsDrawerOptional } from '@/contexts/settings-drawer-context';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { useDayBoundary } from '@/contexts/day-boundary-context';
import { notifyTasksPreferReduceMotionChanged } from '@/hooks/use-reduced-motion';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { getLastFullCloudBackupAtIso } from '@/lib/cloud-backup-meta';
import { getScheduleAxisSettings } from '@/lib/repositories/schedule/schedule-store';
import { DAY_BOUNDARY_PAGE_OPTIONS, formatTasksDayBoundaryLabel, type DayBoundaryPageId, type TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import { loadTasksFocusSync, loadTasksLocalEncrypt, loadTasksPreferReduceMotion, loadTasksWifiOnlyAttachments, saveTasksFocusSync, saveTasksLocalEncrypt, saveTasksPreferReduceMotion, saveTasksWifiOnlyAttachments } from '@/lib/tasks/tasks-ui-settings';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

function pad2(n: number) {
  return String(n).padStart(2, '0');
}
function minutesToLabel(mins: number) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${pad2(h)}:${pad2(m)}`;
}
function boundaryToRatio(b: TasksDayBoundary): number {
  return Math.max(0, Math.min(1, (b.hour * 60 + b.minute) / (24 * 60)));
}
function ratioToBoundary(ratio: number): TasksDayBoundary {
  const total = Math.round(Math.max(0, Math.min(1, ratio)) * 24 * 60);
  // 按 15 分钟对齐，便于操作
  const snapped = Math.round(total / 15) * 15;
  const clamped = Math.max(0, Math.min(24 * 60 - 15, snapped));
  return {
    hour: Math.floor(clamped / 60),
    minute: clamped % 60
  };
}

export type TaskSettingsScreenModel = Record<string, any>;

export function useTaskSettingsScreen(): TaskSettingsScreenModel {
const router = useRouter();
const insets = useSafeAreaInsets();
const {
  tf,
  fonts,
  isDark
} = useTaskFoldTheme();
const {
  animate: foldAnimate
} = useFoldMotionGate();
const settingsDrawer = useSettingsDrawerOptional();
const openBackup = React.useCallback(() => {
  if (settingsDrawer) {
    settingsDrawer.open('backup');
    return;
  }
  toast.info('请返回主页后从左缘滑出设置，打开云备份');
}, [settingsDrawer]);
const {
  boundary,
  pages,
  setBoundary,
  setPages,
  isReady: dayReady
} = useDayBoundary();
const [focusSync, setFocusSync] = React.useState(true);
const [wifiOnly, setWifiOnly] = React.useState(true);
const [localEncrypt, setLocalEncrypt] = React.useState(true);
const [reduceMotionPref, setReduceMotionPref] = React.useState(false);
const [axisLabel, setAxisLabel] = React.useState('08:00–20:00');
const [backupLabel, setBackupLabel] = React.useState('尚未备份');
const [scheduleOpen, setScheduleOpen] = React.useState(false);
const [savingBoundary, setSavingBoundary] = React.useState(false);
const reloadMeta = React.useCallback(async () => {
  const [fs, wo, le, rm, axis, backupIso] = await Promise.all([loadTasksFocusSync(), loadTasksWifiOnlyAttachments(), loadTasksLocalEncrypt(), loadTasksPreferReduceMotion(), getScheduleAxisSettings().catch(() => null), getLastFullCloudBackupAtIso().catch(() => null)]);
  setFocusSync(fs);
  setWifiOnly(wo);
  setLocalEncrypt(le);
  setReduceMotionPref(rm);
  if (axis) {
    setAxisLabel(`${minutesToLabel(axis.startMinutes)}–${minutesToLabel(axis.endMinutes)}`);
  }
  if (backupIso) {
    const d = new Date(backupIso);
    if (!Number.isNaN(d.getTime())) {
      setBackupLabel(`${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())} · 自动保留`);
    }
  }
}, []);
useFocusEffect(React.useCallback(() => {
  void reloadMeta();
}, [reloadMeta]));
const onBoundaryChange = React.useCallback((next: TasksDayBoundary) => {
  if (savingBoundary) return;
  setSavingBoundary(true);
  void (async () => {
    try {
      await setBoundary(next);
      toast.success(`日界已设为 ${formatTasksDayBoundaryLabel(next)} · 历史热力不重算`);
    } catch (e) {
      toast.error(toUserMessage(e, '未能保存日界'));
    } finally {
      setSavingBoundary(false);
    }
  })();
}, [savingBoundary, setBoundary]);
const togglePage = React.useCallback((page: DayBoundaryPageId, enabled: boolean) => {
  const next = enabled ? Array.from(new Set([...pages, page])) : pages.filter(p => p !== page);
  void setPages(next).catch(e => toast.error(toUserMessage(e, '未能更新作用页')));
}, [pages, setPages]);
const cardBg = isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.9)';
const footPad = Math.max(insets.bottom, 12);
const boundaryLabel = formatTasksDayBoundaryLabel(boundary);
let rise = 0;

  return {
    axisLabel,
    backupLabel,
    boundary,
    boundaryLabel,
    cardBg,
    dayReady,
    focusSync,
    foldAnimate,
    fonts,
    footPad,
    insets,
    isDark,
    localEncrypt,
    onBoundaryChange,
    openBackup,
    pages,
    reduceMotionPref,
    reloadMeta,
    rise,
    router,
    savingBoundary,
    scheduleOpen,
    setAxisLabel,
    setBackupLabel,
    setBoundary,
    setFocusSync,
    setLocalEncrypt,
    setPages,
    setReduceMotionPref,
    setSavingBoundary,
    setScheduleOpen,
    setWifiOnly,
    settingsDrawer,
    tf,
    togglePage,
    wifiOnly,
  };
}
