import { SwipeActionsReveal } from '@/components/tasks/swipe-actions-reveal';
import type { ProjectRow } from '@/hooks/bridges/repositories/projects/project.types';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { rowStyles } from './styles';

export type ProjectRowSwipeActionsProps = {
  progress: SharedValue<number>;
  project: ProjectRow;
  canSwipeDeleteFromInbox: boolean;
  canSwipeWorkflowActions: boolean;
  isCancelledProject: boolean;
  isShelvedProject: boolean;
  primary: string;
  outline: string;
  error: string;
  taskUiOnAccent: string;
  onDeleteInboxProject: (project: ProjectRow) => void;
  onConfirmActivateProject: (id: string, name: string) => void;
  onConfirmShelveProject: (id: string, name: string) => void;
  onConfirmCancelProject: (id: string, name: string) => void;
};

export function ProjectRowSwipeActions({
  progress,
  project,
  canSwipeDeleteFromInbox,
  canSwipeWorkflowActions,
  isCancelledProject,
  isShelvedProject,
  primary,
  outline,
  error,
  taskUiOnAccent,
  onDeleteInboxProject,
  onConfirmActivateProject,
  onConfirmShelveProject,
  onConfirmCancelProject,
}: ProjectRowSwipeActionsProps) {
  return (
                      <SwipeActionsReveal
                        progress={progress}
                        style={rowStyles.projectSwipeActions}>
                        {canSwipeDeleteFromInbox ? (
                          <Pressable
                            onPress={() => onDeleteInboxProject(project)}
                            style={({ pressed }) => [
                              rowStyles.projectSwipeDelete,
                              { opacity: pressed ? 0.9 : 1, backgroundColor: error },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`删除 ${project.name} 的完整记录（履历保留）`}>
                            <MaterialIcons name="delete-outline" size={22} color={taskUiOnAccent} />
                            <Text style={rowStyles.projectSwipeDeleteText} numberOfLines={1}>
                              删细节
                            </Text>
                          </Pressable>
                        ) : canSwipeWorkflowActions ? (
                          <>
                            {isCancelledProject || isShelvedProject ? (
                              <Pressable
                                onPress={() =>
                                  onConfirmActivateProject(project.id, project.name)
                                }
                                style={({ pressed }) => [
                                  rowStyles.projectSwipeArchive,
                                  { opacity: pressed ? 0.9 : 1, backgroundColor: primary },
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel={`恢复 ${project.name}`}>
                                <MaterialIcons name="play-arrow" size={22} color={taskUiOnAccent} />
                                <Text style={rowStyles.projectSwipeArchiveText} numberOfLines={1}>
                                  恢复
                                </Text>
                              </Pressable>
                            ) : (
                              <>
                                <Pressable
                                  onPress={() =>
                                    onConfirmShelveProject(project.id, project.name)
                                  }
                                  style={({ pressed }) => [
                                    rowStyles.projectSwipeArchive,
                                    { opacity: pressed ? 0.9 : 1, backgroundColor: outline },
                                  ]}
                                  accessibilityRole="button"
                                  accessibilityLabel={`搁置 ${project.name}`}>
                                  <MaterialIcons name="inventory-2" size={20} color={taskUiOnAccent} />
                                  <Text style={rowStyles.projectSwipeArchiveText} numberOfLines={1}>
                                    搁置
                                  </Text>
                                </Pressable>
                                <Pressable
                                  onPress={() =>
                                    onConfirmCancelProject(project.id, project.name)
                                  }
                                  style={({ pressed }) => [
                                    rowStyles.projectSwipeDelete,
                                    { opacity: pressed ? 0.9 : 1, backgroundColor: error },
                                  ]}
                                  accessibilityRole="button"
                                  accessibilityLabel={`放弃 ${project.name}`}>
                                  <MaterialIcons name="block" size={20} color={taskUiOnAccent} />
                                  <Text style={rowStyles.projectSwipeDeleteText} numberOfLines={1}>
                                    放弃
                                  </Text>
                                </Pressable>
                              </>
                            )}
                          </>
                        ) : null}
                      </SwipeActionsReveal>
  );
}
