/**
 * 格内详情 Sheet：确认弹窗状态机 + frog-completion 只读判定。
 * SchedulePlacementDetailSheet 壳只渲染。
 */
import {
  FOLD_MOTION_EASE,
  FOLD_MOTION_SPRING,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { formatYmdCN } from '@/lib/date';
import { formatPoints, parseRewardPointsFromExtraData } from '@/lib/reward-points';
import { isFrogSubjectDeleted } from '@/hooks/bridges/repositories/tasks/frog-completion-events';
import {
  formatMinutesAsHm,
  placementEndMinutes,
} from '@/hooks/bridges/schedule/axis';
import { resolvePlacementInterval } from '@/hooks/bridges/schedule/timeline/from-placement';
import { ymdForWeekday } from '@/hooks/bridges/schedule/week';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
import {
  formatElapsed,
  pad2,
  priorityLabel,
  priorityShort,
  WEEKDAY_CN,
} from '@/hooks/tasks/schedule-placement-detail-sheet-helpers';
import type {
  ConfirmKind,
  SchedulePlacementDetailSheetProps,
} from '@/components/tasks/schedule-placement-detail-sheet/types';

export function useSchedulePlacementDetailSheet({
  visible,
  onClose,
  placement,
  virtualSlot = null,
  surface = 'frog',
  axis,
  subject,
  editable,
  onToggleDone,
  onAbandonToday,
  onUnabandonToday,
  onRemoveSegment,
  onCancelAssign,
  onEdit,
  onReassignTime,
}: SchedulePlacementDetailSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const { tf, isDark, fonts } = useTaskFoldTheme();
  const { animate } = useFoldMotionGate();

  const [confirmOpen, setConfirmOpen] = React.useState(false);
  /**
   * 片内确认：完成/撤销/取消指派/移除本格段一律走设计稿弹窗。
   * 禁止在本 Sheet（RN Modal）上再叠 AppDialogHost（也是 Modal），否则 Android 触摸层卡死。
   */
  const [confirmKind, setConfirmKind] = React.useState<ConfirmKind>('complete');
  const [nowMins, setNowMins] = React.useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  const scrim = React.useRef(new Animated.Value(0)).current;
  const sheetY = React.useRef(new Animated.Value(1)).current;
  const dialogScale = React.useRef(new Animated.Value(0.92)).current;
  const dialogOpacity = React.useRef(new Animated.Value(0)).current;

  /** 有真实占用即可改派/取消指派（含琥珀黄独立待办占用；与 surface 文案无关） */
  const canManagePlacement = !!placement;

  React.useEffect(() => {
    if (!visible) {
      setConfirmOpen(false);
      scrim.setValue(0);
      sheetY.setValue(1);
      return;
    }
    const tick = () => {
      const d = new Date();
      setNowMins(d.getHours() * 60 + d.getMinutes());
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [visible, scrim, sheetY]);

  React.useEffect(() => {
    if (!visible) {
      scrim.setValue(0);
      sheetY.setValue(1);
      return;
    }
    if (!animate) {
      scrim.setValue(1);
      sheetY.setValue(0);
      return;
    }
    scrim.setValue(0);
    sheetY.setValue(1);
    const anim = Animated.parallel([
      Animated.timing(scrim, {
        toValue: 1,
        duration: TaskFoldMotion.scrim,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(sheetY, {
        toValue: 0,
        duration: TaskFoldMotion.detailSheet,
        easing: FOLD_MOTION_SPRING,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [animate, visible, scrim, sheetY]);

  React.useEffect(() => {
    if (!confirmOpen) {
      dialogScale.setValue(0.92);
      dialogOpacity.setValue(0);
      return;
    }
    if (!animate) {
      dialogScale.setValue(1);
      dialogOpacity.setValue(1);
      return;
    }
    dialogScale.setValue(0.92);
    dialogOpacity.setValue(0);
    const anim = Animated.parallel([
      Animated.timing(dialogOpacity, {
        toValue: 1,
        duration: TaskFoldMotion.confirmDialog,
        easing: FOLD_MOTION_SPRING,
        useNativeDriver: true,
      }),
      Animated.timing(dialogScale, {
        toValue: 1,
        duration: TaskFoldMotion.confirmDialog,
        easing: FOLD_MOTION_SPRING,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [animate, confirmOpen, dialogOpacity, dialogScale]);

  const deleted =
    canManagePlacement &&
    (!!subject?.deletedSnapshot || isFrogSubjectDeleted(subject?.extraData ?? null));
  const readOnly = !editable || deleted;
  const isOrphaned =
    canManagePlacement && (placement!.orphaned === 1 || placement!.startSlotIndex == null);
  const rewardPts = parseRewardPointsFromExtraData(subject?.extraData);
  const rewardLabel =
    rewardPts !== 0 ? `${rewardPts > 0 ? '+' : ''}${formatPoints(rewardPts)} 积分` : null;

  const assignYmd = placement
    ? ymdForWeekday(placement.weekStartYmd, placement.weekday)
    : (virtualSlot?.assignYmd ?? '');
  const weekdayIdx = placement
    ? ((placement.weekday - 1 + 7) % 7)
    : assignYmd
      ? ((new Date(`${assignYmd}T12:00:00`).getDay() + 6) % 7)
      : 0;

  const startMins = (() => {
    if (virtualSlot) {
      return virtualSlot.hour * 60 + virtualSlot.minute;
    }
    if (placement && !placement.orphaned) {
      const iv = resolvePlacementInterval(placement, axis);
      if (iv) return iv.startMinutes;
    }
    return null;
  })();
  const endMins = (() => {
    if (virtualSlot) {
      return placementEndMinutes(axis, virtualSlot.startSlotIndex, virtualSlot.spanSlots);
    }
    if (placement && !placement.orphaned) {
      const iv = resolvePlacementInterval(placement, axis);
      if (iv) return iv.endMinutes;
    }
    return null;
  })();

  const timeRange =
    virtualSlot != null
      ? `${pad2(virtualSlot.hour)}:${pad2(virtualSlot.minute)}`
      : startMins != null && endMins != null
        ? `${formatMinutesAsHm(startMins)}–${formatMinutesAsHm(endMins)}`
        : '未入格';

  const elapsedMins =
    startMins != null && endMins != null
      ? Math.max(0, Math.min(endMins, nowMins) - startMins)
      : 0;
  const spanMins =
    startMins != null && endMins != null ? Math.max(1, endMins - startMins) : 1;
  const progressRatio = subject?.done
    ? 1
    : startMins == null
      ? 0
      : Math.max(0, Math.min(1, elapsedMins / spanMins));

  const abandoned = !!subject?.abandoned;
  const dateLine = assignYmd
    ? `${formatYmdCN(assignYmd).replace(/^\d+年/, '')} ${WEEKDAY_CN[weekdayIdx]} · ${timeRange}${
        abandoned
          ? ' · 已放弃'
          : subject?.done
            ? ' · 已完成'
            : startMins != null
              ? ` · ${formatElapsed(elapsedMins)}`
              : ''
      }`
    : timeRange;

  const primaryChipLabel =
    surface === 'habit' ? '习惯' : surface === 'todo' ? '待办' : '青蛙';
  const secondaryChipLabel =
    surface === 'habit'
      ? '习惯虚拟块'
      : surface === 'todo'
        ? '虚拟入格'
        : subject?.kind === 'task'
          ? '叶子任务'
          : '项目';
  const confirmTitle =
    confirmKind === 'cancelAssign'
      ? '取消该日指派？'
      : confirmKind === 'removeSegment'
        ? '移除本格段？'
        : confirmKind === 'abandon'
          ? surface === 'habit'
            ? '放弃今日这项习惯？'
            : '放弃今日完成？'
          : confirmKind === 'unabandon'
            ? '撤销放弃今日？'
            : confirmKind === 'undo'
              ? surface === 'habit'
                ? '撤销这项打卡？'
                : surface === 'todo'
                  ? '撤销待办完成？'
                  : '取消青蛙完成？'
              : surface === 'habit'
                ? '完成这项习惯？'
                : surface === 'todo'
                  ? '完成这项待办？'
                  : '完成这只青蛙？';
  const confirmStatPrimary =
    confirmKind === 'cancelAssign'
      ? '取消指派'
      : confirmKind === 'removeSegment'
        ? '移除本格'
        : confirmKind === 'abandon'
          ? '放弃今日'
          : confirmKind === 'unabandon'
            ? '撤销放弃'
            : confirmKind === 'undo'
              ? surface === 'habit'
                ? '撤销打卡'
                : surface === 'todo'
                  ? '待办撤销'
                  : '青蛙撤销'
              : surface === 'habit'
                ? '习惯打卡'
                : surface === 'todo'
                  ? '待办 +1'
                  : '青蛙 +1';
  const confirmBodyLead =
    confirmKind === 'cancelAssign'
      ? '将去掉该日全部占用并取消该日青蛙指派，其它日保留'
      : confirmKind === 'removeSegment'
        ? '仅删除这一段占用；若该日已无其它占用将取消当日指派'
        : confirmKind === 'abandon'
          ? surface === 'habit'
            ? '记为今日跳过：不打卡、不计积分；课表保留并标「已放弃」，连续为中性日'
            : '取消该日活跃指派（释放配额），课表占用保留并标「已放弃」；不计积分与热力完成'
          : confirmKind === 'unabandon'
            ? surface === 'habit'
              ? '清除跳过标记，恢复为今日待打卡'
              : '清除放弃标记并重新指派该日，课表占用保留'
            : confirmKind === 'undo'
              ? surface === 'habit'
                ? '撤销后恢复未打卡状态，热力会按规则回退'
                : '撤销完成后恢复原积分与热力'
              : surface === 'habit'
                ? '打卡后计入今日习惯与完成热力'
                : '完成后计入今日完成热力';
  const confirmPrimaryLabel =
    confirmKind === 'cancelAssign'
      ? '取消指派'
      : confirmKind === 'removeSegment'
        ? '移除'
        : confirmKind === 'abandon'
          ? '放弃今日'
          : confirmKind === 'unabandon'
            ? '撤销放弃'
            : confirmKind === 'undo'
              ? surface === 'habit'
                ? '撤销打卡'
                : '撤销完成'
              : surface === 'habit'
                ? '打卡'
                : '完成';
  const showCompleteStats =
    confirmKind === 'complete' || confirmKind === 'undo';
  const detailBtnLabel = surface === 'habit' ? '习惯详情' : surface === 'todo' ? '待办详情' : '任务详情';
  const noteText = abandoned
    ? surface === 'habit'
      ? '已跳过今日。可撤销放弃恢复待打卡，或改为打卡完成。'
      : '已放弃今日。课表仍保留记录；可撤销放弃以重新指派该日。取消指派会清掉占用。'
    : subject?.done
      ? surface === 'habit'
        ? '撤销后恢复未打卡状态，热力会按规则回退。'
        : '撤销完成后恢复原积分与热力。'
      : surface === 'habit'
        ? `打卡会计入今日习惯与热力，并延迟 ${TaskFoldMotion.heatRefreshDebounce}ms 刷新；也可「放弃今日」记为跳过。`
        : rewardPts !== 0
          ? `完成会结算 ${rewardPts > 0 ? '+' : ''}${formatPoints(rewardPts)} 积分；「放弃今日」不计积分且保留课表记录。`
          : `完成会计入今日热力；「放弃今日」不计完成、保留课表并标放弃。`;

  const translateY = sheetY.interpolate({
    inputRange: [0, 1],
    outputRange: [0, Math.min(420, winH * 0.55)],
  });

  const openCompleteConfirm = () => {
    if (readOnly || !subject) return;
    if (abandoned) {
      if (!onUnabandonToday) return;
      setConfirmKind('unabandon');
      setConfirmOpen(true);
      return;
    }
    setConfirmKind(subject.done ? 'undo' : 'complete');
    setConfirmOpen(true);
  };

  const openAbandonConfirm = () => {
    if (readOnly || !onAbandonToday || abandoned || subject?.done) return;
    setConfirmKind('abandon');
    setConfirmOpen(true);
  };

  const openCancelAssignConfirm = () => {
    if (readOnly || !onCancelAssign) return;
    setConfirmKind('cancelAssign');
    setConfirmOpen(true);
  };

  const openRemoveSegmentConfirm = () => {
    if (readOnly || !onRemoveSegment) return;
    setConfirmKind('removeSegment');
    setConfirmOpen(true);
  };

  /** 先关确认层与 Sheet，再回调父级（父级须再延后执行写库，避免 Modal 卸掉时抢焦点） */
  const confirmAction = () => {
    const kind = confirmKind;
    setConfirmOpen(false);
    onClose();
    if (kind === 'cancelAssign') {
      onCancelAssign?.();
      return;
    }
    if (kind === 'removeSegment') {
      onRemoveSegment?.();
      return;
    }
    if (kind === 'abandon') {
      onAbandonToday?.();
      return;
    }
    if (kind === 'unabandon') {
      onUnabandonToday?.();
      return;
    }
    onToggleDone();
  };

  const mainActionLabel = abandoned
    ? '撤销放弃'
    : subject?.done
      ? surface === 'habit'
        ? '撤销打卡'
        : '撤销完成'
      : surface === 'habit'
        ? '打卡'
        : '完成';
  const mainActionIcon: React.ComponentProps<typeof MaterialIcons>['name'] = abandoned
    ? 'replay'
    : subject?.done
      ? 'undo'
      : 'check';
  const canAbandon =
    !readOnly &&
    !deleted &&
    !abandoned &&
    !subject?.done &&
    !!onAbandonToday;

  const sheetBg = isDark ? tf.paper2 : '#FFFCF5';
  const heroIconName: React.ComponentProps<typeof MaterialIcons>['name'] =
    surface === 'habit' ? 'spa' : surface === 'todo' ? 'check-circle-outline' : 'cruelty-free';


  return {
    insets,
    winH,
    tf,
    isDark,
    fonts,
    animate,
    confirmOpen,
    setConfirmOpen,
    confirmKind,
    nowMins,
    scrim,
    sheetY,
    dialogScale,
    dialogOpacity,
    canManagePlacement,
    deleted,
    readOnly,
    isOrphaned,
    rewardPts,
    rewardLabel,
    assignYmd,
    weekdayIdx,
    startMins,
    endMins,
    timeRange,
    elapsedMins,
    spanMins,
    progressRatio,
    abandoned,
    dateLine,
    primaryChipLabel,
    secondaryChipLabel,
    confirmTitle,
    confirmStatPrimary,
    confirmBodyLead,
    confirmPrimaryLabel,
    showCompleteStats,
    detailBtnLabel,
    noteText,
    translateY,
    openCompleteConfirm,
    openAbandonConfirm,
    openCancelAssignConfirm,
    openRemoveSegmentConfirm,
    confirmAction,
    mainActionLabel,
    mainActionIcon,
    canAbandon,
    sheetBg,
    heroIconName,
    visible,
    onClose,
    placement,
    virtualSlot,
    surface,
    axis,
    subject,
    editable,
    onEdit,
    onReassignTime,
    onToggleDone,
    onAbandonToday,
    onUnabandonToday,
    onRemoveSegment,
    onCancelAssign,
    TaskFoldMotion,
    formatYmdCN,
    formatPoints,
    formatMinutesAsHm,
    placementEndMinutes,
    resolvePlacementInterval,
    ymdForWeekday,
    formatElapsed,
    pad2,
    priorityLabel,
    priorityShort,
    WEEKDAY_CN,
  };
}

export type SchedulePlacementDetailSheetModel = ReturnType<typeof useSchedulePlacementDetailSheet>;
