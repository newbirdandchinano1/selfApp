/**
 * 星座运势详情薄壳（7.C.3）：状态在 useHoroscopeDetailScreen，JSX 在 View。
 */
import { useHoroscopeDetailScreen } from '@/hooks/profile/use-horoscope-detail-screen';
import { HoroscopeDetailScreenView } from '@/screens/profile/horoscope-detail-screen-view';
import React from 'react';

export default function HoroscopeDetailScreen() {
  const model = useHoroscopeDetailScreen();
  return <HoroscopeDetailScreenView {...model} />;
}
