/**
 * taskSettingsScreenStyles（2.G.8）。
 */
/**
 * 设置 · 逻辑日与同步 — 对齐设计稿 shot 27
 * 日月弧线 · 日界 knob · 同步环 · 热力色阶 · FoldRiseIn
 */
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { useSettingsDrawerOptional } from '@/contexts/settings-drawer-context';
import { FrogScheduleSettingsSheet } from '@/components/tasks/FrogScheduleSettingsSheet';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { useDayBoundary } from '@/contexts/day-boundary-context';
import { notifyTasksPreferReduceMotionChanged } from '@/hooks/use-reduced-motion';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { getLastFullCloudBackupAtIso } from '@/hooks/bridges/cloud-backup-meta';
import { getScheduleAxisSettings } from '@/hooks/bridges/repositories/schedule/schedule-store';
import { DAY_BOUNDARY_PAGE_OPTIONS, formatTasksDayBoundaryLabel, type DayBoundaryPageId, type TasksDayBoundary } from '@/hooks/bridges/tasks-logical-day';
import { loadTasksFocusSync, loadTasksLocalEncrypt, loadTasksPreferReduceMotion, loadTasksWifiOnlyAttachments, saveTasksFocusSync, saveTasksLocalEncrypt, saveTasksPreferReduceMotion, saveTasksWifiOnlyAttachments } from '@/hooks/bridges/tasks-ui-settings';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

const taskSettingsScreenStyles = StyleSheet.create({
  container: {
    flex: 1
  },
  appbar: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  appbarCenter: {
    flex: 1,
    minWidth: 0
  },
  appbarTitle: {
    fontSize: 17,
    fontWeight: '800'
  },
  appbarSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1
  },
  iconbtnSoft: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 4,
    gap: 10
  },
  setcard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 12
  },
  sh: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10
  },
  shTitle: {
    fontSize: 15,
    fontWeight: '800'
  },
  shSide: {
    marginLeft: 'auto',
    fontSize: 11,
    fontWeight: '600'
  },
  dayarc: {
    height: 96,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 10,
    position: 'relative'
  },
  dayarcLight: {
    backgroundColor: '#F6F2E8'
  },
  sunm: {
    position: 'absolute',
    left: 36,
    top: 28,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#D6974B'
  },
  moonm: {
    position: 'absolute',
    right: 40,
    top: 20,
    width: 16,
    height: 16,
    borderRadius: 8
  },
  arcDash: {
    position: 'absolute',
    left: 32,
    right: 32,
    top: 40,
    height: 36,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 80
  },
  boundary2: {
    position: 'absolute',
    top: 10,
    bottom: 22,
    width: 0,
    borderLeftWidth: 2,
    marginLeft: -1
  },
  boundaryBadge: {
    position: 'absolute',
    top: -2,
    left: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1
  },
  boundaryBadgeText: {
    fontSize: 10,
    fontWeight: '700'
  },
  arcLabels: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  arcLabel: {
    fontSize: 10,
    fontWeight: '600'
  },
  arcLabelBold: {
    fontSize: 10,
    fontWeight: '700'
  },
  slidertrack: {
    height: 28,
    justifyContent: 'center',
    marginTop: 2
  },
  sliderBg: {
    height: 6,
    borderRadius: 3,
    width: '100%'
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    height: 6,
    borderRadius: 3
  },
  knob: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    marginLeft: -11,
    top: 3,
    shadowColor: '#20382F',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: {
      width: 0,
      height: 2
    },
    elevation: 3
  },
  setsliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingHorizontal: 2
  },
  setrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingVertical: 6
  },
  si: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sc: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  scTitle: {
    fontSize: 13,
    fontWeight: '700'
  },
  scHint: {
    fontSize: 11,
    fontWeight: '600'
  },
  sv: {
    fontSize: 12,
    fontWeight: '600'
  },
  hintline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6
  },
  hintText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600'
  },
  pageHint: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6
  },
  pageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 6
  },
  syncbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 8
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  syncText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600'
  },
  colorsteps: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: 6
  },
  colorstep: {
    flex: 1,
    height: 14,
    borderRadius: 4
  },
  miniheatlegend: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4
  }
});

export { taskSettingsScreenStyles };
