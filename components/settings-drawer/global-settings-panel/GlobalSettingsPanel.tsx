/**
 * 全局设置面板薄壳（2.I.7）：云备份 / 日界等编排在 useGlobalSettingsPanel。
 */
import React from 'react';
import { useGlobalSettingsPanel } from '@/hooks/settings/use-global-settings-panel';
import type { GlobalSettingsPanelProps } from './types';
import { GlobalSettingsPanelBody } from './panel-body';

export function GlobalSettingsPanel(props: GlobalSettingsPanelProps) {
  const model = useGlobalSettingsPanel(props);
  return <GlobalSettingsPanelBody {...model} />;
}
