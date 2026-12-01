/**
 * 备忘标签路由薄壳（2.G.8）：状态在 useProjectTagsScreen，JSX 在 View。
 */
import { useProjectTagsScreen } from '@/hooks/tasks/use-project-tags-screen';
import { ProjectTagsScreenView } from '@/screens/tasks/project-tags-screen-view';
import React from 'react';

export default function ProjectTagsScreen() {
  const model = useProjectTagsScreen();
  return <ProjectTagsScreenView {...model} />;
}
