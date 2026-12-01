/**
 * 提醒设置 Screen 薄壳（2.G.7）：状态在 useNotificationCenterScreen，JSX 在 NotificationCenterScreenView。
 */
import { useNotificationCenterScreen } from '@/hooks/notifications/use-notification-center-screen';
import { NotificationCenterScreenView } from '@/screens/profile/notification-center-screen-view';
import React from 'react';

export function NotificationCenterScreen(props: any) {
  const model = useNotificationCenterScreen(props);
  return <NotificationCenterScreenView {...model} />;
}
