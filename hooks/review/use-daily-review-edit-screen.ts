/** 日复盘编辑页业务状态（1.F.2a）：参数解析、切日本地状态、已读回执。 */
import { acknowledgeInboxSources } from '@/lib/repositories/notifications/notification-inbox';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

export type DailyReviewEditScreenModel = {
  ymd: string;
  focusEmpty: boolean;
  onYmdChange: (next: string) => void;
  goBack: () => void;
};

export function useDailyReviewEditScreen(): DailyReviewEditScreenModel {
  const router = useRouter();
  const params = useLocalSearchParams<{ ymd?: string | string[]; focusEmpty?: string | string[] }>();
  const paramYmd = (Array.isArray(params.ymd) ? params.ymd[0] : params.ymd)?.trim() ?? '';
  const focusEmptyRaw = Array.isArray(params.focusEmpty) ? params.focusEmpty[0] : params.focusEmpty;
  const focusEmpty = focusEmptyRaw === '1' || focusEmptyRaw?.toLowerCase() === 'true';
  /** 切日只改本地状态，避免 router.replace 触发切屏动画与整页重挂 */
  const [ymd, setYmd] = useState(paramYmd);

  useEffect(() => {
    if (paramYmd) setYmd(paramYmd);
  }, [paramYmd]);

  useEffect(() => {
    if (!ymd) return;
    void acknowledgeInboxSources({ anchors: ['daily-review'] });
  }, [ymd]);

  const onYmdChange = useCallback((next: string) => {
    setYmd(next);
  }, []);

  const goBack = useCallback(() => {
    router.back();
  }, [router]);

  return { ymd, focusEmpty, onYmdChange, goBack };
}