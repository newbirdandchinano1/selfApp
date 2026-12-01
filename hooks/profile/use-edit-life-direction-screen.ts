/**
 * useEditLifeDirectionScreen（7.C.3）：无 JSX。
 */
import { useWardrobeFonts } from '@/hooks/wardrobe/use-wardrobe-fonts';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import {
  getLifeDirection,
  upsertLifeDirection,
} from '@/hooks/bridges/repositories/life-road/life-direction';
import type { LifeDirectionRow } from '@/lib/repositories/life-road/life-direction.types';
import { useLifeRoadTheme } from '@/hooks/use-life-road-theme';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_KEY = 'edit-life-direction';
export const EDIT_LIFE_DIRECTION_BODY_MAX = 200;
export const EDIT_LIFE_DIRECTION_THEME_MAX = 40;
export const EDIT_LIFE_DIRECTION_KEYWORD_MAX = 3;

export const EDIT_LIFE_DIRECTION_KEYWORD_POOL = [
  '长期主义',
  '作品感',
  '节奏',
  '身体',
  '自由',
  '关系',
  '深度',
  '探索',
] as const;

export const EDIT_LIFE_DIRECTION_SAMPLE_BODIES = [
  '把时间与注意力，持续投向真正重要的事：做少而深的作品，也留出足够的时间生活。',
  '成为一个能把复杂问题讲清楚的人，用手上的作品，换来选择的自由。',
  '让身体有力量，让关系有温度，让作品有分量。慢一点，但一直在走。',
];

type DirectionExtra = { keywords?: string[] };

export function parseLifeDirectionExtra(raw: string | null | undefined): DirectionExtra {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const keywords = (parsed as DirectionExtra).keywords;
    if (!Array.isArray(keywords)) return {};
    return {
      keywords: keywords.filter((k): k is string => typeof k === 'string' && k.trim().length > 0),
    };
  } catch {
    return {};
  }
}

export type EditLifeDirectionScreenModel = ReturnType<typeof useEditLifeDirectionScreen>;

export function useEditLifeDirectionScreen() {
  useWardrobeFonts();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lr } = useLifeRoadTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const { notifyAncestorsDataChanged } = usePageApiSync(PAGE_KEY);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [row, setRow] = useState<LifeDirectionRow | null>(null);
  const [body, setBody] = useState('');
  const [theme, setTheme] = useState('');
  const [keywords, setKeywords] = useState<string[]>([]);
  const sampleIdx = useRef(0);

  const load = useCallback(async () => {
    try {
      const next = await getLifeDirection({ serverFallback: true });
      setRow(next);
      setBody(next?.body ?? '');
      setTheme(next?.year_theme ?? '');
      setKeywords(
        parseLifeDirectionExtra(next?.extra_data).keywords?.slice(
          0,
          EDIT_LIFE_DIRECTION_KEYWORD_MAX,
        ) ?? [],
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const bodyLen = [...body].length;
  const dirty = useMemo(() => {
    const baseBody = row?.body ?? '';
    const baseTheme = row?.year_theme ?? '';
    const baseKw = (parseLifeDirectionExtra(row?.extra_data).keywords ?? []).join('|');
    return (
      body.trim() !== baseBody.trim() ||
      theme.trim() !== baseTheme.trim() ||
      keywords.join('|') !== baseKw
    );
  }, [body, keywords, row, theme]);

  const canSave = Boolean(body.trim()) && dirty && !saving && !loading;

  const toggleKeyword = (kw: string) => {
    setKeywords((prev) => {
      if (prev.includes(kw)) return prev.filter((k) => k !== kw);
      if (prev.length >= EDIT_LIFE_DIRECTION_KEYWORD_MAX) {
        toast.warn(`最多选 ${EDIT_LIFE_DIRECTION_KEYWORD_MAX} 个关键词`);
        return prev;
      }
      return [...prev, kw];
    });
  };

  const fillSample = (idx: number) => {
    const next = EDIT_LIFE_DIRECTION_SAMPLE_BODIES[idx % EDIT_LIFE_DIRECTION_SAMPLE_BODIES.length]!;
    sampleIdx.current = idx + 1;
    setBody(next.slice(0, EDIT_LIFE_DIRECTION_BODY_MAX));
  };

  const onBodyChange = (t: string) =>
    setBody([...t].slice(0, EDIT_LIFE_DIRECTION_BODY_MAX).join(''));
  const onThemeChange = (t: string) =>
    setTheme([...t].slice(0, EDIT_LIFE_DIRECTION_THEME_MAX).join(''));

  const onSave = async () => {
    if (!body.trim()) {
      toast.warn('先写一句总方向');
      return;
    }
    setSaving(true);
    try {
      const extra = JSON.stringify({ keywords });
      const saved = await upsertLifeDirection({
        id: row?.id,
        body,
        year_theme: theme.trim() || null,
        extra_data: keywords.length > 0 ? extra : null,
      });
      setRow(saved);
      notifyAncestorsDataChanged();
      toast.success('总方向已保存');
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请检查网络后重试'));
    } finally {
      setSaving(false);
    }
  };

  return {
    body,
    bodyLen,
    canSave,
    fillSample,
    keywords,
    loading,
    lr,
    motionOn,
    onBodyChange,
    onSave,
    onThemeChange,
    router,
    saving,
    theme,
    toggleKeyword,
    insets,
  };
}
