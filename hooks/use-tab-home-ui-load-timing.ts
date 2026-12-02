/**
 * 沙盒：订阅主 Tab 界面首屏耗时样本（正式包 enabled=false）。
 */
import {
  formatTabHomeUiLoadTimingMarkdown,
  isTabHomeUiLoadTimingEnabled,
  listTabHomeUiLoadSummaries,
  resetTabHomeUiLoadTiming,
  subscribeTabHomeUiLoadTiming,
  TAB_HOME_UI_LOAD_SAMPLE_LIMIT,
  type TabHomeUiLoadSummary,
} from '@/lib/page-api-ui-load-timing';
import { useCallback, useEffect, useState } from 'react';

export function useTabHomeUiLoadTiming(): {
  enabled: boolean;
  summaries: TabHomeUiLoadSummary[];
  sampleLimit: number;
  allReady: boolean;
  reset: () => void;
  toMarkdown: () => string;
} {
  const enabled = isTabHomeUiLoadTimingEnabled();
  const [summaries, setSummaries] = useState<TabHomeUiLoadSummary[]>(() =>
    enabled ? listTabHomeUiLoadSummaries() : [],
  );

  useEffect(() => {
    if (!enabled) return;
    setSummaries(listTabHomeUiLoadSummaries());
    return subscribeTabHomeUiLoadTiming(() => {
      setSummaries(listTabHomeUiLoadSummaries());
    });
  }, [enabled]);

  const reset = useCallback(() => {
    resetTabHomeUiLoadTiming();
  }, []);

  const toMarkdown = useCallback(() => formatTabHomeUiLoadTimingMarkdown(), []);

  return {
    enabled,
    summaries,
    sampleLimit: TAB_HOME_UI_LOAD_SAMPLE_LIMIT,
    allReady: summaries.length > 0 && summaries.every((s) => s.ready),
    reset,
    toMarkdown,
  };
}
