/**
 * 全景：未归入道路的项目入口。
 */
import {
  RoadProjectTaskTreeList,
  type RoadProjectTreeItem,
} from '@/components/life-road/RoadProjectTaskTreeList';
import { lifeRoadPanoramaStyles as styles } from '@/components/life-road/life-road-panorama.styles';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import React from 'react';
import { Text, View } from 'react-native';

export type LifeRoadPanoramaUnplannedProps = {
  lr: LifeRoadPalette;
  projects: RoadProjectTreeItem[];
  categories: ProjectCategoryRow[];
  treeMap: Record<string, TaskTreeNode[]>;
  onPressProject: (projectId: string) => void;
};

export function LifeRoadPanoramaUnplanned({
  lr,
  projects,
  categories,
  treeMap,
  onPressProject,
}: LifeRoadPanoramaUnplannedProps) {
  if (projects.length === 0) return null;

  return (
    <View
      style={[
        styles.unplannedCard,
        { borderColor: lr.line, backgroundColor: lr.card, marginTop: 14 },
      ]}>
      <Text style={[lifeRoadType.kickerTiny, { color: lr.amber }]}>
        未归入道路的项目 · {projects.length}
      </Text>
      <Text
        style={{
          marginTop: 4,
          marginBottom: 8,
          fontSize: 11,
          color: lr.muted,
          lineHeight: 16,
        }}>
        按任务页分类展开；点项目进入编辑并挂到月目标。
      </Text>
      <RoadProjectTaskTreeList
        projects={projects}
        categories={categories}
        treeMap={treeMap}
        lr={lr}
        actionLabel="去挂载 →"
        onAction={(p) => onPressProject(p.id)}
        onPressProject={(p) => onPressProject(p.id)}
      />
    </View>
  );
}
