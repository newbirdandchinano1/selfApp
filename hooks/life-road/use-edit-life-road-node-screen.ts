/**
 * 道路节点编辑业务 Hook（2.D.2 / 2.D.3）：只编排 form + persist + 导航。
 * 表单态 → use-edit-life-road-node-form；加载/保存/删除 → edit-life-road-node-persist。
 * 无 JSX；跨页规则在 lib/life-road/life-road-screen-rules。
 */
import type { MonthWeekProjectRef } from '@/components/life-road/MonthWeekProjectsEditor';
import type { AiLifeRoadNodeUpdateApply } from '@/components/profile/ai-life-road-node-update-sheet';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useWardrobeFonts } from '@/hooks/wardrobe/use-wardrobe-fonts';
import { type LifeRoadPalette } from '@/constants/life-road-theme';
import { useEditLifeRoadNodeForm } from '@/hooks/life-road/use-edit-life-road-node-form';
import {
  deleteEditLifeRoadNode,
  loadEditLifeRoadNode,
  loadEditNodeDirectionBody,
  loadEditNodeMonthProjects,
  saveEditLifeRoadNode,
} from '@/hooks/life-road/edit-life-road-node-persist';
import {
  consumeLifeRoadAcceptanceEditResult,
  openLifeRoadAcceptanceEdit,
} from '@/hooks/life-road/life-road-acceptance-edit-bridge';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import {
  groupAcceptanceByPriority,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptancePriority,
} from '@/lib/life-road/life-road-acceptance';
import {
  LifeRoadValidationError,
  type LifeRoadNodeKind,
  type LifeRoadNodeStatus,
} from '@/lib/life-road/life-road-node-model';
import type { LifeRoadWeekGoalEntry } from '@/lib/life-road/life-road-weeks';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLifeRoadTheme } from '@/hooks/use-life-road-theme';

const PAGE_KEY = 'edit-life-road-node';

export type EditLifeRoadNodeScreenModel = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  insetsTop: number;
  insetsBottom: number;
  isNew: boolean;
  loading: boolean;
  saving: boolean;
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  titleLen: number;
  noteLen: number;
  kind: LifeRoadNodeKind;
  slotLabel: string;
  showQuarterNav: boolean;
  showMonthSection: boolean;
  calendarYear: number | null;
  month: number | null | undefined;
  nodeId: string | null;
  weekGoals: Record<string, LifeRoadWeekGoalEntry>;
  monthProjects: MonthWeekProjectRef[];
  acceptance: LifeRoadAcceptanceItem[];
  itemNoun: string;
  linkMode: 'quarter' | 'month' | null;
  linkMonthOptions: number[];
  directionBody: string;
  footerHint: string;
  canSave: boolean;
  acceptAiOpen: boolean;
  updateAiOpen: boolean;
  acceptanceTexts: string[];
  acceptanceCount: number;
  onBack: () => void;
  onDelete: () => void;
  onChangeTitle: (text: string) => void;
  onChangeNote: (text: string) => void;
  onPressAiUpdate: () => void;
  onPressQuarterNav: () => void;
  onChangeWeekGoals: (next: Record<string, LifeRoadWeekGoalEntry>) => void;
  onProjectsChanged: () => void;
  onChangeAcceptance: (items: LifeRoadAcceptanceItem[]) => void;
  onPressAcceptAi: () => void;
  onPressEditAcceptance: (priority: LifeRoadAcceptancePriority) => void;
  onSave: () => void;
  setAcceptAiOpen: (open: boolean) => void;
  setUpdateAiOpen: (open: boolean) => void;
  onApplyAccept: (items: LifeRoadAcceptanceItem[]) => void;
  onApplyNodeUpdate: (patch: AiLifeRoadNodeUpdateApply) => void;
};

export function useEditLifeRoadNodeScreen(): EditLifeRoadNodeScreenModel {
  useWardrobeFonts();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lr } = useLifeRoadTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const { wrapLoad, notifyAncestorsDataChanged } = usePageApiSync(PAGE_KEY);
  const rawParams = useLocalSearchParams<{
    id: string;
    kind?: string;
    year?: string;
    quarter?: string;
    month?: string;
    parent_id?: string;
  }>();

  const routeParams = useMemo(
    () => ({
      id: rawParams.id,
      kind: rawParams.kind,
      year: rawParams.year,
      quarter: rawParams.quarter,
      month: rawParams.month,
      parent_id: rawParams.parent_id,
    }),
    [
      rawParams.id,
      rawParams.kind,
      rawParams.year,
      rawParams.quarter,
      rawParams.month,
      rawParams.parent_id,
    ],
  );

  const form = useEditLifeRoadNodeForm(routeParams);

  const [monthProjects, setMonthProjects] = useState<MonthWeekProjectRef[]>([]);
  const [loading, setLoading] = useState(!form.isNew);
  const [saving, setSaving] = useState(false);
  const [directionBody, setDirectionBody] = useState('');

  const reloadMonthProjects = useCallback(async (monthId: string | null) => {
    setMonthProjects(await loadEditNodeMonthProjects(monthId));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reloadMonthProjects(form.nodeId);
      const edited = consumeLifeRoadAcceptanceEditResult();
      if (edited) form.onChangeAcceptance(edited);
    }, [form.nodeId, form.onChangeAcceptance, reloadMonthProjects]),
  );

  const onPressEditAcceptance = useCallback(
    (priority: LifeRoadAcceptancePriority) => {
      const layerItems = groupAcceptanceByPriority(form.acceptance)[priority];
      openLifeRoadAcceptanceEdit({
        priority,
        layerItems,
        allItems: form.acceptance,
        itemNoun: form.itemNoun as '目标' | '任务',
        linkMode: form.linkMode,
        linkMonthOptions: form.linkMonthOptions,
        allowChildren: form.kind === 'month',
      });
      router.push('/edit-life-road-acceptance');
    },
    [
      form.acceptance,
      form.itemNoun,
      form.linkMode,
      form.linkMonthOptions,
      form.kind,
      router,
    ],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const body = await loadEditNodeDirectionBody();
      if (!cancelled) setDirectionBody(body);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const canSave = form.canSave(saving, loading);
  const footerHint = form.footerHint(saving, loading);

  useEffect(() => {
    if (form.isNew) return;
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        await wrapLoad(async () => {
          const result = await loadEditLifeRoadNode(routeParams.id!);
          if (cancelled) return;
          if (!result.ok) {
            toast.error('节点不存在');
            router.back();
            return;
          }
          form.applyHydrated({
            nodeId: result.nodeId,
            snapshot: result.snapshot,
            baseline: result.baseline,
          });
          await reloadMonthProjects(result.nodeId);
        }, false);
      } catch (e) {
        toast.error(toUserMessage(e, '加载失败'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // form.applyHydrated 稳定；避免把整个 form 放入 deps 导致重复加载
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, [form.isNew, form.applyHydrated, routeParams.id, reloadMonthProjects, router, wrapLoad]);

  const onSave = useCallback(async () => {
    if (!form.title.trim()) {
      toast.warn('先写标题');
      return;
    }
    setSaving(true);
    try {
      const result = await saveEditLifeRoadNode({
        isNew: form.isNew,
        nodeId: form.nodeId,
        kind: form.kind,
        title: form.title,
        note: form.note,
        status: form.status,
        acceptance: form.acceptance,
        weekGoals: form.weekGoals,
        extraDataBase: form.extraDataBase,
        calendarYear: form.calendarYear,
        quarter: form.quarter,
        month: form.month,
        parentId: form.parentId,
      });
      if (!result.ok) {
        const msg =
          result.error instanceof LifeRoadValidationError
            ? result.error.message
            : toUserMessage(result.error, '保存失败');
        toast.error(msg);
        return;
      }
      form.setNodeId(result.node.id);
      toast.success(result.created ? '已创建' : '已保存');
      notifyAncestorsDataChanged();
      router.back();
    } finally {
      setSaving(false);
    }
  }, [form, router, notifyAncestorsDataChanged]);

  const onDelete = useCallback(() => {
    if (!form.nodeId) return;
    Alert.alert('删除节点', `确定删除「${form.title || form.slotLabel}」？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteEditLifeRoadNode(form.nodeId!);
              notifyAncestorsDataChanged();
              toast.success('已删除');
              router.back();
            } catch (e) {
              toast.error(toUserMessage(e, '删除失败'));
            }
          })();
        },
      },
    ]);
  }, [form.nodeId, form.title, form.slotLabel, router, notifyAncestorsDataChanged]);

  const onBack = useCallback(() => router.back(), [router]);
  const onPressQuarterNav = useCallback(() => {
    router.push({ pathname: '/life-road', params: { mode: 'panorama' } });
  }, [router]);
  const onProjectsChanged = useCallback(() => {
    void reloadMonthProjects(form.nodeId);
  }, [reloadMonthProjects, form.nodeId]);

  return {
    lr,
    motionOn,
    insetsTop: insets.top,
    insetsBottom: insets.bottom,
    isNew: form.isNew,
    loading,
    saving,
    title: form.title,
    note: form.note,
    status: form.status,
    titleLen: form.titleLen,
    noteLen: form.noteLen,
    kind: form.kind,
    slotLabel: form.slotLabel,
    showQuarterNav: form.showQuarterNav,
    showMonthSection: form.showMonthSection,
    calendarYear: form.calendarYear,
    month: form.month,
    nodeId: form.nodeId,
    weekGoals: form.weekGoals,
    monthProjects,
    acceptance: form.acceptance,
    itemNoun: form.itemNoun,
    linkMode: form.linkMode,
    linkMonthOptions: form.linkMonthOptions,
    directionBody,
    footerHint,
    canSave,
    acceptAiOpen: form.acceptAiOpen,
    updateAiOpen: form.updateAiOpen,
    acceptanceTexts: form.acceptanceTexts,
    acceptanceCount: form.acceptanceCount,
    onBack,
    onDelete,
    onChangeTitle: form.onChangeTitle,
    onChangeNote: form.onChangeNote,
    onPressAiUpdate: () => form.setUpdateAiOpen(true),
    onPressQuarterNav,
    onChangeWeekGoals: form.onChangeWeekGoals,
    onProjectsChanged,
    onChangeAcceptance: form.onChangeAcceptance,
    onPressAcceptAi: () => form.setAcceptAiOpen(true),
    onPressEditAcceptance,
    onSave: () => void onSave(),
    setAcceptAiOpen: form.setAcceptAiOpen,
    setUpdateAiOpen: form.setUpdateAiOpen,
    onApplyAccept: form.onApplyAccept,
    onApplyNodeUpdate: form.onApplyNodeUpdate,
  };
}
