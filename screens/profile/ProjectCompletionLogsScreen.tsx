/**
 * 项目完成日志列表薄壳（2.G.7）：状态在 useProjectCompletionLogsScreen，JSX 在 ProjectCompletionLogsScreenView。
 */
import { useProjectCompletionLogsScreen } from '@/hooks/profile/use-project-completion-logs-screen';
import { ProjectCompletionLogsScreenView } from '@/screens/profile/project-completion-logs-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useProjectCompletionLogsScreen();
  return <ProjectCompletionLogsScreenView {...model} />;
}
