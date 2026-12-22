/**
 * 日复盘开放时刻：与每日提醒时间同源；到点前只读，到点后可写。
 * 负责读设置 + 到点自动翻可写（定时 / 回前台）。
 */
import {
  getDailyReviewOpenClock,
  getDefaultDailyReviewOpenClock,
  msUntilDailyReviewOpensOnYmd,
  type DailyReviewOpenClock,
} from '@/lib/review/daily-review-reminder-settings';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

export function useDailyReviewOpenClock(ymd: string, todayYmd: string): {
  openClock: DailyReviewOpenClock;
  /** 依赖此值可使 canEdit 在到点后重算 */
  openTick: number;
} {
  const [openClock, setOpenClock] = useState<DailyReviewOpenClock>(getDefaultDailyReviewOpenClock);
  const [openTick, setOpenTick] = useState(0);

  const refreshClock = useCallback(() => {
    void getDailyReviewOpenClock().then(next => {
      setOpenClock(prev =>
        prev.hour === next.hour && prev.minute === next.minute ? prev : next,
      );
      setOpenTick(t => t + 1);
    });
  }, []);

  useEffect(() => {
    refreshClock();
  }, [refreshClock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refreshClock();
    });
    return () => sub.remove();
  }, [refreshClock]);

  useEffect(() => {
    if (!ymd || ymd !== todayYmd) return;
    const ms = msUntilDailyReviewOpensOnYmd(ymd, openClock);
    if (ms == null) return;
    const timer = setTimeout(() => setOpenTick(t => t + 1), Math.min(ms + 50, 2_147_000_000));
    return () => clearTimeout(timer);
  }, [ymd, todayYmd, openClock.hour, openClock.minute, openTick]);

  return { openClock, openTick };
}
