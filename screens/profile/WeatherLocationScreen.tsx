/**
 * 天气位置薄壳（7.C.3）：状态在 useWeatherLocationScreen，JSX 在 View。
 */
import { useWeatherLocationScreen } from '@/hooks/profile/use-weather-location-screen';
import { WeatherLocationScreenView } from '@/screens/profile/weather-location-screen-view';
import React from 'react';

export default function WeatherLocationScreen() {
  const model = useWeatherLocationScreen();
  return <WeatherLocationScreenView {...model} />;
}
