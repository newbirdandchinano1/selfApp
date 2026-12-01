/**
 * 拼图编辑器：状态 / 托盘 / 保存写库。CollageEditor 壳只渲染。
 */
import {
  COLLAGE_PATTERNS,
  COLLAGE_RATIOS,
  COLLAGE_RATIO_NAMES,
  COLLAGE_SEASONS,
  COLLAGE_STICKER_CATALOG,
  COLLAGE_SWATCHES,
  COLLAGE_TONES,
  clampPct,
  collageUid,
  fitArtboardSize,
  defaultCollagePhoto,
  hydrateCollageRuntime,
  serializeCollageExtra,
  type CollageBgSub,
  type CollageCaption,
  type CollagePiece,
  type CollagePhoto,
  type CollagePhotoKind,
  type CollageRatio,
  type CollageSticker,
  type CollageStickerType,
  type CollageTool,
} from '@/hooks/wardrobe/collage-model';
import type { WardrobeItem, WardrobeOutfit } from '@/components/wardrobe/data';
import { toast } from '@/lib/app-feedback/toast-events';
import { toUserMessage } from '@/lib/app-feedback/to-user-message';
import {
  bindWardrobeCollagePhoto,
  pickWardrobeLocalImage,
  prepareWardrobeImagesFromLocal,
  uploadWardrobeCollagePhoto,
  type WardrobeImageSource,
} from '@/hooks/bridges/wardrobe-images';
import {
  createWardrobeOutfit,
  updateWardrobeOutfit,
} from '@/hooks/bridges/repositories/wardrobe/wardrobe-writes';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CE, EASE, SPRING, clampScale, pad2 } from '@/hooks/wardrobe/collage-editor-helpers';
import type { CollageEditorProps, DragKey } from '@/components/wardrobe/collage-editor/types';

export function useCollageEditor({
  visible,
  closetId,
  items,
  occasions,
  outfit,
  seedItemIds,
  seedPhotoUri,
  onClose,
  onSaved,
}: CollageEditorProps) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const enterOp = useRef(new Animated.Value(0)).current;
  const enterY = useRef(new Animated.Value(26)).current;
  const trayH = useRef(new Animated.Value(0)).current;
  const saveOp = useRef(new Animated.Value(0)).current;
  const saveY = useRef(new Animated.Value(36)).current;
  const shineX = useRef(new Animated.Value(-20)).current;

  const [ratio, setRatio] = useState<CollageRatio>('1:1');
  const [bg, setBg] = useState('stripeBlue');
  const [photo, setPhoto] = useState<CollagePhoto>(() => hydrateCollageRuntime(null, []).photo);
  const [caption, setCaption] = useState<CollageCaption>(() => hydrateCollageRuntime(null, []).caption);
  const [pieces, setPieces] = useState<CollagePiece[]>([]);
  const [stickers, setStickers] = useState<CollageSticker[]>([]);
  const [selected, setSelected] = useState<DragKey | null>(null);
  const [tool, setTool] = useState<CollageTool>('');
  const [sub, setSub] = useState<CollageBgSub>('bg');
  const [trayOpen, setTrayOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  /** 打开保存 Sheet 后延迟武装遮罩，避免「完成」同一次触摸穿透立刻关掉 */
  const [saveBackdropArmed, setSaveBackdropArmed] = useState(false);
  const [editorTip, setEditorTip] = useState<string | null>(null);
  const editorTipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [boardBox, setBoardBox] = useState({ w: 318, h: 318 });
  const [wrapSize, setWrapSize] = useState({ w: 360, h: 400 });
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [tagsText, setTagsText] = useState('通勤, 温柔, 针织');
  const [occasionId, setOccasionId] = useState('');
  const [seasons, setSeasons] = useState<string[]>(['秋']);
  const boardSizeRef = useRef(boardBox);
  boardSizeRef.current = boardBox;

  const itemById = useCallback(
    (id: string) => items.find((it) => it.id === id),
    [items],
  );

  const resetFromProps = useCallback(() => {
    const runtime = hydrateCollageRuntime(
      outfit?.collage ?? null,
      outfit?.items?.length ? outfit.items : seedItemIds ?? [],
      outfit?.name,
    );
    const seedUri = seedPhotoUri?.trim() || '';
    const photoSeeded =
      !outfit && seedUri
        ? defaultCollagePhoto('custom', seedUri)
        : runtime.photo;
    setRatio(runtime.ratio);
    setBg(runtime.bg);
    setPhoto(photoSeeded);
    setCaption(runtime.caption);
    setPieces(runtime.items);
    setStickers(runtime.stickers);
    setSelected(photoSeeded.kind === 'custom' ? 'photo' : null);
    setTool('');
    setSub('bg');
    setTrayOpen(false);
    setSaveOpen(false);
    setName(outfit?.name ?? '');
    setNote(outfit?.note || '记录今天的配色与层次，留一点松弛感。');
    setTagsText((runtime.tags ?? ['通勤', '温柔', '针织']).join(', '));
    setSeasons(runtime.seasons?.length ? runtime.seasons : ['秋']);
    const occ =
      occasions.find((o) => o.name === outfit?.occasion)?.id ?? occasions[0]?.id ?? '';
    setOccasionId(occ);
  }, [occasions, outfit, seedItemIds, seedPhotoUri]);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      resetFromProps();
      enterOp.setValue(0);
      enterY.setValue(26);
      Animated.parallel([
        Animated.timing(enterOp, { toValue: 1, duration: 380, easing: EASE, useNativeDriver: true }),
        Animated.timing(enterY, { toValue: 0, duration: 620, easing: EASE, useNativeDriver: true }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(enterOp, { toValue: 0, duration: 320, easing: EASE, useNativeDriver: true }),
        Animated.timing(enterY, { toValue: 26, duration: 420, easing: EASE, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    Animated.timing(trayH, {
      toValue: trayOpen ? 1 : 0,
      duration: trayOpen ? 500 : 360,
      easing: EASE,
      useNativeDriver: false,
    }).start();
  }, [trayH, trayOpen]);

  const showEditorTip = useCallback((message: string) => {
    if (editorTipTimer.current) clearTimeout(editorTipTimer.current);
    setEditorTip(message);
    editorTipTimer.current = setTimeout(() => {
      editorTipTimer.current = null;
      setEditorTip(null);
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (editorTipTimer.current) clearTimeout(editorTipTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!saveOpen) {
      setSaveBackdropArmed(false);
      return;
    }
    setSaveBackdropArmed(false);
    saveOp.setValue(0);
    saveY.setValue(36);
    Animated.parallel([
      Animated.timing(saveOp, { toValue: 1, duration: 320, easing: EASE, useNativeDriver: true }),
      Animated.timing(saveY, { toValue: 0, duration: 550, easing: SPRING, useNativeDriver: true }),
    ]).start();
    const arm = setTimeout(() => setSaveBackdropArmed(true), 360);
    return () => clearTimeout(arm);
  }, [saveOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(3100),
        Animated.timing(shineX, { toValue: 240, duration: 900, easing: EASE, useNativeDriver: true }),
        Animated.timing(shineX, { toValue: -20, duration: 0, useNativeDriver: true }),
        Animated.delay(1400),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shineX]);

  useEffect(() => {
    const next = fitArtboardSize(wrapSize.w, wrapSize.h, ratio);
    setBoardBox({ w: next.width, h: next.height });
  }, [ratio, wrapSize.h, wrapSize.w]);

  const onWrapLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setWrapSize({ w: width, h: height });
  };

  const openTray = (next: CollageTool, nextSub?: CollageBgSub, force = false) => {
    const subVal = next === 'background' ? nextSub || 'bg' : 'bg';
    if (!force && trayOpen && tool === next && (!nextSub || sub === subVal)) {
      setTrayOpen(false);
      setTool('');
      return;
    }
    setTool(next);
    setSub(subVal);
    setTrayOpen(true);
  };

  const closeTray = () => {
    setTrayOpen(false);
    setTool('');
    setSub('bg');
  };

  const onMove = useCallback((key: DragKey, nx: number, ny: number) => {
    if (key === 'photo') setPhoto((p) => ({ ...p, x: nx, y: ny }));
    else if (key === 'caption') setCaption((c) => ({ ...c, x: nx, y: ny }));
    else if (key.startsWith('item:')) {
      const uid = key.slice(5);
      setPieces((list) => list.map((p) => (p.uid === uid ? { ...p, x: nx, y: ny } : p)));
    } else if (key.startsWith('sticker:')) {
      const uid = key.slice(8);
      setStickers((list) => list.map((s) => (s.uid === uid ? { ...s, x: nx, y: ny } : s)));
    }
  }, []);

  const onScale = useCallback((key: DragKey, next: number) => {
    const scale = clampScale(next);
    if (key === 'photo') setPhoto((p) => ({ ...p, scale }));
    else if (key.startsWith('item:')) {
      const uid = key.slice(5);
      setPieces((list) => list.map((p) => (p.uid === uid ? { ...p, scale } : p)));
    }
  }, []);

  const onRemove = useCallback((key: DragKey) => {
    if (key === 'photo') setPhoto(defaultCollagePhoto('none'));
    else if (key === 'caption') setCaption((c) => ({ ...c, text: '' }));
    else if (key.startsWith('item:')) {
      const uid = key.slice(5);
      setPieces((list) => list.filter((p) => p.uid !== uid));
    } else if (key.startsWith('sticker:')) {
      const uid = key.slice(8);
      setStickers((list) => list.filter((s) => s.uid !== uid));
    }
    setSelected(null);
  }, []);

  const clearPhoto = useCallback(() => {
    setPhoto(defaultCollagePhoto('none'));
    setSelected(null);
  }, []);

  const applyPhotoFromSource = useCallback(
    async (source: WardrobeImageSource) => {
      if (photoBusy) return;
      setPhotoBusy(true);
      try {
        const picked = await pickWardrobeLocalImage(source);
        if (!picked.ok) {
          if (picked.reason === 'permission') {
            toast.info(source === 'camera' ? '需要相机权限才能拍照' : '需要相册权限才能选图');
          }
          return;
        }
        const prepared = await prepareWardrobeImagesFromLocal(picked.uri);
        const uri = prepared.cutoutUri?.trim() || prepared.imageUri;
        setPhoto((prev) => ({
          ...defaultCollagePhoto('custom', uri),
          x: prev.kind === 'none' ? 70 : prev.x,
          y: prev.kind === 'none' ? 32 : prev.y,
          rot: prev.kind === 'none' ? 2 : prev.rot,
          scale: prev.kind === 'none' ? 1 : prev.scale,
        }));
        setSelected('photo');
        if (prepared.cutoutApplied) {
          toast.info('已完成抠图，可拖动或双指缩放');
        } else {
          toast.info('已加入原图（当前环境暂不可用抠图）');
        }
      } catch (e) {
        toast.error(toUserMessage(e, '导入照片失败'));
      } finally {
        setPhotoBusy(false);
      }
    },
    [photoBusy],
  );

  const promptPhotoSource = useCallback(() => {
    Alert.alert('导入照片', undefined, [
      { text: '拍照', onPress: () => void applyPhotoFromSource('camera') },
      { text: '从相册选择', onPress: () => void applyPhotoFromSource('library') },
      { text: '取消', style: 'cancel' },
    ]);
  }, [applyPhotoFromSource]);

  const handleDone = () => {
    if (!pieces.length) {
      // Modal 盖住根级 Toast，提示改在编辑器内展示
      showEditorTip('请先加入至少一件单品');
      openTray('items', undefined, true);
      return;
    }
    closeTray();
    setSaveOpen(true);
  };

  const handleClose = () => {
    setSaveOpen(false);
    closeTray();
    onClose(outfit ? { reopenOutfitId: outfit.id } : undefined);
  };

  const toggleSeason = (value: string) => {
    if (value === '四季') {
      setSeasons(['四季']);
      return;
    }
    setSeasons((prev) => {
      let next = prev.filter((s) => s !== '四季');
      if (next.includes(value)) next = next.filter((s) => s !== value);
      else next = [...next, value];
      return next.length ? next : [value];
    });
  };

  const submit = async () => {
    if (busy) return;
    if (!pieces.length) {
      toast.info('请先加入至少一件单品');
      return;
    }
    const itemIds = [...new Set(pieces.map((p) => p.id))];
    const tags = tagsText
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean);
    const saveName = name.trim() || '未命名搭配';
    const saveNote = note.trim() || '在拼图里保存的一套新搭配。';
    setBusy(true);
    try {
      let photoToSave = photo;
      if (photo.kind === 'custom' && photo.uri?.trim()) {
        const remoteUri = await uploadWardrobeCollagePhoto({
          localUri: photo.uri,
          outfitId: outfit?.id,
        });
        photoToSave = { ...photo, kind: 'custom', uri: remoteUri };
        setPhoto(photoToSave);
      } else if (photo.kind === 'custom') {
        photoToSave = defaultCollagePhoto('none');
      }

      const extra = serializeCollageExtra({
        ratio,
        bg,
        photo: photoToSave,
        caption,
        items: pieces,
        stickers,
        seasons,
        tags,
      });

      const res = outfit
        ? await updateWardrobeOutfit(outfit.id, {
            name: saveName,
            note: saveNote,
            occasion_id: occasionId || null,
            item_ids: itemIds,
            extra_data: extra,
          })
        : await createWardrobeOutfit({
            closet_id: closetId,
            name: saveName,
            note: saveNote,
            occasion_id: occasionId || null,
            item_ids: itemIds,
            extra_data: extra,
          });
      if (!res.ok) {
        toast.info(res.error || '保存失败');
        return;
      }
      const id = res.id || outfit?.id;
      if (!id) {
        toast.info('保存失败');
        return;
      }
      if (photoToSave.kind === 'custom' && photoToSave.uri) {
        await bindWardrobeCollagePhoto(id, photoToSave.uri);
      }
      toast.info(`搭配已保存：${saveName}`);
      setSaveOpen(false);
      await onSaved(id);
      onClose({ reopenOutfitId: id });
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败'));
    } finally {
      setBusy(false);
    }
  };

  const tone = COLLAGE_TONES[caption.tone] || COLLAGE_TONES[0];
  const subLabel = `COLLAGE · ${outfit?.name || 'NEW LOOK'}`;

  if (!mounted) {
    return { mounted: false as const };
  }

  return {
    mounted: true as const,
    applyPhotoFromSource,
    bg,
    boardBox,
    boardSizeRef,
    busy,
    caption,
    clearPhoto,
    closeTray,
    closetId,
    editorTip,
    editorTipTimer,
    enterOp,
    enterY,
    handleClose,
    handleDone,
    insets,
    itemById,
    items,
    name,
    note,
    occasionId,
    occasions,
    onClose,
    onMove,
    onRemove,
    onSaved,
    onScale,
    onWrapLayout,
    openTray,
    outfit,
    photo,
    photoBusy,
    pieces,
    promptPhotoSource,
    ratio,
    resetFromProps,
    saveBackdropArmed,
    saveOp,
    saveOpen,
    saveY,
    seasons,
    seedItemIds,
    seedPhotoUri,
    selected,
    setBg,
    setBoardBox,
    setBusy,
    setCaption,
    setEditorTip,
    setMounted,
    setName,
    setNote,
    setOccasionId,
    setPhoto,
    setPhotoBusy,
    setPieces,
    setRatio,
    setSaveBackdropArmed,
    setSaveOpen,
    setSeasons,
    setSelected,
    setStickers,
    setSub,
    setTagsText,
    setTool,
    setTrayOpen,
    setWrapSize,
    shineX,
    showEditorTip,
    stickers,
    sub,
    subLabel,
    submit,
    tagsText,
    toggleSeason,
    tone,
    tool,
    trayH,
    trayOpen,
    visible,
    wrapSize,
  };
}
