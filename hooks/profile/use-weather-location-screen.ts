/**
 * useWeatherLocationScreen（7.C.3）：无 JSX。
 */
import { useFoldTheme } from '@/hooks/use-fold-theme';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  WEATHER_CITY_PRESETS,
  defaultWeatherLocationSettings,
  loadWeatherLocationSettings,
  saveWeatherLocationSettings,
  type WeatherLocationMode,
  type WeatherLocationSettings,
} from '@/hooks/bridges/weather-location';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

export type WeatherLocationScreenModel = ReturnType<typeof useWeatherLocationScreen>;

export function useWeatherLocationScreen() {
  const router = useRouter();
  const { fold } = useFoldTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<WeatherLocationMode>('auto');
  const [label, setLabel] = useState('');
  const [latText, setLatText] = useState('');
  const [lngText, setLngText] = useState('');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const s = await loadWeatherLocationSettings();
        if (cancelled) return;
        setMode(s.mode);
        setLabel(s.label);
        setLatText(s.lat != null ? String(s.lat) : '');
        setLngText(s.lng != null ? String(s.lng) : '');
      } catch {
        if (!cancelled) {
          const d = defaultWeatherLocationSettings();
          setMode(d.mode);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const applyPreset = useCallback((p: (typeof WEATHER_CITY_PRESETS)[number]) => {
    setMode('manual');
    setLabel(p.label);
    setLatText(String(p.lat));
    setLngText(String(p.lng));
  }, []);

  const onSave = useCallback(async () => {
    setSaving(true);
    try {
      const latRaw = latText.trim();
      const lngRaw = lngText.trim();
      const lat = latRaw === '' ? null : Number(latRaw);
      const lng = lngRaw === '' ? null : Number(lngRaw);

      if (mode === 'manual') {
        if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
          toast.error('手动模式请填写有效的纬度与经度');
          return;
        }
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          toast.error('经纬度超出范围');
          return;
        }
      }

      const next: WeatherLocationSettings = {
        mode,
        label: label.trim(),
        lat: mode === 'manual' ? lat : null,
        lng: mode === 'manual' ? lng : null,
      };
      await saveWeatherLocationSettings(next);
      toast.success(mode === 'auto' ? '已改为自动定位' : '手动位置已保存');
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败'));
    } finally {
      setSaving(false);
    }
  }, [label, latText, lngText, mode, router]);

  return {
    applyPreset,
    fold,
    label,
    latText,
    lngText,
    loading,
    mode,
    onSave,
    presets: WEATHER_CITY_PRESETS,
    router,
    saving,
    setLabel,
    setLatText,
    setLngText,
    setMode,
  };
}
