/**
 * useMemoEditScreen（2.I.8）：无 JSX。
 */
import { memoPagePaper, memoPaperColor } from '@/hooks/memo/memo-paper-tokens';
import type { MemoRichBodyInputHandle } from '@/components/memo/memo-rich-body-input';
import { memoWallTone } from '@/hooks/memo/memo-wall-tone';
import { useAppTheme } from '@/hooks/use-app-theme';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  emptyMemoEditModel,
  updateMemoEditModelPlain,
  type MemoEditModel,
  type MemoFormatAction,
} from '@/lib/memo/memo-format';
import { forgetUnusedMemoUploads, uploadMemoImage } from '@/hooks/bridges/memo-images';
import {
  editModelToRichDoc,
  MEMO_BODY_MAX_BYTES,
  parseMemoBody,
  richDocToEditModel,
  serializeEditModelToBody,
  serializeRichDoc,
} from '@/hooks/bridges/memo-richdoc';
import {
  createMemo,
  getMemo,
  memoBodyByteLength,
  MEMO_TITLE_MAX,
  updateMemo,
} from '@/hooks/bridges/memos';
import { getTagIdsByEntity, getMemoTags } from '@/hooks/memo/memo-list-entity-writes';
import type { TagRow } from '@/lib/repositories/tags/tag.types';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

const MIN_EDITOR = 168;

type MeasureInWindowHost = {
  measureInWindow: (cb: (x: number, y: number, width: number, height: number) => void) => void;
};

function keyboardTopFromEvent(screenY: number, height: number): number {
  if (screenY > 0) return screenY;
  return Dimensions.get('screen').height - height;
}

function normalizeId(raw: string | string[] | undefined): string {
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && raw[0]) return raw[0];
  return '';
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
  } = useLocalSearchParams<{ id: string; title?: string; body?: string }>();
  const id = normalizeId(idParam);
  const isNew = id === 'new';
  const prefillTitle = typeof titleParam === 'string' ? titleParam.trim() : '';
  const prefillBody = typeof bodyParam === 'string' ? bodyParam.trim() : '';
  const { colors, isDark } = useAppTheme();
  const wall = useMemo(() => memoWallTone(isDark), [isDark]);
  const pagePaper = useMemo(
    () => memoPagePaper(memoPaperColor(id || 'new', isDark), isDark),
    [id, isDark],
  );
  const sheetRef = useRef<MeasureInWindowHost | null>(null);
  const sheetBoxRef = useRef({ y: 0, height: 0 });
  const metaHeightRef = useRef(0);
  const keyboardTopRef = useRef<number | null>(null);
  const [slots, setSlots] = useState<{ editor: number; metaMax: number } | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const recomputeSlots = useCallback(() => {
    const { y, height } = sheetBoxRef.current;
    const metaH = metaHeightRef.current;
    if (height <= 0 || metaH <= 0) return;
    const keyboardTop = keyboardTopRef.current;
    const limit = keyboardTop == null ? y + height : Math.min(y + height, keyboardTop);
    const room = Math.max(0, limit - y);
    const metaMax = Math.max(88, Math.round(room - MIN_EDITOR));
    const usedMeta = Math.min(metaH, metaMax);
    const editor = Math.max(MIN_EDITOR, Math.round(room - usedMeta));
    setSlots(prev => (prev && prev.editor === editor && prev.metaMax === metaMax ? prev : { editor, metaMax }));
  }, []);

  const measureSheet = useCallback(() => {
    sheetRef.current?.measureInWindow((_x, y, _w, height) => {
      if (height <= 0) return;
      sheetBoxRef.current = { y, height };
      recomputeSlots();
    });
  }, [recomputeSlots]);

  useEffect(() => {
    const showEvents = Platform.OS === 'ios'
      ? (['keyboardWillShow', 'keyboardDidShow'] as const)
      : (['keyboardDidShow'] as const);
    const hideEvents = Platform.OS === 'ios'
      ? (['keyboardWillHide', 'keyboardDidHide'] as const)
      : (['keyboardDidHide'] as const);
    let timer: ReturnType<typeof setTimeout> | null = null;
    const align = (screenY: number, height: number) => {
      keyboardTopRef.current = keyboardTopFromEvent(screenY, height);
      setKeyboardOpen(true);
      measureSheet();
      requestAnimationFrame(measureSheet);
      if (timer) clearTimeout(timer);
      timer = setTimeout(measureSheet, 80);
    };
    const showSubs = showEvents.map(eventName =>
      Keyboard.addListener(eventName, event => {
        align(event.endCoordinates.screenY, event.endCoordinates.height);
      }),
    );
    const hideSubs = hideEvents.map(eventName =>
      Keyboard.addListener(eventName, () => {
        keyboardTopRef.current = null;
        setKeyboardOpen(false);
        measureSheet();
        requestAnimationFrame(measureSheet);
      }),
    );
    return () => {
      if (timer) clearTimeout(timer);
      showSubs.forEach(sub => sub.remove());
      hideSubs.forEach(sub => sub.remove());
    };
  }, [measureSheet]);

  const editorRef = useRef<MemoRichBodyInputHandle>(null);
  const uploadedUrisRef = useRef<string[]>([]);
  const [title, setTitle] = useState('');
  const [bodyModel, setBodyModel] = useState<MemoEditModel>(emptyMemoEditModel);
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
    () => memoBodyByteLength(serializeRichDoc(editModelToRichDoc(bodyModel))),
    [bodyModel],
  );
  const overLimit = bodyBytes > MEMO_BODY_MAX_BYTES;

  const reload = useCallback(async () => {
    setLoading(true);
    setTagsLoading(true);
    setError(null);
    try {
      const tags = await getMemoTags();
      setAllTags(tags);
      setTagsLoading(false);

      if (isNew) {
        setSelectedTagIds([]);
        setPinned(false);
        if (prefillTitle) setTitle(prefillTitle.slice(0, 80));
        if (prefillBody) {
          setBodyModel(updateMemoEditModelPlain(emptyMemoEditModel(), prefillBody));
        }
        return;
      }

      if (!id) return;
      const row = await getMemo(id);
      if (!row) {
        setError('该备忘可能已删除');
        return;
      }
      setTitle(row.title);
      setBodyModel(richDocToEditModel(parseMemoBody(row.body)) as MemoEditModel);
      setPinned(Boolean(row.is_pinned));
      const selected = await getTagIdsByEntity('memo', id);
      const memoTagIdSet = new Set(tags.map(t => t.id));
      setSelectedTagIds(selected.filter(sid => memoTagIdSet.has(sid)));
    } catch {
      setError('加载失败，请重试');
    } finally {
      setLoading(false);
      setTagsLoading(false);
    }
  }, [id, isNew, prefillBody, prefillTitle]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const onFormatAction = useCallback(async (action: MemoFormatAction) => {
    let extras: { imageUri?: string } | undefined;
    if (action === 'image') {
      try {
        const uri = await pickMemoImageUri(isNew ? null : id);
        if (!uri) return;
        uploadedUrisRef.current.push(uri);
        extras = { imageUri: uri };
      } catch (e) {
        toast.error(toUserMessage(e, '图片上传失败'));
        return;
      }
    }
    editorRef.current?.applyFormat(action, extras);
  }, [id, isNew]);

  const onBodyModelChange = useCallback((next: MemoEditModel) => {
    setBodyModel(next);
  }, []);

  const onNeedSelection = useCallback(() => {
    toast.warn('请先选中文字再设置格式');
  }, []);

  const onSave = useCallback(async () => {
    if (saving || savingRef.current) return;
    savingRef.current = true;
    const t = title.trim();
    if (!t && !bodyModel.plain.trim()) {
      savingRef.current = false;
      toast.warn('请填写标题或正文');
      return;
    }
    let body: string;
    try {
      body = serializeEditModelToBody(bodyModel);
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
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [bodyModel, id, isNew, pinned, router, saving, selectedTagIds, title]);

  const missingId = !id || (!isNew && id === '');

  return {
    MEMO_BODY_MAX_BYTES,
    MEMO_TITLE_MAX,
    allTags,
    bodyBytes,
    bodyModel,
    colors,
    editorRef,
    error,
    id,
    isDark,
    isNew,
    keyboardOpen,
    loading,
    measureSheet,
    metaHeightRef,
    missingId,
    onBodyModelChange,
    onFormatAction,
    onNeedSelection,
    onSave,
    overLimit,
    pagePaper,
    pinned,
    recomputeSlots,
    reload,
    router,
    saving,
    selectedTagIds,
    setBodyModel,
    setPinned,
    setSelectedTagIds,
    setTitle,
    setTitleFocused,
    sheetRef,
    slots,
    tagsLoading,
    title,
    titleFocused,
    wall,
  };
}
