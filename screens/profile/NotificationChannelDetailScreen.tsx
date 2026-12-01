/**
 * 提醒频道详情 Screen 薄壳（2.G.7）：状态在 useNotificationChannelDetailScreen，JSX 在 NotificationChannelDetailScreenView。
 */
import { useNotificationChannelDetailScreen } from '@/hooks/notifications/use-notification-channel-detail-screen';
import { NotificationChannelDetailScreenView } from '@/screens/profile/notification-channel-detail-screen-view';
import React from 'react';

export function NotificationChannelDetailScreen(props: any) {
  const model = useNotificationChannelDetailScreen(props);
  return <NotificationChannelDetailScreenView {...model} />;
}
