import {
  isUncategorizedCategory,
  type ClosetLayout,
  type ClosetSort,
  type SeasonFilter,
  type WardrobeCategory,
  type WardrobeItem,
  type WardrobeOutfit,
  type WardrobeTab,
} from '@/components/wardrobe/data';
import { AiIdleInsightsSheet } from '@/components/wardrobe/ai-idle-insights-sheet';
import { AiSimilarItemsSheet } from '@/components/wardrobe/ai-similar-items-sheet';
import { AiSuggestOutfitSheet } from '@/components/wardrobe/ai-suggest-outfit-sheet';
import { AiSuggestTodaySheet } from '@/components/wardrobe/ai-suggest-today-sheet';
import {
  AiWearCommentSheet,
  type AiWearCommentTarget,
} from '@/components/wardrobe/ai-wear-comment-sheet';
import { CollageEditor } from '@/components/wardrobe/collage-editor';
import {
  IconBack,
  IconCloset,
  IconLooks,
  IconMore,
  IconPerson,
  IconPlus,
  IconSearch,
} from '@/components/wardrobe/icons';
import {
  CreatePop,
  LayoutPop,
  SearchOverlay,
  WardrobeSheet,
  type SheetContent,
} from '@/components/wardrobe/overlays';
import {
  WardrobeEditorHost,
  switchDefaultCloset,
  type WardrobeEditor,
} from '@/components/wardrobe/wardrobe-editors';
import type { WardrobePalette } from '@/constants/wardrobe-theme';
import { toast } from '@/lib/app-feedback/toast-events';
import {
  fetchAndCacheWardrobe,
  loadWardrobeScreenData,
  recordWardrobeItemWear,
} from '@/hooks/bridges/repositories/wardrobe/wardrobe';
import React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

export type WardrobeScreenLayoutProps = {
  styles: Record<string, object>;
  w: WardrobePalette;
  insets: { top: number; bottom: number };
  onBack: () => void;
  onCtx: () => void;
  ctxIcon: React.ReactNode;
  title: string;
  sub: string;
  titleSwap: boolean;
  closePops: () => void;
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSheet: React.Dispatch<React.SetStateAction<SheetContent | null>>;
  tab: WardrobeTab;
  sort: ClosetSort;
  categories: WardrobeCategory[];
  prevTab: WardrobeTab | null;
  leaveOp: Animated.Value;
  leaveX: Animated.Value;
  enterOp: Animated.Value;
  enterX: Animated.Value;
  renderView: (which: WardrobeTab) => React.ReactNode;
  fabScale: Animated.Value;
  createPop: boolean;
  setLayoutPop: React.Dispatch<React.SetStateAction<boolean>>;
  setCreateHint: React.Dispatch<React.SetStateAction<string | null>>;
  setCreatePop: React.Dispatch<React.SetStateAction<boolean>>;
  plusRotate: Animated.AnimatedInterpolation<string | number>;
  onDockLayout: (e: import('react-native').LayoutChangeEvent) => void;
  dockSlot: number;
  dockIndX: Animated.Value;
  switchTab: (key: WardrobeTab) => void;
  layoutPop: boolean;
  layout: ClosetLayout;
  setLayout: React.Dispatch<React.SetStateAction<ClosetLayout>>;
  createHint: string | null;
  onCreateSelect: (label: string) => void;
  sheet: SheetContent | null;
  occasionNames: string[];
  closetMeta: {
    id: string;
    name: string;
    is_default?: number;
    created_at?: string | null;
    item_count?: number;
  }[];
  closetId: string;
  items: WardrobeItem[];
  outfits: WardrobeOutfit[];
  optionRows: { id: string; kind: string; value: string }[];
  bodyPairs: [string, string][];
  wearHistory28: boolean[] | null;
  setSort: React.Dispatch<React.SetStateAction<ClosetSort>>;
  season: SeasonFilter;
  setSeason: React.Dispatch<React.SetStateAction<SeasonFilter>>;
  openItem: (id: string) => void;
  openWearItemComment: (id: string) => void;
  openWearOutfitComment: (id: string) => void;
  openCreateItem: (hint?: string | null) => void | Promise<void>;
  categoryMeta: { id: string; name: string }[];
  setEditor: React.Dispatch<React.SetStateAction<WardrobeEditor | null>>;
  openCreateOutfit: (opts?: { seedItemIds?: string[]; seedPhotoUri?: string }) => void;
  setSuggestOutfitSeeds: React.Dispatch<React.SetStateAction<string[] | undefined>>;
  setSuggestOutfitOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSimilarTargetId: React.Dispatch<React.SetStateAction<string | null>>;
  setIdleInsightsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  openEditOutfitCollage: (id: string) => void;
  occasionMeta: { id: string; name: string }[];
  applyScreenData: (next: Awaited<ReturnType<typeof loadWardrobeScreenData>>) => Promise<void>;
  setOutfitSort: React.Dispatch<React.SetStateAction<'recent' | 'wear' | 'occasion'>>;
  editor: WardrobeEditor | null;
  reloadLocal: () => Promise<Awaited<ReturnType<typeof loadWardrobeScreenData>>>;
  collage: null | {
    outfit: WardrobeOutfit | null;
    seedItemIds?: string[];
    seedPhotoUri?: string;
  };
  setCollage: React.Dispatch<
    React.SetStateAction<null | {
      outfit: WardrobeOutfit | null;
      seedItemIds?: string[];
      seedPhotoUri?: string;
    }>
  >;
  tabRef: React.MutableRefObject<WardrobeTab>;
  searchOpen: boolean;
  suggestTodayOpen: boolean;
  setSuggestTodayOpen: React.Dispatch<React.SetStateAction<boolean>>;
  openOutfit: (id: string) => void;
  suggestOutfitOpen: boolean;
  suggestOutfitSeeds: string[] | undefined;
  occasion: string;
  idleInsightsOpen: boolean;
  wornThisMonth: number;
  wearCommentTarget: AiWearCommentTarget | null;
  setWearCommentTarget: React.Dispatch<React.SetStateAction<AiWearCommentTarget | null>>;
  confirmWearWithNote: (payload: {
    note?: string;
  }) => boolean | void | Promise<boolean | void>;
  similarTargetId: string | null;
  bodyProfile: Record<string, unknown> | null;
};

export function WardrobeScreenLayout(p: WardrobeScreenLayoutProps) {
  const {
    styles, w, insets, onBack, onCtx, ctxIcon, title, sub, titleSwap, closePops, setSearchOpen, setSheet,
    tab, sort, categories, prevTab, leaveOp, leaveX, enterOp, enterX, renderView, fabScale, createPop,
    setLayoutPop, setCreateHint, setCreatePop, plusRotate, onDockLayout, dockSlot, dockIndX, switchTab,
    layoutPop, layout, setLayout, createHint, onCreateSelect, sheet, occasionNames, closetMeta, closetId,
    items, outfits, optionRows, bodyPairs, wearHistory28, setSort, season, setSeason, openItem,
    openWearItemComment, openWearOutfitComment, openCreateItem, categoryMeta, setEditor, openCreateOutfit,
    setSuggestOutfitSeeds, setSuggestOutfitOpen, setSimilarTargetId, setIdleInsightsOpen, openEditOutfitCollage,
    occasionMeta, applyScreenData, setOutfitSort, editor, reloadLocal, collage, setCollage, tabRef, searchOpen,
    suggestTodayOpen, setSuggestTodayOpen, openOutfit, suggestOutfitOpen, suggestOutfitSeeds, occasion,
    idleInsightsOpen, wornThisMonth, wearCommentTarget, setWearCommentTarget, confirmWearWithNote,
    similarTargetId, bodyProfile,
  } = p;

  return (
    <View style={[styles.root, { paddingTop: insets.top, backgroundColor: w.screenMid }]}>
      <View style={styles.appbar}>
        <Pressable onPress={onBack} style={styles.iconBtn} accessibilityLabel="返回" hitSlop={6}>
          <IconBack size={16} color={w.ink2} />
        </Pressable>
        <Pressable onPress={onCtx} style={styles.iconBtn} accessibilityLabel="视图选项" hitSlop={6}>
          {ctxIcon}
        </Pressable>
        {/* 不接手势 + 裁剪溢出，避免宽字距副标题盖住左右按钮 */}
        <View style={styles.apptitle} pointerEvents="none">
          <Text style={[styles.title, titleSwap && styles.titleSwap]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {sub}
          </Text>
        </View>
        <View style={styles.appActions}>
          <Pressable
            onPress={() => {
              closePops();
              setSearchOpen(true);
            }}
            style={styles.actionBtn}
            accessibilityLabel="搜索">
            <IconSearch size={15} color={w.ink2} />
          </Pressable>
          <View style={styles.sep} />
          <Pressable
            onPress={() => {
              closePops();
              setSheet({ kind: 'context', tab, sort, categories });
            }}
            style={styles.actionBtn}
            accessibilityLabel="更多">
            <IconMore size={15} color={w.ink2} />
          </Pressable>
        </View>
      </View>

      <View style={styles.viewport}>
        {prevTab ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.viewLayer, { opacity: leaveOp, transform: [{ translateX: leaveX }] }]}>
            {renderView(prevTab)}
          </Animated.View>
        ) : null}
        <Animated.View
          style={[styles.viewLayer, { opacity: enterOp, transform: [{ translateX: enterX }] }]}>
          {renderView(tab)}
        </Animated.View>
      </View>

      <Animated.View
        pointerEvents={tab === 'mine' ? 'none' : 'auto'}
        style={[
          styles.fab,
          {
            bottom: 92 + Math.max(insets.bottom - 8, 0),
            opacity: fabScale,
            transform: [{ scale: fabScale }],
          },
        ]}>
        <Pressable
          style={styles.fabInner}
          onPress={() => {
            if (createPop) closePops();
            else {
              setLayoutPop(false);
              setCreateHint(null);
              setCreatePop(true);
            }
          }}
          accessibilityLabel="添加">
          <View style={styles.fabBadge} />
          <Animated.View style={{ transform: [{ rotate: plusRotate }] }}>
            <IconPlus size={21} color={w.onPine} />
          </Animated.View>
        </Pressable>
      </Animated.View>

      <View style={[styles.dock, { bottom: 14 + Math.max(insets.bottom - 10, 0) }]} onLayout={onDockLayout}>
        <Animated.View style={[styles.dockInd, { width: dockSlot, transform: [{ translateX: dockIndX }] }]} />
        {(
          [
            ['closet', '衣橱', IconCloset],
            ['outfits', '搭配', IconLooks],
            ['mine', '我的', IconPerson],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = tab === key;
          return (
            <Pressable key={key} style={styles.dockBtn} onPress={() => switchTab(key)}>
              <Icon size={18} color={active ? w.onPine : w.muted} />
              <Text style={[styles.dockLabel, active && styles.dockLabelActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <LayoutPop
        visible={layoutPop}
        layout={layout}
        onLayout={setLayout}
        onSort={() => setSheet({ kind: 'sort', sort })}
        onManageCategories={() => setSheet({ kind: 'categories', categories })}
        onClose={closePops}
      />
      <CreatePop
        visible={createPop}
        tab={tab}
        categoryHint={createHint}
        onClose={closePops}
        onSelect={onCreateSelect}
      />

      <WardrobeSheet
        content={sheet}
        occasions={occasionNames}
        closets={closetMeta.map((c) => ({
          id: c.id,
          name: c.name,
          is_default: c.is_default ?? 0,
          item_count: c.id === closetId ? items.length : c.item_count,
        }))}
        optionRows={optionRows}
        bodyPairs={bodyPairs}
        aboutPairs={[
          ['单品', String(items.length)],
          ['搭配', String(outfits.length)],
          ['分类', String(categories.length)],
          ['数据', '云端同步'],
        ]}
        wearHistory28={wearHistory28}
        onClose={() => setSheet(null)}
        onSortPick={(value) => {
          setSort(value);
          setSheet(null);
          toast.info('已更新排序');
        }}
        onSeason={(value) => {
          setSeason(value);
          setSheet((cur) =>
            cur?.kind === 'generic' && cur.key === 'season' ? { ...cur, season: value } : cur,
          );
        }}
        onOpenItem={openItem}
        onWearItem={openWearItemComment}
        onWearOutfit={openWearOutfitComment}
        onOpenGeneric={(key) => {
          if (key === 'sort') setSheet({ kind: 'sort', sort });
          else if (key === 'categories') setSheet({ kind: 'categories', categories });
          else setSheet({ kind: 'generic', key, season, categories, items, outfits });
        }}
        onCategoryAction={(action, name) => {
          if (action === 'open' && name) setSheet({ kind: 'category', name, categories });
          else if (action === 'add' && name) {
            setSheet(null);
            void openCreateItem(name);
          }
        }}
        onCreateItem={(hint) => void openCreateItem(hint)}
        onEditItem={(id) => {
          const item = items.find((x) => x.id === id);
          if (!item) return;
          const categoryId =
            categoryMeta.find((c) => c.name === item.category)?.id ?? categoryMeta[0]?.id;
          setEditor({
            type: 'item',
            mode: 'edit',
            closetId,
            categoryId,
            categories: categoryMeta,
            options: optionRows,
            item: { ...item, category_id: categoryId },
          });
        }}
        onDeleteItem={(id) => {
          const item = items.find((x) => x.id === id);
          if (!item) return;
          setEditor({ type: 'confirm-delete', target: 'item', id, label: item.name });
        }}
        onCreateOutfit={(seed) => openCreateOutfit(seed?.length ? { seedItemIds: seed } : undefined)}
        onSuggestOutfitFromItem={(itemId) => {
          setSuggestOutfitSeeds([itemId]);
          setSuggestOutfitOpen(true);
        }}
        onFindSimilarItem={(itemId) => {
          if (items.length < 2) {
            toast.info('衣橱里再多几件单品再找相似');
            return;
          }
          setSimilarTargetId(itemId);
        }}
        onIdleInsights={() => {
          if (!items.length) {
            toast.info('请先添加几件单品');
            return;
          }
          setIdleInsightsOpen(true);
        }}
        onEditOutfit={(id) => openEditOutfitCollage(id)}
        onDeleteOutfit={(id) => {
          const outfit = outfits.find((x) => x.id === id);
          if (!outfit) return;
          setEditor({ type: 'confirm-delete', target: 'outfit', id, label: outfit.name });
        }}
        onCreateCategory={() => setEditor({ type: 'category', mode: 'create', closetId })}
        onRenameCategory={(name) => {
          if (isUncategorizedCategory(name)) {
            toast.info('「未分类」不可编辑');
            return;
          }
          const cat = categoryMeta.find((c) => c.name === name);
          if (!cat) return;
          setEditor({
            type: 'category',
            mode: 'rename',
            closetId,
            categoryId: cat.id,
            name,
          });
        }}
        onDeleteCategory={(name) => {
          if (isUncategorizedCategory(name)) {
            toast.info('「未分类」不可编辑');
            return;
          }
          const cat = categoryMeta.find((c) => c.name === name);
          if (!cat) return;
          setEditor({ type: 'confirm-delete', target: 'category', id: cat.id, label: name });
        }}
        onCreateOccasion={() => setEditor({ type: 'occasion', mode: 'create' })}
        onDeleteOccasion={(name) => {
          const occ = occasionMeta.find((o) => o.name === name);
          if (!occ) return;
          setEditor({ type: 'confirm-delete', target: 'occasion', id: occ.id, label: name });
        }}
        onCreateCloset={() => setEditor({ type: 'closet', mode: 'create' })}
        onSelectCloset={(id) => {
          void (async () => {
            const res = await switchDefaultCloset(id);
            if (!res.ok) {
              toast.info(res.error || '切换失败');
              return;
            }
            await fetchAndCacheWardrobe({ closet_id: id });
            const next = await loadWardrobeScreenData(id);
            await applyScreenData(next);
            toast.info('已切换默认衣橱');
            setSheet(null);
          })();
        }}
        onDeleteCloset={(id) => {
          const c = closetMeta.find((x) => x.id === id);
          if (!c) return;
          setEditor({ type: 'confirm-delete', target: 'closet', id, label: c.name });
        }}
        onCreateOption={(kind) => setEditor({ type: 'option', kind, closetId })}
        onDeleteOption={(id, label) =>
          setEditor({ type: 'confirm-delete', target: 'option', id, label })
        }
        onEditBody={() =>
          setEditor({
            type: 'body',
            closetId,
            profile: {
              closet_id: closetId,
              height_cm: bodyProfile?.height_cm as number | null | undefined,
              weight_kg: bodyProfile?.weight_kg as number | null | undefined,
              shoulder_cm: bodyProfile?.shoulder_cm as number | null | undefined,
              bust_cm: bodyProfile?.bust_cm as number | null | undefined,
              waist_cm: bodyProfile?.waist_cm as number | null | undefined,
              hip_cm: bodyProfile?.hip_cm as number | null | undefined,
              inseam_cm: bodyProfile?.inseam_cm as number | null | undefined,
              foot_mm: bodyProfile?.foot_mm as number | null | undefined,
              size_top: (bodyProfile?.size_top as string | null | undefined) ?? null,
              size_bottom: (bodyProfile?.size_bottom as string | null | undefined) ?? null,
              size_shoe: (bodyProfile?.size_shoe as string | null | undefined) ?? null,
            },
          })
        }
        onOutfitSort={(mode) => {
          setOutfitSort(mode);
          toast.info(
            mode === 'wear' ? '按穿着次数排序' : mode === 'occasion' ? '按场合排序' : '按最近更新排序',
          );
        }}
      />

      <WardrobeEditorHost
        editor={editor}
        onClose={() => setEditor(null)}
        onSaved={async () => {
          await reloadLocal();
        }}
      />

      <CollageEditor
        visible={Boolean(collage)}
        closetId={closetId}
        items={items}
        occasions={occasionMeta}
        outfit={collage?.outfit ?? null}
        seedItemIds={collage?.seedItemIds}
        seedPhotoUri={collage?.seedPhotoUri}
        onClose={(opts) => {
          const reopenId = opts?.reopenOutfitId;
          const wasCreate = !collage?.outfit;
          setCollage(null);
          if (!reopenId) return;
          void (async () => {
            const data = await reloadLocal();
            if (wasCreate && tabRef.current !== 'outfits') switchTab('outfits');
            const next = data.outfits.find((o) => o.id === reopenId);
            if (!next) return;
            setTimeout(() => {
              setSheet({ kind: 'outfit', outfit: next, items: data.items });
            }, 280);
          })();
        }}
        onSaved={async () => {
          /* 关闭时统一 reload，避免与 reopen 竞态 */
        }}
      />

      <SearchOverlay
        visible={searchOpen}
        items={items}
        onClose={() => setSearchOpen(false)}
        onOpenItem={openItem}
      />

      <AiSuggestTodaySheet
        visible={suggestTodayOpen}
        onClose={() => setSuggestTodayOpen(false)}
        items={items}
        outfits={outfits}
        seasonFilter={season}
        onOpenOutfit={openOutfit}
        onOpenItem={openItem}
        onWearOutfit={(id) => {
          setSuggestTodayOpen(false);
          openWearOutfitComment(id);
        }}
        onWearItems={(ids) => {
          void (async () => {
            let created = 0;
            for (const id of ids) {
              const res = await recordWardrobeItemWear(id);
              if (res.ok && res.created) created += 1;
            }
            await reloadLocal();
            toast.info(created > 0 ? `已记录 ${created} 件穿着` : '今日已记过这些');
          })();
        }}
        onSeedCollage={(seedItemIds) => openCreateOutfit({ seedItemIds })}
      />

      <AiSuggestOutfitSheet
        visible={suggestOutfitOpen}
        onClose={() => {
          setSuggestOutfitOpen(false);
          setSuggestOutfitSeeds(undefined);
        }}
        items={items}
        outfits={outfits}
        occasion={occasion}
        seasonFilter={season}
        seedItemIds={suggestOutfitSeeds}
        onOpenOutfit={openOutfit}
        onOpenCollage={(seedItemIds) => openCreateOutfit({ seedItemIds })}
      />

      <AiIdleInsightsSheet
        visible={idleInsightsOpen}
        onClose={() => setIdleInsightsOpen(false)}
        items={items}
        categoryNames={categories.map((c) => c.name)}
        wornThisMonth={wornThisMonth}
        onOpenItem={openItem}
      />

      <AiWearCommentSheet
        visible={!!wearCommentTarget}
        target={wearCommentTarget}
        onClose={() => setWearCommentTarget(null)}
        onConfirm={confirmWearWithNote}
      />

      <AiSimilarItemsSheet
        visible={!!similarTargetId}
        onClose={() => setSimilarTargetId(null)}
        items={items}
        targetItemId={similarTargetId}
        onOpenItem={openItem}
      />
    </View>
  );
}
