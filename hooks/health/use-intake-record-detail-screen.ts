/**
 * intake-record-detail 业务 Hook（2.G.6）：无 JSX。
 */
import {
  DEFAULT_HEALTH_METRIC_POINTS_SETTINGS,
  isIntakeMetricRewardEligible,
  loadHealthMetricPointsSettings,
  type HealthMetricPointsSettings,
} from '@/lib/home/health-metric-points-settings';
import { useHealthMotionGate } from '@/hooks/health/health-motion';
import { useHealthHomeTheme } from '@/hooks/use-health-home-theme';

import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { formatStoredDatetimeHm } from '@/lib/api-mysql-datetime';
import { compareDatetimeDesc } from '@/lib/api-read-helpers';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { parseYmd } from '@/lib/date';
import {
  createQuickAddItemMap,
  loadAllQuickAddItems,
  type QuickAddCardItem,
} from '@/lib/home/quick-add-cards';
import {
  deleteHealthRecord,
  getDefaultUser,
  getHealthRecordById,
  getHealthRecordsForUserOnDate,
  updateHealthRecord,
} from '@/hooks/health/health-records-entity-writes';
import type { HealthRecordRow } from '@/lib/repositories/health/health.types';
import {
  analyzeFoodIntakeComment,
  type FoodAdjustIntakeJson,
} from '@/lib/zhipu-image-parse';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type IntakeMetric = 'hydration' | 'protein' | 'carbohydrate' | 'calories';

export const HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY = 'ai_text_intake';
const PAGE_API_KEY = 'intake-record-detail';
const METRIC_ORDER: IntakeMetric[] = ['hydration', 'protein', 'carbohydrate', 'calories'];

function formatIntakeAmount(value: number, unit: 'ml' | 'g' | 'kcal'): string {
  const formatted = Number(value.toFixed(2)).toString();
  return `${formatted}${unit}`;
}

function formatLocaleNum(n: number): string {
  return Math.round(n).toLocaleString('zh-CN');
}

function getAmount(row: HealthRecordRow, metric: IntakeMetric): number {
  if (metric === 'hydration') return row.hydration;
  if (metric === 'protein') return row.protein;
  if (metric === 'carbohydrate') return row.carbohydrate;
  return row.calories;
}

function getTarget(row: HealthRecordRow, metric: IntakeMetric): number {
  if (metric === 'hydration') return row.target_hydration;
  if (metric === 'protein') return row.target_protein;
  if (metric === 'carbohydrate') return row.target_carbohydrate;
  return row.target_calories;
}

function parseMetricParam(raw: string | string[] | undefined): IntakeMetric | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (v === 'hydration' || v === 'protein' || v === 'carbohydrate' || v === 'calories') return v;
  if (v === 'sodium') return 'calories';
  return null;
}

function resolveFocusMetric(row: HealthRecordRow, requested: IntakeMetric | null): IntakeMetric {
  if (requested && getAmount(row, requested) > 0) return requested;
  for (const m of METRIC_ORDER) {
    if (getAmount(row, m) > 0) return m;
  }
  return 'hydration';
}

function percentOfTarget(current: number, target: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(target) || target <= 0) return 0;
  return Math.round((current / target) * 100);
}

export function sourceLabel(row: HealthRecordRow, catalog: QuickAddCardItem[]): string {
  if (row.source_image_uri?.trim()) return 'AI 拍照';
  if (row.quick_add_key === HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY) return 'AI 文本';
  if (!row.quick_add_key) {
    const hasMulti =
      [row.hydration > 0, row.protein > 0, row.carbohydrate > 0, row.calories > 0].filter(Boolean).length > 1;
    if (hasMulti && row.hydration === 0) return '拍照 / 合并';
    return '手动';
  }
  const map = createQuickAddItemMap(catalog);
  return map.get(row.quick_add_key)?.label ?? '快捷卡';
}

export function sourceDetail(row: HealthRecordRow, catalog: QuickAddCardItem[]): string {
  const base = sourceLabel(row, catalog);
  if (row.quick_add_key === HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY) return `${base} · 原文已保留`;
  if (row.source_image_uri?.trim()) return `${base} · 来源图已保存`;
  if (row.intake_display_title?.trim()) return `${base} · 标题已保留`;
  return base;
}

export function heroTitle(row: HealthRecordRow, catalog: QuickAddCardItem[]): string {
  const t = row.intake_display_title?.trim();
  if (t) return t;
  if (row.source_image_uri?.trim()) return 'AI 拍照识别';
  if (row.quick_add_key === HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY) return 'AI 文本记录';
  if (row.quick_add_key) {
    const map = createQuickAddItemMap(catalog);
    return map.get(row.quick_add_key)?.label ?? '摄入记录';
  }
  return '摄入记录';
}

export function heroSubtitle(row: HealthRecordRow): string {
  const parts: string[] = [];
  if (row.protein > 0) parts.push(`蛋白 ${formatIntakeAmount(row.protein, 'g')}`);
  if (row.carbohydrate > 0) parts.push(`碳水 ${formatIntakeAmount(row.carbohydrate, 'g')}`);
  if (row.hydration > 0) parts.push(`水分 ${formatIntakeAmount(row.hydration, 'ml')}`);
  if (row.calories > 0) parts.push(`热量 ${formatIntakeAmount(row.calories, 'kcal')}`);
  return parts.join(' · ') || '暂无营养明细';
}

export function heroKicker(row: HealthRecordRow): string {
  const kinds = [row.hydration > 0, row.protein > 0, row.carbohydrate > 0, row.calories > 0].filter(Boolean).length;
  if (row.source_image_uri?.trim()) return kinds > 1 ? `AI 拍照识别 · 合并 ${kinds} 项` : 'AI 拍照识别';
  if (row.quick_add_key === HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY) {
    return kinds > 1 ? `AI 文本记录 · 合并 ${kinds} 项` : 'AI 文本记录';
  }
  if (kinds > 1) return `摄入记录 · 合并 ${kinds} 项`;
  return '摄入记录';
}

export function formatRecordDateTime(createdAt: string, recordDate: string): string {
  const ymd = recordDate.slice(0, 10);
  const d = parseYmd(ymd);
  const hm = formatStoredDatetimeHm(createdAt);
  if (!d) return `${ymd} ${hm}`;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day} ${hm}`;
}

function syncBadge(status: string | undefined): { label: string; tone: 'ok' | 'warn' } {
  const s = (status ?? '').toLowerCase();
  if (s === 'synced' || s === '') return { label: '已同步', tone: 'ok' };
  if (s.includes('pending')) return { label: '待同步', tone: 'warn' };
  return { label: status || '本地', tone: 'warn' };
}

export function otherRecordPrimary(
  row: HealthRecordRow,
  nutrients: { hydration: string; protein: string; carbohydrate: string; calories: string },
): {
  title: string;
  meta: string;
  amount: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
} {
  const title = row.intake_display_title?.trim() || (row.source_image_uri?.trim() ? '拍照记录' : '摄入记录');
  const time = formatStoredDatetimeHm(row.created_at);
  if (row.hydration > 0 && row.protein <= 0 && row.carbohydrate <= 0 && row.calories <= 0) {
    return {
      title,
      meta: `${time} · 水分 ${formatIntakeAmount(row.hydration, 'ml')}`,
      amount: formatIntakeAmount(row.hydration, 'ml'),
      icon: 'water-drop',
      color: nutrients.hydration,
    };
  }
  if (row.protein > 0 && row.hydration <= 0 && row.carbohydrate <= 0 && row.calories <= 0) {
    return {
      title,
      meta: `${time} · 蛋白 ${formatIntakeAmount(row.protein, 'g')}`,
      amount: formatIntakeAmount(row.protein, 'g'),
      icon: 'restaurant',
      color: nutrients.protein,
    };
  }
  if (row.calories > 0) {
    return {
      title,
      meta: `${time} · 热量 ${Math.round(row.calories)} kcal`,
      amount: `${Math.round(row.calories)} kcal`,
      icon: 'local-fire-department',
      color: nutrients.calories,
    };
  }
  if (row.carbohydrate > 0) {
    return {
      title,
      meta: `${time} · 碳水 ${formatIntakeAmount(row.carbohydrate, 'g')}`,
      amount: formatIntakeAmount(row.carbohydrate, 'g'),
      icon: 'rice-bowl',
      color: nutrients.carbohydrate,
    };
  }
  return {
    title,
    meta: time,
    amount: '—',
    icon: 'restaurant',
    color: nutrients.protein,
  };
}

function estimatePointImpact(
  row: HealthRecordRow,
  settings: HealthMetricPointsSettings,
): { text: string; pointsLabel: string } | null {
  if (!settings.enabled || settings.rewardPoints === 0) {
    return { text: '积分规则未启用', pointsLabel: '0 分' };
  }
  const hits: string[] = [];
  let points = 0;
  for (const metric of ['hydration', 'protein', 'carbohydrate'] as const) {
    const pct = percentOfTarget(getAmount(row, metric), getTarget(row, metric));
    if (getAmount(row, metric) <= 0) continue;
    if (isIntakeMetricRewardEligible(pct, settings)) {
      const label = metric === 'hydration' ? '水分' : metric === 'protein' ? '蛋白' : '碳水';
      hits.push(`${label}达到 ${settings.thresholdPercent}% 阈值`);
      points += settings.rewardPoints;
    }
  }
  if (hits.length === 0) {
    return { text: '本条未触发达标加分', pointsLabel: '0 分' };
  }
  return {
    text: hits.slice(0, 2).join(' · '),
    pointsLabel: `+${points} 分`,
  };
}

export type IntakeRecordDetailScreenModel = Record<string, any>;

export function useIntakeRecordDetailScreen(): IntakeRecordDetailScreenModel {
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { hh, nutrients, isDark } = useHealthHomeTheme();
  const { animate: entranceOn } = useHealthMotionGate();
  const { recordId: recordIdParam, date: dateParam, metric: metricParam } = useLocalSearchParams<{
    recordId?: string;
    date?: string;
    metric?: string;
  }>();

  const recordId = Array.isArray(recordIdParam) ? recordIdParam[0] : recordIdParam;
  const dateYmd = Array.isArray(dateParam) ? dateParam[0] : dateParam;

  const [loading, setLoading] = React.useState(true);
  const [row, setRow] = React.useState<HealthRecordRow | null>(null);
  const [sameDayRows, setSameDayRows] = React.useState<HealthRecordRow[]>([]);
  const [forbidden, setForbidden] = React.useState(false);
  const [catalog, setCatalog] = React.useState<QuickAddCardItem[]>([]);
  const [pointsSettings, setPointsSettings] = React.useState<HealthMetricPointsSettings>(
    DEFAULT_HEALTH_METRIC_POINTS_SETTINGS,
  );
  const [deleting, setDeleting] = React.useState(false);
  const [deleteSheetOpen, setDeleteSheetOpen] = React.useState(false);
  const [imageLoadError, setImageLoadError] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [adjustOpen, setAdjustOpen] = React.useState(false);
  const [commentRegenBusy, setCommentRegenBusy] = React.useState(false);
  const [contentReady, setContentReady] = React.useState(false);
  const enterKeyRef = React.useRef<string | null>(null);

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      if (!recordId?.trim()) {
        setRow(null);
        setForbidden(false);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        await wrapLoad(async () => {
          const [user, items, rec, settings] = await Promise.all([
            getDefaultUser(),
            loadAllQuickAddItems(),
            getHealthRecordById(recordId.trim()),
            loadHealthMetricPointsSettings(),
          ]);
          setCatalog(items);
          setPointsSettings(settings);
          if (!rec || !user?.id || rec.user_id !== user.id) {
            setRow(null);
            setSameDayRows([]);
            setForbidden(Boolean(rec && user?.id && rec.user_id !== user.id));
            return;
          }
          setRow(rec);
          setImageLoadError(false);
          const ymd = dateYmd?.slice(0, 10) || rec.record_date.slice(0, 10);
          const dayRows = await getHealthRecordsForUserOnDate(user.id, ymd);
          setSameDayRows(
            dayRows
              .filter((r) => r.id !== rec.id)
              .sort((a, b) => compareDatetimeDesc(a.created_at, b.created_at)),
          );
          if (enterKeyRef.current !== rec.id) {
            enterKeyRef.current = rec.id;
            setContentReady(false);
            requestAnimationFrame(() => setContentReady(true));
          } else {
            setContentReady(true);
          }
        }, forceRefresh);
      } catch {
        setRow(null);
        setForbidden(false);
        setSameDayRows([]);
        setContentReady(false);
      } finally {
        setLoading(false);
      }
    },
    [recordId, dateYmd, wrapLoad],
  );

  const detailEnterOn = entranceOn && contentReady && Boolean(row);

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );

  const focusMetric = row ? resolveFocusMetric(row, parseMetricParam(metricParam)) : 'hydration';
  void focusMetric;

  const intakePhotoUri = row?.source_image_uri?.trim() ?? '';
  const pointImpact = row ? estimatePointImpact(row, pointsSettings) : null;
  const sync = syncBadge(row?.sync_status);

  const metricCells = React.useMemo(() => {
    if (!row) return [];
    return [
      {
        key: 'hydration' as const,
        label: '水分',
        value: `${formatLocaleNum(row.hydration)} ml`,
        color: nutrients.hydration,
      },
      {
        key: 'protein' as const,
        label: '蛋白',
        value: `${formatLocaleNum(row.protein)} g`,
        color: nutrients.protein,
      },
      {
        key: 'carbohydrate' as const,
        label: '碳水',
        value: `${formatLocaleNum(row.carbohydrate)} g`,
        color: nutrients.carbohydrate,
      },
      {
        key: 'calories' as const,
        label: '热量',
        value: `${formatLocaleNum(row.calories)} kcal`,
        color: nutrients.calories,
      },
    ];
  }, [row, nutrients]);

  const targetSnapshot = React.useMemo(() => {
    if (!row) return '';
    return [
      `${formatLocaleNum(row.target_hydration)} ml`,
      `${formatLocaleNum(row.target_protein)} g`,
      `${formatLocaleNum(row.target_carbohydrate)} g`,
      `${formatLocaleNum(row.target_calories)} kcal`,
    ].join(' · ');
  }, [row]);

  const openDeleteSheet = () => {
    if (!recordId || deleting || !row) return;
    setMenuOpen(false);
    setDeleteSheetOpen(true);
  };

  const performDelete = async () => {
    if (!recordId || deleting) return;
    setDeleting(true);
    try {
      await deleteHealthRecord(recordId.trim());
      setDeleteSheetOpen(false);
      toast.success('已删除');
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '删除失败，请稍后重试'));
    } finally {
      setDeleting(false);
    }
  };

  const onEdit = () => {
    setMenuOpen(false);
    setAdjustOpen(true);
  };

  const onConfirmAdjust = React.useCallback(
    async (draft: FoodAdjustIntakeJson) => {
      if (!row?.id) return;
      await updateHealthRecord(row.id, {
        hydration: draft.hydration_ml,
        protein: draft.protein_g,
        carbohydrate: draft.carbohydrate_g,
        calories: draft.calories_kcal,
        intake_display_title: draft.food_summary.trim() || row.intake_display_title,
        intake_ai_comment: draft.ai_evaluation.trim() || row.intake_ai_comment,
      });
      toast.success('已更新');
      await reload(true);
    },
    [reload, row],
  );

  const onRegenComment = React.useCallback(async () => {
    if (!row?.id || commentRegenBusy) return;
    setCommentRegenBusy(true);
    try {
      const gapParts: string[] = [];
      if (row.target_hydration > 0) {
        const rem = Math.max(0, Math.round(row.target_hydration - row.hydration));
        if (rem > 0) gapParts.push(`水分还差约 ${rem}ml（单条对照当日目标快照）`);
      }
      if (row.target_protein > 0) {
        const rem = Math.max(0, Math.round(row.target_protein - row.protein));
        if (rem > 0) gapParts.push(`蛋白还差约 ${rem}g`);
      }
      const r = await analyzeFoodIntakeComment({
        title: heroTitle(row, catalog),
        hydrationMl: row.hydration,
        proteinG: row.protein,
        carbohydrateG: row.carbohydrate,
        caloriesKcal: row.calories,
        gapHint: gapParts.join('；') || undefined,
      });
      if (!r.ok) {
        toast.warn(r.error || '暂时无法换点评');
        return;
      }
      const next = r.data.ai_evaluation.trim();
      if (!next) {
        toast.warn('未得到有效点评');
        return;
      }
      await updateHealthRecord(row.id, { intake_ai_comment: next });
      toast.success('点评已更新');
      await reload(true);
    } catch (e) {
      toast.error(toUserMessage(e, '换点评失败'));
    } finally {
      setCommentRegenBusy(false);
    }
  }, [catalog, commentRegenBusy, reload, row]);

  const deletePreview = React.useMemo(() => {
    if (!row) return null;
    const labels: string[] = [];
    if (row.hydration > 0) labels.push('水分');
    if (row.protein > 0) labels.push('蛋白');
    if (row.carbohydrate > 0) labels.push('碳水');
    if (row.calories > 0) labels.push('热量');
    const merge =
      labels.length >= 2 ? `合并${labels.join(' / ')}` : labels.length === 1 ? labels[0]! : '摄入';
    const timeHm = formatStoredDatetimeHm(row.created_at);
    const custom = row.intake_display_title?.trim();
    const title = custom || (row.source_image_uri?.trim() ? 'AI 拍照识别' : '这条记录');
    const pointsDelta =
      pointsSettings.enabled && pointsSettings.rewardPoints > 0
        ? -Math.abs(pointsSettings.rewardPoints)
        : null;
    return {
      title,
      detail: timeHm ? `${timeHm} · ${merge}` : merge,
      icon: (row.source_image_uri?.trim() ? 'photo-camera' : 'restaurant') as keyof typeof MaterialIcons.glyphMap,
      iconColor: nutrients.protein,
      pointsDelta,
    };
  }, [row, pointsSettings.enabled, pointsSettings.rewardPoints, nutrients.protein]);

  const recordTimeHm = row ? formatStoredDatetimeHm(row.created_at) : '';

  return {
    adjustOpen,
    catalog,
    commentRegenBusy,
    contentReady,
    dateParam,
    dateYmd,
    deletePreview,
    deleteSheetOpen,
    deleting,
    detailEnterOn,
    enterKeyRef,
    entranceOn,
    focusMetric,
    forbidden,
    hh,
    imageLoadError,
    insets,
    intakePhotoUri,
    isDark,
    loading,
    menuOpen,
    metricCells,
    metricParam,
    nutrients,
    onConfirmAdjust,
    onEdit,
    onRegenComment,
    openDeleteSheet,
    performDelete,
    pointImpact,
    pointsSettings,
    recordId,
    recordIdParam,
    recordTimeHm,
    refreshControl,
    reload,
    router,
    row,
    sameDayRows,
    setAdjustOpen,
    setCatalog,
    setCommentRegenBusy,
    setContentReady,
    setDeleteSheetOpen,
    setDeleting,
    setForbidden,
    setImageLoadError,
    setLoading,
    setMenuOpen,
    setPointsSettings,
    setRow,
    setSameDayRows,
    sync,
    targetSnapshot,
    wrapLoad,
  };
}
