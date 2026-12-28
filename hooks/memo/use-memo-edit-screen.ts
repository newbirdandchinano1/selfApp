/**
 * useMemoEditScreen（2.I.8）：无 JSX。
 * 正文状态为 RichDoc；编辑器内部为 TipTap。
 */
import { memoPagePaper, memoPaperColor } from '@/hooks/memo/memo-paper-tokens';
import type { MemoRichBodyInputHandle } from '@/components/memo/memo-rich-body-input';
import { memoWallTone } from '@/hooks/memo/memo-wall-tone';
import { useAppTheme } from '@/hooks/use-app-theme';
import { toast, toUserMessage } from '@/lib/app-feedback';
import type { MemoFormatAction } from '@/lib/memo/memo-format';
import { forgetUnusedMemoUploads, uploadMemoImage } from '@/hooks/bridges/memo-images';
import {
  emptyRichDoc,
  MEMO_BODY_MAX_BYTES,
  parseMemoBody,
  plainTextFromRichDoc,
  serializeRichDoc,
  type MemoRichDoc,
} from '@/hooks/bridges/memo-richdoc';
import {
  createMemo,
  getMemo,
  memoBodyByteLength,
  MEMO_TITLE_MAX,
  updateMemo,
} from '@/hooks/bridges/memos';
import { getTagIdsByEntity, getMemoTags } from '@/hooks/memo/memo-list-entity-writes';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import type { TagRow } from '@/lib/repositories/tags/tag.types';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MEMO_EDIT_PAGE_KEY = 'memo-edit';

function normalizeId(raw: string | string[] | undefined): string {
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && raw[0]) return raw[0];
  return '';
}

function plainTextToRichDoc(text: string): MemoRichDoc {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  return {
    ...emptyRichDoc(),
    doc: {
      blocks: lines.map((line) => ({
        type: 'paragraph' as const,
        runs: [{ text: line, marks: [] }],
      })),
    },
  };
}

async function pickMemoImageUri(memoId: string | null): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    toast.warn('需要相册权限才能插入图片');
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.88,
  });
  if (result.canceled || !result.assets[0]?.uri) return null;
  const saved = await uploadMemoImage({
    localUri: result.assets[0].uri,
    memoId,
  });
  return saved.uri;
}

export type MemoEditScreenModel = ReturnType<typeof useMemoEditScreen>;

export function useMemoEditScreen() {
  const router = useRouter();
  const {
    id: idParam,
    title: titleParam,
    body: bodyParam,
    tagIds: tagIdsParam,
  } = useLocalSearchParams<{ id: string; title?: string; body?: string; tagIds?: string }>();
  const id = normalizeId(idParam);
  const isNew = id === 'new';
  const prefillTitle = typeof titleParam === 'string' ? titleParam.trim() : '';
  const prefillBody = typeof bodyParam === 'string' ? bodyParam.trim() : '';
  const prefillTagIds = useMemo(() => {
    const raw = typeof tagIdsParam === 'string' ? tagIdsParam : Array.isArray(tagIdsParam) ? tagIdsParam[0] : '';
    if (!raw?.trim()) return [] as string[];
    return raw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }, [tagIdsParam]);
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { notifyAncestorsDataChanged } = usePageApiSync(MEMO_EDIT_PAGE_KEY);
  const wall = useMemo(() => memoWallTone(isDark), [isDark]);
  const pagePaper = useMemo(
    () => memoPagePaper(memoPaperColor(id || 'new', isDark), isDark),
    [id, isDark],
  );

  /** 键盘高度：整页垫底，纸面整体上移，避免 WebView 溢出纸外 */
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = (event: { endCoordinates: { height: number } }) => {
      setKeyboardHeight(Math.max(0, event.endCoordinates.height));
    };
    const onHide = () => setKeyboardHeight(0);
    const subShow = Keyboard.addListener(showEvent, onShow);
    const subHide = Keyboard.addListener(hideEvent, onHide);
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);
  const keyboardBottomPad =
    keyboardHeight > 0
      ? Math.max(8, keyboardHeight - (Platform.OS === 'ios' ? insets.bottom : 0))
      : 0;

  const editorRef = useRef<MemoRichBodyInputHandle>(null);
  const uploadedUrisRef = useRef<string[]>([]);
  /** 已加载过正文的实体键；再 focus 只刷标签，避免相册回前台把未保存文字冲掉 */
  const bodyLoadedKeyRef = useRef<string | null>(null);
  const pickingImageRef = useRef(false);
  const [title, setTitle] = useState('');
  const [bodyDoc, setBodyDoc] = useState<MemoRichDoc>(emptyRichDoc);
  /** 仅 reload/外部重置时递增，防止编辑回写触发编辑器 setContent */
  const [docEpoch, setDocEpoch] = useState(0);
  const [allTags, setAllTags] = useState<TagRow[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [tagsLoading, setTagsLoading] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [titleFocused, setTitleFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const bodyBytes = useMemo(
    () => memoBodyByteLength(serializeRichDoc(bodyDoc)),
    [bodyDoc],
  );
  const overLimit = bodyBytes > MEMO_BODY_MAX_BYTES;

  const reload = useCallback(async (opts?: { forceBody?: boolean }) => {
    const entityKey = isNew ? 'new' : id;
    const keepLocalBody =
      !opts?.forceBody && bodyLoadedKeyRef.current === entityKey && Boolean(entityKey);

    if (!keepLocalBody) setLoading(true);
    setTagsLoading(true);
    setError(null);
    try {
      const tags = await getMemoTags();
      setAllTags(tags);
      setTagsLoading(false);

      if (keepLocalBody) {
        // 相册 / 标签管理返回：只刷新可选标签列表，保留未保存正文
        return;
      }

      if (isNew) {
        const memoTagIdSet = new Set(tags.map(t => t.id));
        setSelectedTagIds(prefillTagIds.filter(sid => memoTagIdSet.has(sid)));
        setPinned(false);
        if (prefillTitle) setTitle(prefillTitle.slice(0, 80));
        else setTitle('');
        if (prefillBody) {
          setBodyDoc(plainTextToRichDoc(prefillBody));
        } else {
          setBodyDoc(emptyRichDoc());
        }
        setDocEpoch(e => e + 1);
        bodyLoadedKeyRef.current = entityKey;
        return;
      }

      if (!id) return;
      const row = await getMemo(id);
      if (!row) {
        setError('该备忘可能已删除');
        return;
      }
      setTitle(row.title);
      setBodyDoc(parseMemoBody(row.body));
      setDocEpoch(e => e + 1);
      setPinned(Boolean(row.is_pinned));
      const selected = await getTagIdsByEntity('memo', id);
      const memoTagIdSet = new Set(tags.map(t => t.id));
      setSelectedTagIds(selected.filter(sid => memoTagIdSet.has(sid)));
      bodyLoadedKeyRef.current = entityKey;
    } catch {
      setError('加载失败，请重试');
    } finally {
      setLoading(false);
      setTagsLoading(false);
    }
  }, [id, isNew, prefillBody, prefillTagIds, prefillTitle]);

  useEffect(() => {
    bodyLoadedKeyRef.current = null;
  }, [id, isNew]);

  useFocusEffect(
    useCallback(() => {
      if (pickingImageRef.current) return;
      void reload();
    }, [reload]),
  );

  const onFormatAction = useCallback(async (action: MemoFormatAction) => {
    let extras: { imageUri?: string } | undefined;
    if (action === 'image') {
      pickingImageRef.current = true;
      try {
        const uri = await pickMemoImageUri(isNew ? null : id);
        if (!uri) return;
        uploadedUrisRef.current.push(uri);
        extras = { imageUri: uri };
      } catch (e) {
        toast.error(toUserMessage(e, '图片上传失败'));
        return;
      } finally {
        // 等 focus 回潮过后再清，避免刚回前台又整页 reload
        setTimeout(() => {
          pickingImageRef.current = false;
        }, 600);
      }
    }
    editorRef.current?.applyFormat(action, extras);
  }, [id, isNew]);

  const onBodyDocChange = useCallback((next: MemoRichDoc) => {
    setBodyDoc(next);
  }, []);

  const onSave = useCallback(async () => {
    if (saving || savingRef.current) return;
    savingRef.current = true;
    const t = title.trim();
    const plain = plainTextFromRichDoc(bodyDoc).trim();
    if (!t && !plain) {
      savingRef.current = false;
      toast.warn('请填写标题或正文');
      return;
    }
    let body: string;
    try {
      body = serializeRichDoc(bodyDoc);
      if (memoBodyByteLength(body) > MEMO_BODY_MAX_BYTES) {
        throw new Error('正文过大');
      }
    } catch (e) {
      savingRef.current = false;
      toast.error(toUserMessage(e, '正文过大或格式无效'));
      return;
    }
    setSaving(true);
    try {
      if (isNew) {
        await createMemo({
          title,
          body,
          tagIds: selectedTagIds,
          is_pinned: pinned,
        });
      } else {
        const ok = await updateMemo(id, {
          title,
          body,
          tagIds: selectedTagIds,
          is_pinned: pinned,
        });
        if (!ok) {
          toast.error('该备忘可能已删除');
          setSaving(false);
          return;
        }
      }
      toast.success('已保存');
      await forgetUnusedMemoUploads(uploadedUrisRef.current, body);
      uploadedUrisRef.current = [];
      notifyAncestorsDataChanged();
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [bodyDoc, id, isNew, notifyAncestorsDataChanged, pinned, router, saving, selectedTagIds, title]);

  const missingId = !id || (!isNew && id === '');

  return {
    MEMO_BODY_MAX_BYTES,
    MEMO_TITLE_MAX,
    allTags,
    bodyBytes,
    bodyDoc,
    docEpoch,
    colors,
    editorRef,
    error,
    id,
    isDark,
    isNew,
    keyboardBottomPad,
    loading,
    missingId,
    onBodyDocChange,
    onFormatAction,
    onSave,
    overLimit,
    pagePaper,
    pinned,
    reload: () => reload({ forceBody: true }),
    router,
    saving,
    selectedTagIds,
    setPinned,
    setSelectedTagIds,
    setTitle,
    setTitleFocused,
    tagsLoading,
    title,
    titleFocused,
    wall,
  };
}
