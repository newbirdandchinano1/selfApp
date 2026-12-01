/**
 * 助手聊天路由薄壳（2.G.8）：状态在 useAssistantChatScreen，JSX 在 AssistantChatScreenView。
 */
import { useAssistantChatScreen } from '@/hooks/assistant/use-assistant-chat-screen';
import { AssistantChatScreenView } from '@/screens/assistant/chat-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useAssistantChatScreen();
  return <AssistantChatScreenView {...model} />;
}
