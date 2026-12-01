/**
 * 复盘 Hub 薄壳（2.F.5）：业务在 useReviewHubScreen，展示在 ReviewHubScreenView。
 */
import { useReviewHubScreen } from '@/hooks/review/use-review-hub-screen';
import { ReviewHubScreenView } from '@/screens/review/review-hub-screen-view';
import React from 'react';

export function ReviewHubScreen() {
  const model = useReviewHubScreen();
  return <ReviewHubScreenView model={model} />;
}
