/**
 * AI 复盘分析薄壳（2.F.5）：业务在 useReviewAiAnalysisScreen，展示在 View。
 */
import {
  useReviewAiAnalysisScreen,
  type ReviewAiAnalysisScreenProps,
} from '@/hooks/review/use-review-ai-analysis-screen';
import { ReviewAiAnalysisScreenView } from '@/screens/review/review-ai-analysis-screen-view';
import React from 'react';

export type { ReviewAiAnalysisScreenProps };

export function ReviewAiAnalysisScreen(props: ReviewAiAnalysisScreenProps) {
  const model = useReviewAiAnalysisScreen(props);
  return <ReviewAiAnalysisScreenView model={model} />;
}
