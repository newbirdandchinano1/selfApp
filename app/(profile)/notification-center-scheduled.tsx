/**
 * 已预约通知路由薄壳（2.G.7）：状态在 useNotificationCenterScheduledScreen，JSX 在 NotificationCenterScheduledScreenView。
 */
import { useNotificationCenterScheduledScreen } from '@/hooks/notifications/use-notification-center-scheduled-screen';
import { NotificationCenterScheduledScreenView } from '@/screens/profile/notification-center-scheduled-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useNotificationCenterScheduledScreen();
  return <NotificationCenterScheduledScreenView {...model} />;
}
