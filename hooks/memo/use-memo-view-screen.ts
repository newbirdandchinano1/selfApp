/**
 * useMemoViewScreen（2.I.8）：无 JSX。
 */
import { memoWallTone } from '@/hooks/memo/memo-wall-tone';
import { useAppTheme } from '@/hooks/use-app-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import type {
  MemoConvertDraftJson,
  MemoConvertTodoDraft,
  MemoLinkSuggestJson,
  MemoSuggestTagsJson,
} from '@/lib/assistant/ai-types';
import { Alert, toast, toUserMessage } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { memoHasAiReview } from '@/lib/memo/memo-format';
import { createProjectFromMemoInInbox } from '@/hooks/bridges/memo-to-project';
import {
  createStandaloneTodoFromMemo,
  createStandaloneTodosFromMemo,
  seedConvertDraftFromMemo,
} from '@/hooks/bridges/memo-to-task';
import {
  getMemo,
  memoContextForAiReview,
  memoListPreviewTitle,
  setMemoLinkedTaskId,
  setMemoPinned,
  type MemoItem,
} from '@/hooks/bridges/memos';
import {
  analyzeMemoConvertDraft,
  analyzeMemoLinkSuggest,
  analyzeMemoSuggestTags,
} from '@/hooks/bridges/zhipu-image-parse';
import {
  createMemoLinkedTask,
  createMemoTag,
  getMemoTags,
  getTagIdsByEntity,
  getTagsByEntity,
  isTaskTerminalStatus,
  loadMemoProjects,
  loadMemoTasks,
  setMemoTagIds,
} from '@/hooks/memo/memo-list-entity-writes';
import type { TagRow } from '@/lib/repositories/tags/tag.types';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function normalizeId(raw: string | string[] | undefined): string {
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && raw[0]) return raw[0];
  return '';
}

const PAGE_API_KEY = 'memo-view';

export type MemoViewScreenModel = ReturnType<typeof useMemoViewScreen>;

export function useMemoViewScreen() {
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = normalizeId(idParam);
  const { colors, isDark } = useAppTheme();
  const { height: windowHeight } = useWindowDimensions();
  const wall = useMemo(() => memoWallTone(isDark), [isDark]);
  const ink = colors.text;
  const muted = colors.textSecondary;
  const secondary = colors.secondary;
  const primary = colors.primary;
  const line = colors.outline;
  const [viewportHeight, setViewportHeight] = useState(0);
  const pageMinHeight = Math.max(360, (viewportHeight || windowHeight - insets.top - 96) - 36);

  const [row, setRow] = useState<MemoItem | null>(null);
  const [tags, setTags] = useState<TagRow[]>([]);
  const [allMemoTags, setAllMemoTags] = useState<TagRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pinning, setPinning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trackedId, setTrackedId] = useState(id);
  const rowRef = useRef(row);
  rowRef.current = row;
  const motion = useReducedMotionState();
  const aiOpacity = useRef(new Animated.Value(0)).current;
  const hadAiRef = useRef(false);

  const [convertOpen, setConvertOpen] = useState(false);
  const [convertLoading, setConvertLoading] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [convertDraft, setConvertDraft] = useState<MemoConvertDraftJson | null>(null);

  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestData, setSuggestData] = useState<MemoSuggestTagsJson | null>(null);
  const [suggestSelectedIds, setSuggestSelectedIds] = useState<string[]>([]);
  const [suggestNewNames, setSuggestNewNames] = useState<string[]>([]);

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkData, setLinkData] = useState<MemoLinkSuggestJson | null>(null);
  const [linkProjects, setLinkProjects] = useState<{ id: string; name: string }[]>([]);
  const [linkTodos, setLinkTodos] = useState<{ id: string; title: string }[]>([]);
  const [linkSelectedProjectId, setLinkSelectedProjectId] = useState<string | null>(null);
  const [linkSelectedTaskId, setLinkSelectedTaskId] = useState<string | null>(null);
  const convertingLockRef = useRef(false);

  if (trackedId !== id) {
    setTrackedId(id);
    setRow(null);
    setTags([]);
    setError(null);
    setLoading(true);
  }

  const reload = useCallback(
    async (forceRefresh = false) => {
      if (!id) {
        setLoading(false);
        return;
      }
      setError(null);
      try {
        await wrapLoad(async () => {
          const item = await getMemo(id);
          if (!item) {
            setRow(null);
            setTags([]);
            return;
          }
          setRow(item);
          const [linked, catalog] = await Promise.all([
            getTagsByEntity('memo', id),
            getMemoTags(),
          ]);
          setTags(linked);
          setAllMemoTags(catalog);
        }, forceRefresh);
      } catch {
        setError('加载失败，请重试');
        setRow(null);
        setTags([]);
      } finally {
        setLoading(false);
      }
    },
    [id, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    useCallback(() => {
      const current = rowRef.current;
      if (!(current && current.id === id)) {
        setLoading(true);
      }
      void reload();
    }, [id, reload]),
  );

  const displayTitle = row ? memoListPreviewTitle(row) : '';
  const showAi = row ? memoHasAiReview(row) : false;

  useLayoutEffect(() => {
    if (!showAi) {
      hadAiRef.current = false;
      aiOpacity.setValue(0);
      return;
    }
    if (loading) return;
    if (hadAiRef.current) {
      aiOpacity.setValue(1);
      return;
    }
    hadAiRef.current = true;
    if (!motion.ready || motion.enabled) {
      aiOpacity.setValue(1);
      return;
    }
    aiOpacity.setValue(0);
    const anim = Animated.timing(aiOpacity, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => {
      anim.stop();
    };
  }, [aiOpacity, loading, motion.enabled, motion.ready, showAi]);

  const onTogglePin = useCallback(async () => {
    if (!row || pinning) return;
    setPinning(true);
    try {
      const next = !row.is_pinned;
      const updated = await setMemoPinned(row.id, next);
      if (!updated) {
        toast.error('该备忘可能已删除');
        return;
      }
      setRow({ ...row, is_pinned: next || undefined });
    } catch (e) {
      toast.error(toUserMessage(e, '操作失败，请稍后重试'));
    } finally {
      setPinning(false);
    }
  }, [pinning, row]);

  const runConvertDraft = useCallback(async (item: MemoItem) => {
    setConvertLoading(true);
    setConvertError(null);
    setConvertDraft(null);
    try {
      const ctx = memoContextForAiReview(item);
      if (!ctx) {
        setConvertError('备忘内容为空');
        return;
      }
      const aiSummary = [item.ai_evaluation, item.ai_suggestions].filter(Boolean).join('\n').slice(0, 800);
      const r = await analyzeMemoConvertDraft({
        memoContextText: ctx,
        target: 'auto',
        aiSummary: aiSummary || undefined,
      });
      if (!r.ok) {
        setConvertError(r.error);
        return;
      }
      // 标题←备忘标题，备注←备忘正文（不沿用 AI 把正文塞进标题）
      setConvertDraft(seedConvertDraftFromMemo(item, r.data));
    } finally {
      setConvertLoading(false);
    }
  }, []);

  const openSmartConvert = useCallback(() => {
    if (!row) return;
    setConvertOpen(true);
    void runConvertDraft(row);
  }, [row, runConvertDraft]);

  const runSuggestTags = useCallback(async (item: MemoItem) => {
    setSuggestLoading(true);
    setSuggestError(null);
    setSuggestData(null);
    setSuggestSelectedIds([]);
    setSuggestNewNames([]);
    try {
      const ctx = memoContextForAiReview(item);
      if (!ctx) {
        setSuggestError('备忘内容为空');
        return;
      }
      const catalog = (allMemoTags.length ? allMemoTags : await getMemoTags()).map(t => ({
        id: t.id,
        name: t.name,
      }));
      if (!allMemoTags.length) setAllMemoTags(await getMemoTags());
      const existing = await getTagIdsByEntity('memo', item.id);
      const r = await analyzeMemoSuggestTags({
        memoContextText: ctx,
        tags: catalog,
        tagIds: existing,
      });
      if (!r.ok) {
        setSuggestError(r.error);
        return;
      }
      setSuggestData(r.data);
      setSuggestSelectedIds(r.data.tag_ids);
    } finally {
      setSuggestLoading(false);
    }
  }, [allMemoTags]);

  const openSuggestTags = useCallback(() => {
    if (!row) return;
    setSuggestOpen(true);
    void runSuggestTags(row);
  }, [row, runSuggestTags]);

  const runLinkSuggest = useCallback(async (item: MemoItem) => {
    setLinkLoading(true);
    setLinkError(null);
    setLinkData(null);
    setLinkSelectedProjectId(null);
    setLinkSelectedTaskId(null);
    try {
      const ctx = memoContextForAiReview(item);
      if (!ctx) {
        setLinkError('备忘内容为空');
        return;
      }
      const [projects, tasks] = await Promise.all([loadMemoProjects(), loadMemoTasks()]);
      const openProjects = projects
        .filter(p => p.status !== 'done' && p.status !== 'cancelled')
        .slice(0, 40)
        .map(p => ({ id: p.id, name: p.name }));
      const openTodos = tasks
        .filter(t => !isTaskTerminalStatus(t.status) && t.status !== 'shelved')
        .slice(0, 60)
        .map(t => ({ id: t.id, title: t.title }));
      setLinkProjects(openProjects);
      setLinkTodos(openTodos);
      if (!openProjects.length && !openTodos.length) {
        setLinkError('暂无开放中的项目或待办可关联');
        return;
      }
      const r = await analyzeMemoLinkSuggest({
        memoContextText: ctx,
        projects: openProjects,
        todos: openTodos,
      });
      if (!r.ok) {
        setLinkError(r.error);
        return;
      }
      setLinkData(r.data);
      setLinkSelectedProjectId(r.data.project_ids[0] ?? null);
      setLinkSelectedTaskId(r.data.task_ids[0] ?? null);
    } finally {
      setLinkLoading(false);
    }
  }, []);

  const openLinkSuggest = useCallback(() => {
    if (!row) return;
    setLinkOpen(true);
    void runLinkSuggest(row);
  }, [row, runLinkSuggest]);

  const confirmSuggestTags = useCallback(async () => {
    if (!row) return;
    try {
      const existing = await getTagIdsByEntity('memo', row.id);
      const next = new Set(existing);
      for (const tid of suggestSelectedIds) next.add(tid);
      let catalog = allMemoTags;
      for (const name of suggestNewNames) {
        const trimmed = name.trim();
        if (!trimmed) continue;
        const dup = catalog.find(t => t.name.trim().toLowerCase() === trimmed.toLowerCase());
        if (dup) {
          next.add(dup.id);
          continue;
        }
        const tagId = makeTimestampEntityId('ptag_', 8);
        await createMemoTag({ id: tagId, name: trimmed.slice(0, 20), color: '#64748B' });
        next.add(tagId);
      }
      await setMemoTagIds(row.id, [...next]);
      catalog = await getMemoTags();
      setAllMemoTags(catalog);
      setTags(await getTagsByEntity('memo', row.id));
      setSuggestOpen(false);
      toast.success('已更新标签');
    } catch (e) {
      toast.error(toUserMessage(e, '挂标签失败'));
    }
  }, [allMemoTags, row, suggestNewNames, suggestSelectedIds]);

  const onConfirmConvertTodo = useCallback(
    (todo: MemoConvertTodoDraft) => {
      if (!row || convertingLockRef.current) return;
      convertingLockRef.current = true;
      setConvertOpen(false);
      void (async () => {
        try {
          const { taskId, title } = await createStandaloneTodoFromMemo(row, {
            title: todo.title,
            note: todo.note,
            priority: todo.priority,
          });
          Alert.alert('已转为待办', `「${title}」已加入待办列表，原备忘已删除。`, [
            { text: '知道了', style: 'cancel', onPress: () => router.back() },
            {
              text: '查看待办',
              onPress: () => router.replace({ pathname: '/task/[id]', params: { id: taskId } }),
            },
          ]);
        } catch (e) {
          toast.error(toUserMessage(e, '转换失败'));
        } finally {
          convertingLockRef.current = false;
        }
      })();
    },
    [row, router],
  );

  const onConfirmConvertProject = useCallback(
    (project: { name: string; note: string }) => {
      if (!row || convertingLockRef.current) return;
      convertingLockRef.current = true;
      setConvertOpen(false);
      void (async () => {
        try {
          const { projectId, name } = await createProjectFromMemoInInbox(row, {
            name: project.name,
            note: project.note,
          });
          Alert.alert('已转为项目', `「${name}」已加入收集箱，原备忘已删除。`, [
            { text: '知道了', style: 'cancel', onPress: () => router.back() },
            {
              text: '查看项目',
              onPress: () =>
                router.replace({ pathname: '/edit-project', params: { id: projectId } }),
            },
          ]);
        } catch (e) {
          if (e instanceof Error && e.message === 'duplicate_name') {
            toast.warn('已有同名项目，请修改名称后再转换。');
          } else {
            toast.error(toUserMessage(e, '转换失败'));
          }
        } finally {
          convertingLockRef.current = false;
        }
      })();
    },
    [row, router],
  );

  const onConfirmConvertSplit = useCallback(
    (todos: MemoConvertTodoDraft[]) => {
      if (!row || convertingLockRef.current) return;
      convertingLockRef.current = true;
      setConvertOpen(false);
      void (async () => {
        try {
          const { titles } = await createStandaloneTodosFromMemo(row, todos);
          Alert.alert('已拆分为待办', `已创建 ${titles.length} 条待办，原备忘已删除。`, [
            { text: '知道了', onPress: () => router.back() },
          ]);
        } catch (e) {
          toast.error(toUserMessage(e, '拆分失败'));
        } finally {
          convertingLockRef.current = false;
        }
      })();
    },
    [row, router],
  );

  const onConfirmLinkTask = useCallback(
    (taskId: string) => {
      if (!row) return;
      void (async () => {
        try {
          const saved = await setMemoLinkedTaskId(row.id, taskId);
          if (!saved) {
            toast.error('备忘可能已删除');
            return;
          }
          setRow(saved);
          setLinkOpen(false);
          toast.success('已关联待办');
        } catch (e) {
          toast.error(toUserMessage(e, '关联失败'));
        }
      })();
    },
    [row],
  );

  const onCreateLinkedTodoDraft = useCallback(
    (draft: { title: string; note: string }) => {
      if (!row) return;
      void (async () => {
        try {
          const taskId = makeTimestampEntityId('tsk_', 8);
          await createMemoLinkedTask({
            id: taskId,
            project_id: null,
            category_id: null,
            parent_task_id: null,
            title: draft.title.slice(0, 50) || '来自备忘的待办',
            note: draft.note || null,
            status: 'todo',
            priority: 0,
            due_date: null,
            extra_data: JSON.stringify({
              source: 'memo_link',
              memo_id: row.id,
              linked_at: new Date().toISOString(),
            }),
          });
          const saved = await setMemoLinkedTaskId(row.id, taskId);
          if (saved) setRow(saved);
          setLinkOpen(false);
          Alert.alert('已新建并关联', `「${draft.title}」已加入待办，备忘已保留。`, [
            { text: '知道了', style: 'cancel' },
            {
              text: '查看待办',
              onPress: () => router.push({ pathname: '/task/[id]', params: { id: taskId } }),
            },
          ]);
        } catch (e) {
          toast.error(toUserMessage(e, '创建待办失败'));
        }
      })();
    },
    [row, router],
  );

  const onOpenLinkedProject = useCallback(
    (projectId: string) => {
      setLinkOpen(false);
      router.push({ pathname: '/edit-project', params: { id: projectId } });
    },
    [router],
  );

  const missingId = !id;

  return {
    aiOpacity,
    allMemoTags,
    colors,
    confirmSuggestTags,
    convertDraft,
    convertError,
    convertLoading,
    convertOpen,
    displayTitle,
    error,
    id,
    ink,
    insets,
    isDark,
    line,
    linkData,
    linkError,
    linkLoading,
    linkOpen,
    linkProjects,
    linkSelectedProjectId,
    linkSelectedTaskId,
    linkTodos,
    loading,
    missingId,
    muted,
    onConfirmConvertProject,
    onConfirmConvertSplit,
    onConfirmConvertTodo,
    onConfirmLinkTask,
    onCreateLinkedTodoDraft,
    onOpenLinkedProject,
    onTogglePin,
    openLinkSuggest,
    openSmartConvert,
    openSuggestTags,
    pageMinHeight,
    pinning,
    primary,
    refreshControl,
    reload,
    router,
    row,
    runConvertDraft,
    runLinkSuggest,
    runSuggestTags,
    secondary,
    setConvertOpen,
    setLinkOpen,
    setLinkSelectedProjectId,
    setLinkSelectedTaskId,
    setLoading,
    setSuggestNewNames,
    setSuggestOpen,
    setSuggestSelectedIds,
    setViewportHeight,
    showAi,
    suggestData,
    suggestError,
    suggestLoading,
    suggestNewNames,
    suggestOpen,
    suggestSelectedIds,
    tags,
    wall,
  };
}
