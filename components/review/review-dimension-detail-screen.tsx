/** 日 / 周 / 月维度详情屏薄壳（1.F.2c）：业务在 useReviewDimensionDetail，展示在 ReviewDimensionDetailView。 */
import { useReviewDimensionDetail } from '@/hooks/review/use-review-dimension-detail';
import type { ReviewJournalScope } from '@/lib/repositories/insights/review-journal-store';
import { ReviewDimensionDetailView } from '@/screens/review/review-dimension-detail-view';

export function ReviewDimensionDetailScreen({ scope }: { scope: ReviewJournalScope }) {
  const model = useReviewDimensionDetail(scope);
  return <ReviewDimensionDetailView {...model} />;
}
