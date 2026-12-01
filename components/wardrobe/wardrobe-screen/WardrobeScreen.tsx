/**
 * 衣橱主屏薄壳（2.I.4）：状态与读写在 useWardrobeScreen，本文件只渲染。
 */
import { type WardrobeTab } from '@/components/wardrobe/data';
import { ClosetView } from '@/components/wardrobe/closet-view';
import {
  IconFilter,
  IconGear,
  IconGrid,
} from '@/components/wardrobe/icons';
import { MineView } from '@/components/wardrobe/mine-view';
import { OutfitsView } from '@/components/wardrobe/outfits-view';
import { toast } from '@/lib/app-feedback/toast-events';
import { useWardrobeScreen } from '@/hooks/wardrobe/use-wardrobe-screen';
import React from 'react';
import {
  ActivityIndicator,
  Text,
  View,
} from 'react-native';

import { WardrobeScreenLayout } from './screen-layout';
import type { WardrobeScreenProps } from './types';

export type { WardrobeScreenProps } from './types';

export function WardrobeScreen(props: WardrobeScreenProps) {
  const m = useWardrobeScreen(props);
  const {
    styles, w, insets, fontsReady, dataReady, onBack,
    tab, prevTab, layout, setLayout, sort, setSort, season, setSeason, occasion, setOccasion,
    items, outfits, categories, occasionNames, closetId, categoryMeta, occasionMeta, closetMeta,
    optionRows, bodyPairs, bodyProfile, wearHistory28, wearWeek, wornThisMonth, sparkDayCounts,
    setOutfitSort, editor, setEditor, collage, setCollage,
    layoutPop, setLayoutPop, createPop, setCreatePop, createHint, setCreateHint,
    searchOpen, setSearchOpen, sheet, setSheet,
    suggestTodayOpen, setSuggestTodayOpen, suggestOutfitOpen, setSuggestOutfitOpen,
    suggestOutfitSeeds, setSuggestOutfitSeeds, idleInsightsOpen, setIdleInsightsOpen,
    wearCommentTarget, setWearCommentTarget, similarTargetId, setSimilarTargetId,
    titleSwap, title, sub, dockIndX, fabScale, enterX, enterOp, leaveX, leaveOp,
    closePops, refreshControl, switchTab, dockSlot, onDockLayout,
    openItem, openOutfit, sortedOutfits, openCreateItem, openCreateOutfit, openEditOutfitCollage,
    onCreateSelect, openWearItemComment, openWearOutfitComment, confirmWearWithNote,
    applyScreenData, reloadLocal, bodySummary, establishedYear, plusRotate, tabRef,
  } = m;

  const ctxIcon =
    tab === 'closet' ? (
      <IconGrid size={16} color={w.ink2} />
    ) : tab === 'outfits' ? (
      <IconFilter size={16} color={w.ink2} />
    ) : (
      <IconGear size={16} color={w.ink2} />
    );

  const onCtx = () => {
    if (tab === 'closet') {
      setCreatePop(false);
      setLayoutPop((v) => !v);
      return;
    }
    if (tab === 'outfits') {
      closePops();
      setSheet({ kind: 'generic', key: 'occasions', outfits });
      return;
    }
    closePops();
    setSheet({
      kind: 'context',
      tab,
      sort,
      categories,
      itemCount: items.length,
      outfitCount: outfits.length,
    });
  };

  const renderView = (which: WardrobeTab) => {
    const rc = which === tab ? refreshControl : undefined;
    if (which === 'closet') {
      return (
        <ClosetView
          items={items}
          categories={categories}
          layout={layout}
          sort={sort}
          season={season}
          wearWeek={wearWeek}
          refreshControl={rc}
          onOpenItem={openItem}
          onManageCategories={() => setSheet({ kind: 'categories', categories })}
          onAddToCategory={(name) => {
            setCreateHint(name);
            setCreatePop(true);
            setLayoutPop(false);
          }}
          onCategoryMore={(name) => setSheet({ kind: 'category', name, categories })}
          onJumpMine={() => switchTab('mine')}
          onSuggestToday={() => {
            if (!items.length) {
              toast.info('请先添加几件单品');
              return;
            }
            setSuggestTodayOpen(true);
          }}
        />
      );
    }
    if (which === 'outfits') {
      return (
        <OutfitsView
          outfits={sortedOutfits}
          items={items}
          occasion={occasion}
          occasions={occasionNames}
          refreshControl={rc}
          onOccasion={setOccasion}
          onOpenOutfit={openOutfit}
          onSort={() => setSheet({ kind: 'generic', key: 'outfit-sort' })}
          onSuggestOutfit={() => {
            if (!items.length) {
              toast.info('请先添加几件单品');
              return;
            }
            setSuggestOutfitSeeds(undefined);
            setSuggestOutfitOpen(true);
          }}
        />
      );
    }
    return (
      <MineView
        items={items}
        outfits={outfits}
        categories={categories}
        season={season}
        closetCount={closetMeta.length || 1}
        closetName={closetMeta.find((c) => c.id === closetId)?.name ?? '我的衣橱'}
        establishedYear={establishedYear}
        bodySummary={bodySummary}
        optionCount={optionRows.length}
        wornThisMonth={wornThisMonth}
        sparkDayCounts={sparkDayCounts}
        refreshControl={rc}
        onSeason={setSeason}
        onOpenSheet={(key) => {
          if (key === 'sort') setSheet({ kind: 'sort', sort });
          else if (key === 'categories') setSheet({ kind: 'categories', categories });
          else setSheet({ kind: 'generic', key, season, categories, items, outfits });
        }}
        onIdleInsights={() => {
          if (!items.length) {
            toast.info('请先添加几件单品');
            return;
          }
          setIdleInsightsOpen(true);
        }}
      />
    );
  };

  if (!fontsReady || !dataReady) {
    return (
      <View
        style={[
          styles.root,
          styles.fontBoot,
          { paddingTop: insets.top, backgroundColor: w.screenMid },
        ]}>
        <ActivityIndicator color={w.pine} />
        <Text style={styles.fontBootText}>{!fontsReady ? '加载衣橱字体…' : '同步衣橱…'}</Text>
      </View>
    );
  }

  return (
    <WardrobeScreenLayout
      styles={styles}
      w={w}
      insets={insets}
      onBack={onBack}
      onCtx={onCtx}
      ctxIcon={ctxIcon}
      title={title}
      sub={sub}
      titleSwap={titleSwap}
      closePops={closePops}
      setSearchOpen={setSearchOpen}
      setSheet={setSheet}
      tab={tab}
      sort={sort}
      categories={categories}
      prevTab={prevTab}
      leaveOp={leaveOp}
      leaveX={leaveX}
      enterOp={enterOp}
      enterX={enterX}
      renderView={renderView}
      fabScale={fabScale}
      createPop={createPop}
      setLayoutPop={setLayoutPop}
      setCreateHint={setCreateHint}
      setCreatePop={setCreatePop}
      plusRotate={plusRotate}
      onDockLayout={onDockLayout}
      dockSlot={dockSlot}
      dockIndX={dockIndX}
      switchTab={switchTab}
      layoutPop={layoutPop}
      layout={layout}
      setLayout={setLayout}
      createHint={createHint}
      onCreateSelect={onCreateSelect}
      sheet={sheet}
      occasionNames={occasionNames}
      closetMeta={closetMeta}
      closetId={closetId}
      items={items}
      outfits={outfits}
      optionRows={optionRows}
      bodyPairs={bodyPairs}
      wearHistory28={wearHistory28}
      setSort={setSort}
      season={season}
      setSeason={setSeason}
      openItem={openItem}
      openWearItemComment={openWearItemComment}
      openWearOutfitComment={openWearOutfitComment}
      openCreateItem={openCreateItem}
      categoryMeta={categoryMeta}
      setEditor={setEditor}
      openCreateOutfit={openCreateOutfit}
      setSuggestOutfitSeeds={setSuggestOutfitSeeds}
      setSuggestOutfitOpen={setSuggestOutfitOpen}
      setSimilarTargetId={setSimilarTargetId}
      setIdleInsightsOpen={setIdleInsightsOpen}
      openEditOutfitCollage={openEditOutfitCollage}
      occasionMeta={occasionMeta}
      applyScreenData={applyScreenData}
      setOutfitSort={setOutfitSort}
      editor={editor}
      reloadLocal={reloadLocal}
      collage={collage}
      setCollage={setCollage}
      tabRef={tabRef}
      searchOpen={searchOpen}
      suggestTodayOpen={suggestTodayOpen}
      setSuggestTodayOpen={setSuggestTodayOpen}
      openOutfit={openOutfit}
      suggestOutfitOpen={suggestOutfitOpen}
      suggestOutfitSeeds={suggestOutfitSeeds}
      occasion={occasion}
      idleInsightsOpen={idleInsightsOpen}
      wornThisMonth={wornThisMonth}
      wearCommentTarget={wearCommentTarget}
      setWearCommentTarget={setWearCommentTarget}
      confirmWearWithNote={confirmWearWithNote}
      similarTargetId={similarTargetId}
      bodyProfile={bodyProfile}
    />
  );
}
