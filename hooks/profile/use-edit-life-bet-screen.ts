/**
 * useEditLifeBetScreen（7.C.3）：无 JSX。
 */
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import { LIFE_BET_HORIZON_LABELS } from '@/hooks/bridges/life-road/life-road-labels';
import {
  currentCalendarYear,
  LIFE_BET_YEAR_ACTIVE_LIMIT,
  type LifeBetHorizon,
  type LifeBetStatus,
} from '@/lib/life-road/life-road-limits';
import {
  loadActiveYearBetCount,
  loadLifeBetById,
  loadLifeBetDerivedStats,
  loadLifeBetLinkedProjects,
  loadLifeBetProgressRatio,
  resolveLifeBetProgressPct,
  writeLifeBetCreate,
  writeLifeBetUpdate,
  type LifeBetActiveProjectRef,
} from '@/hooks/life-road/life-bet-entity-writes';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_KEY = 'edit-life-bet';
export const EDIT_LIFE_BET_TITLE_MAX = 40;
export const EDIT_LIFE_BET_NOTE_MAX = 200;

function parseHorizonParam(raw: unknown): LifeBetHorizon {
  const v = typeof raw === 'string' ? raw.trim() : '';
  if (v === 'multi' || v === 'farther' || v === 'year') return v;
  return 'year';
}

export function yearChipOptions(base: number): number[] {
  return [base, base + 1, base + 4, base + 9];
}

export type EditLifeBetScreenModel = ReturnType<typeof useEditLifeBetScreen>;

export function useEditLifeBetScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { fold } = useFoldTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const { notifyAncestorsDataChanged } = usePageApiSync(PAGE_KEY);
  const params = useLocalSearchParams<{ id: string; horizon?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const isNew = id === 'new' || !id;

  const [title, setTitle] = useState('');
  const [horizon, setHorizon] = useState<LifeBetHorizon>(() => parseHorizonParam(params.horizon));
  const [year, setYear] = useState(currentCalendarYear());
  const [status, setStatus] = useState<LifeBetStatus>('on_track');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [yearActiveCount, setYearActiveCount] = useState(0);
  const [projects, setProjects] = useState<LifeBetActiveProjectRef[]>([]);
  const [projectTotal, setProjectTotal] = useState(0);
  const [progressPct, setProgressPct] = useState<number | null>(null);

  const yearNow = currentCalendarYear();
  const yearOptions = useMemo(() => yearChipOptions(yearNow), [yearNow]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const count = await loadActiveYearBetCount(yearNow);
      if (!cancelled) setYearActiveCount(count);
    })();
    return () => {
      cancelled = true;
    };
  }, [yearNow]);

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    void (async () => {
      try {
        const row = await loadLifeBetById(id, { serverFallback: true });
        if (cancelled) return;
        if (!row) {
          Alert.alert('未找到这条道路', undefined, [
            { text: '好', onPress: () => router.back() },
          ]);
          return;
        }
        setTitle(row.title);
        setHorizon(row.horizon);
        setYear(row.year != null ? row.year : yearNow);
        setStatus(row.status);
        setNote(row.note ?? '');

        const [linked, derived, taskRatio] = await Promise.all([
          loadLifeBetLinkedProjects(row.id, 4),
          loadLifeBetDerivedStats(row.id, row.status),
          loadLifeBetProgressRatio(row.id),
        ]);
        if (cancelled) return;
        setProjects(linked?.projects ?? []);
        setProjectTotal(linked?.total ?? 0);
        setProgressPct(
          Math.round(
            resolveLifeBetProgressPct(row.status, taskRatio, derived.activeProjectCount) * 100,
          ),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, isNew, router, yearNow]);

  const occupiesSlot =
    horizon === 'year' && (status === 'on_track' || status === 'paused');
  const remainingAfterSave = useMemo(() => {
    if (!occupiesSlot) return null;
    const nextCount = isNew ? yearActiveCount + 1 : yearActiveCount;
    return {
      before: yearActiveCount,
      after: Math.min(LIFE_BET_YEAR_ACTIVE_LIMIT, nextCount),
      left: Math.max(0, LIFE_BET_YEAR_ACTIVE_LIMIT - nextCount),
    };
  }, [isNew, occupiesSlot, yearActiveCount]);

  const headerSub = useMemo(() => {
    if (horizon !== 'year') return `${LIFE_BET_HORIZON_LABELS[horizon]} · 不占今年名额`;
    const left = Math.max(0, LIFE_BET_YEAR_ACTIVE_LIMIT - yearActiveCount);
    if (left <= 0) return '今年名额已满';
    return `今年还剩 ${left} 个名额`;
  }, [horizon, yearActiveCount]);

  const onSave = async () => {
    if (!title.trim()) {
      toast.warn('请填写标题');
      return;
    }
    const yearValue = horizon === 'year' ? year : year;
    if (horizon === 'year') {
      if ((status === 'on_track' || status === 'paused') && isNew) {
        const count = await loadActiveYearBetCount(yearValue);
        if (count >= LIFE_BET_YEAR_ACTIVE_LIMIT) {
          toast.warn(`今年进行中的道路赌注最多 ${LIFE_BET_YEAR_ACTIVE_LIMIT} 条`);
          router.replace({ pathname: '/life-road', params: { focus: 'full' } });
          return;
        }
      }
    }

    setSaving(true);
    try {
      if (isNew) {
        await writeLifeBetCreate({
          title,
          horizon,
          year: yearValue,
          note: note.trim() || null,
          status,
        });
      } else {
        await writeLifeBetUpdate(id, {
          title,
          horizon,
          year: yearValue,
          note: note.trim() || null,
          status,
        });
      }
      notifyAncestorsDataChanged();
      toast.success('已保存');
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请检查网络后重试'));
    } finally {
      setSaving(false);
    }
  };

  const bannerTone =
    remainingAfterSave == null
      ? { bg: '#EEF3EE', border: '#D3E0D4', color: '#3C614F' }
      : remainingAfterSave.left > 0
        ? { bg: '#EEF3EE', border: '#D3E0D4', color: '#3C614F' }
        : { bg: '#FBEEDC', border: '#E7CFA6', color: '#8B5A1E' };

  const onTitleChange = (t: string) => setTitle([...t].slice(0, EDIT_LIFE_BET_TITLE_MAX).join(''));
  const onNoteChange = (t: string) => setNote([...t].slice(0, EDIT_LIFE_BET_NOTE_MAX).join(''));
  const onHorizonChange = (opt: LifeBetHorizon) => {
    setHorizon(opt);
    if (opt === 'year') setYear(yearNow);
  };
  const onLinkProjectHint = () => toast.warn('请在任务页项目详情中设置归属道路');
  const onOpenProject = (projectId: string) =>
    router.push({ pathname: '/edit-project', params: { id: projectId } });

  return {
    bannerTone,
    fold,
    headerSub,
    horizon,
    insets,
    isNew,
    loading,
    motionOn,
    note,
    onHorizonChange,
    onLinkProjectHint,
    onNoteChange,
    onOpenProject,
    onSave,
    onTitleChange,
    progressPct,
    projects,
    projectTotal,
    remainingAfterSave,
    router,
    saving,
    setStatus,
    setYear,
    status,
    title,
    year,
    yearNow,
    yearOptions,
  };
}
