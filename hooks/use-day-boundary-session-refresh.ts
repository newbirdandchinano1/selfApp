/**
 * 4.C.1：跨逻辑日界时的页面会话刷新（业务副作用）。
 *
 * DayBoundaryContext 只负责日界订阅与 dayClock；
 * 清 page-api 会话标记放在本 Hook，避免公共 context 反向依赖数据层。
 */
import { useEffect, useRef } from 'react';

import { useDayBoundary } from '@/contexts/day-boundary-context';
import { clearPageLoadedInSession } from '@/lib/page-api-session';
import {
  DEFAULT_TASKS_DAY_BOUNDARY,
  getLogicalLocalYmd,
} from '@/lib/tasks/tasks-logical-day';

function currentDayKey(boundary: { hour: number; minute: number }): string {
  const now = new Date();
  const configuredYmd = getLogicalLocalYmd(now, boundary);
  const midnightYmd = getLogicalLocalYmd(now, DEFAULT_TASKS_DAY_BOUNDARY);
  return `${configuredYmd}|${midnightYmd}`;
}

/** 在 DayBoundaryProvider 子树内调用：逻辑日 key 前进时清会话加载标记 */
export function useDayBoundarySessionRefresh(): void {
  const { boundary, dayClock } = useDayBoundary();
  const lastKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const key = currentDayKey(boundary);
    const prev = lastKeyRef.current;
    if (prev == null) {
      lastKeyRef.current = key;
      return;
    }
    if (prev === key) return;
    lastKeyRef.current = key;
    clearPageLoadedInSession();
  }, [boundary, dayClock]);
}
