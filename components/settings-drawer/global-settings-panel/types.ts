import type { Gesture } from 'react-native-gesture-handler';
import type { SettingsSection } from '../settings-drawer-context';

export type ScrollHandle = { scrollTo: (opts: { y: number; animated?: boolean }) => void };

export type IconTone = 'amber' | 'clay' | 'sage' | 'pine';

export type GlobalSettingsPanelProps = {
  initialSection: SettingsSection | null;
  onSectionScrolled?: () => void;
  /** 与列表滚动并行识别，用于面板内左滑收起 */
  panCloseGesture?: ReturnType<typeof Gesture.Pan>;
};
