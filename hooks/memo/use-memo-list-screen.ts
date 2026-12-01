/**
 * memo-list 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
import {
  useMemoListLayout,
  useResetMemoEnteredOnUnmount,
} from '@/hooks/memo/use-memo-list-motion';
import { memoWallTone } from '@/hooks/memo/memo-wall-tone';
import { Spacing } from '@/constants/design-tokens';
import { MemoRadius, MemoText } from '@/constants/memo-ui';
import { useAppTheme } from '@/hooks/use-app-theme';
import type {
  MemoCollectionInsightsJson,
  MemoConvertDraftJson,
  MemoConvertTodoDraft,
  MemoDedupeHintsJson,
  MemoDraftFromImageJson,
  MemoDraftFromTextJson,
  MemoDraftStyle,
  MemoSuggestTagsJson,
} from '@/lib/assistant/ai-types';
import { makeTimestampEntityId } from '@/lib/entity-id';
import {
  buildMemoAiSummaryItem,
  pickCandidatesForDedupe,
  pickRecentMemosForInsights,
} from '@/lib/memo/memo-ai-summary';
import { createProjectFromMemoInInbox } from '@/lib/memo/memo-to-project';
import {
  createStandaloneTodoFromMemo,
  seedConvertDraftFromMemo,
  createStandaloneTodosFromMemo,
} from '@/lib/memo/memo-to-task';
import {
  deleteMemo,
  listMemos,
  memoContextForAiReview,
  memoListPreviewTitle,
  memoMatchesSearch,
  runMemoAiReviewOnServer,
  setMemoAiReview,
  setMemoPinned,
  sortMemos,
  type MemoAiReviewExtras,
  type MemoItem,
  type MemoSortMode,
} from '@/lib/memo/memos';
import {
  addMemoAiPendingAnalysisListener,
  addMemoAiReviewSavedListener,
} from '@/lib/memo/memo-ai-background';
import {
  analyzeMemoCollectionInsights,
  analyzeMemoConvertDraft,
  analyzeMemoDedupeHints,
  analyzeMemoDraftFromImage,
  analyzeMemoDraftFromText,
  analyzeMemoReviewFromText,
  analyzeMemoSuggestTags,
} from '@/lib/zhipu-image-parse';
import { plainTextFromBody } from '@/lib/memo-richdoc/plain-text';
import * as ImagePicker from 'expo-image-picker';
import {
  createMemoTag,
  getMemoTags,
  getTagIdsByEntity,
  getTagsByEntityIds,
  loadProfileMemoList,
  normalizeTagDomain,
  setMemoTagIds,
} from '@/hooks/memo/memo-list-entity-writes';
import type { TagRow } from '@/lib/repositories/tags/tag.types';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MEMO_LIST_PAGE_KEY = 'memo-list';
const TAG_FILTER_ALL = '__all__';
const TAG_FILTER_NONE = '__none__';
const SORT_OPTIONS: { id: MemoSortMode; label: string }[] = [
  { id: 'updated', label: '最近更新' },
  { id: 'created', label: '最近创建' },
  { id: 'title', label: '标题' },
];

type ListRow = { kind: 'board'; key: string; left: MemoItem[]; right: MemoItem[] };

/** 按正文长短估算便利贴高度，短的一列继续接下一张，形成瀑布流。 */
function estimateStickyHeight(item: MemoItem): number {
  const text = plainTextFromBody(item.body).trim();
  const lines = Math.min(6, Math.max(1, Math.ceil(Math.min(text.length, 140) / 16)));
  return 120 + lines * 20;
}

function splitStickyColumns(items: MemoItem[]): { left: MemoItem[]; right: MemoItem[] } {
  const left: MemoItem[] = [];
  const right: MemoItem[] = [];
  let leftHeight = 0;
  let rightHeight = 0;
  for (const item of items) {
    const height = estimateStickyHeight(item);
    if (leftHeight <= rightHeight) {
      left.push(item);
      leftHeight += height;
    } else {
      right.push(item);
      rightHeight += height;
    }
  }
  return { left, right };
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'unknown';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function buildMasonryRows(items: MemoItem[], sortMode: MemoSortMode): ListRow[] {
  const sorted = sortMemos(items, sortMode);
  if (sorted.length === 0) return [];
  const { left, right } = splitStickyColumns(sorted);
  return [{ kind: 'board', key: 'board-all', left, right }];
}

/** 日期写在便利贴上，列表不再按天分组。 */
function timeInside(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const clock = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const ymd = dayKey(iso);
  if (ymd === 'unknown') return clock;
  const today = dayKey(now.toISOString());
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  const yesterday = dayKey(yest.toISOString());
  if (ymd === today) return `今天 ${clock}`;
  if (ymd === yesterday) return `昨天 ${clock}`;
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日 ${clock}`;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${clock}`;
}


export type MemoListScreenModel = Record<string, any>;

export function useMemoListScreen(): MemoListScreenModel {

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();

  const wall = useMemo(() => memoWallTone(isDark), [isDark]);
  const ink = colors.text;
  const muted = colors.textSecondary;
  const line = colors.outline;
  const primary = colors.primary;
  const secondary = colors.secondary;

  const [items, setItems] = useState<MemoItem[]>([]);
  const [allTags, setAllTags] = useState<TagRow[]>([]);
  const [tagsByMemoId, setTagsByMemoId] = useState<Map<string, TagRow[]>>(() => new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState(TAG_FILTER_ALL);
  const [sortMode, setSortMode] = useState<MemoSortMode>('updated');
  const [sortMenuVisible, setSortMenuVisible] = useState(false);

  const [aiModalId, setAiModalId] = useState<string | null>(null);
  const [aiModalLoading, setAiModalLoading] = useState(false);
  const [aiModalExtras, setAiModalExtras] = useState<MemoAiReviewExtras | null>(null);
  const [convertingMemoId, setConvertingMemoId] = useState<string | null>(null);
  const [pendingAnalysisIds, setPendingAnalysisIds] = useState<ReadonlySet<string>>(() => new Set());
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [actionRow, setActionRow] = useState<MemoItem | null>(null);

  const [convertRow, setConvertRow] = useState<MemoItem | null>(null);
  const [convertLoading, setConvertLoading] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [convertDraft, setConvertDraft] = useState<MemoConvertDraftJson | null>(null);

  const [suggestRow, setSuggestRow] = useState<MemoItem | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestData, setSuggestData] = useState<MemoSuggestTagsJson | null>(null);
  const [suggestSelectedIds, setSuggestSelectedIds] = useState<string[]>([]);
  const [suggestNewNames, setSuggestNewNames] = useState<string[]>([]);

  const [draftSheetOpen, setDraftSheetOpen] = useState(false);
  const [draftInput, setDraftInput] = useState('');
  const [draftStyle, setDraftStyle] = useState<MemoDraftStyle>('brief');
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftResult, setDraftResult] = useState<MemoDraftFromTextJson | null>(null);

  const [imageDraftOpen, setImageDraftOpen] = useState(false);
  const [imageDraftLoading, setImageDraftLoading] = useState(false);
  const [imageDraftError, setImageDraftError] = useState<string | null>(null);
  const [imageDraft, setImageDraft] = useState<MemoDraftFromImageJson | null>(null);
  const [imageDraftRaw, setImageDraftRaw] = useState<{ b64: string; mime: string } | null>(null);

  const [dedupeRow, setDedupeRow] = useState<MemoItem | null>(null);
  const [dedupeLoading, setDedupeLoading] = useState(false);
  const [dedupeError, setDedupeError] = useState<string | null>(null);
  const [dedupeData, setDedupeData] = useState<MemoDedupeHintsJson | null>(null);

  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insightsData, setInsightsData] = useState<MemoCollectionInsightsJson | null>(null);

  const listRef = useRef<FlatList<ListRow>>(null);
  const convertingLockRef = useRef<string | null>(null);
  const prevIdsRef = useRef<Set<string> | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollYRef = useRef(0);
  const sortModeRef = useRef(sortMode);
  const searchRef = useRef(search);
  const tagFilterRef = useRef(tagFilter);
  sortModeRef.current = sortMode;
  searchRef.current = search;
  tagFilterRef.current = tagFilter;
  /** 本页生命周期内，每个标签只展开一次。离开页面后由卸载清理。 */
  const playedTagFiltersRef = useRef<Set<string>>(new Set());
  const [expandToken, setExpandToken] = useState(0);
  const { wrapLoad, resetSync } = usePageApiSync(MEMO_LIST_PAGE_KEY);
  const { withLayout } = useMemoListLayout();

  useResetMemoEnteredOnUnmount();

  useEffect(() => addMemoAiPendingAnalysisListener(setPendingAnalysisIds), []);
  useEffect(() => {
    return addMemoAiReviewSavedListener(row => {
      setItems(prev => {
        const idx = prev.findIndex(m => m.id === row.id);
        if (idx < 0) return [row, ...prev];
        return prev.map(m => (m.id === row.id ? { ...m, ...row } : m));
      });
    });
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const armHighlight = useCallback((id: string) => {
    setHighlightId(id);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightId(current => (current === id ? null : current));
    }, 600);
  }, []);

  /** 新笔记排进当前列表前 3 条、且用户不在顶部时，才滚回去看高亮。 */
  const scrollToNewMemoIfNeeded = useCallback((memos: MemoItem[], freshId: string, tags: Map<string, TagRow[]>) => {
    let pool = memos.filter(m => memoMatchesSearch(m, searchRef.current));
    const filter = tagFilterRef.current;
    if (filter === TAG_FILTER_NONE) {
      pool = pool.filter(m => !(tags.get(m.id)?.length));
    } else if (filter !== TAG_FILTER_ALL) {
      pool = pool.filter(m => (tags.get(m.id) ?? []).some(t => t.id === filter));
    }
    const sorted = sortMemos(pool, sortModeRef.current);
    const rank = sorted.findIndex(m => m.id === freshId);
    if (rank < 0 || rank >= 3) return;
    if (scrollYRef.current <= 48) return;
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    });
  }, []);

  const reload = useCallback(
    async (forceRefresh = false) => {
      setError(null);
      try {
        await wrapLoad(async () => {
          await loadProfileMemoList({ serverFallback: true });
          const [memos, tags] = await Promise.all([listMemos(), getMemoTags()]);
          const prevIds = prevIdsRef.current;
          prevIdsRef.current = new Set(memos.map(m => m.id));
          setItems(memos);
          setAllTags(tags);
          const map = await getTagsByEntityIds(
            'memo',
            memos.map(m => m.id),
          );
          setTagsByMemoId(map);

          // 首次加载没有「上一份」，不高亮全部。高亮 id 独立于这次 setItems。
          if (prevIds) {
            const fresh = memos.find(m => !prevIds.has(m.id));
            if (fresh) {
              armHighlight(fresh.id);
              scrollToNewMemoIfNeeded(memos, fresh.id, map);
            } else {
              setHighlightId(current => {
                if (current && !memos.some(m => m.id === current)) {
                  if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
                  return null;
                }
                return current;
              });
            }
          }
        }, forceRefresh);
      } catch {
        setError('加载失败，请重试');
        setItems([]);
        setAllTags([]);
        setTagsByMemoId(new Map());
      } finally {
        setLoading(false);
      }
    },
    [armHighlight, scrollToNewMemoIfNeeded, wrapLoad],
  );

  const { refreshing, onRefresh } = usePagePullRefresh(MEMO_LIST_PAGE_KEY, reload);
  usePageFocusReload(MEMO_LIST_PAGE_KEY, reload);

  const aiModalItem = useMemo(
    () => (aiModalId ? items.find(i => i.id === aiModalId) ?? null : null),
    [aiModalId, items],
  );

  const filteredItems = useMemo(() => {
    let list = items.filter(m => memoMatchesSearch(m, search));
    if (tagFilter === TAG_FILTER_NONE) {
      list = list.filter(m => !(tagsByMemoId.get(m.id)?.length));
    } else if (tagFilter !== TAG_FILTER_ALL) {
      list = list.filter(m => (tagsByMemoId.get(m.id) ?? []).some(t => t.id === tagFilter));
    }
    return list;
  }, [items, search, tagFilter, tagsByMemoId]);

  const listRows = useMemo(
    () => buildMasonryRows(filteredItems, sortMode),
    [filteredItems, sortMode],
  );

  // 首次打开，或第一次切到某个还没展开过的标签，且当前有便利贴时播一轮展开。
  // 放在 effect 里，避免渲染期间 setState 把页面打成死循环。
  useEffect(() => {
    if (loading || filteredItems.length === 0) return;
    if (playedTagFiltersRef.current.has(tagFilter)) return;
    playedTagFiltersRef.current.add(tagFilter);
    setExpandToken(token => token + 1);
  }, [filteredItems.length, loading, tagFilter]);

  const usedTags = useMemo(() => {
    const byId = new Map<string, TagRow>();
    // 筛选芯片只用备忘录域标签，不混入任务侧标签
    for (const t of allTags) byId.set(t.id, t);
    for (const list of tagsByMemoId.values()) {
      for (const t of list) {
        if (normalizeTagDomain(t.domain) === 'memo') byId.set(t.id, t);
      }
    }
    return [...byId.values()].sort((a, b) => {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return a.name.localeCompare(b.name, 'zh-CN');
    });
  }, [allTags, tagsByMemoId]);

  const runAiForMemo = useCallback(async (row: MemoItem): Promise<{ ok: true } | { ok: false; error: string }> => {
    const ctx = memoContextForAiReview(row);
    if (!ctx) return { ok: false, error: '该备忘标题与正文均为空' };
    try {
      const saved = await runMemoAiReviewOnServer(row.id);
      if (saved) {
        setItems(prev =>
          prev.map(m =>
            m.id === row.id
              ? {
                  ...m,
                  ai_evaluation: saved.ai_evaluation,
                  ai_suggestions: saved.ai_suggestions,
                  ai_review_at: saved.ai_review_at,
                }
              : m,
          ),
        );
        setAiModalExtras(saved.ai_extras ?? null);
        return { ok: true };
      }
    } catch (e) {
      if (__DEV__) console.warn('[memo-list] ai-review failed, fallback', e);
    }
    const r = await analyzeMemoReviewFromText({ memoContextText: ctx });
    if (!r.ok) return { ok: false, error: r.error };
    const saved = await setMemoAiReview(row.id, { evaluation: r.evaluation, suggestions: r.suggestions });
    if (!saved) return { ok: false, error: '保存失败' };
    setItems(prev =>
      prev.map(m =>
        m.id === row.id
          ? { ...m, ai_evaluation: r.evaluation, ai_suggestions: r.suggestions, ai_review_at: saved.ai_review_at }
          : m,
      ),
    );
    setAiModalExtras({
      ...(r.bullets?.length ? { bullets: r.bullets } : {}),
      ...(r.suggested_action ? { suggested_action: r.suggested_action } : {}),
      ...(r.draft_title ? { draft_title: r.draft_title } : {}),
    });
    return { ok: true };
  }, []);

  const openAiModal = useCallback(
    (row: MemoItem) => {
      if (!memoContextForAiReview(row)) {
        Alert.alert('内容为空', '请先为该备忘填写标题或正文。');
        return;
      }
      setAiModalExtras(null);
      setAiModalId(row.id);
    },
    [],
  );

  const aiRunLock = useRef(false);
  const onModalRegenerate = useCallback(async () => {
    if (!aiModalItem || aiModalLoading || aiRunLock.current) return;
    aiRunLock.current = true;
    setAiModalLoading(true);
    try {
      const res = await runAiForMemo(aiModalItem);
      if (!res.ok) toast.error(res.error);
    } finally {
      aiRunLock.current = false;
      setAiModalLoading(false);
    }
  }, [aiModalItem, aiModalLoading, runAiForMemo]);

  const togglePin = useCallback(async (row: MemoItem) => {
    const next = !row.is_pinned;
    try {
      const updated = await setMemoPinned(row.id, next);
      if (!updated) {
        toast.error('该备忘可能已删除');
        return;
      }
      withLayout(() => {
        setItems(prev => prev.map(m => (m.id === updated.id ? updated : m)));
      });
    } catch (e) {
      toast.error(toUserMessage(e, '操作失败，请稍后重试'));
    }
  }, [withLayout]);

  const performConvertToTodo = useCallback(
    async (row: MemoItem) => {
      if (convertingLockRef.current) return;
      convertingLockRef.current = row.id;
      setConvertingMemoId(row.id);
      try {
        const { taskId, title } = await createStandaloneTodoFromMemo(row);
        withLayout(() => {
          setItems(prev => prev.filter(m => m.id !== row.id));
        });
        setHighlightId(current => (current === row.id ? null : current));
        setAiModalId(prevId => (prevId === row.id ? null : prevId));
        Alert.alert('已转为待办', `「${title}」已加入待办列表，原备忘已删除。`, [
          { text: '知道了', style: 'cancel' },
          { text: '查看待办', onPress: () => router.push({ pathname: '/task/[id]', params: { id: taskId } }) },
        ]);
      } catch (e) {
        toast.error(toUserMessage(e, '转换失败，请稍后重试'));
      } finally {
        if (convertingLockRef.current === row.id) convertingLockRef.current = null;
        setConvertingMemoId(prev => (prev === row.id ? null : prev));
      }
    },
    [router, withLayout],
  );

  const performConvertToProject = useCallback(
    async (row: MemoItem) => {
      if (convertingLockRef.current) return;
      convertingLockRef.current = row.id;
      setConvertingMemoId(row.id);
      try {
        const { projectId, name } = await createProjectFromMemoInInbox(row);
        withLayout(() => {
          setItems(prev => prev.filter(m => m.id !== row.id));
        });
        setHighlightId(current => (current === row.id ? null : current));
        setAiModalId(prevId => (prevId === row.id ? null : prevId));
        Alert.alert('已转为项目', `「${name}」已加入收集箱，原备忘已删除。`, [
          { text: '知道了', style: 'cancel' },
          {
            text: '查看项目',
            onPress: () => router.push({ pathname: '/edit-project', params: { id: projectId } }),
          },
        ]);
      } catch (e) {
        if (e instanceof Error && e.message === 'duplicate_name') {
          toast.warn('已有同名项目，请修改备忘标题后再转换。');
        } else {
          toast.error(toUserMessage(e, '转换失败，请稍后重试'));
        }
      } finally {
        if (convertingLockRef.current === row.id) convertingLockRef.current = null;
        setConvertingMemoId(prev => (prev === row.id ? null : prev));
      }
    },
    [router, withLayout],
  );

  const onDeleteMemo = useCallback((row: MemoItem) => {
    const title = memoListPreviewTitle(row);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Alert.alert('删除备忘', `确定删除「${title}」？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteMemo(row.id);
              withLayout(() => {
                setItems(prev => prev.filter(i => i.id !== row.id));
              });
              setHighlightId(current => (current === row.id ? null : current));
              setAiModalId(prevId => (prevId === row.id ? null : prevId));
              toast.success('已删除');
            } catch (e) {
              toast.error(toUserMessage(e, '删除失败，请稍后重试'));
            }
          })();
        },
      },
    ]);
  }, [withLayout]);

  const openNewMemo = useCallback(() => {
    router.push({ pathname: '/memo-edit/[id]', params: { id: 'new' } });
  }, [router]);

  const openAiDraftSheet = useCallback(() => {
    setDraftInput('');
    setDraftStyle('brief');
    setDraftError(null);
    setDraftResult(null);
    setDraftSheetOpen(true);
  }, []);

  const runImageDraft = useCallback(async (b64: string, mime: string) => {
    setImageDraftLoading(true);
    setImageDraftError(null);
    setImageDraft(null);
    setImageDraftRaw({ b64, mime });
    try {
      const r = await analyzeMemoDraftFromImage({
        imageBase64: b64,
        imageMimeType: mime,
      });
      if (!r.ok) {
        setImageDraftError(r.error);
        return;
      }
      setImageDraft(r.data);
    } finally {
      setImageDraftLoading(false);
    }
  }, []);

  const openPhotoMemo = useCallback(() => {
    void (async () => {
      const pick = async () => {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          toast.warn('需要相册权限');
          return;
        }
        return ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.85,
          base64: true,
        });
      };
      const camPerm = await ImagePicker.requestCameraPermissionsAsync();
      Alert.alert('拍照建备忘', '选择图片来源', [
        { text: '取消', style: 'cancel' },
        {
          text: '相册',
          onPress: () => {
            void (async () => {
              const result = await pick();
              if (!result || result.canceled || !result.assets[0]?.base64) {
                if (result && !result.canceled) toast.warn('无法读取图片数据');
                return;
              }
              const asset = result.assets[0];
              setImageDraftOpen(true);
              await runImageDraft(asset.base64!, asset.mimeType?.trim() || 'image/jpeg');
            })();
          },
        },
        {
          text: '拍照',
          onPress: () => {
            void (async () => {
              if (!camPerm.granted) {
                toast.warn('需要相机权限');
                return;
              }
              const result = await ImagePicker.launchCameraAsync({
                quality: 0.85,
                base64: true,
              });
              if (result.canceled || !result.assets[0]?.base64) {
                if (!result.canceled) toast.warn('无法读取图片数据');
                return;
              }
              const asset = result.assets[0];
              setImageDraftOpen(true);
              await runImageDraft(asset.base64!, asset.mimeType?.trim() || 'image/jpeg');
            })();
          },
        },
      ]);
    })();
  }, [runImageDraft]);

  const runDedupe = useCallback(
    async (row: MemoItem) => {
      setDedupeLoading(true);
      setDedupeError(null);
      setDedupeData(null);
      try {
        const ctx = memoContextForAiReview(row);
        if (!ctx) {
          setDedupeError('备忘内容为空');
          return;
        }
        const candidates = pickCandidatesForDedupe(items, row.id).map(m =>
          buildMemoAiSummaryItem(m, tagsByMemoId.get(m.id)),
        );
        const r = await analyzeMemoDedupeHints({
          memoContextText: ctx,
          currentMemoId: row.id,
          candidates,
        });
        if (!r.ok) {
          setDedupeError(r.error);
          return;
        }
        setDedupeData(r.data);
      } finally {
        setDedupeLoading(false);
      }
    },
    [items, tagsByMemoId],
  );

  const openDedupe = useCallback(
    (row: MemoItem) => {
      setDedupeRow(row);
      void runDedupe(row);
    },
    [runDedupe],
  );

  const runInsights = useCallback(async () => {
    setInsightsLoading(true);
    setInsightsError(null);
    setInsightsData(null);
    try {
      const recent = pickRecentMemosForInsights(items);
      if (recent.length === 0) {
        setInsightsError('近 7 天暂无备忘');
        return;
      }
      const memos = recent.map(m => buildMemoAiSummaryItem(m, tagsByMemoId.get(m.id)));
      const r = await analyzeMemoCollectionInsights({
        periodLabel: '近 7 天',
        memos,
      });
      if (!r.ok) {
        setInsightsError(r.error);
        return;
      }
      setInsightsData(r.data);
    } finally {
      setInsightsLoading(false);
    }
  }, [items, tagsByMemoId]);

  const openInsights = useCallback(() => {
    setInsightsOpen(true);
    void runInsights();
  }, [runInsights]);

  const runConvertDraft = useCallback(async (row: MemoItem) => {
    setConvertLoading(true);
    setConvertError(null);
    setConvertDraft(null);
    try {
      const ctx = memoContextForAiReview(row);
      if (!ctx) {
        setConvertError('备忘内容为空');
        return;
      }
      const aiSummary = [row.ai_evaluation, row.ai_suggestions].filter(Boolean).join('\n').slice(0, 800);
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
      setConvertDraft(seedConvertDraftFromMemo(row, r.data));
    } finally {
      setConvertLoading(false);
    }
  }, []);

  const openSmartConvert = useCallback(
    (row: MemoItem) => {
      setConvertRow(row);
      void runConvertDraft(row);
    },
    [runConvertDraft],
  );

  const runSuggestTags = useCallback(
    async (row: MemoItem) => {
      setSuggestLoading(true);
      setSuggestError(null);
      setSuggestData(null);
      setSuggestSelectedIds([]);
      setSuggestNewNames([]);
      try {
        const ctx = memoContextForAiReview(row);
        if (!ctx) {
          setSuggestError('备忘内容为空');
          return;
        }
        const catalog = allTags.map(t => ({ id: t.id, name: t.name }));
        const existing = await getTagIdsByEntity('memo', row.id);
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
        setSuggestNewNames([]);
      } finally {
        setSuggestLoading(false);
      }
    },
    [allTags],
  );

  const openSuggestTags = useCallback(
    (row: MemoItem) => {
      setSuggestRow(row);
      void runSuggestTags(row);
    },
    [runSuggestTags],
  );

  const confirmSuggestTags = useCallback(async () => {
    if (!suggestRow) return;
    try {
      const existing = await getTagIdsByEntity('memo', suggestRow.id);
      const next = new Set(existing);
      for (const id of suggestSelectedIds) next.add(id);
      for (const name of suggestNewNames) {
        const trimmed = name.trim();
        if (!trimmed) continue;
        const dup = allTags.find(t => t.name.trim().toLowerCase() === trimmed.toLowerCase());
        if (dup) {
          next.add(dup.id);
          continue;
        }
        const tagId = makeTimestampEntityId('ptag_', 8);
        await createMemoTag({ id: tagId, name: trimmed.slice(0, 20), color: '#64748B' });
        next.add(tagId);
      }
      await setMemoTagIds(suggestRow.id, [...next]);
      const map = await getTagsByEntityIds(
        'memo',
        items.map(m => m.id),
      );
      setTagsByMemoId(map);
      const tags = await getMemoTags();
      setAllTags(tags);
      setSuggestRow(null);
      toast.success('已更新标签');
    } catch (e) {
      toast.error(toUserMessage(e, '挂标签失败'));
    }
  }, [allTags, items, suggestNewNames, suggestRow, suggestSelectedIds]);

  const generateDraftFromText = useCallback(async () => {
    setDraftLoading(true);
    setDraftError(null);
    try {
      const r = await analyzeMemoDraftFromText({ text: draftInput, style: draftStyle });
      if (!r.ok) {
        setDraftError(r.error);
        setDraftResult(null);
        return;
      }
      setDraftResult(r.data);
    } finally {
      setDraftLoading(false);
    }
  }, [draftInput, draftStyle]);

  const useDraftIntoEditor = useCallback(
    (d: MemoDraftFromTextJson) => {
      setDraftSheetOpen(false);
      router.push({
        pathname: '/memo-edit/[id]',
        params: { id: 'new', title: d.title, body: d.body_plain },
      });
    },
    [router],
  );

  const openRowActions = useCallback((row: MemoItem) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setActionRow(row);
  }, []);

  const openRow = useCallback(
    (row: MemoItem) => {
      router.push({ pathname: '/memo-view/[id]', params: { id: row.id } });
    },
    [router],
  );

  const applyTagFilter = useCallback(
    (next: string) => {
      withLayout(() => setTagFilter(next));
    },
    [withLayout],
  );

  const applySortMode = useCallback(
    (next: MemoSortMode) => {
      withLayout(() => setSortMode(next));
    },
    [withLayout],
  );

  const filteredEmpty = Boolean(search || tagFilter !== TAG_FILTER_ALL);

  return {
    actionRow,
    aiModalExtras,
    aiModalId,
    aiModalItem,
    aiModalLoading,
    aiRunLock,
    allTags,
    applySortMode,
    applyTagFilter,
    armHighlight,
    colors,
    confirmSuggestTags,
    convertDraft,
    convertError,
    convertLoading,
    convertRow,
    convertingLockRef,
    convertingMemoId,
    dedupeData,
    dedupeError,
    dedupeLoading,
    dedupeRow,
    draftError,
    draftInput,
    draftLoading,
    draftResult,
    draftSheetOpen,
    draftStyle,
    error,
    expandToken,
    filteredEmpty,
    filteredItems,
    generateDraftFromText,
    highlightId,
    highlightTimerRef,
    imageDraft,
    imageDraftError,
    imageDraftLoading,
    imageDraftOpen,
    imageDraftRaw,
    ink,
    insets,
    insightsData,
    insightsError,
    insightsLoading,
    insightsOpen,
    isDark,
    items,
    line,
    listRef,
    listRows,
    loading,
    muted,
    onDeleteMemo,
    onModalRegenerate,
    onRefresh,
    openAiDraftSheet,
    openAiModal,
    openDedupe,
    openInsights,
    openNewMemo,
    openPhotoMemo,
    openRow,
    openRowActions,
    openSmartConvert,
    openSuggestTags,
    pendingAnalysisIds,
    performConvertToProject,
    performConvertToTodo,
    playedTagFiltersRef,
    prevIdsRef,
    primary,
    refreshing,
    reload,
    resetSync,
    router,
    runAiForMemo,
    runConvertDraft,
    runDedupe,
    runImageDraft,
    runInsights,
    runSuggestTags,
    scrollToNewMemoIfNeeded,
    scrollYRef,
    search,
    searchRef,
    secondary,
    setActionRow,
    setAiModalExtras,
    setAiModalId,
    setAiModalLoading,
    setAllTags,
    setConvertDraft,
    setConvertError,
    setConvertLoading,
    setConvertRow,
    setConvertingMemoId,
    setDedupeData,
    setDedupeError,
    setDedupeLoading,
    setDedupeRow,
    setDraftError,
    setDraftInput,
    setDraftLoading,
    setDraftResult,
    setDraftSheetOpen,
    setDraftStyle,
    setError,
    setExpandToken,
    setHighlightId,
    setImageDraft,
    setImageDraftError,
    setImageDraftLoading,
    setImageDraftOpen,
    setImageDraftRaw,
    setInsightsData,
    setInsightsError,
    setInsightsLoading,
    setInsightsOpen,
    setItems,
    setLoading,
    setPendingAnalysisIds,
    setSearch,
    setSortMenuVisible,
    setSortMode,
    setSuggestData,
    setSuggestError,
    setSuggestLoading,
    setSuggestNewNames,
    setSuggestRow,
    setSuggestSelectedIds,
    setTagFilter,
    setTagsByMemoId,
    sortMenuVisible,
    sortMode,
    sortModeRef,
    suggestData,
    suggestError,
    suggestLoading,
    suggestNewNames,
    suggestRow,
    suggestSelectedIds,
    tagFilter,
    tagFilterRef,
    tagsByMemoId,
    togglePin,
    useDraftIntoEditor,
    usedTags,
    wall,
    withLayout,
    wrapLoad,
  };
}
