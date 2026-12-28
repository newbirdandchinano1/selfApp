/**
 * memo-list 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
import {
  useMemoListLayout,
  useResetMemoEnteredOnUnmount,
} from '@/hooks/memo/use-memo-list-motion';
import { memoWallTone } from '@/hooks/memo/memo-wall-tone';
import { useAppTheme } from '@/hooks/use-app-theme';
import { createProjectFromMemoInInbox } from '@/lib/memo/memo-to-project';
import { createStandaloneTodoFromMemo } from '@/lib/memo/memo-to-task';
import {
  deleteMemo,
  listMemos,
  memoListPreviewTitle,
  memoMatchesSearch,
  setMemoPinned,
  sortMemos,
  type MemoItem,
  type MemoSortMode,
} from '@/lib/memo/memos';
import {
  getMemoTags,
  getTagsByEntityIds,
  loadProfileMemoList,
  normalizeTagDomain,
} from '@/hooks/memo/memo-list-entity-writes';
import type { TagRow } from '@/lib/repositories/tags/tag.types';
import * as Haptics from 'expo-haptics';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { plainTextFromBody } from '@/lib/memo-richdoc/plain-text';

const MEMO_LIST_PAGE_KEY = 'memo-list';
const TAG_FILTER_ALL = '__all__';
const TAG_FILTER_NONE = '__none__';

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

  const [items, setItems] = useState<MemoItem[]>([]);
  const [allTags, setAllTags] = useState<TagRow[]>([]);
  const [tagsByMemoId, setTagsByMemoId] = useState<Map<string, TagRow[]>>(() => new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState(TAG_FILTER_ALL);
  const [sortMode, setSortMode] = useState<MemoSortMode>('updated');
  const [sortMenuVisible, setSortMenuVisible] = useState(false);

  const [convertingMemoId, setConvertingMemoId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [actionRow, setActionRow] = useState<MemoItem | null>(null);
  const [tagNoteTag, setTagNoteTag] = useState<TagRow | null>(null);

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
          await loadProfileMemoList();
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

  const { refreshControl } = usePagePullRefresh(MEMO_LIST_PAGE_KEY, reload);
  usePageFocusReload(MEMO_LIST_PAGE_KEY, reload);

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

  useEffect(() => {
    if (loading || filteredItems.length === 0) return;
    if (playedTagFiltersRef.current.has(tagFilter)) return;
    playedTagFiltersRef.current.add(tagFilter);
    setExpandToken(token => token + 1);
  }, [filteredItems.length, loading, tagFilter]);

  const usedTags = useMemo(() => {
    const byId = new Map<string, TagRow>();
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
    const params: { id: string; tagIds?: string } = { id: 'new' };
    // 当前筛在具体标签上时，新建自带该标签
    if (tagFilter !== TAG_FILTER_ALL && tagFilter !== TAG_FILTER_NONE) {
      params.tagIds = tagFilter;
    }
    router.push({ pathname: '/memo-edit/[id]', params });
  }, [router, tagFilter]);

  const openTagNote = useCallback((tag: TagRow) => {
    setTagNoteTag(tag);
  }, []);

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
    TAG_FILTER_ALL,
    TAG_FILTER_NONE,
    actionRow,
    applySortMode,
    applyTagFilter,
    colors,
    convertingMemoId,
    error,
    expandToken,
    filteredEmpty,
    highlightId,
    ink,
    insets,
    isDark,
    line,
    listRef,
    listRows,
    loading,
    muted,
    onDeleteMemo,
    openNewMemo,
    openRow,
    openRowActions,
    performConvertToProject,
    performConvertToTodo,
    primary,
    refreshControl,
    reload,
    resetSync,
    router,
    scrollYRef,
    search,
    setActionRow,
    setSearch,
    setSortMenuVisible,
    sortMenuVisible,
    sortMode,
    tagFilter,
    tagNoteTag,
    tagsByMemoId,
    timeInside,
    togglePin,
    openTagNote,
    setTagNoteTag,
    usedTags,
    wall,
  };
}
