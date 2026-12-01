/**
 * 复盘设置薄壳（2.F.5）：业务在 useReviewSettingsScreen，展示在 View。
 */
import { useReviewSettingsScreen } from '@/hooks/review/use-review-settings-screen';
import { ReviewSettingsScreenView } from '@/screens/review/review-settings-screen-view';
import React from 'react';

export function ReviewSettingsScreen() {
  const model = useReviewSettingsScreen();
  return <ReviewSettingsScreenView model={model} />;
}
