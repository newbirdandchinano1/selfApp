/**
 * 衣橱主屏：加载/写库/Tab 动画编排。WardrobeScreen 壳只渲染。
 */
import type { ClosetLayout, ClosetSort, SeasonFilter, WardrobeCategory, WardrobeItem, WardrobeOutfit, WardrobeTab } from '@/hooks/bridges/repositories/wardrobe/wardrobe.types';
import { isUncategorizedCategory } from '@/hooks/bridges/repositories/wardrobe/wardrobe.types';
import { OCCASIONS } from '@/hooks/wardrobe/wardrobe-occasions';
import type { AiWearCommentTarget } from '@/components/wardrobe/ai-wear-comment-sheet';
import { type WardrobeEditor } from '@/components/wardrobe/wardrobe-editors';
import { type SheetContent } from '@/components/wardrobe/overlays';
import { useWardrobeFonts } from '@/hooks/wardrobe/use-wardrobe-fonts';
import { FOLD_MOTION_EASE, FOLD_MOTION_SPRING } from '@/hooks/fold-motion';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { beginApiLoading, endApiLoading } from '@/hooks/bridges/api-loading-tracker';
import { toast } from '@/lib/app-feedback/toast-events';
import {
  fetchAndCacheWardrobe,
  fetchWardrobeWearWeek,
  loadWardrobeMineWearExtras,
  loadWardrobeScreenData,
  recordWardrobeItemWear,
  recordWardrobeOutfitWear,
  type WardrobeWearWeek,
} from '@/hooks/bridges/repositories/wardrobe/wardrobe';
import {
  fetchItemWearHistory28,
  listLocalCategoryMeta,
  listLocalClosetMeta,
  listLocalOccasionMeta,
  listLocalOptions,
  loadLocalBodyProfile,
  resolveCategoryIdByName,
} from '@/hooks/bridges/repositories/wardrobe/wardrobe-writes';
import {
  pickWardrobeLocalImage,
  prepareWardrobeImagesFromLocal,
  type WardrobeImageSource,
} from '@/hooks/bridges/wardrobe-images';
import { useWardrobeTheme } from '@/hooks/use-wardrobe-theme';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  LayoutChangeEvent,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createStyles } from '@/hooks/wardrobe/wardrobe-screen-styles';
import { TAB_META, TABS, type WardrobeScreenProps } from '@/hooks/wardrobe/wardrobe-screen-types';

export function useWardrobeScreen({ onBack, initialTab }: WardrobeScreenProps) {
  const insets = useSafeAreaInsets();
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  const { ready: fontsReady } = useWardrobeFonts();
  const [tab, setTab] = useState<WardrobeTab>(() =>
    initialTab && TABS.includes(initialTab) ? initialTab : 'closet',
  );
  const [prevTab, setPrevTab] = useState<WardrobeTab | null>(null);
  const [layout, setLayout] = useState<ClosetLayout>('card');
  const [sort, setSort] = useState<ClosetSort>('recent');
  const [season, setSeason] = useState<SeasonFilter>('all');
  const [occasion, setOccasion] = useState('全部');
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [outfits, setOutfits] = useState<WardrobeOutfit[]>([]);
  const outfitsRef = useRef<WardrobeOutfit[]>([]);
  outfitsRef.current = outfits;
  const [categories, setCategories] = useState<WardrobeCategory[]>([]);
  const [occasionNames, setOccasionNames] = useState<string[]>(() => [...OCCASIONS]);
  const [closetId, setClosetId] = useState('wcloset_default');
  const [categoryMeta, setCategoryMeta] = useState<{ id: string; name: string }[]>([]);
  const [occasionMeta, setOccasionMeta] = useState<{ id: string; name: string }[]>([]);
  const [closetMeta, setClosetMeta] = useState<
    { id: string; name: string; is_default: number; created_at?: string | null; item_count?: number }[]
  >([]);
  const [optionRows, setOptionRows] = useState<{ id: string; kind: string; value: string }[]>([]);
  const [bodyPairs, setBodyPairs] = useState<[string, string][]>([]);
  const [bodyProfile, setBodyProfile] = useState<Record<string, unknown> | null>(null);
  const [wearHistory28, setWearHistory28] = useState<boolean[] | null>(null);
  const [wearWeek, setWearWeek] = useState<WardrobeWearWeek | null>(null);
  const [wornThisMonth, setWornThisMonth] = useState(0);
  const [sparkDayCounts, setSparkDayCounts] = useState<number[]>(() => Array.from({ length: 8 }, () => 0));
  const [outfitSort, setOutfitSort] = useState<'recent' | 'wear' | 'occasion'>('recent');
  const [dataReady, setDataReady] = useState(false);
  const [editor, setEditor] = useState<WardrobeEditor | null>(null);
  const [collage, setCollage] = useState<{
    outfit: WardrobeOutfit | null;
    seedItemIds?: string[];
    /** 拍照上传：抠图或原图本地 URI，写入拼图 photo */
    seedPhotoUri?: string;
  } | null>(null);

  const [layoutPop, setLayoutPop] = useState(false);
  const [createPop, setCreatePop] = useState(false);
  const [createHint, setCreateHint] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sheet, setSheet] = useState<SheetContent>(null);
  const [suggestTodayOpen, setSuggestTodayOpen] = useState(false);
  const [suggestOutfitOpen, setSuggestOutfitOpen] = useState(false);
  const [suggestOutfitSeeds, setSuggestOutfitSeeds] = useState<string[] | undefined>();
  const [idleInsightsOpen, setIdleInsightsOpen] = useState(false);
  const [wearCommentTarget, setWearCommentTarget] = useState<AiWearCommentTarget | null>(null);
  const [similarTargetId, setSimilarTargetId] = useState<string | null>(null);

  const [titleSwap, setTitleSwap] = useState(false);
  const [title, setTitle] = useState(TAB_META.closet.title);
  const [sub, setSub] = useState(TAB_META.closet.sub);

  const dockWidth = useRef(0);
  const dockIndX = useRef(new Animated.Value(0)).current;
  const fabRotate = useRef(new Animated.Value(0)).current;
  const fabScale = useRef(new Animated.Value(1)).current;
  const enterX = useRef(new Animated.Value(0)).current;
  const enterOp = useRef(new Animated.Value(1)).current;
  const leaveX = useRef(new Animated.Value(0)).current;
  const leaveOp = useRef(new Animated.Value(0)).current;
  /** 避免快速连点时闭包读到过期 tab */
  const tabRef = useRef<WardrobeTab>(tab);
  tabRef.current = tab;
  /** 切换代数：丢弃被打断的动画回调与标题定时器，防止 enterX 卡在 26 */
  const switchGenRef = useRef(0);
  const tabAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const titleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const closePops = useCallback(() => {
    setLayoutPop(false);
    setCreatePop(false);
    setCreateHint(null);
  }, []);

  const refreshMeta = useCallback(async (activeClosetId: string) => {
    const [cats, occs, closets, opts, profile, mineWear] = await Promise.all([
      listLocalCategoryMeta(activeClosetId),
      listLocalOccasionMeta(),
      listLocalClosetMeta(),
      listLocalOptions(),
      loadLocalBodyProfile(activeClosetId),
      loadWardrobeMineWearExtras(activeClosetId),
    ]);
    setCategoryMeta(cats.map((c) => ({ id: c.id, name: c.name })));
    setOccasionMeta(occs.map((o) => ({ id: o.id, name: o.name })));
    setClosetMeta(
      closets.map((c) => ({
        id: c.id,
        name: c.name,
        is_default: c.is_default,
        created_at: c.created_at,
        item_count: c.item_count,
      })),
    );
    setOptionRows(opts);
    setBodyProfile(profile);
    setWornThisMonth(mineWear.wornThisMonth);
    setSparkDayCounts(mineWear.sparkDayCounts);
    const fmt = (v: unknown, unit: string) =>
      v == null || v === '' ? '—' : `${v}${unit ? ` ${unit}` : ''}`;
    setBodyPairs([
      ['身高', fmt(profile?.height_cm, 'cm')],
      ['体重', fmt(profile?.weight_kg, 'kg')],
      ['肩宽', fmt(profile?.shoulder_cm, 'cm')],
      ['胸围', fmt(profile?.bust_cm, 'cm')],
      ['腰围', fmt(profile?.waist_cm, 'cm')],
      ['臀围', fmt(profile?.hip_cm, 'cm')],
      ['腿长', fmt(profile?.inseam_cm, 'cm')],
      ['脚长', fmt(profile?.foot_mm, 'mm')],
      ['上装', fmt(profile?.size_top, '')],
      ['下装', fmt(profile?.size_bottom, '')],
      ['鞋码', fmt(profile?.size_shoe, '')],
    ]);
  }, []);

  const applyScreenData = useCallback(
    async (data: Awaited<ReturnType<typeof loadWardrobeScreenData>>) => {
      setClosetId(data.closetId);
      setItems(data.items);
      setOutfits(data.outfits);
      setCategories(data.categories);
      setOccasionNames(data.occasionNames.length > 1 ? data.occasionNames : [...OCCASIONS]);
      setSub(
        tabRef.current === 'closet'
          ? `WARDROBE · ${data.itemCount} ITEMS`
          : tabRef.current === 'outfits'
            ? `OUTFITS · ${data.outfitCount} LOOKS`
            : TAB_META.mine.sub,
      );
      await refreshMeta(data.closetId);
    },
    [refreshMeta],
  );

  const reloadWearWeek = useCallback(async (activeClosetId: string) => {
    try {
      const week = await fetchWardrobeWearWeek({ closet_id: activeClosetId });
      setWearWeek(week);
      return week;
    } catch (e) {
      if (__DEV__) console.warn('[wardrobe-screen] wear week failed', e);
      return null;
    }
  }, []);

  const reloadLocal = useCallback(async () => {
    const data = await loadWardrobeScreenData(closetId);
    await applyScreenData(data);
    await reloadWearWeek(data.closetId);
    return data;
  }, [applyScreenData, closetId, reloadWearWeek]);

  const refreshFromNetwork = useCallback(async () => {
    try {
      const cached = await fetchAndCacheWardrobe({ closet_id: closetId });
      const next = await loadWardrobeScreenData(cached.closetId);
      await applyScreenData(next);
      // 走 wear/week（含上周对比）；bootstrap.wear_week 仅作兜底缓存字段
      await reloadWearWeek(cached.closetId);
    } catch (e) {
      if (__DEV__) console.warn('[wardrobe-screen] refresh failed', e);
      await reloadLocal();
    }
  }, [applyScreenData, closetId, reloadLocal, reloadWearWeek]);

  const { refreshing, onRefresh } = usePullToRefresh(refreshFromNetwork);
  const refreshControl = useMemo(
    () => (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={onRefresh}
        colors={[w.pine]}
        tintColor={w.pine}
        progressBackgroundColor={w.card}
      />
    ),
    [onRefresh, refreshing, w.card, w.pine],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const local = await loadWardrobeScreenData();
        if (!cancelled) {
          await applyScreenData(local);
          await reloadWearWeek(local.closetId);
          setDataReady(true);
        }
        const cached = await fetchAndCacheWardrobe({ closet_id: local.closetId });
        if (cancelled) return;
        const next = await loadWardrobeScreenData(cached.closetId);
        await applyScreenData(next);
        await reloadWearWeek(cached.closetId);
      } catch (e) {
        if (__DEV__) console.warn('[wardrobe-screen] load failed', e);
        if (!cancelled) setDataReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyScreenData, reloadWearWeek]);

  useEffect(() => {
    return () => {
      tabAnimRef.current?.stop();
      if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
    };
  }, []);

  useEffect(() => {
    Animated.timing(fabRotate, {
      toValue: createPop ? 1 : 0,
      duration: 450,
      easing: FOLD_MOTION_SPRING,
      useNativeDriver: true,
    }).start();
  }, [createPop, fabRotate]);

  useEffect(() => {
    Animated.timing(fabScale, {
      toValue: tab === 'mine' ? 0 : 1,
      duration: 320,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    }).start();
  }, [fabScale, tab]);

  const switchTab = useCallback(
    (next: WardrobeTab) => {
      if (next === tabRef.current) return;
      const from = tabRef.current;
      tabRef.current = next;
      closePops();

      const gen = ++switchGenRef.current;
      setPrevTab(from);
      setTab(next);

      const index = TABS.indexOf(next);
      const slot = dockWidth.current > 0 ? (dockWidth.current - 10) / 3 : 0;
      Animated.timing(dockIndX, {
        toValue: index * slot,
        duration: 580,
        easing: FOLD_MOTION_SPRING,
        useNativeDriver: true,
      }).start();

      // 先停掉上一轮，避免并行动画叠在同一组 Shared Value 上
      tabAnimRef.current?.stop();
      leaveX.stopAnimation();
      leaveOp.stopAnimation();
      enterX.stopAnimation();
      enterOp.stopAnimation();

      leaveX.setValue(0);
      leaveOp.setValue(1);
      enterX.setValue(26);
      enterOp.setValue(0);

      const anim = Animated.parallel([
        Animated.timing(leaveX, { toValue: -24, duration: 340, easing: FOLD_MOTION_EASE, useNativeDriver: true }),
        Animated.timing(leaveOp, { toValue: 0, duration: 280, easing: FOLD_MOTION_EASE, useNativeDriver: true }),
        Animated.timing(enterX, { toValue: 0, duration: 420, easing: FOLD_MOTION_EASE, useNativeDriver: true }),
        Animated.timing(enterOp, { toValue: 1, duration: 340, easing: FOLD_MOTION_EASE, useNativeDriver: true }),
      ]);
      tabAnimRef.current = anim;
      anim.start(() => {
        if (switchGenRef.current !== gen) return;
        // 当前页必须落在 translateX:0，否则会「整体偏右、左侧空白」
        enterX.setValue(0);
        enterOp.setValue(1);
        leaveOp.setValue(0);
        leaveX.setValue(0);
        setPrevTab(null);
      });

      if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
      setTitleSwap(true);
      titleTimerRef.current = setTimeout(() => {
        if (switchGenRef.current !== gen) return;
        setTitle(TAB_META[next].title);
        setSub(
          next === 'closet'
            ? `WARDROBE · ${items.length} ITEMS`
            : next === 'outfits'
              ? `OUTFITS · ${outfits.length} LOOKS`
              : TAB_META.mine.sub,
        );
        setTitleSwap(false);
      }, 135);
    },
    [closePops, dockIndX, enterOp, enterX, items.length, leaveOp, leaveX, outfits.length],
  );

  const [dockSlot, setDockSlot] = useState(110);
  const onDockLayout = (e: LayoutChangeEvent) => {
    dockWidth.current = e.nativeEvent.layout.width;
    const slot = (dockWidth.current - 10) / 3;
    setDockSlot(slot);
    dockIndX.setValue(TABS.indexOf(tab) * slot);
  };

  const openItem = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    closePops();
    setSearchOpen(false);
    setWearHistory28(null);
    setSheet({ kind: 'item', item });
    void fetchItemWearHistory28(id).then(setWearHistory28);
  };

  const openOutfit = (id: string) => {
    const outfit = outfitsRef.current.find((o) => o.id === id);
    if (!outfit) return;
    closePops();
    setSheet({ kind: 'outfit', outfit, items });
  };

  const sortedOutfits = useMemo(() => {
    const list = [...outfits];
    if (outfitSort === 'wear') return list.sort((a, b) => b.wear - a.wear);
    if (outfitSort === 'occasion') {
      return list.sort((a, b) => a.occasion.localeCompare(b.occasion, 'zh') || a.name.localeCompare(b.name, 'zh'));
    }
    return list;
  }, [outfitSort, outfits]);

  const openCreateItem = useCallback(
    async (
      categoryHint?: string | null,
      seeds?: { imageUri?: string; cutoutUri?: string },
    ) => {
      let cats = categoryMeta;
      if (!cats.length) {
        await fetchAndCacheWardrobe({ closet_id: closetId });
        const data = await reloadLocal();
        cats = await listLocalCategoryMeta(data.closetId);
        if (!cats.length) {
          toast.info('分类尚未同步，请检查网络后重试');
          return;
        }
      }
      const selectable = cats.filter((c) => !isUncategorizedCategory(c.name));
      let categoryId = selectable[0]?.id;
      if (categoryHint && !isUncategorizedCategory(categoryHint)) {
        categoryId =
          (await resolveCategoryIdByName(closetId, categoryHint)) ?? categoryId;
      }
      setEditor({
        type: 'item',
        mode: 'create',
        closetId,
        categoryId,
        categoryHint:
          categoryHint && !isUncategorizedCategory(categoryHint) ? categoryHint : undefined,
        categories: cats.map((c) => ({ id: c.id, name: c.name })),
        options: optionRows,
        seedImageUri: seeds?.imageUri,
        seedCutoutUri: seeds?.cutoutUri,
      });
    },
    [categoryMeta, closetId, optionRows, reloadLocal],
  );

  const openCreateOutfit = useCallback((opts?: { seedItemIds?: string[]; seedPhotoUri?: string }) => {
    setCollage({
      outfit: null,
      seedItemIds: opts?.seedItemIds,
      seedPhotoUri: opts?.seedPhotoUri,
    });
  }, []);

  const openEditOutfitCollage = useCallback(
    (id: string) => {
      const next = outfits.find((x) => x.id === id);
      if (!next) return;
      setCollage({ outfit: next });
    },
    [outfits],
  );

  const importItemFromImage = useCallback(
    async (source: WardrobeImageSource) => {
      const picked = await pickWardrobeLocalImage(source);
      if (!picked.ok) {
        if (picked.reason === 'permission') {
          toast.info(source === 'camera' ? '需要相机权限才能拍照' : '需要相册权限才能选图');
        }
        return;
      }
      beginApiLoading();
      try {
        const prepared = await prepareWardrobeImagesFromLocal(picked.uri);
        if (prepared.cutoutApplied) {
          toast.info('已完成抠图，请完善单品信息');
        } else {
          toast.info('已导入原图（当前环境暂不可用抠图）');
        }
        await openCreateItem(createHint, {
          imageUri: prepared.imageUri,
          cutoutUri: prepared.cutoutUri,
        });
      } catch (e) {
        toast.info(e instanceof Error ? e.message : '导入失败');
      } finally {
        endApiLoading();
      }
    },
    [createHint, openCreateItem],
  );

  /** 搭配页「拍照上传」：选图 → Vision 抠图 → 种子打开拼图编辑器 */
  const importOutfitFromImage = useCallback(
    async (source: WardrobeImageSource) => {
      const picked = await pickWardrobeLocalImage(source);
      if (!picked.ok) {
        if (picked.reason === 'permission') {
          toast.info(source === 'camera' ? '需要相机权限才能拍照' : '需要相册权限才能选图');
        }
        return;
      }
      beginApiLoading();
      try {
        const prepared = await prepareWardrobeImagesFromLocal(picked.uri);
        const seedPhotoUri = prepared.cutoutUri?.trim() || prepared.imageUri;
        if (prepared.cutoutApplied) {
          toast.info('已完成抠图，可继续搭配单品');
        } else {
          toast.info('已导入原图（当前环境暂不可用抠图）');
        }
        openCreateOutfit({ seedPhotoUri });
      } catch (e) {
        toast.info(e instanceof Error ? e.message : '导入失败');
      } finally {
        endApiLoading();
      }
    },
    [openCreateOutfit],
  );

  const promptOutfitPhotoUpload = useCallback(() => {
    Alert.alert('拍照上传', '选择照片来源，导入后将尝试抠图', [
      { text: '拍照', onPress: () => void importOutfitFromImage('camera') },
      { text: '从相册选择', onPress: () => void importOutfitFromImage('library') },
      { text: '取消', style: 'cancel' },
    ]);
  }, [importOutfitFromImage]);

  const onCreateSelect = useCallback(
    (label: string) => {
      if (label === '从单品组合') {
        openCreateOutfit();
        return;
      }
      if (label === '拍照上传') {
        promptOutfitPhotoUpload();
        return;
      }
      if (label === '新建衣橱') {
        setEditor({ type: 'closet', mode: 'create' });
        return;
      }
      if (label === '导入衣橱' || label === '邀请共用') {
        toast.info('该入口后续开放，请先用「新建衣橱」');
        return;
      }
      if (label === '拍照') {
        void importItemFromImage('camera');
        return;
      }
      if (label === '从相册导入') {
        void importItemFromImage('library');
        return;
      }
      void openCreateItem(createHint);
    },
    [createHint, importItemFromImage, openCreateItem, openCreateOutfit, promptOutfitPhotoUpload],
  );

  const openWearItemComment = useCallback(
    (id: string) => {
      const item = items.find((x) => x.id === id);
      if (!item) {
        toast.info('单品不存在');
        return;
      }
      setWearCommentTarget({ kind: 'item', id, name: item.name });
    },
    [items],
  );

  const openWearOutfitComment = useCallback(
    (id: string) => {
      const outfit = outfits.find((x) => x.id === id);
      if (!outfit) {
        toast.info('搭配不存在');
        return;
      }
      setWearCommentTarget({
        kind: 'outfit',
        id,
        name: outfit.name,
        occasion: outfit.occasion,
      });
    },
    [outfits],
  );

  const confirmWearWithNote = useCallback(
    async (payload: { note?: string }): Promise<boolean> => {
      const target = wearCommentTarget;
      if (!target) return false;
      if (target.kind === 'item') {
        const res = await recordWardrobeItemWear(target.id, { note: payload.note });
        if (!res.ok) {
          toast.info(res.error || '记录穿着失败');
          return false;
        }
        const nextData = await reloadLocal();
        const nextItem = nextData.items.find((x) => x.id === target.id) ?? res.item;
        const hist = await fetchItemWearHistory28(target.id);
        setWearHistory28(hist);
        setSheet((cur) => {
          if (cur?.kind === 'item' && cur.item.id === target.id && nextItem) {
            return { kind: 'item', item: nextItem };
          }
          return cur;
        });
        toast.info(res.created ? '已记录穿着' : '今日已记过这件');
        return true;
      }
      const res = await recordWardrobeOutfitWear(target.id, { note: payload.note });
      if (!res.ok) {
        toast.info(res.error || '记录穿搭失败');
        return false;
      }
      await reloadLocal();
      toast.info(res.created ? '已记录这套穿搭' : '今日已记过这套');
      return true;
    },
    [reloadLocal, wearCommentTarget],
  );

  const bodySummary = useMemo(() => {
    const pick = (v: unknown) => {
      if (v == null || v === '') return null;
      const n = Number(v);
      if (Number.isFinite(n)) return String(n);
      const s = String(v).trim();
      return s || null;
    };
    const height = pick(bodyProfile?.height_cm);
    const shoulder = pick(bodyProfile?.shoulder_cm);
    const waist = pick(bodyProfile?.waist_cm);
    const parts: string[] = [];
    if (height) parts.push(`身高 ${height}`);
    if (shoulder) parts.push(`肩宽 ${shoulder}`);
    if (waist) parts.push(`腰围 ${waist}`);
    return parts.length ? parts.join(' · ') : '尚未填写';
  }, [bodyProfile]);

  const establishedYear = useMemo(() => {
    const years = closetMeta
      .map((c) => {
        const raw = (c.created_at ?? '').trim();
        const y = Number(raw.slice(0, 4));
        return Number.isFinite(y) && y >= 2000 && y <= 2100 ? y : null;
      })
      .filter((y): y is number => y != null);
    if (years.length) return Math.min(...years);
    return new Date().getFullYear();
  }, [closetMeta]);

  const plusRotate = fabRotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '135deg'] });
  return {
    applyScreenData,
    bodyPairs,
    bodyProfile,
    bodySummary,
    categories,
    categoryMeta,
    closePops,
    closetId,
    closetMeta,
    collage,
    confirmWearWithNote,
    createHint,
    createPop,
    dataReady,
    dockIndX,
    dockSlot,
    editor,
    enterOp,
    enterX,
    establishedYear,
    fabScale,
    fontsReady,
    idleInsightsOpen,
    insets,
    items,
    layout,
    layoutPop,
    leaveOp,
    leaveX,
    occasion,
    occasionMeta,
    occasionNames,
    onBack,
    onCreateSelect,
    onDockLayout,
    openCreateItem,
    openCreateOutfit,
    openEditOutfitCollage,
    openItem,
    openOutfit,
    openWearItemComment,
    openWearOutfitComment,
    optionRows,
    outfitSort,
    outfits,
    plusRotate,
    prevTab,
    refreshControl,
    reloadLocal,
    searchOpen,
    season,
    setBodyPairs,
    setBodyProfile,
    setCategories,
    setCategoryMeta,
    setClosetId,
    setClosetMeta,
    setCollage,
    setCreateHint,
    setCreatePop,
    setDataReady,
    setDockSlot,
    setEditor,
    setIdleInsightsOpen,
    setItems,
    setLayout,
    setLayoutPop,
    setOccasion,
    setOccasionMeta,
    setOccasionNames,
    setOptionRows,
    setOutfitSort,
    setOutfits,
    setPrevTab,
    setSearchOpen,
    setSeason,
    setSheet,
    setSimilarTargetId,
    setSort,
    setSparkDayCounts,
    setSub,
    setSuggestOutfitOpen,
    setSuggestOutfitSeeds,
    setSuggestTodayOpen,
    setTab,
    setTitle,
    setTitleSwap,
    setWearCommentTarget,
    setWearHistory28,
    setWearWeek,
    setWornThisMonth,
    sheet,
    similarTargetId,
    sort,
    sortedOutfits,
    sparkDayCounts,
    styles,
    sub,
    suggestOutfitOpen,
    suggestOutfitSeeds,
    suggestTodayOpen,
    switchTab,
    tab,
    tabRef,
    title,
    titleSwap,
    w,
    wearCommentTarget,
    wearHistory28,
    wearWeek,
    wornThisMonth,
  };
}
