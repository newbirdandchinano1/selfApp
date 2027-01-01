/**
 * useCategorySortScreen（2.G.8）：无 JSX。
 */
/**
* 分类排序 — 对齐设计稿 shot 19
* 长按 300ms 抬起 · 拖起阴影/缩放 · 虚线占位 · 收集箱锁定底部 · 完成写回
*/
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { toast } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { formatWriteError } from '@/lib/format-write-error';
import {
  INBOX_PROJECT_CATEGORY_ID,
  INBOX_PROJECT_CATEGORY_NAME,
  LIFE_ROAD_PROJECT_CATEGORY_NAME,
} from '@/lib/repositories/projects/constants';
import { createProjectCategory, getProjectCategories, getProjects, reorderProjectCategories } from '@/lib/repositories/projects/project';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import DraggableFlatList, { ScaleDecorator, ShadowDecorator, type RenderItemParams } from 'react-native-draggable-flatlist';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

const CAT_EMOJIS = ['💼', '🏠', '📚', '🌿', '💡', '🎒', '👥', '✈️', '🧺', '🎯', '🛠️', '🎨'];
const CAT_TINTS = ['#F4E7EA', '#F7E6DE', '#E8EFD9', '#E0EBE5', '#F5E6CB', '#EFEBDF', '#F1E9E1', '#E7EEF2', '#F3EDDF', '#E8F0EA'];
function categoryVisual(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = h * 31 + name.charCodeAt(i) >>> 0;
  return {
    emoji: CAT_EMOJIS[h % CAT_EMOJIS.length],
    tint: CAT_TINTS[h % CAT_TINTS.length]
  };
}
function buildCategoryId() {
  return makeTimestampEntityId('pc_', 8);
}
type SortRowProps = {
  item: ProjectCategoryRow;
  drag: () => void;
  isActive: boolean;
  count: number;
  saving: boolean;
  index: number;
  enterAnimate: boolean;
  holdHidden: boolean;
};

export type CategorySortScreenModel = Record<string, any>;

export function useCategorySortScreen(): CategorySortScreenModel {
const router = useRouter();
const insets = useSafeAreaInsets();
const {
  tf,
  fonts,
  isDark
} = useTaskFoldTheme();
const {
  animate: foldAnimate,
  motionReduced,
  motionReady
} = useFoldMotionGate();
const [loading, setLoading] = React.useState(true);
const [saving, setSaving] = React.useState(false);
const [projectInbox, setProjectInbox] = React.useState<ProjectCategoryRow | null>(null);
const [projectCategories, setProjectCategories] = React.useState<ProjectCategoryRow[]>([]);
const [countByCat, setCountByCat] = React.useState<Record<string, number>>({});
const [createVisible, setCreateVisible] = React.useState(false);
const [newName, setNewName] = React.useState('');
const [creating, setCreating] = React.useState(false);
const persistLockRef = React.useRef(false);
const foldCardBg = isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.86)';
const foldCardBorder = tf.line2;
const footPad = Math.max(insets.bottom, 12);
/** 数据 + 动效偏好都就绪后才挂载，FoldRiseIn 才能从 0 起播 */
/** 数据 + 动效偏好都就绪后才挂载，FoldRiseIn 才能从 0 起播 */
const enterReady = motionReady && !loading;
const showContent = enterReady || motionReady && motionReduced;
const enterAnimate = foldAnimate && enterReady;
const holdEntrance = !motionReduced;
const load = React.useCallback(async () => {
  setLoading(true);
  try {
    const [rows, projects] = await Promise.all([getProjectCategories(), getProjects()]);
    const inbox = rows.find(r => r.id === INBOX_PROJECT_CATEGORY_ID) ?? null;
    setProjectInbox(inbox ?? {
      id: INBOX_PROJECT_CATEGORY_ID,
      name: INBOX_PROJECT_CATEGORY_NAME,
      sort_order: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'synced',
      extra_data: null
    });
    setProjectCategories(rows.filter(r => r.id !== INBOX_PROJECT_CATEGORY_ID));
    const counts: Record<string, number> = {};
    for (const p of projects) {
      const key = p.category_id?.trim() || INBOX_PROJECT_CATEGORY_ID;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    setCountByCat(counts);
  } finally {
    setLoading(false);
  }
}, []);
React.useEffect(() => {
  void load();
}, [load]);
const persistOrder = React.useCallback(async (ordered: ProjectCategoryRow[]) => {
  if (persistLockRef.current) return;
  persistLockRef.current = true;
  setSaving(true);
  try {
    await reorderProjectCategories(ordered.map(c => c.id));
  } catch (err) {
    console.warn('分类排序写回失败', err);
    toast.error(formatWriteError(err, '顺序保存失败，请稍后重试。'));
  } finally {
    setSaving(false);
    persistLockRef.current = false;
  }
}, []);
const finishAndBack = async () => {
  await persistOrder(projectCategories);
  toast.success('顺序已写回 · 项目 Tab 已更新');
  router.back();
};
const createCategory = async () => {
  const trimmed = newName.trim();
  if (!trimmed) {
    toast.warn('请输入分类名称');
    return;
  }
  if (
    projectCategories.some(c => c.name.trim() === trimmed) ||
    trimmed === INBOX_PROJECT_CATEGORY_NAME ||
    trimmed === LIFE_ROAD_PROJECT_CATEGORY_NAME
  ) {
    toast.warn('分类名称不能重复');
    return;
  }
  setCreating(true);
  try {
    await createProjectCategory({
      id: buildCategoryId(),
      name: trimmed
    });
    setCreateVisible(false);
    setNewName('');
    toast.success('已新建分类');
    await load();
  } catch (err) {
    console.warn('新建分类失败', err);
    toast.error(formatWriteError(err, '新建失败，请稍后重试。'));
  } finally {
    setCreating(false);
  }
};
const footerStartIndex = projectCategories.length + 1;

  return {
    countByCat,
    createCategory,
    createVisible,
    creating,
    enterAnimate,
    enterReady,
    finishAndBack,
    foldAnimate,
    foldCardBg,
    foldCardBorder,
    fonts,
    footPad,
    footerStartIndex,
    holdEntrance,
    insets,
    isDark,
    load,
    loading,
    motionReady,
    motionReduced,
    newName,
    persistLockRef,
    persistOrder,
    projectCategories,
    projectInbox,
    router,
    saving,
    setCountByCat,
    setCreateVisible,
    setCreating,
    setLoading,
    setNewName,
    setProjectCategories,
    setProjectInbox,
    setSaving,
    showContent,
    tf,
  };
}
