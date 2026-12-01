/** 日复盘编辑页入口（1.F.2a）：Hook 负责状态，View 负责展示。 */
import { useDailyReviewEditScreen } from '@/hooks/review/use-daily-review-edit-screen';
import { DailyReviewEditScreenView } from '@/screens/review/daily-review-edit-screen-view';
import React from 'react';

export function DailyReviewEditScreen() {
  const model = useDailyReviewEditScreen();
  return <DailyReviewEditScreenView {...model} />;
}