/**
 * 我的道路：默认「当前月工作台」；完整年季月树在「道路全景」。
 * 组装页（1.D.4）：状态/副作用在 useLifeRoadScreen，JSX 在 LifeRoadScreenView。
 */
import { useLifeRoadScreen } from '@/hooks/life-road/use-life-road-screen';
import { LifeRoadScreenView } from '@/screens/profile/life-road-screen-view';
import React from 'react';

export default function LifeRoadScreen() {
  const state = useLifeRoadScreen();
  return <LifeRoadScreenView {...state} />;
}
