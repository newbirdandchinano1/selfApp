/**
 * 「我的 · 消息」壳页薄壳（7.C.3）：状态在 useMessagesScreen，JSX 在 MessagesScreenView。
 */
import { useMessagesScreen } from '@/hooks/profile/use-messages-screen';
import { MessagesScreenView } from '@/screens/profile/messages-screen-view';
import React from 'react';

export type { MessagesTabId } from '@/hooks/profile/use-messages-screen';

export default function MessagesScreen() {
  const model = useMessagesScreen();
  return <MessagesScreenView {...model} />;
}
