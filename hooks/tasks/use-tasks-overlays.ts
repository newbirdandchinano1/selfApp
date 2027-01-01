/**
 * 分类 / AI 入口 / mutation overlay 弹层状态机：open/close + 提交协调（不含 UI）。
 * 优先级 sheet 已在 use-tasks-todo-actions；主 Hook 只接线本 Hook 导出。
 */
import {
  writeProjectCategoryCreate,
  writeProjectCategoryDelete,
  writeProjectCategoryUpdate,
} from '@/hooks/tasks/tasks-entity-writes';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import {
  INBOX_PROJECT_CATEGORY_ID,
  INBOX_PROJECT_CATEGORY_NAME,
  isBuiltinProjectCategoryId,
  LIFE_ROAD_PROJECT_CATEGORY_ID,
  LIFE_ROAD_PROJECT_CATEGORY_NAME,
} from '@/lib/repositories/projects/constants';
import type {
  ProjectCategoryRow,
  ProjectRow,
} from '@/lib/repositories/projects/project.types';
import React from 'react';

export type UseTasksOverlaysParams = {
  projects: ProjectRow[];
  projectCategories: ProjectCategoryRow[];
  projectTab: string;
  setProjectTab: React.Dispatch<React.SetStateAction<string>>;
  markPageDirty: () => void;
  loadProjectCategories: () => Promise<unknown>;
};

export function useTasksOverlays(params: UseTasksOverlaysParams) {
  const {
    projects,
    projectCategories,
    projectTab,
    setProjectTab,
    markPageDirty,
    loadProjectCategories,
  } = params;

  const [categoryModalVisible, setCategoryModalVisible] = React.useState(false);
  const [categoryEditorVisible, setCategoryEditorVisible] = React.useState(false);
  const [categoryEditorTitle, setCategoryEditorTitle] = React.useState('新建分类');
  const [categoryInputValue, setCategoryInputValue] = React.useState('');
  const [activeCategoryLabel, setActiveCategoryLabel] = React.useState('全部');
  const [activeCategoryId, setActiveCategoryId] = React.useState<string | null>(null);
  const [mutationOverlayLabel, setMutationOverlayLabel] = React.useState<string | null>(null);
  const mutationInFlightRef = React.useRef(false);

  const runExclusiveMutation = React.useCallback(
    async <T,>(
      label: string,
      action: () => Promise<T>,
      successMessage?: string,
    ): Promise<T | undefined> => {
      if (mutationInFlightRef.current) return undefined;
      mutationInFlightRef.current = true;
      setMutationOverlayLabel(label);
      try {
        const result = await action();
        if (successMessage) toast.success(successMessage);
        return result;
      } catch (err) {
        toast.error(toUserMessage(err, '操作失败，请稍后重试'));
        throw err;
      } finally {
        mutationInFlightRef.current = false;
        setMutationOverlayLabel(null);
      }
    },
    [],
  );

  React.useEffect(() => {
    if (!categoryModalVisible) return;
    void loadProjectCategories();
  }, [categoryModalVisible, loadProjectCategories]);

  const openCategoryMenu = React.useCallback(
    (_scope: 'task' | 'project', label: string, categoryId: string | null = null) => {
      setActiveCategoryLabel(label);
      setActiveCategoryId(categoryId);
      setCategoryInputValue(label);
      setCategoryModalVisible(true);
    },
    [],
  );

  const closeCategoryMenu = React.useCallback(() => {
    setCategoryModalVisible(false);
  }, []);

  const openCategoryEditor = React.useCallback(
    (title: string, initialValue = '', categoryId: string | null = null) => {
      setCategoryEditorTitle(title);
      setCategoryInputValue(initialValue);
      setActiveCategoryId(categoryId);
      setCategoryModalVisible(false);
      setCategoryEditorVisible(true);
    },
    [],
  );

  const closeCategoryEditor = React.useCallback(() => {
    setCategoryEditorVisible(false);
    setCategoryModalVisible(false);
  }, []);

  const buildCategoryId = React.useCallback((scope: 'task' | 'project') => {
    const prefix = scope === 'task' ? 'tc_' : 'pc_';
    return makeTimestampEntityId(prefix, 8);
  }, []);

  const scopedCategories = projectCategories;

  const saveCategory = React.useCallback(async () => {
    const name = categoryInputValue.trim();
    if (!name) {
      Alert.alert('无法保存分类', '请输入分类名称后再确认。');
      return;
    }

    const normalizedName = name.toLocaleLowerCase();
    const isDuplicateName = scopedCategories.some((category) => {
      if (activeCategoryId && category.id === activeCategoryId) return false;
      return category.name.trim().toLocaleLowerCase() === normalizedName;
    });
    if (
      isDuplicateName ||
      normalizedName === INBOX_PROJECT_CATEGORY_NAME.toLocaleLowerCase() ||
      normalizedName === LIFE_ROAD_PROJECT_CATEGORY_NAME.toLocaleLowerCase()
    ) {
      Alert.alert('无法保存分类', '分类名称不能重复，请更换后重试。');
      return;
    }

    try {
      await runExclusiveMutation(
        categoryEditorTitle.includes('新建') ? '正在新建分类...' : '正在修改分类...',
        async () => {
          markPageDirty();
          if (categoryEditorTitle.includes('新建')) {
            await writeProjectCategoryCreate({ id: buildCategoryId('project'), name });
            await loadProjectCategories();
          } else {
            if (!activeCategoryId) {
              Alert.alert('无法修改分类', '未找到要修改的分类。');
              return;
            }
            if (isBuiltinProjectCategoryId(activeCategoryId)) {
              Alert.alert('无法修改分类', '内置分类不能改名。');
              return;
            }
            await writeProjectCategoryUpdate(activeCategoryId, { name });
            await loadProjectCategories();
          }
          closeCategoryEditor();
        },
        categoryEditorTitle.includes('新建') ? '分类已新建' : '分类已修改',
      );
    } catch (err) {
      console.warn('保存分类失败', err);
    }
  }, [
    activeCategoryId,
    buildCategoryId,
    categoryEditorTitle,
    categoryInputValue,
    closeCategoryEditor,
    loadProjectCategories,
    markPageDirty,
    runExclusiveMutation,
    scopedCategories,
  ]);

  const removeCategory = React.useCallback(() => {
    if (!activeCategoryId) {
      Alert.alert('提示', '请先长按要删除的分类。');
      return;
    }
    if (activeCategoryId === 'all') {
      Alert.alert('提示', '“全部”不是可删除分类。');
      return;
    }
    if (activeCategoryId === INBOX_PROJECT_CATEGORY_ID) {
      Alert.alert('提示', '“收集箱”是内置分类，不能删除。');
      return;
    }
    if (activeCategoryId === LIFE_ROAD_PROJECT_CATEGORY_ID) {
      Alert.alert('提示', '“我的道路”是内置分类，不能删除。');
      return;
    }
    const hasProjectsInCategory = projects.some(
      (project) => (project.category_id ?? INBOX_PROJECT_CATEGORY_ID) === activeCategoryId,
    );
    if (hasProjectsInCategory) {
      Alert.alert('无法删除', '该分类下仍有关联项目，请先迁移或删除这些项目后再试。');
      return;
    }

    const targetName =
      activeCategoryLabel ||
      scopedCategories.find((c) => c.id === activeCategoryId)?.name ||
      '该分类';
    Alert.alert('删除分类', `确认删除「${targetName}」吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await runExclusiveMutation(
              '正在删除分类...',
              async () => {
                markPageDirty();
                await writeProjectCategoryDelete(activeCategoryId);
                await loadProjectCategories();
                if (projectTab === activeCategoryId) setProjectTab('all');
                closeCategoryMenu();
              },
              '分类已删除',
            );
          } catch (err) {
            console.warn('删除分类失败', err);
          }
        },
      },
    ]);
  }, [
    activeCategoryId,
    activeCategoryLabel,
    closeCategoryMenu,
    loadProjectCategories,
    markPageDirty,
    projects,
    projectTab,
    runExclusiveMutation,
    scopedCategories,
    setProjectTab,
  ]);

  return {
    activeCategoryId,
    activeCategoryLabel,
    categoryEditorTitle,
    categoryEditorVisible,
    categoryInputValue,
    categoryModalVisible,
    closeCategoryEditor,
    closeCategoryMenu,
    mutationInFlightRef,
    mutationOverlayLabel,
    openCategoryEditor,
    openCategoryMenu,
    removeCategory,
    runExclusiveMutation,
    saveCategory,
    scopedCategories,
    setCategoryInputValue,
  };
}
