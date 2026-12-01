/**
 * 首页饮食记录用例（2.C.2）：录入确认、删除确认、积分副作用。
 * 经 home-entity-writes 写库；主 Hook 只接线本 Hook 导出的 handlers / 态。
 */
import {
  type ManualIntakeType,
  type RecordIntakeConfirmPayload,
} from '@/components/health/record-intake-sheet';
import { HEALTH_MOTION_EASE } from '@/hooks/health/health-motion';
import { HealthNutrientAccents } from '@/constants/design-tokens';
import {
  appendManualIntakeToDay,
  writeHealthRecord,
  writeHealthRecordDelete,
} from '@/hooks/home/home-entity-writes';
import {
  clampIntakeAiComment,
  clampIntakeDisplayTitle,
  combinedIntakeListTitle,
  firstPositiveIntakeMetric,
  formatDeleteIntakeMergeDetail,
  formatLocalYmd,
  HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY,
} from '@/hooks/home/home-health-aggregation';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { formatStoredDatetimeHm } from '@/lib/api-mysql-datetime';
import type { HealthMetricPointsSettings } from '@/lib/home/health-metric-points-settings';
import type { HealthRecordRow } from '@/lib/repositories/health/health.types';
import {
  createQuickAddItemMap,
  getQuickAddMetricAmount,
  getQuickAddMetricTypes,
  type QuickAddCardItem,
} from '@/lib/home/quick-add-cards';
import {
  analyzeFoodNutritionFromImage,
  finalizeFoodTextIntakeForRecord,
  parseFoodIntakeFromText,
} from '@/lib/zhipu-image-parse';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, View } from 'react-native';

export type HomePendingIntake = {
  id: string;
  kind: 'ai' | 'photo' | 'quick';
  label: string;
  startedAt: number;
};

export type HomeDeleteConfirmState = {
  recordId: string;
  title: string;
  detail: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  iconColor: string;
  pointsDelta: number | null;
};

export type HomeIntakeTargetsSnapshot = {
  hydrationMl: number;
  proteinG: number;
  carbohydrateG: number;
  caloriesKcal: number;
};

export type UseHomeIntakeActionsParams = {
  userId: string | undefined;
  selectedDate: Date;
  intakeTargetsSnapshot: HomeIntakeTargetsSnapshot;
  selectedDayRecords: HealthRecordRow[];
  quickAddCatalog: QuickAddCardItem[];
  metricPointsSettings: HealthMetricPointsSettings;
  markPageDirty: () => void;
  refreshHealthSlice: (userId: string) => Promise<unknown>;
  playIntakeFeedbackAnimation: () => void;
  playQuickAddSuccessMotion: (
    item: QuickAddCardItem,
    index: number,
    cardRef: React.ElementRef<typeof View> | null,
  ) => void;
  motionReduced: boolean;
  timelineEnterAnimsRef: React.MutableRefObject<Animated.Value[]>;
  /** 录入确认后关闭记一笔 Sheet */
  closeRecordSheet: () => void;
};

export function useHomeIntakeActions(params: UseHomeIntakeActionsParams) {
  const {
    userId,
    selectedDate,
    intakeTargetsSnapshot,
    selectedDayRecords,
    quickAddCatalog,
    metricPointsSettings,
    markPageDirty,
    refreshHealthSlice,
    playIntakeFeedbackAnimation,
    playQuickAddSuccessMotion,
    motionReduced,
    timelineEnterAnimsRef,
    closeRecordSheet,
  } = params;

  const [deleteConfirm, setDeleteConfirm] = React.useState<HomeDeleteConfirmState | null>(null);
  const [deleteConfirming, setDeleteConfirming] = React.useState(false);
  const [parseElapsedSec, setParseElapsedSec] = React.useState(0);
  /** AI/拍照/快捷卡写入过程中的列表占位 */
  const [pendingIntake, setPendingIntake] = React.useState<HomePendingIntake | null>(null);
  const intakeParseLocked = pendingIntake != null;

  React.useEffect(() => {
    if (!pendingIntake) {
      setParseElapsedSec(0);
      return;
    }
    const tick = () => {
      setParseElapsedSec(Math.max(0, (Date.now() - pendingIntake.startedAt) / 1000));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [pendingIntake]);

  const persistManualIntakeDelta = React.useCallback(
    async (type: ManualIntakeType, amount: number, quickAddKey?: string) => {
      if (pendingIntake) {
        toast.info('当前有一条摄入正在解析，解析完成后再添加。');
        return;
      }
      if (!userId || !Number.isFinite(amount) || amount <= 0) return;
      const ymd = formatLocalYmd(selectedDate);
      try {
        markPageDirty();
        await appendManualIntakeToDay({
          userId,
          recordDateYmd: ymd,
          type,
          amount,
          quickAddKey,
          targetHydrationMl: intakeTargetsSnapshot.hydrationMl,
          targetProteinG: intakeTargetsSnapshot.proteinG,
          targetCarbohydrateG: intakeTargetsSnapshot.carbohydrateG,
          targetCaloriesKcal: intakeTargetsSnapshot.caloriesKcal,
        });
        await refreshHealthSlice(userId);
        playIntakeFeedbackAnimation();
      } catch (e) {
        toast.error(toUserMessage(e, '保存失败，请稍后重试。'));
      }
    },
    [
      userId,
      selectedDate,
      intakeTargetsSnapshot,
      playIntakeFeedbackAnimation,
      pendingIntake,
      markPageDirty,
      refreshHealthSlice,
    ],
  );

  const persistFoodPhotoIntake = React.useCallback(
    async (
      protein: number,
      carbohydrate: number,
      calories: number,
      sourceImageUri?: string | null,
      meta?: { displayTitle?: string; aiComment?: string; hydration?: number },
    ): Promise<boolean> => {
      if (!userId) return false;
      const p = Math.max(0, Number(protein) || 0);
      const c = Math.max(0, Number(carbohydrate) || 0);
      const s = Math.max(0, Number(calories) || 0);
      const h = Math.max(0, Number(meta?.hydration) || 0);
      if (p + c + s + h <= 0) return false;
      const ymd = formatLocalYmd(selectedDate);
      try {
        markPageDirty();
        const id = makeTimestampEntityId('h_', 8);
        await writeHealthRecord({
          id,
          user_id: userId,
          record_date: ymd,
          quick_add_key: null,
          source_image_uri: sourceImageUri?.trim() || null,
          intake_display_title: clampIntakeDisplayTitle(meta?.displayTitle),
          intake_ai_comment: clampIntakeAiComment(meta?.aiComment),
          hydration: h,
          protein: p,
          carbohydrate: c,
          calories: s,
          target_hydration: intakeTargetsSnapshot.hydrationMl,
          target_protein: intakeTargetsSnapshot.proteinG,
          target_carbohydrate: intakeTargetsSnapshot.carbohydrateG,
          target_calories: intakeTargetsSnapshot.caloriesKcal,
        });
        await refreshHealthSlice(userId);
        playIntakeFeedbackAnimation();
        return true;
      } catch (e) {
        toast.error(toUserMessage(e, '保存失败，请稍后重试。'));
        return false;
      }
    },
    [userId, selectedDate, intakeTargetsSnapshot, playIntakeFeedbackAnimation, markPageDirty, refreshHealthSlice],
  );

  const persistAiTextIntake = React.useCallback(
    async (
      hydrationMl: number,
      protein: number,
      carbohydrate: number,
      calories: number,
      meta?: { displayTitle?: string; aiComment?: string },
    ): Promise<boolean> => {
      if (!userId) return false;
      const h = Math.max(0, Number(hydrationMl) || 0);
      const p = Math.max(0, Number(protein) || 0);
      const c = Math.max(0, Number(carbohydrate) || 0);
      const s = Math.max(0, Number(calories) || 0);
      if (h + p + c + s <= 0) return false;
      const ymd = formatLocalYmd(selectedDate);
      try {
        markPageDirty();
        const id = makeTimestampEntityId('h_', 8);
        await writeHealthRecord({
          id,
          user_id: userId,
          record_date: ymd,
          quick_add_key: HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY,
          source_image_uri: null,
          intake_display_title: clampIntakeDisplayTitle(meta?.displayTitle),
          intake_ai_comment: clampIntakeAiComment(meta?.aiComment),
          hydration: h,
          protein: p,
          carbohydrate: c,
          calories: s,
          target_hydration: intakeTargetsSnapshot.hydrationMl,
          target_protein: intakeTargetsSnapshot.proteinG,
          target_carbohydrate: intakeTargetsSnapshot.carbohydrateG,
          target_calories: intakeTargetsSnapshot.caloriesKcal,
        });
        await refreshHealthSlice(userId);
        playIntakeFeedbackAnimation();
        return true;
      } catch {
        return false;
      }
    },
    [userId, selectedDate, intakeTargetsSnapshot, playIntakeFeedbackAnimation, markPageDirty, refreshHealthSlice],
  );

  const persistQuickAddIntake = React.useCallback(
    async (item: QuickAddCardItem, index: number, cardRef: React.ElementRef<typeof View> | null) => {
      const metrics = getQuickAddMetricTypes(item);
      if (!metrics.length) return;
      if (pendingIntake) {
        toast.info('当前有一条摄入正在解析，解析完成后再添加。');
        return;
      }
      if (!userId) return;

      const pendingId = makeTimestampEntityId('hq_', 8);
      const startedAt = Date.now();
      setPendingIntake({ id: pendingId, kind: 'quick', label: item.label, startedAt });

      // 设计稿：新记录从列表顶部下落插入
      if (!motionReduced) {
        const rowAnim = timelineEnterAnimsRef.current[0];
        if (rowAnim) {
          rowAnim.setValue(0);
          Animated.timing(rowAnim, {
            toValue: 1,
            duration: 420,
            easing: HEALTH_MOTION_EASE,
            useNativeDriver: true,
          }).start();
        }
      }

      playQuickAddSuccessMotion(item, index, cardRef);

      const ymd = formatLocalYmd(selectedDate);
      try {
        markPageDirty();
        for (const metric of metrics) {
          const amount = getQuickAddMetricAmount(item, metric);
          if (!Number.isFinite(amount) || amount <= 0) continue;
          await appendManualIntakeToDay({
            userId,
            recordDateYmd: ymd,
            type: metric,
            amount,
            quickAddKey: item.key,
            targetHydrationMl: intakeTargetsSnapshot.hydrationMl,
            targetProteinG: intakeTargetsSnapshot.proteinG,
            targetCarbohydrateG: intakeTargetsSnapshot.carbohydrateG,
            targetCaloriesKcal: intakeTargetsSnapshot.caloriesKcal,
          });
        }
        const waitMs = motionReduced ? 0 : Math.max(0, 950 - (Date.now() - startedAt));
        if (waitMs > 0) {
          await new Promise<void>((resolve) => setTimeout(resolve, waitMs));
        }
        setPendingIntake(null);
        await refreshHealthSlice(userId);
        playIntakeFeedbackAnimation();

        if (metricPointsSettings.enabled && metricPointsSettings.rewardPoints > 0) {
          const pts = metricPointsSettings.rewardPoints;
          toast.success(`已写入 · 今日积分 +${pts} 分`);
        } else {
          toast.success(`已写入「${item.label}」`);
        }
      } catch (e) {
        setPendingIntake(null);
        toast.error(toUserMessage(e, '保存失败，请稍后重试。'));
      }
    },
    [
      pendingIntake,
      userId,
      selectedDate,
      intakeTargetsSnapshot,
      playQuickAddSuccessMotion,
      playIntakeFeedbackAnimation,
      markPageDirty,
      refreshHealthSlice,
      metricPointsSettings.enabled,
      metricPointsSettings.rewardPoints,
      motionReduced,
      timelineEnterAnimsRef,
    ],
  );

  const deleteIntakeRecordNow = React.useCallback(
    async (recordId: string) => {
      if (!userId) return;
      setDeleteConfirming(true);
      try {
        markPageDirty();
        await writeHealthRecordDelete(recordId);
        await refreshHealthSlice(userId);
        playIntakeFeedbackAnimation();
        setDeleteConfirm(null);
        toast.success('已删除');
      } catch (e) {
        toast.error(toUserMessage(e, '删除失败，请稍后重试。'));
      } finally {
        setDeleteConfirming(false);
      }
    },
    [userId, playIntakeFeedbackAnimation, markPageDirty, refreshHealthSlice],
  );

  const confirmDeleteIntakeRecord = React.useCallback(
    (recordId: string) => {
      if (!userId) return;
      const row = selectedDayRecords.find((r) => r.id === recordId);
      const quickAddByKey = createQuickAddItemMap(quickAddCatalog);
      const title = row ? combinedIntakeListTitle(row, quickAddByKey) : '这条记录';
      const timeHm = row ? formatStoredDatetimeHm(row.created_at) : '';
      const detail = row ? formatDeleteIntakeMergeDetail(row, timeHm) : '删除后无法恢复';
      const metric = row ? firstPositiveIntakeMetric(row) : 'calories';
      const iconColor = HealthNutrientAccents[metric];
      const icon: keyof typeof MaterialIcons.glyphMap = row?.source_image_uri?.trim()
        ? 'photo-camera'
        : metric === 'hydration'
          ? 'water-drop'
          : metric === 'protein'
            ? 'restaurant'
            : metric === 'carbohydrate'
              ? 'rice-bowl'
              : 'local-fire-department';
      const pointsDelta =
        metricPointsSettings.enabled && metricPointsSettings.rewardPoints > 0
          ? -Math.abs(metricPointsSettings.rewardPoints)
          : null;
      setDeleteConfirm({
        recordId,
        title,
        detail,
        icon,
        iconColor,
        pointsDelta,
      });
    },
    [
      userId,
      selectedDayRecords,
      quickAddCatalog,
      metricPointsSettings.enabled,
      metricPointsSettings.rewardPoints,
    ],
  );

  const handleRecordIntakeConfirm = React.useCallback(
    async (payload: RecordIntakeConfirmPayload) => {
      if (payload.mode === 'manual') {
        if (payload.amount <= 0 || !payload.type) return;
        await persistManualIntakeDelta(payload.type, payload.amount);
        return;
      }
      if (!userId) {
        toast.warn('请先完成用户资料后再试。');
        return;
      }
      if (pendingIntake) {
        toast.info('当前有一条摄入正在解析，请等待完成后再试。');
        return;
      }
      closeRecordSheet();
      const pendingId = makeTimestampEntityId('pending_', 7);
      if (payload.mode === 'ai') {
        const text = payload.text.trim();
        if (!text) return;
        if (payload.parsed) {
          const finalized = finalizeFoodTextIntakeForRecord(text, payload.parsed);
          if (!finalized.ok) {
            toast.warn(finalized.error);
            return;
          }
          const d = finalized.data;
          const ok = await persistAiTextIntake(d.hydration_ml, d.protein_g, d.carbohydrate_g, d.calories_kcal, {
            displayTitle: text,
            aiComment: d.ai_evaluation?.trim(),
          });
          if (!ok) toast.error('保存失败，请稍后重试。');
          return;
        }
        setPendingIntake({ id: pendingId, kind: 'ai', label: text, startedAt: Date.now() });
        void (async () => {
          try {
            const r = await parseFoodIntakeFromText({ text });
            if (!r.ok) {
              toast.warn(r.error);
              return;
            }
            const d = r.data;
            const ok = await persistAiTextIntake(d.hydration_ml, d.protein_g, d.carbohydrate_g, d.calories_kcal, {
              displayTitle: text,
              aiComment: d.ai_evaluation?.trim(),
            });
            if (!ok) toast.error('保存失败，请稍后重试。');
          } catch (e) {
            toast.error(toUserMessage(e, '解析失败，请稍后重试。'));
          } finally {
            setPendingIntake(null);
          }
        })();
        return;
      }
      if (payload.mode === 'photo') {
        const photoNote = payload.photoNote?.trim() ?? '';
        // 一图拆多条：逐条写库，同源图只挂第一条
        if (payload.parsedItems && payload.parsedItems.length > 0) {
          let saved = 0;
          for (let i = 0; i < payload.parsedItems.length; i += 1) {
            const d = payload.parsedItems[i]!;
            const sum = d.protein_g + d.carbohydrate_g + d.calories_kcal + (d.hydration_ml || 0);
            if (sum <= 0) continue;
            const foodName = d.food_name?.trim() ?? '';
            const displayTitleRaw =
              i === 0 && photoNote.length > 0
                ? foodName.length > 0
                  ? `${photoNote} · ${foodName}`
                  : photoNote
                : foodName;
            const ok = await persistFoodPhotoIntake(
              d.protein_g,
              d.carbohydrate_g,
              d.calories_kcal,
              i === 0 ? payload.sourceImageUri : null,
              {
                displayTitle: clampIntakeDisplayTitle(displayTitleRaw) ?? undefined,
                aiComment: d.ai_evaluation?.trim(),
                hydration: d.hydration_ml,
              },
            );
            if (ok) saved += 1;
          }
          if (saved === 0) toast.warn('没有可写入的条目，请检查数值。');
          else if (saved < payload.parsedItems.length) toast.warn(`已写入 ${saved} 条，其余失败或为 0。`);
          else toast.success(`已写入 ${saved} 条`);
          return;
        }
        // Sheet 内已预解析：直接落库（对齐设计稿 04，避免二次识图）
        if (payload.parsed) {
          const d = payload.parsed;
          const sum = d.protein_g + d.carbohydrate_g + d.calories_kcal + (d.hydration_ml || 0);
          if (sum <= 0) {
            toast.warn('营养均为 0，请调整数值或换一张更清晰的食物照片。');
            return;
          }
          const foodName = d.food_name?.trim() ?? '';
          const displayTitleRaw =
            photoNote.length > 0 ? (foodName.length > 0 ? `${photoNote} · ${foodName}` : photoNote) : foodName;
          const ok = await persistFoodPhotoIntake(
            d.protein_g,
            d.carbohydrate_g,
            d.calories_kcal,
            payload.sourceImageUri,
            {
              displayTitle: clampIntakeDisplayTitle(displayTitleRaw) ?? undefined,
              aiComment: d.ai_evaluation?.trim(),
              hydration: d.hydration_ml,
            },
          );
          if (!ok) toast.error('保存失败，请稍后重试。');
          return;
        }
        setPendingIntake({
          id: pendingId,
          kind: 'photo',
          label: photoNote.length > 0 ? photoNote : '拍照记录',
          startedAt: Date.now(),
        });
        void (async () => {
          try {
            const r = await analyzeFoodNutritionFromImage({
              imageBase64: payload.imageBase64,
              imageMimeType: payload.imageMimeType,
              ...(photoNote ? { supplementText: photoNote } : {}),
            });
            if (!r.ok) {
              toast.error(r.error);
              return;
            }
            const d = r.data;
            const sum = d.protein_g + d.carbohydrate_g + d.calories_kcal;
            if (d.is_food !== 1 || sum <= 0) {
              const hint =
                d.is_food !== 1
                  ? `无法按食物记录（代码 ${d.non_food_code}），请换一张清晰的食物照片。`
                  : '估算营养均为 0，请换一张更清晰的食物照片。';
              toast.warn(hint);
              return;
            }
            const foodName = d.food_name?.trim() ?? '';
            const displayTitleRaw =
              photoNote.length > 0 ? (foodName.length > 0 ? `${photoNote} · ${foodName}` : photoNote) : foodName;
            await persistFoodPhotoIntake(d.protein_g, d.carbohydrate_g, d.calories_kcal, payload.sourceImageUri, {
              displayTitle: clampIntakeDisplayTitle(displayTitleRaw) ?? undefined,
              aiComment: d.ai_evaluation?.trim(),
            });
          } catch (e) {
            toast.error(toUserMessage(e, '识别失败，请稍后重试。'));
          } finally {
            setPendingIntake(null);
          }
        })();
      }
    },
    [
      userId,
      pendingIntake,
      closeRecordSheet,
      persistManualIntakeDelta,
      persistAiTextIntake,
      persistFoodPhotoIntake,
    ],
  );

  return {
    pendingIntake,
    setPendingIntake,
    intakeParseLocked,
    parseElapsedSec,
    setParseElapsedSec,
    deleteConfirm,
    setDeleteConfirm,
    deleteConfirming,
    setDeleteConfirming,
    persistManualIntakeDelta,
    persistFoodPhotoIntake,
    persistAiTextIntake,
    persistQuickAddIntake,
    deleteIntakeRecordNow,
    confirmDeleteIntakeRecord,
    handleRecordIntakeConfirm,
  };
}

export type HomeIntakeActionsModel = ReturnType<typeof useHomeIntakeActions>;
