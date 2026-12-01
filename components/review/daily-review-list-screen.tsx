/** 日复盘列表页入口（1.F.2a）：Hook 负责状态，View 负责展示。 */
import { useDailyReviewListScreen } from '@/hooks/review/use-daily-review-list-screen';
import { DailyReviewListScreenView } from '@/screens/review/daily-review-list-screen-view';
import React from 'react';

export function DailyReviewListScreen() {
  const model = useDailyReviewListScreen();
  return <DailyReviewListScreenView {...model} />;
}