import { WishBoxGradientFill } from '@/components/wish-board/wish-box-gradient-fill';
import {
  formatAvailableFromDate,
  formatAvailableFromLabel,
  isProjectRedeemConditionMet,
  isTaskRedeemConditionMet,
  type TaskTreeNode,
} from '@/hooks/wish-board/wish-board-entity-writes';
import type { WishBoxPalette } from '@/constants/wish-box-ui';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { countSubtreeProgress, draftCount } from './helpers';
import type { DraftBind, PickerTab, RoadBindTreeNode } from './types';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';

function isSelectableRoadNodeId(id: string): boolean {
  return Boolean(id) && !id.startsWith('slot-');
}

export function RedeemRoadTreeNodes({
  nodes,
  depth,
  expandedIds,
  draft,
  styles,
  c,
  toggleExpanded,
  toggleLifeRoadNode,
  toggleLifeRoadAcceptance,
}: {
  nodes: RoadBindTreeNode[];
  depth: number;
  expandedIds: Set<string>;
  draft: DraftBind;
  styles: any;
  c: WishBoxPalette;
  toggleExpanded: (key: string) => void;
  toggleLifeRoadNode: (id: string) => void;
  toggleLifeRoadAcceptance: (id: string) => void;
}): React.ReactNode {
  return nodes.map(node => {
    const key = `${node.kind}:${node.id}`;
    const hasChildren = node.children.length > 0;
    const expanded = expandedIds.has(key);
    const selectable =
      node.kind === 'acceptance' || isSelectableRoadNodeId(node.id);
    const picked =
      node.kind === 'node'
        ? draft.lifeRoadNodeIds.includes(node.id)
        : draft.lifeRoadAcceptanceIds.includes(node.id);
    return (
      <View key={key}>
        <View style={[styles.optRow, depth > 0 ? { paddingLeft: 8 + depth * 12 } : null]}>
          {hasChildren ? (
            <Pressable
              onPress={() => toggleExpanded(key)}
              hitSlop={8}
              style={styles.expandHit}
              accessibilityRole="button"
              accessibilityLabel={expanded ? '收起' : '展开'}>
              <MaterialIcons
                name={expanded ? 'expand-more' : 'chevron-right'}
                size={20}
                color={c.muted}
              />
            </Pressable>
          ) : (
            <View style={styles.expandSpacer} />
          )}
          <View style={styles.optSelect}>
            <MaterialIcons
              name={node.kind === 'node' ? 'alt-route' : 'checklist'}
              size={20}
              color={c.pri}
            />
            <View style={styles.optBody}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View
                  style={{
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                    borderRadius: 6,
                    backgroundColor: node.kind === 'node' ? c.priSoft : c.amberSoft,
                  }}>
                  <Text style={[styles.optSub, { color: c.pri, fontWeight: '700' }]}>
                    {node.badge}
                  </Text>
                </View>
                <Text style={styles.optTitle} numberOfLines={2}>
                  {node.title}
                </Text>
              </View>
              {node.kind === 'acceptance' && node.ownerTitle ? (
                <Text style={styles.optSub} numberOfLines={1}>
                  所属 · {node.ownerTitle}
                </Text>
              ) : (
                <Text style={styles.optSub}>
                  {node.kind === 'node'
                    ? node.done
                      ? '节点已抵达'
                      : '节点未抵达'
                    : node.done
                      ? '验收已完成'
                      : '验收未完成'}
                </Text>
              )}
            </View>
          </View>
          {selectable ? (
            <Pressable
              onPress={() =>
                node.kind === 'node'
                  ? toggleLifeRoadNode(node.id)
                  : toggleLifeRoadAcceptance(node.id)
              }
              hitSlop={8}
              style={styles.checkHit}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: picked }}
              accessibilityLabel={
                picked
                  ? node.kind === 'node'
                    ? '取消绑定此道路节点'
                    : '取消绑定此验收'
                  : node.kind === 'node'
                    ? '绑定此道路节点'
                    : '绑定此验收'
              }>
              {picked ? (
                <MaterialIcons name="check-circle" size={21} color={c.pri} />
              ) : (
                <MaterialIcons name="radio-button-unchecked" size={21} color={c.muted} />
              )}
            </Pressable>
          ) : (
            <View style={styles.checkHit} />
          )}
        </View>
        {hasChildren && expanded ? (
          <RedeemRoadTreeNodes
            nodes={node.children}
            depth={depth + 1}
            expandedIds={expandedIds}
            draft={draft}
            styles={styles}
            c={c}
            toggleExpanded={toggleExpanded}
            toggleLifeRoadNode={toggleLifeRoadNode}
            toggleLifeRoadAcceptance={toggleLifeRoadAcceptance}
          />
        ) : null}
      </View>
    );
  });
}

export function RedeemTaskTreeNodes({
  nodes,
  depth,
  projectId,
  projectSelected,
  expandedIds,
  draft,
  styles,
  c,
  toggleExpanded,
  openTaskDetail,
  toggleTask,
}: {
  nodes: TaskTreeNode[];
  depth: number;
  projectId: string;
  projectSelected: boolean;
  expandedIds: Set<string>;
  draft: DraftBind;
  styles: any;
  c: WishBoxPalette;
  toggleExpanded: (key: string) => void;
  openTaskDetail: (id: string) => void;
  toggleTask: (id: string, projectId: string | null | undefined) => void;
}): React.ReactNode {
  return nodes.map(node => {
    const key = `task:${node.id}`;
    const hasChildren = node.children.length > 0;
    const expanded = expandedIds.has(key);
    const picked = draft.taskIds.includes(node.id);
    const done = isTaskRedeemConditionMet(node);
    const childProgress = countSubtreeProgress(node);
    const coveredByProject = projectSelected && !picked;
    return (
      <View key={node.id}>
        <View style={[styles.optRow, { paddingLeft: 12 + depth * 16 }]}>
          {hasChildren ? (
            <Pressable
              onPress={() => toggleExpanded(key)}
              hitSlop={8}
              style={styles.expandHit}
              accessibilityRole="button"
              accessibilityLabel={expanded ? '收起子任务' : '展开子任务'}>
              <MaterialIcons
                name={expanded ? 'expand-more' : 'chevron-right'}
                size={20}
                color={c.muted}
              />
            </Pressable>
          ) : (
            <View style={styles.expandSpacer} />
          )}
          <Pressable
            onPress={() => openTaskDetail(node.id)}
            style={({ pressed }) => [
              styles.optSelect,
              { opacity: pressed ? 0.7 : coveredByProject ? 0.45 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`查看任务 ${node.title}`}
            accessibilityHint={coveredByProject ? '已含于所选项目' : undefined}>
            <MaterialIcons
              name={hasChildren ? 'account-tree' : 'checklist'}
              size={18}
              color={c.pri}
            />
            <View style={styles.optBody}>
              <Text style={styles.optTitle} numberOfLines={2}>
                {node.title}
              </Text>
              <Text style={styles.optSub}>
                {coveredByProject
                  ? '已含于所选项目'
                  : done
                    ? '已完成 · 已绑定'
                    : childProgress.total > 0
                      ? `任务 · ${childProgress.done} / ${childProgress.total}`
                      : '任务 · 未完成'}
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => toggleTask(node.id, projectId)}
            hitSlop={8}
            style={styles.checkHit}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: picked }}
            accessibilityLabel={picked ? '取消绑定此任务' : '绑定此任务'}
            accessibilityHint={
              coveredByProject ? '点选将改为绑定此任务并取消所属项目' : undefined
            }>
            {picked ? (
              <MaterialIcons name="check-circle" size={21} color={c.pri} />
            ) : (
              <MaterialIcons name="radio-button-unchecked" size={21} color={c.muted} />
            )}
          </Pressable>
        </View>
        {hasChildren && expanded ? (
          <RedeemTaskTreeNodes
            nodes={node.children}
            depth={depth + 1}
            projectId={projectId}
            projectSelected={projectSelected}
            expandedIds={expandedIds}
            draft={draft}
            styles={styles}
            c={c}
            toggleExpanded={toggleExpanded}
            openTaskDetail={openTaskDetail}
            toggleTask={toggleTask}
          />
        ) : null}
      </View>
    );
  });
}

export function AvailableFromPickerModal(props: {
  visible: boolean;
  bottomInset: number;
  availableDraftDate: Date;
  availablePickerMode: 'date' | 'time';
  isDark: boolean;
  styles: any;
  onClose: () => void;
  setAvailablePickerMode: (mode: 'date' | 'time') => void;
  onAvailablePickerChange: (event: DateTimePickerEvent, date?: Date) => void;
}) {
  const {
    visible,
    bottomInset,
    availableDraftDate,
    availablePickerMode,
    isDark,
    styles,
    onClose,
    setAvailablePickerMode,
    onAvailablePickerChange,
  } = props;
  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.timePickerRoot}>
        <Pressable style={styles.timePickerOverlay} onPress={onClose} accessibilityLabel="关闭" />
        <View style={[styles.timePickerSheet, { paddingBottom: Math.max(bottomInset, 16) }]}>
          <View style={styles.handle} />
          <View style={styles.timePickerHead}>
            <Text style={styles.timePickerTitle}>开放兑换时间</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="完成">
              <Text style={styles.timePickerDone}>完成</Text>
            </Pressable>
          </View>

          <View style={styles.timePreview}>
            <Text style={styles.timePreviewLabel}>将于此时开放</Text>
            <Text style={styles.timePreviewValue}>
              {formatAvailableFromLabel(formatAvailableFromDate(availableDraftDate))}
            </Text>
          </View>

          <View style={styles.timeModeTabs}>
            {(
              [
                { key: 'date' as const, label: '日期' },
                { key: 'time' as const, label: '时间' },
              ] as const
            ).map(tab => {
              const selected = availablePickerMode === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setAvailablePickerMode(tab.key)}
                  style={[styles.timeModeTab, selected ? styles.tabOn : styles.tabOff]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}>
                  <Text style={[styles.tabText, selected && styles.tabTextOn]}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.nativePickerWrap}>
            <DateTimePicker
              key={`available-${availablePickerMode}`}
              value={availableDraftDate}
              mode={availablePickerMode}
              display="spinner"
              locale="zh-CN"
              themeVariant={isDark ? 'dark' : 'light'}
              onChange={onAvailablePickerChange}
              style={styles.nativePicker}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function BindPickerModal(props: {
  visible: boolean;
  bottomInset: number;
  pickerTab: PickerTab;
  setPickerTab: (tab: PickerTab) => void;
  draft: DraftBind;
  expandedIds: Set<string>;
  projectTreeSections: Array<{
    project: ProjectRow;
    progress: { done: number; total: number };
    showProject: boolean;
    taskRoots: TaskTreeNode[];
  }>;
  roadTreeRoots: RoadBindTreeNode[];
  habitOptions: Array<{
    id: string;
    title: string;
    subtitle: string;
    eligible: boolean;
    selectable: boolean;
  }>;
  todoOptions: Array<{ id: string; title: string; subtitle: string }>;
  styles: any;
  c: WishBoxPalette;
  gradients: { primary: readonly [string, string, ...string[]] | string[] };
  onClose: () => void;
  onConfirm: () => void;
  toggleExpanded: (key: string) => void;
  openProjectDetail: (id: string) => void;
  openTaskDetail: (id: string) => void;
  openHabitDetail: (id: string) => void;
  openTodoDetail: (id: string) => void;
  toggleProject: (id: string) => void;
  toggleTask: (id: string, projectId: string | null | undefined) => void;
  toggleHabit: (id: string) => void;
  toggleTodo: (id: string) => void;
  toggleLifeRoadNode: (id: string) => void;
  toggleLifeRoadAcceptance: (id: string) => void;
}) {
  const {
    visible,
    bottomInset,
    pickerTab,
    setPickerTab,
    draft,
    expandedIds,
    projectTreeSections,
    roadTreeRoots,
    habitOptions,
    todoOptions,
    styles,
    c,
    gradients,
    onClose,
    onConfirm,
    toggleExpanded,
    openProjectDetail,
    openTaskDetail,
    openHabitDetail,
    openTodoDetail,
    toggleProject,
    toggleTask,
    toggleHabit,
    toggleTodo,
    toggleLifeRoadNode,
    toggleLifeRoadAcceptance,
  } = props;
  const selectedCount = draftCount(draft);

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.pickerRoot}>
        <Pressable style={styles.pickerOverlay} onPress={onClose} accessibilityLabel="关闭" />
        <View style={[styles.pickerSheet, { paddingBottom: Math.max(bottomInset, 18) }]}>
          <View style={styles.handle} />
          <View style={styles.pickerHead}>
            <Text style={styles.pickerTitle}>绑定条件</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="关闭">
              <MaterialIcons name="close" size={21} color={c.ink2} />
            </Pressable>
          </View>
          <Text style={styles.pickerHint}>
            项目与旗下任务互斥；道路节点与其下验收互斥。验收显示所属节点
          </Text>

          <View style={styles.tabs}>
            {(
              [
                { key: 'tree' as const, label: '项目树' },
                { key: 'road' as const, label: '道路' },
                { key: 'habit' as const, label: '小习惯' },
                { key: 'todo' as const, label: '待办' },
              ] as const
            ).map(tab => {
              const selected = tab.key === pickerTab;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setPickerTab(tab.key)}
                  style={[styles.tab, selected ? styles.tabOn : styles.tabOff]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}>
                  <Text style={[styles.tabText, selected && styles.tabTextOn]}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {pickerTab === 'tree' ? (
            projectTreeSections.length === 0 ? (
              <Text style={styles.pickerEmpty}>暂无可绑定的项目或任务</Text>
            ) : (
              <ScrollView
                style={styles.pickerList}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                {projectTreeSections.map(({ project, progress, showProject, taskRoots }) => {
                  const expandKey = `project:${project.id}`;
                  const expanded = expandedIds.has(expandKey);
                  const picked = draft.projectIds.includes(project.id);
                  const projectDone = isProjectRedeemConditionMet(project);
                  const canExpand = taskRoots.length > 0;
                  return (
                    <View key={project.id} style={styles.treeBlock}>
                      {showProject ? (
                        <View style={[styles.optRow, styles.projectRow]}>
                          {canExpand ? (
                            <Pressable
                              onPress={() => toggleExpanded(expandKey)}
                              hitSlop={8}
                              style={styles.expandHit}
                              accessibilityRole="button"
                              accessibilityLabel={expanded ? '收起任务' : '展开任务'}>
                              <MaterialIcons
                                name={expanded ? 'expand-more' : 'chevron-right'}
                                size={20}
                                color={c.muted}
                              />
                            </Pressable>
                          ) : (
                            <View style={styles.expandSpacer} />
                          )}
                          <Pressable
                            onPress={() => openProjectDetail(project.id)}
                            style={({ pressed }) => [
                              styles.optSelect,
                              { opacity: pressed ? 0.7 : 1 },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`查看项目 ${project.name}`}>
                            <MaterialIcons name="folder" size={20} color={c.pri} />
                            <View style={styles.optBody}>
                              <Text style={styles.optTitle} numberOfLines={2}>
                                {project.name}
                              </Text>
                              <Text style={styles.optSub}>
                                {projectDone
                                  ? '项目已完成 · 已绑定'
                                  : progress.total > 0
                                    ? `项目 · ${progress.done} / ${progress.total}`
                                    : '项目 · 进行中'}
                              </Text>
                            </View>
                          </Pressable>
                          <Pressable
                            onPress={() => toggleProject(project.id)}
                            hitSlop={8}
                            style={styles.checkHit}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: picked }}
                            accessibilityLabel={picked ? '取消绑定此项目' : '绑定此项目'}>
                            {picked ? (
                              <MaterialIcons name="check-circle" size={21} color={c.pri} />
                            ) : (
                              <MaterialIcons
                                name="radio-button-unchecked"
                                size={21}
                                color={c.muted}
                              />
                            )}
                          </Pressable>
                        </View>
                      ) : null}
                      {canExpand && (expanded || !showProject) ? (
                        <RedeemTaskTreeNodes
                          nodes={taskRoots}
                          depth={showProject ? 1 : 0}
                          projectId={project.id}
                          projectSelected={picked}
                          expandedIds={expandedIds}
                          draft={draft}
                          styles={styles}
                          c={c}
                          toggleExpanded={toggleExpanded}
                          openTaskDetail={openTaskDetail}
                          toggleTask={toggleTask}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </ScrollView>
            )
          ) : pickerTab === 'road' ? (
            roadTreeRoots.length === 0 ? (
              <Text style={styles.pickerEmpty}>暂无可绑定的道路节点</Text>
            ) : (
              <ScrollView
                style={styles.pickerList}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                <RedeemRoadTreeNodes
                  nodes={roadTreeRoots}
                  depth={0}
                  expandedIds={expandedIds}
                  draft={draft}
                  styles={styles}
                  c={c}
                  toggleExpanded={toggleExpanded}
                  toggleLifeRoadNode={toggleLifeRoadNode}
                  toggleLifeRoadAcceptance={toggleLifeRoadAcceptance}
                />
              </ScrollView>
            )
          ) : pickerTab === 'habit' ? (
            habitOptions.length === 0 ? (
              <Text style={styles.pickerEmpty}>暂无可绑定的小习惯</Text>
            ) : (
              <ScrollView
                style={styles.pickerList}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                {habitOptions.map(opt => {
                  const picked = draft.habitIds.includes(opt.id);
                  return (
                    <View key={opt.id} style={[styles.optRow, !opt.selectable && { opacity: 0.48 }]}>
                      <View style={styles.expandSpacer} />
                      <Pressable
                        onPress={() => openHabitDetail(opt.id)}
                        style={({ pressed }) => [
                          styles.optSelect,
                          { opacity: pressed ? 0.7 : 1 },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`查看习惯 ${opt.title}`}>
                        <MaterialIcons name="spa" size={20} color={c.pri} />
                        <View style={styles.optBody}>
                          <Text style={styles.optTitle} numberOfLines={2}>
                            {opt.title}
                          </Text>
                          <Text style={styles.optSub}>{opt.subtitle}</Text>
                        </View>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          if (!opt.selectable) return;
                          toggleHabit(opt.id);
                        }}
                        disabled={!opt.selectable}
                        hitSlop={8}
                        style={styles.checkHit}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: picked, disabled: !opt.selectable }}
                        accessibilityLabel={
                          !opt.selectable
                            ? '未设周期目标，不可绑定'
                            : picked
                              ? '取消绑定此习惯'
                              : '绑定此习惯'
                        }>
                        {picked ? (
                          <MaterialIcons name="check-circle" size={21} color={c.pri} />
                        ) : (
                          <MaterialIcons
                            name="radio-button-unchecked"
                            size={21}
                            color={c.muted}
                          />
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            )
          ) : todoOptions.length === 0 ? (
            <Text style={styles.pickerEmpty}>暂无可绑定的待办</Text>
          ) : (
            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {todoOptions.map(opt => {
                const picked = draft.todoIds.includes(opt.id);
                return (
                  <View key={opt.id} style={styles.optRow}>
                    <View style={styles.expandSpacer} />
                    <Pressable
                      onPress={() => openTodoDetail(opt.id)}
                      style={({ pressed }) => [styles.optSelect, { opacity: pressed ? 0.7 : 1 }]}
                      accessibilityRole="button"
                      accessibilityLabel={`查看待办 ${opt.title}`}>
                      <MaterialIcons name="event-note" size={20} color={c.pri} />
                      <View style={styles.optBody}>
                        <Text style={styles.optTitle} numberOfLines={2}>
                          {opt.title}
                        </Text>
                        <Text style={styles.optSub}>{opt.subtitle}</Text>
                      </View>
                    </Pressable>
                    <Pressable
                      onPress={() => toggleTodo(opt.id)}
                      hitSlop={8}
                      style={styles.checkHit}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: picked }}
                      accessibilityLabel={picked ? '取消绑定此待办' : '绑定此待办'}>
                      {picked ? (
                        <MaterialIcons name="check-circle" size={21} color={c.pri} />
                      ) : (
                        <MaterialIcons name="radio-button-unchecked" size={21} color={c.muted} />
                      )}
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
          )}

          <Pressable
            onPress={onConfirm}
            style={({ pressed }) => [styles.confirmBtn, { opacity: pressed ? 0.9 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel="确定">
            <WishBoxGradientFill colors={gradients.primary as any} radius={17} />
            <Text style={styles.confirmText}>
              确定{selectedCount > 0 ? `（已选 ${selectedCount} 个）` : ''}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
