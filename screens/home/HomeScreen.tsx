import { useHomeScreen } from '@/hooks/home/use-home-screen';
import { HomeScreenView } from '@/screens/home/home-screen-view';
import React from 'react';

/** 首页 Tab 组装页：状态/副作用在 Hook，JSX 在 View。 */
export default function HomeScreen() {
  const state = useHomeScreen();
  return <HomeScreenView {...state} />;
}
