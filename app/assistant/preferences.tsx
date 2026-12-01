/**
 * Agent 偏好管理路由薄壳（2.G.8）：状态在 useAssistantPreferencesScreen，JSX 在 AssistantPreferencesScreenView。
 */
import { useAssistantPreferencesScreen } from '@/hooks/assistant/use-assistant-preferences-screen';
import { AssistantPreferencesScreenView } from '@/screens/assistant/preferences-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useAssistantPreferencesScreen();
  return <AssistantPreferencesScreenView {...model} />;
}
