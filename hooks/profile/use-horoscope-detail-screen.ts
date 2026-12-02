/**
 * useHoroscopeDetailScreen（7.C.3）：无 JSX。
 */
import {
  apiExternalHoroscope,
  type ExternalHoroscopeDayLike,
  type ExternalHoroscopeMonth,
  type ExternalHoroscopeWeek,
  type ExternalHoroscopeYear,
} from '@/hooks/bridges/api/endpoints/external';
import { toUserMessage } from '@/lib/app-feedback';
import { resolveZodiacVisual } from '@/lib/zodiac-visuals';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type HoroscopeDetailScreenModel = ReturnType<typeof useHoroscopeDetailScreen>;

export function useHoroscopeDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { fold, isDark } = useFoldTheme();
  const params = useLocalSearchParams<{ star?: string }>();
  const star = useMemo(() => {
    const raw = params.star;
    const v = Array.isArray(raw) ? raw[0] : raw;
    return (v ?? '').trim();
  }, [params.star]);
  const zodiac = useMemo(
    () => resolveZodiacVisual(star, isDark ? 'dark' : 'light'),
    [isDark, star],
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signName, setSignName] = useState(star || zodiac.name);
  const [day, setDay] = useState<ExternalHoroscopeDayLike | null>(null);
  const [tomorrow, setTomorrow] = useState<ExternalHoroscopeDayLike | null>(null);
  const [week, setWeek] = useState<ExternalHoroscopeWeek | null>(null);
  const [month, setMonth] = useState<ExternalHoroscopeMonth | null>(null);
  const [year, setYear] = useState<ExternalHoroscopeYear | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    if (!star) {
      setLoading(false);
      setError('未指定星座');
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const data = await apiExternalHoroscope({
        star,
        scopes: 'all',
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      setSignName(data.sign?.name || star);
      setDay(data.day);
      setTomorrow(data.tomorrow);
      setWeek(data.week);
      setMonth(data.month);
      setYear(data.year);
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setError(toUserMessage(e, '运势加载失败'));
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  }, [star]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  return {
    day,
    error,
    fold,
    insets,
    load,
    loading,
    month,
    router,
    signName,
    star,
    tomorrow,
    week,
    year,
    zodiac,
  };
}
