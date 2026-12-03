/**
 * 道路节点编辑：表单态（2.D.2）。
 * 字段 / dirty / AI 合并 / 派生展示；加载写入经 applyHydrated / applyLoadedRow。
 * 落库在 persist；主 Hook 只编排 load/save/delete + 本 Hook。
 */
import type { AiLifeRoadNodeUpdateApply } from '@/components/profile/ai-life-road-node-update-sheet';
import {
  acceptanceCountOf,
  acceptanceFingerprint,
  acceptanceTextsOf,
  applyAiNodeUpdateFields,
  buildEditNodeSlotLabel,
  canSaveEditNode,
  clampEditNodeNote,
  clampEditNodeTitle,
  editNodeItemNoun,
  buildEditNodeBaseline,
  emptyEditNodeBaseline,
  isEditNodeDirty,
  mergeAcceptanceItems,
  parseEditNodeRouteParams,
  resolveEditNodeLinkMode,
  resolveEditNodeLinkMonthOptions,
  showEditNodeMonthSection,
  showEditNodeQuarterNav,
  type EditNodeFormBaseline,
  type EditNodeFormSnapshot,
  type EditNodeRouteParams,
} from '@/hooks/life-road/edit-life-road-node-form';
import {
  parentLinkModeForKind,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptanceParentLinkMode,
} from '@/lib/life-road/life-road-acceptance';
import {
  weekGoalFingerprint,
  type LifeRoadWeekGoalsMap,
} from '@/lib/life-road/life-road-weeks';
import type {
  LifeRoadNodeKind,
  LifeRoadNodeStatus,
} from '@/lib/life-road/life-road-node-model';
import { normalizeRewardPoints } from '@/lib/reward-points';
import { useCallback, useMemo, useState } from 'react';

export type UseEditLifeRoadNodeFormResult = {
  isNew: boolean;
  parentId: string | null;
  kind: LifeRoadNodeKind;
  calendarYear: number | null;
  quarter: number | null | undefined;
  month: number | null | undefined;
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  rewardPoints: number;
  rewardPointsText: string;
  acceptance: LifeRoadAcceptanceItem[];
  weekGoals: LifeRoadWeekGoalsMap;
  extraDataBase: string | null;
  nodeId: string | null;
  setNodeId: (id: string | null) => void;
  baseline: EditNodeFormBaseline | null;
  titleLen: number;
  noteLen: number;
  itemNoun: string;
  slotLabel: string;
  /** 季/月：指派来源层 */
  parentLinkMode: LifeRoadAcceptanceParentLinkMode;
  /** @deprecated 旧槽位连接 */
  linkMode: 'quarter' | 'month' | null;
  linkMonthOptions: number[];
  showQuarterNav: boolean;
  showMonthSection: boolean;
  acceptanceTexts: string[];
  acceptanceCount: number;
  dirty: boolean;
  canSave: (saving: boolean, loading: boolean) => boolean;
  acceptAiOpen: boolean;
  updateAiOpen: boolean;
  setAcceptAiOpen: (open: boolean) => void;
  setUpdateAiOpen: (open: boolean) => void;
  onChangeTitle: (text: string) => void;
  onChangeNote: (text: string) => void;
  onChangeStatus: (status: LifeRoadNodeStatus) => void;
  onChangeRewardPointsText: (text: string) => void;
  onChangeWeekGoals: (next: LifeRoadWeekGoalsMap) => void;
  onChangeAcceptance: (items: LifeRoadAcceptanceItem[]) => void;
  onApplyAccept: (items: LifeRoadAcceptanceItem[]) => void;
  onApplyNodeUpdate: (patch: AiLifeRoadNodeUpdateApply) => void;
  applyHydrated: (input: {
    nodeId: string;
    snapshot: EditNodeFormSnapshot;
    baseline: EditNodeFormBaseline;
  }) => void;
  /** 落库成功后对齐 baseline，清 dirty */
  markClean: () => void;
};

export function useEditLifeRoadNodeForm(
  routeParams: EditNodeRouteParams,
): UseEditLifeRoadNodeFormResult {
  const parsed = useMemo(
    () => parseEditNodeRouteParams(routeParams),
    [
      routeParams.id,
      routeParams.kind,
      routeParams.year,
      routeParams.quarter,
      routeParams.month,
      routeParams.parent_id,
    ],
  );

  const { isNew, paramKind, paramQuarter, paramMonth, parentId } = parsed;

  const [kind, setKind] = useState<LifeRoadNodeKind>(paramKind);
  const [calendarYear, setCalendarYear] = useState<number | null>(
    parsed.initialCalendarYear,
  );
  const [quarter, setQuarter] = useState<number | null | undefined>(paramQuarter);
  const [month, setMonth] = useState<number | null | undefined>(paramMonth);

  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<LifeRoadNodeStatus>('on_track');
  const [rewardPointsText, setRewardPointsText] = useState('0');
  const [acceptance, setAcceptance] = useState<LifeRoadAcceptanceItem[]>([]);
  const [weekGoals, setWeekGoals] = useState<LifeRoadWeekGoalsMap>({});
  const [extraDataBase, setExtraDataBase] = useState<string | null>(null);
  const [nodeId, setNodeId] = useState<string | null>(parsed.initialNodeId);
  const [acceptAiOpen, setAcceptAiOpen] = useState(false);
  const [updateAiOpen, setUpdateAiOpen] = useState(false);
  const [baseline, setBaseline] = useState<EditNodeFormBaseline | null>(
    isNew ? emptyEditNodeBaseline() : null,
  );

  const applyHydrated = useCallback(
    (input: {
      nodeId: string;
      snapshot: EditNodeFormSnapshot;
      baseline: EditNodeFormBaseline;
    }) => {
      const { snapshot } = input;
      setNodeId(input.nodeId);
      setKind(snapshot.kind);
      setCalendarYear(snapshot.calendarYear);
      setQuarter(snapshot.quarter);
      setMonth(snapshot.month);
      setTitle(snapshot.title);
      setNote(snapshot.note);
      setStatus(snapshot.status);
      setRewardPointsText(String(normalizeRewardPoints(snapshot.rewardPoints)));
      setExtraDataBase(snapshot.extraDataBase);
      setAcceptance(snapshot.acceptance);
      setWeekGoals(snapshot.weekGoals);
      setBaseline(input.baseline);
    },
    [],
  );

  const rewardPoints = useMemo(
    () => normalizeRewardPoints(rewardPointsText),
    [rewardPointsText],
  );

  const markClean = useCallback(() => {
    setBaseline(
      buildEditNodeBaseline(title, note, status, acceptance, weekGoals, rewardPoints),
    );
    setRewardPointsText(String(rewardPoints));
  }, [acceptance, note, rewardPoints, status, title, weekGoals]);

  const acceptanceKey = useMemo(
    () => acceptanceFingerprint(acceptance),
    [acceptance],
  );
  const weekGoalsKey = useMemo(() => weekGoalFingerprint(weekGoals), [weekGoals]);

  const dirty = useMemo(
    () =>
      isEditNodeDirty(
        baseline,
        title,
        note,
        status,
        acceptanceKey,
        weekGoalsKey,
        rewardPoints,
      ),
    [acceptanceKey, baseline, note, rewardPoints, status, title, weekGoalsKey],
  );

  const slotLabel = useMemo(
    () => buildEditNodeSlotLabel(kind, calendarYear, quarter, month),
    [kind, calendarYear, quarter, month],
  );

  const linkMonthOptions = useMemo(
    () => resolveEditNodeLinkMonthOptions(kind, quarter),
    [kind, quarter],
  );
  const acceptanceTexts = useMemo(
    () => acceptanceTextsOf(acceptance),
    [acceptance],
  );
  const acceptanceCount = useMemo(
    () => acceptanceCountOf(acceptance),
    [acceptance],
  );

  const onChangeTitle = useCallback((t: string) => {
    setTitle(clampEditNodeTitle(t));
  }, []);
  const onChangeNote = useCallback((t: string) => {
    setNote(clampEditNodeNote(t));
  }, []);

  const onChangeRewardPointsText = useCallback((text: string) => {
    setRewardPointsText(text);
  }, []);

  const onApplyNodeUpdate = useCallback((patch: AiLifeRoadNodeUpdateApply) => {
    if (patch.title) {
      setTitle((prev) =>
        applyAiNodeUpdateFields({ title: prev, note: '' }, patch).title,
      );
    }
    if ('note' in patch) {
      setNote((prev) =>
        applyAiNodeUpdateFields({ title: '', note: prev }, patch).note,
      );
    }
    if (patch.status) {
      setStatus(patch.status);
    }
    if (patch.acceptanceItems?.length) {
      setAcceptance((prev) => mergeAcceptanceItems(prev, patch.acceptanceItems!));
    }
  }, []);

  const onApplyAccept = useCallback((items: LifeRoadAcceptanceItem[]) => {
    setAcceptance((prev) => mergeAcceptanceItems(prev, items, { countFlat: true }));
  }, []);

  const canSave = useCallback(
    (saving: boolean, loading: boolean) =>
      canSaveEditNode({ title, saving, loading, isNew, dirty }),
    [dirty, isNew, title],
  );

  return {
    isNew,
    parentId,
    kind,
    calendarYear,
    quarter,
    month,
    title,
    note,
    status,
    rewardPoints,
    rewardPointsText,
    acceptance,
    weekGoals,
    extraDataBase,
    nodeId,
    setNodeId,
    baseline,
    titleLen: [...title].length,
    noteLen: [...note].length,
    itemNoun: editNodeItemNoun(kind),
    slotLabel,
    parentLinkMode: parentLinkModeForKind(kind),
    linkMode: resolveEditNodeLinkMode(kind),
    linkMonthOptions,
    showQuarterNav: showEditNodeQuarterNav(kind, calendarYear, quarter),
    showMonthSection: showEditNodeMonthSection(kind, calendarYear, month),
    acceptanceTexts,
    acceptanceCount,
    dirty,
    canSave,
    acceptAiOpen,
    updateAiOpen,
    setAcceptAiOpen,
    setUpdateAiOpen,
    onChangeTitle,
    onChangeNote,
    onChangeStatus: setStatus,
    onChangeRewardPointsText,
    onChangeWeekGoals: setWeekGoals,
    onChangeAcceptance: setAcceptance,
    onApplyAccept,
    onApplyNodeUpdate,
    applyHydrated,
    markClean,
  };
}
