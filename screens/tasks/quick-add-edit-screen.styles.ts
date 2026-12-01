/**
 * quickAddEditScreenStyles（2.G.8）。
 */
/**
 * 快捷卡管理 · 健康 — 对齐设计稿 shot 26
 * 拖拽排序 · 开关降透明 · 频次生成 · FoldRiseIn 级联
 * 路由仍在 tasks 组；不属于任务执行流。
 */
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { notifyPageDataChanged } from '@/hooks/bridges/page-api-session';
import { collectFrequentQuickAddCandidates, createQuickAddItemsFromFrequent, deleteQuickAddItem, formatQuickAddMetricSummary, formatQuickAddPreviewMetric, getDefaultQuickAddItems, loadAllQuickAddItems, loadSelectedQuickAddItems, saveSelectedQuickAddKeys, type QuickAddCardItem } from '@/hooks/bridges/quick-add-cards';
import { getHealthRecordsLast7Days } from '@/hooks/bridges/repositories/health/health';
import { getDefaultUser } from '@/hooks/bridges/repositories/users/user';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import DraggableFlatList, { ScaleDecorator, ShadowDecorator, type RenderItemParams } from 'react-native-draggable-flatlist';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

const quickAddEditScreenStyles = StyleSheet.create({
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
  iconbtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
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
  pillbtn: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 4
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerBlock: {
    marginBottom: 6
  },
  footerBlock: {
    gap: 0,
    marginTop: 4
  },
  qkpreview: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8
  },
  qkpreviewLight: {
    backgroundColor: '#FBF4E5'
  },
  qkpreviewTitle: {
    fontSize: 13,
    fontWeight: '800'
  },
  qkpreviewSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
    lineHeight: 17
  },
  qkpreviewBar: {
    height: 4,
    borderRadius: 3,
    marginTop: 8,
    overflow: 'hidden'
  },
  qkpreviewFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#D6974B'
  },
  qkrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginBottom: 6
  },
  qh: {
    paddingHorizontal: 2
  },
  qi: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center'
  },
  qc: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  qcTitle: {
    fontSize: 14,
    fontWeight: '700'
  },
  qcMeta: {
    fontSize: 11,
    fontWeight: '600'
  },
  delBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  fbox: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  fboxText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600'
  },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '800'
  },
  tinybars: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    paddingHorizontal: 2
  },
  tinybar: {
    flex: 1,
    borderRadius: 4,
    minHeight: 6
  },
  tinybarLabels: {
    flexDirection: 'row',
    marginTop: 4
  },
  chiprow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  fchip: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  tagadd: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12
  },
  hintline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingHorizontal: 4,
    paddingVertical: 10
  },
  hintText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600'
  },
  hicon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center'
  },
  greenTag: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  ghostAdd: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12
  }
});

export { quickAddEditScreenStyles };
