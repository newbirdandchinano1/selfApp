/**
 * project-tags 业务 Hook（2.G.8）：无 JSX。
 */
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { formatWriteError } from '@/lib/format-write-error';
import { hasPageLoadedFromServer } from '@/lib/page-api-session';
import { fetchProfileMemoList } from '@/lib/profile-page-api';
import {
  createMemoTag,
  deleteProjectTag,
  getMemoTags,
  isMemoTagNameDuplicate,
  updateProjectTag,
} from '@/lib/repositories/projects/project-tag';
import type { ProjectTagRow, TagDomain } from '@/lib/repositories/projects/project-tag.types';
import { DEFAULT_PROJECT_TAG_COLOR } from '@/lib/repositories/projects/project-tag.types';
import { flushPendingTables } from '@/lib/services/page-dirty-push';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_API_KEY = 'project-tags';

function buildTagId() {
  return makeTimestampEntityId('ptag_', 8);
}

function resolveDomain(raw: string | string[] | undefined): TagDomain {
  // 任务侧标签已下线：本页仅管理备忘录标签
  void raw;
  return 'memo';
}

export type ProjectTagsScreenModel = Record<string, any>;

export function useProjectTagsScreen(): ProjectTagsScreenModel {
  const router = useRouter();
  const params = useLocalSearchParams<{ domain?: string }>();
  const domain = resolveDomain(params.domain);
  const isMemoDomain = domain === 'memo';
  const insets = useSafeAreaInsets();
  const { tf, fonts, isDark } = useTaskFoldTheme();
  const { animate: foldAnimate, motionReduced, motionReady } = useFoldMotionGate();
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [tags, setTags] = React.useState<ProjectTagRow[]>([]);
  const [editorVisible, setEditorVisible] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [name, setName] = React.useState('');
  const [color, setColor] = React.useState<string>(DEFAULT_PROJECT_TAG_COLOR);
  const [description, setDescription] = React.useState('');
  const [weightText, setWeightText] = React.useState('0');
  const [nameDup, setNameDup] = React.useState(false);
  const [pendingDeleteId, setPendingDeleteId] = React.useState<string | null>(null);

  const foldCardBg = isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.86)';
  const foldCardBorder = tf.line2;
  const enterReady = motionReady && !loading;
  const showContent = enterReady || (motionReady && motionReduced);
  const enterAnimate = foldAnimate && enterReady;
  const holdEntrance = !motionReduced;

  const titleText = '备忘标签';
  const subtitleText = '仅用于备忘录 · 名称不可重复';
  const hintText = '仅用于备忘录分类。权重越大在列表中越靠前。';
  const deleteScopeHint = '删除标签只移除此标签，不删除备忘；已贴关联会一并移除。';
  void isMemoDomain;

  const maxWeight = React.useMemo(
    () => Math.max(1, ...tags.map((t) => (typeof t.weight === 'number' ? t.weight : 0)), 1),
    [tags],
  );

  const topWeightTag = React.useMemo(() => {
    if (tags.length === 0) return null;
    return tags.reduce((best, t) => ((t.weight ?? 0) > (best.weight ?? 0) ? t : best), tags[0]);
  }, [tags]);

  const load = React.useCallback(
    async (forceRefresh = false) => {
      const hitApi = forceRefresh || !hasPageLoadedFromServer(PAGE_API_KEY);
      try {
        await wrapLoad(async () => {
          await fetchProfileMemoList({ forceRefresh: hitApi });
          setTags(await getMemoTags());
        }, hitApi);
      } catch (err) {
        console.warn('加载备忘录标签失败', err);
        setTags([]);
      } finally {
        setLoading(false);
      }
    },
    [wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, load);

  useFocusEffect(
    React.useCallback(() => {
      void load();
    }, [load]),
  );

  React.useEffect(() => {
    let cancelled = false;
    const trimmed = name.trim();
    if (!trimmed || !editorVisible) {
      setNameDup(false);
      return;
    }
    const timer = setTimeout(() => {
      void (async () => {
        const dup = await isMemoTagNameDuplicate(trimmed, editingId ?? undefined);
        if (!cancelled) setNameDup(dup);
      })();
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [editingId, editorVisible, name]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setColor(DEFAULT_PROJECT_TAG_COLOR);
    setDescription('');
    setWeightText('0');
    setNameDup(false);
    setPendingDeleteId(null);
    setEditorVisible(true);
  };

  const openEdit = (tag: ProjectTagRow) => {
    setEditingId(tag.id);
    setName(tag.name);
    setColor(tag.color || DEFAULT_PROJECT_TAG_COLOR);
    setDescription(tag.description ?? '');
    setWeightText(String(tag.weight ?? 0));
    setNameDup(false);
    setPendingDeleteId(null);
    setEditorVisible(true);
  };

  const closeEditor = () => {
    if (saving) return;
    setEditorVisible(false);
  };

  const saveTag = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.warn('请输入标签名称');
      return;
    }
    const weight = Number.parseInt(weightText.trim() || '0', 10);
    if (!Number.isFinite(weight)) {
      toast.warn('权重请输入整数');
      return;
    }
    const dup = await isMemoTagNameDuplicate(trimmed, editingId ?? undefined);
    if (dup) {
      setNameDup(true);
      toast.warn('同域内标签名称不能重复');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateProjectTag(editingId, {
          name: trimmed,
          color,
          description: description.trim() || null,
          weight,
          domain: 'memo',
        });
      } else {
        await createMemoTag({
          id: buildTagId(),
          name: trimmed,
          color,
          description: description.trim() || null,
          weight,
        });
      }
      setEditorVisible(false);
      await load();
      toast.success('已保存');
      try {
        const tagSyncTables = ['tags', 'tag_links'];
        await flushPendingTables(tagSyncTables, {
          awaitSync: true,
          rethrow: true,
          quiet: true,
          onlyTables: tagSyncTables,
        });
      } catch (syncErr) {
        console.warn('标签保存后同步失败', syncErr);
      }
    } catch (err) {
      console.warn('保存标签失败', err);
      toast.error(formatWriteError(err, '标签保存失败，请稍后重试。'));
    } finally {
      setSaving(false);
    }
  };

  const runDelete = async (tag: ProjectTagRow) => {
    try {
      await deleteProjectTag(tag.id);
      setPendingDeleteId(null);
      await load();
      toast.success('已删除');
      try {
        const tagSyncTables = ['tags', 'tag_links'];
        await flushPendingTables(tagSyncTables, {
          awaitSync: true,
          rethrow: true,
          quiet: true,
          onlyTables: tagSyncTables,
        });
      } catch (syncErr) {
        console.warn('标签删除后同步失败', syncErr);
      }
    } catch (err) {
      console.warn('删除标签失败', err);
      toast.error(formatWriteError(err, '标签删除失败，请稍后重试。'));
    }
  };

  const footPad = Math.max(insets.bottom, 12);

  return {
    closeEditor,
    color,
    deleteScopeHint,
    description,
    editingId,
    editorVisible,
    enterAnimate,
    fonts,
    foldCardBg,
    foldCardBorder,
    footPad,
    hintText,
    holdEntrance,
    insets,
    isDark,
    isMemoDomain,
    loading,
    maxWeight,
    name,
    nameDup,
    openCreate,
    openEdit,
    pendingDeleteId,
    refreshControl,
    router,
    runDelete,
    saveTag,
    saving,
    setColor,
    setDescription,
    setName,
    setPendingDeleteId,
    setWeightText,
    showContent,
    subtitleText,
    tags,
    tf,
    titleText,
    topWeightTag,
    weightText,
  };
}
