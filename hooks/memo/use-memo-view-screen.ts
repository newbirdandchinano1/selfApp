/**
 * useMemoViewScreen（2.I.8）：无 JSX。
 */
import { memoWallTone } from '@/hooks/memo/memo-wall-tone';
import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  getMemo,
  memoListPreviewTitle,
  setMemoPinned,
  type MemoItem,
} from '@/hooks/bridges/memos';
import {
  getMemoTags,
  getTagsByEntity,
} from '@/hooks/memo/memo-list-entity-writes';
import type { TagRow } from '@/lib/repositories/tags/tag.types';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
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
  const [viewportHeight, setViewportHeight] = useState(0);
  const pageMinHeight = Math.max(360, (viewportHeight || windowHeight - insets.top - 96) - 36);

  const [row, setRow] = useState<MemoItem | null>(null);
  const [tags, setTags] = useState<TagRow[]>([]);
  const [tagNoteTag, setTagNoteTag] = useState<TagRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [pinning, setPinning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trackedId, setTrackedId] = useState(id);
  const rowRef = useRef(row);
  rowRef.current = row;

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
          const [linked] = await Promise.all([
            getTagsByEntity('memo', id),
            getMemoTags(),
          ]);
          setTags(linked);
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

  const missingId = !id;

  const openTagNote = useCallback((tag: TagRow) => {
    setTagNoteTag(tag);
  }, []);

  return {
    colors,
    displayTitle,
    error,
    id,
    insets,
    isDark,
    loading,
    missingId,
    onTogglePin,
    openTagNote,
    pageMinHeight,
    pinning,
    refreshControl,
    reload,
    router,
    row,
    setLoading,
    setTagNoteTag,
    setViewportHeight,
    tagNoteTag,
    tags,
    wall,
  };
}
