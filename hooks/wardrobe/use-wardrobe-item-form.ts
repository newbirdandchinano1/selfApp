/**
 * 衣橱单品表单：手动填表与写库。ItemForm 壳只渲染。
 */
import {
  formatYmdDisplay,
  guessColorSwatch,
  normalizePurchasedOn,
  optionValuesFor,
  promptWardrobeImageSource,
} from '@/hooks/wardrobe/wardrobe-editors-helpers';
import { createStyles } from '@/hooks/wardrobe/wardrobe-editors-styles';
import type { WardrobeEditor } from '@/components/wardrobe/wardrobe-editors/types';
import { isUncategorizedCategory } from '@/hooks/bridges/repositories/wardrobe/wardrobe.types';
import { toast } from '@/lib/app-feedback/toast-events';
import {
  createWardrobeItem,
  defaultArtKeyForCategoryName,
  updateWardrobeItem,
} from '@/hooks/bridges/repositories/wardrobe/wardrobe-writes';
import {
  bindWardrobeItemImages,
  ensureWardrobeItemRemoteImages,
  pickWardrobeLocalImage,
  prepareWardrobeImagesFromLocal,
  releaseReplacedWardrobeImages,
  type WardrobeImageSource,
} from '@/hooks/bridges/wardrobe-images';
import { useWardrobeTheme } from '@/hooks/use-wardrobe-theme';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

export type WardrobeItemFormProps = {
  editor: Extract<WardrobeEditor, { type: 'item' }>;
  busy: boolean;
  setBusy: (v: boolean) => void;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};

export function useWardrobeItemForm({
  editor,
  busy,
  setBusy,
  onClose,
  onSaved,
}: WardrobeItemFormProps) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  /** 「未分类」仅作删分类后的归宿，表单里不可选手选 */
  const selectableCategories = useMemo(
    () => editor.categories.filter((c) => !isUncategorizedCategory(c.name)),
    [editor.categories],
  );
  const seasonDefaults = useMemo(
    () => optionValuesFor(editor.options, 'season'),
    [editor.options],
  );
  const [name, setName] = useState(editor.item?.name ?? '');
  const [categoryId, setCategoryId] = useState(() => {
    const preferred = editor.item?.category_id || editor.categoryId || '';
    const preferredMeta = editor.categories.find((c) => c.id === preferred);
    if (preferredMeta && !isUncategorizedCategory(preferredMeta.name)) return preferred;
    // 编辑态：单品已在未分类时保留现状，仅禁止再选回未分类
    if (editor.mode === 'edit' && preferred) return preferred;
    return selectableCategories[0]?.id ?? '';
  });
  const [season, setSeason] = useState(() => {
    if (editor.item?.season) return editor.item.season.replace(/\s*\/\s*/g, '/');
    if (editor.mode !== 'create') return '';
    return seasonDefaults.find((s) => s === '四季') ?? seasonDefaults[0] ?? '';
  });
  const [color, setColor] = useState(editor.item?.color === '—' ? '' : editor.item?.color ?? '');
  const [brand, setBrand] = useState(editor.item?.brand === '—' ? '' : editor.item?.brand ?? '');
  const [price, setPrice] = useState(
    editor.item?.price_yuan != null
      ? String(editor.item.price_yuan)
      : editor.item?.price
        ? String(Number(editor.item.price.replace(/[^\d.]/g, '')) || '')
        : '',
  );
  const [fit, setFit] = useState(editor.item?.fit === '—' ? '' : editor.item?.fit ?? '');
  const [purchasedOn, setPurchasedOn] = useState(editor.item?.purchased_on ?? '');
  const [note, setNote] = useState(editor.item?.note ?? '');
  const [imageUri, setImageUri] = useState(
    editor.seedImageUri?.trim() || editor.item?.image_uri || '',
  );
  const [cutoutUri, setCutoutUri] = useState(
    editor.seedCutoutUri?.trim() || editor.item?.cutout_uri || '',
  );
  const [noteImageUri, setNoteImageUri] = useState(editor.item?.note_image_uri ?? '');
  const [imageBusy, setImageBusy] = useState(false);
  const [picker, setPicker] = useState<'category' | 'season' | 'color' | 'brand' | 'fit' | null>(
    null,
  );
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  useEffect(() => {
    if (!categoryId && selectableCategories[0]) setCategoryId(selectableCategories[0].id);
  }, [categoryId, selectableCategories]);

  const categoryName = editor.categories.find((c) => c.id === categoryId)?.name ?? '';
  const colorSwatch = guessColorSwatch(color, w.pine);
  const hasCutout = Boolean(cutoutUri.trim());
  const heroPreviewUri = cutoutUri.trim() || imageUri.trim();
  const seasonValues = useMemo(
    () => optionValuesFor(editor.options, 'season', season),
    [editor.options, season],
  );
  const colorValues = useMemo(
    () => optionValuesFor(editor.options, 'color', color),
    [editor.options, color],
  );
  const fitValues = useMemo(
    () => optionValuesFor(editor.options, 'fit', fit),
    [editor.options, fit],
  );
  const brandValues = useMemo(
    () => optionValuesFor(editor.options, 'brand', brand),
    [editor.options, brand],
  );

  const applyHeroFromSource = useCallback(async (source: WardrobeImageSource) => {
    if (imageBusy) return;
    setImageBusy(true);
    try {
      const picked = await pickWardrobeLocalImage(source);
      if (!picked.ok) {
        if (picked.reason === 'permission') {
          toast.info(source === 'camera' ? '需要相机权限才能拍照' : '需要相册权限才能选图');
        }
        return;
      }
      const prepared = await prepareWardrobeImagesFromLocal(picked.uri);
      setImageUri(prepared.imageUri);
      setCutoutUri(prepared.cutoutUri ?? '');
      if (prepared.cutoutApplied) {
        toast.info('已完成抠图');
      } else {
        toast.info('已导入原图（当前环境暂不可用抠图）');
      }
    } catch (e) {
      toast.info(e instanceof Error ? e.message : '选图失败');
    } finally {
      setImageBusy(false);
    }
  }, [imageBusy]);

  const pickHero = useCallback(() => {
    if (imageBusy || busy) return;
    promptWardrobeImageSource((source) => {
      void applyHeroFromSource(source);
    });
  }, [applyHeroFromSource, busy, imageBusy]);

  const pickNoteImage = useCallback(async () => {
    if (imageBusy || busy) return;
    const picked = await pickWardrobeLocalImage('library');
    if (!picked.ok) {
      if (picked.reason === 'permission') toast.info('需要相册权限才能选图');
      return;
    }
    setNoteImageUri(picked.uri);
  }, [busy, imageBusy]);

  const submit = async () => {
    if (busy || imageBusy) return;
    setBusy(true);
    try {
      const catMeta = editor.categories.find((c) => c.id === categoryId);
      if (editor.mode === 'create') {
        if (!catMeta || isUncategorizedCategory(catMeta.name)) {
          toast.info('请选择分类');
          return;
        }
      }
      const catName = catMeta?.name ?? '未分类';
      const priceYuan = price.trim() ? Number(price.trim()) : null;
      const purchased = normalizePurchasedOn(purchasedOn);
      const itemId = editor.mode === 'edit' ? editor.item?.id : undefined;
      const remote = await ensureWardrobeItemRemoteImages({
        itemId,
        image_uri: imageUri.trim() || undefined,
        cutout_uri: cutoutUri.trim() || undefined,
        note_image_uri: noteImageUri.trim() || undefined,
      });

      if (editor.mode === 'edit' && editor.item) {
        await releaseReplacedWardrobeImages(
          {
            image_uri: editor.item.image_uri,
            cutout_uri: editor.item.cutout_uri,
            note_image_uri: editor.item.note_image_uri,
          },
          remote,
        );
      }

      const payload = {
        closet_id: editor.closetId,
        category_id: categoryId,
        name,
        brand,
        color,
        season: season.replace(/\s+/g, ''),
        price_yuan: priceYuan != null && Number.isFinite(priceYuan) ? priceYuan : null,
        fit,
        purchased_on: purchased,
        note,
        image_uri: remote.image_uri,
        /** 编辑时显式传空串以清掉旧抠图 */
        cutout_uri: remote.cutout_uri ?? (editor.mode === 'edit' ? '' : undefined),
        note_image_uri: remote.note_image_uri ?? (editor.mode === 'edit' ? '' : undefined),
        art_key: defaultArtKeyForCategoryName(catName),
      };
      const res =
        editor.mode === 'edit' && editor.item
          ? await updateWardrobeItem(editor.item.id, payload)
          : await createWardrobeItem(payload);
      if (!res.ok) {
        toast.info(res.error || '保存失败');
        return;
      }
      if (res.id) {
        await bindWardrobeItemImages(res.id, remote);
      }
      toast.info(editor.mode === 'edit' ? '单品已更新' : '单品已添加');
      await onSaved();
      onClose();
    } catch (e) {
      toast.info(e instanceof Error ? e.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };


  return {
    applyHeroFromSource,
    brand,
    brandValues,
    busy,
    categoryId,
    categoryName,
    color,
    colorSwatch,
    colorValues,
    cutoutUri,
    datePickerOpen,
    editor,
    fit,
    fitValues,
    hasCutout,
    heroPreviewUri,
    imageBusy,
    imageUri,
    name,
    note,
    noteImageUri,
    onClose,
    onSaved,
    pickHero,
    pickNoteImage,
    picker,
    price,
    purchasedOn,
    season,
    seasonDefaults,
    seasonValues,
    selectableCategories,
    setBrand,
    setBusy,
    setCategoryId,
    setColor,
    setCutoutUri,
    setDatePickerOpen,
    setFit,
    setImageBusy,
    setImageUri,
    setName,
    setNote,
    setNoteImageUri,
    setPicker,
    setPrice,
    setPurchasedOn,
    setSeason,
    styles,
    submit,
    w,
  };
}
