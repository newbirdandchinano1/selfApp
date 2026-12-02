/**
 * 单象限达标清单编辑页：从 bridge 取该象限草稿，完成时合并回全量树。
 */
import {
  commitLifeRoadAcceptanceEdit,
  takeLifeRoadAcceptanceEditSession,
  type LifeRoadAcceptanceLinkMode,
} from '@/hooks/life-road/life-road-acceptance-edit-bridge';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useLifeRoadTheme } from '@/hooks/use-life-road-theme';
import { useWardrobeFonts } from '@/hooks/wardrobe/use-wardrobe-fonts';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import {
  LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptanceParentLinkMode,
  type LifeRoadAcceptancePriority,
  type LifeRoadItemNoun,
} from '@/lib/life-road/life-road-acceptance';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type EditLifeRoadAcceptanceScreenModel = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  insetsTop: number;
  insetsBottom: number;
  ready: boolean;
  priority: LifeRoadAcceptancePriority;
  priorityLabel: string;
  quadrantLabel: string;
  items: LifeRoadAcceptanceItem[];
  itemNoun: LifeRoadItemNoun;
  parentLinkMode: LifeRoadAcceptanceParentLinkMode;
  parentItems: LifeRoadAcceptanceItem[];
  lineageLayers: LifeRoadAcceptanceItem[][];
  linkMode: LifeRoadAcceptanceLinkMode;
  linkMonthOptions: number[];
  allowChildren: boolean;
  onChangeItems: (next: LifeRoadAcceptanceItem[]) => void;
  onBack: () => void;
  onDone: () => void;
};

export function useEditLifeRoadAcceptanceScreen(): EditLifeRoadAcceptanceScreenModel {
  useWardrobeFonts();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lr } = useLifeRoadTheme();
  const { animate: motionOn } = useFoldMotionGate();

  const initial = useMemo(() => takeLifeRoadAcceptanceEditSession(), []);
  const [items, setItems] = useState<LifeRoadAcceptanceItem[]>(
    () => initial?.layerItems ?? [],
  );
  const allItems = initial?.allItems ?? [];
  const priority: LifeRoadAcceptancePriority = initial?.priority ?? 'p1';
  const itemNoun = initial?.itemNoun ?? '目标';
  const parentLinkMode = initial?.parentLinkMode ?? null;
  const parentItems = initial?.parentItems ?? [];
  const lineageLayers = initial?.lineageLayers ?? [];
  const linkMode = initial?.linkMode ?? null;
  const linkMonthOptions = initial?.linkMonthOptions ?? [];
  const allowChildren = initial?.allowChildren ?? false;
  const ready = initial != null;

  const onBack = useCallback(() => router.back(), [router]);
  const onDone = useCallback(() => {
    if (ready) {
      commitLifeRoadAcceptanceEdit(priority, items, allItems);
    }
    router.back();
  }, [ready, priority, items, allItems, router]);

  return {
    lr,
    motionOn,
    insetsTop: insets.top,
    insetsBottom: insets.bottom,
    ready,
    priority,
    priorityLabel: LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[priority],
    quadrantLabel: LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT[priority],
    items,
    itemNoun,
    parentLinkMode,
    parentItems,
    lineageLayers,
    linkMode,
    linkMonthOptions,
    allowChildren,
    onChangeItems: setItems,
    onBack,
    onDone,
  };
}
