/**
 * categorySortScreenStyles（2.G.8）。
 */
/**
* 分类排序 — 对齐设计稿 shot 19
* 长按 300ms 抬起 · 拖起阴影/缩放 · 虚线占位 · 收集箱锁定底部 · 完成写回
*/
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { toast } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { formatWriteError } from '@/hooks/bridges/format-write-error';
import { INBOX_PROJECT_CATEGORY_ID, INBOX_PROJECT_CATEGORY_NAME } from '@/hooks/bridges/repositories/projects/constants';
import { createProjectCategory, getProjectCategories, getProjects, reorderProjectCategories } from '@/hooks/bridges/repositories/projects/project';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import DraggableFlatList, { ScaleDecorator, ShadowDecorator, type RenderItemParams } from 'react-native-draggable-flatlist';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

const categorySortScreenStyles = StyleSheet.create({
  container: {
    flex: 1
  },
  appbar: {
    height: undefined,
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
    fontSize: 15,
    fontWeight: '700'
  },
  appbarSub: {
    fontSize: 10,
    marginTop: 2
  },
  pillbtn: {
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  listFlex: {
    flex: 1
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 4,
    gap: 0
  },
  fbox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8
  },
  fboxText: {
    fontSize: 12,
    lineHeight: 18
  },
  sortrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 8
  },
  lockedRow: {
    opacity: 0.72,
    marginTop: 8
  },
  dragh: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sic: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sicEmoji: {
    fontSize: 13
  },
  sn: {
    flex: 1,
    minWidth: 0
  },
  snTitle: {
    fontSize: 13,
    fontWeight: '700'
  },
  snMeta: {
    fontSize: 10,
    marginTop: 2
  },
  cnt2: {
    fontSize: 11,
    fontWeight: '600'
  },
  dragspace: {
    height: 48,
    borderRadius: 11,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginVertical: 2,
    backgroundColor: 'transparent'
  },
  footerBlock: {
    marginTop: 6,
    gap: 6,
    paddingBottom: 8
  },
  tagadd: {
    height: 36,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4
  },
  impactCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4
  },
  impactHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2
  },
  setrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 36,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(232,224,210,0.5)'
  },
  si: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sc: {
    flex: 1,
    minWidth: 0
  },
  hintline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 4
  },
  foldFoot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingTop: 10
  },
  foldPrimary: {
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  foldPrimaryText: {
    fontSize: 14,
    fontWeight: '700'
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    padding: 24
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(25,34,28,0.42)'
  },
  editorCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 18,
    gap: 12
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15
  },
  editorActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 16,
    marginTop: 4
  },
  primaryMini: {
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9
  }
});

export { categorySortScreenStyles };
