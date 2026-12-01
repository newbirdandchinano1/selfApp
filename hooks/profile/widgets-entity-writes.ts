/**
 * 桌面小组件 / 日程轴设置门面（1.G.7 widgets*）。
 * 设置卡经此读日程轴配置，不再直连 repository。
 */
import { getScheduleAxisSettings } from '@/lib/repositories/schedule/schedule-store';

export async function loadScheduleAxisSettingsForWidgets(
  ...args: Parameters<typeof getScheduleAxisSettings>
) {
  return getScheduleAxisSettings(...args);
}
