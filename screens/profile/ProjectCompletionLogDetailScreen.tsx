/**
 * 项目完成日志详情薄壳（2.G.7）：状态在 useProjectCompletionLogDetailScreen，JSX 在 ProjectCompletionLogDetailScreenView。
 */
import { useProjectCompletionLogDetailScreen } from '@/hooks/profile/use-project-completion-log-detail-screen';
import { ProjectCompletionLogDetailScreenView } from '@/screens/profile/project-completion-log-detail-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useProjectCompletionLogDetailScreen();
  return <ProjectCompletionLogDetailScreenView {...model} />;
}
