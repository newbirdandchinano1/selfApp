import {
  FOLD_MOTION_EASE,
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { TaskFoldMotion, type TaskFoldPalette } from '@/constants/task-fold-theme';
import type { TaskTreeNode } from '@/hooks/bridges/repositories/tasks/task';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
import {
  axisMinutesToPickerDate,
  axisTimeDisplayValue,
  candidateKey,
  candidateSubline,
  kindIcon,
  kindTag,
  lockReason,
  resolveAxisMinutesFromClock,
  SEG_OPTIONS,
} from './helpers';
import { styles } from './styles';
import type { DisplayCandidate, ProjectPlaceGroup, SegKey } from './types';

export function AxisTimeField({
  label,
  value,
  min,
  max,
  onChange,
  tf,
  fonts,
  isDark,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  tf: TaskFoldPalette;
  fonts: ReturnType<typeof useTaskFoldTheme>['fonts'];
  isDark: boolean;
}) {
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [draft, setDraft] = React.useState(() => axisMinutesToPickerDate(value));

  const clampToRange = (n: number) => Math.min(max, Math.max(min, n));

  const openPicker = () => {
    setDraft(axisMinutesToPickerDate(value));
    setPickerOpen(true);
  };

  const commitDraft = () => {
    const clock = draft.getHours() * 60 + draft.getMinutes();
    onChange(resolveAxisMinutesFromClock(clock, value, min, max));
    setPickerOpen(false);
  };

  const step = (delta: number) => {
    onChange(clampToRange(value + delta));
  };

  return (
    <View style={styles.timeFieldRow}>
      <Text style={[styles.timeFieldLabel, { color: tf.muted }]}>{label}</Text>
      <Pressable
        onPress={() => step(-5)}
        accessibilityRole="button"
        accessibilityLabel={`${label}减5分钟`}
        style={({ pressed }) => [
          styles.timeStepBtn,
          { borderColor: tf.line2, opacity: pressed ? 0.8 : 1 },
        ]}>
        <Text style={{ color: tf.ink2, fontWeight: '700', fontFamily: fonts.mono }}>−5</Text>
      </Pressable>
      <Pressable
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel={`选择${label}时间`}
        style={({ pressed }) => [
          styles.timeInputWrap,
          {
            borderColor: pickerOpen ? tf.pond : tf.line2,
            backgroundColor: isDark ? tf.paper3 : 'rgba(255,252,245,0.72)',
            opacity: pressed ? 0.88 : 1,
          },
        ]}>
        <Text style={[styles.timeInput, { color: tf.ink2, fontFamily: fonts.mono }]}>
          {axisTimeDisplayValue(value)}
        </Text>
        <MaterialIcons name="schedule" size={14} color={tf.muted} style={{ marginLeft: 4 }} />
      </Pressable>
      <Pressable
        onPress={() => step(5)}
        accessibilityRole="button"
        accessibilityLabel={`${label}加5分钟`}
        style={({ pressed }) => [
          styles.timeStepBtn,
          { borderColor: tf.line2, opacity: pressed ? 0.8 : 1 },
        ]}>
        <Text style={{ color: tf.ink2, fontWeight: '700', fontFamily: fonts.mono }}>+5</Text>
      </Pressable>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.timePickerBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPickerOpen(false)} />
          <View
            style={[
              styles.timePickerCard,
              {
                backgroundColor: isDark ? tf.paper2 : '#FFFCF5',
                borderColor: isDark ? tf.line2 : 'rgba(216,205,187,0.7)',
              },
            ]}>
            <Text style={[styles.timePickerTitle, { color: tf.ink2 }]}>选择{label}时间</Text>
            <DateTimePicker
              value={draft}
              mode="time"
              // Modal 内必须用 spinner：Android default 是系统对话框，组件本身空白
              display="spinner"
              is24Hour
              locale="zh-CN"
              themeVariant={isDark ? 'dark' : 'light'}
              textColor={tf.ink2}
              onChange={(_, date) => {
                if (date) {
                  const next = new Date(date);
                  next.setSeconds(0, 0);
                  setDraft(next);
                }
              }}
              style={styles.nativeTimePicker}
            />
            <View style={styles.timePickerActions}>
              <Pressable
                onPress={() => setPickerOpen(false)}
                style={[
                  styles.timePickerBtn,
                  { backgroundColor: isDark ? tf.paper3 : 'rgba(241,237,225,0.9)' },
                ]}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: tf.muted }}>取消</Text>
              </Pressable>
              <Pressable
                onPress={commitDraft}
                style={[styles.timePickerBtn, { backgroundColor: tf.pond }]}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: tf.onPond }}>确定</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function FrogMark({
  tf,
  size = 32,
  hop = false,
}: {
  tf: TaskFoldPalette;
  size?: number;
  hop?: boolean;
}) {
  const { animate } = useFoldMotionGate();
  const hopY = React.useRef(new Animated.Value(0)).current;
  const hopScale = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    if (!hop || !animate) return;
    hopY.setValue(0);
    hopScale.setValue(1);
    const anim = Animated.sequence([
      Animated.parallel([
        Animated.timing(hopY, {
          toValue: -9,
          duration: Math.round(TaskFoldMotion.frogHop * 0.32),
          easing: FOLD_MOTION_EASE,
          useNativeDriver: true,
        }),
        Animated.timing(hopScale, {
          toValue: 1.04,
          duration: Math.round(TaskFoldMotion.frogHop * 0.32),
          easing: FOLD_MOTION_EASE,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(hopY, {
          toValue: 0,
          duration: Math.round(TaskFoldMotion.frogHop * 0.3),
          easing: FOLD_MOTION_EASE,
          useNativeDriver: true,
        }),
        Animated.timing(hopScale, {
          toValue: 0.98,
          duration: Math.round(TaskFoldMotion.frogHop * 0.3),
          easing: FOLD_MOTION_EASE,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(hopScale, {
        toValue: 1,
        duration: Math.round(TaskFoldMotion.frogHop * 0.38),
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [animate, hop, hopScale, hopY]);

  return (
    <Animated.View
      style={[
        styles.frogmark,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: tf.lily2,
          shadowColor: tf.frog,
          transform: [{ translateY: hopY }, { scale: hopScale }],
        },
      ]}>
      <MaterialIcons name="cruelty-free" size={Math.round(size * 0.55)} color={tf.frog} />
    </Animated.View>
  );
}

export function SheetSeg({
  tf,
  value,
  onChange,
}: {
  tf: TaskFoldPalette;
  value: SegKey;
  onChange: (next: SegKey) => void;
}) {
  const count = SEG_OPTIONS.length;
  const activeIndex = Math.max(
    0,
    SEG_OPTIONS.findIndex((o) => o.key === value),
  );
  const [trackWidth, setTrackWidth] = React.useState(0);
  const slide = React.useRef(new Animated.Value(activeIndex)).current;
  const pad = 2;
  const indicatorWidth = trackWidth > 0 ? (trackWidth - pad * 2) / count : 0;

  React.useEffect(() => {
    Animated.timing(slide, {
      toValue: activeIndex,
      duration: TaskFoldMotion.paneInd,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, slide]);

  const translateX =
    indicatorWidth > 0
      ? slide.interpolate({
          inputRange: SEG_OPTIONS.map((_, i) => i),
          outputRange: SEG_OPTIONS.map((_, i) => pad + i * indicatorWidth),
          extrapolate: 'clamp',
        })
      : 0;

  return (
    <View
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[styles.segTrack, { backgroundColor: tf.track }]}>
      {indicatorWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segInd,
            {
              width: indicatorWidth,
              backgroundColor: tf.cream,
              shadowColor: tf.shadow,
              transform: [{ translateX }],
            },
          ]}
        />
      ) : null}
      {SEG_OPTIONS.map((opt, index) => {
        const on = index === activeIndex;
        return (
          <Pressable
            key={opt.key}
            onPress={() => onChange(opt.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={styles.segBtn}>
            <Text
              style={[styles.segText, { color: on ? tf.pond : tf.muted, fontWeight: on ? '700' : '600' }]}
              numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function CandRow({
  tf,
  fonts,
  item,
  selected,
  checked,
  batchMode,
  disabled,
  index,
  animate,
  onPress,
  depth = 0,
  leading,
}: {
  tf: TaskFoldPalette;
  fonts: ReturnType<typeof useTaskFoldTheme>['fonts'];
  item: DisplayCandidate;
  selected?: boolean;
  /** 多选勾选态 */
  checked?: boolean;
  batchMode?: boolean;
  disabled?: boolean;
  index: number;
  animate: boolean;
  onPress?: () => void;
  /** 项目树缩进层级（0=顶层） */
  depth?: number;
  /** 树行左侧展开箭头等 */
  leading?: React.ReactNode;
}) {
  const sub = disabled ? lockReason(item) : candidateSubline(item);
  const slotOccupied = item.alreadyAssigned && !disabled;
  const padLeft = depth > 0 ? 6 + depth * 14 : 6;
  const highlight = selected || !!checked;

  return (
    <FoldRiseIn animate={animate} index={index} staggerMs={TaskFoldMotion.rowStagger} fromY={10}>
      <Pressable
        onPress={disabled ? undefined : onPress}
        disabled={disabled}
        accessibilityState={batchMode ? { selected: !!checked, disabled } : { disabled }}
        style={({ pressed }) => [
          styles.cand,
          { paddingLeft: padLeft },
          highlight && { backgroundColor: 'rgba(232,239,217,0.55)', borderRadius: 8 },
          disabled && { opacity: 0.55 },
          pressed && !disabled && { opacity: 0.88 },
        ]}>
        {batchMode ? (
          <View
            style={[
              styles.checkBox,
              {
                borderColor: checked ? tf.pond : tf.line2,
                backgroundColor: checked ? tf.pond : 'transparent',
              },
            ]}>
            {checked ? <MaterialIcons name="check" size={14} color={tf.onPond} /> : null}
          </View>
        ) : null}
        {leading}
        <View style={[styles.candIcon, { backgroundColor: tf.lily2 }]}>
          <MaterialIcons name={kindIcon(item)} size={16} color={tf.frog} />
        </View>
        <View style={styles.candCopy}>
          <View style={styles.candTitleRow}>
            <Text
              style={[styles.candTitle, { color: item.isOverdue ? tf.rose : tf.ink2 }]}
              numberOfLines={1}>
              {item.title}
            </Text>
            <View
              style={[
                styles.kindTag,
                {
                  backgroundColor: disabled ? tf.paper2 : tf.lily2,
                },
              ]}>
              <Text style={[styles.kindTagText, { color: disabled ? tf.muted : tf.frog }]}>
                {kindTag(item)}
              </Text>
            </View>
          </View>
          <Text style={[styles.candSub, { color: tf.faint }]} numberOfLines={1}>
            {sub}
          </Text>
        </View>
        {disabled ? (
          <MaterialIcons name="lock-outline" size={16} color={tf.faint} />
        ) : (
          <View
            style={[
              styles.slotChip,
              slotOccupied
                ? { backgroundColor: tf.paper2 }
                : { backgroundColor: '#EAF0DA' },
            ]}>
            <Text
              style={[
                styles.slotChipText,
                {
                  color: slotOccupied ? tf.muted : '#5E8358',
                  fontFamily: fonts.mono,
                },
              ]}>
              {slotOccupied ? '已占用' : '可入格'}
            </Text>
          </View>
        )}
      </Pressable>
    </FoldRiseIn>
  );
}

export function ProjectGroupHeader({
  tf,
  fonts,
  group,
  collapsed,
  index,
  animate,
  onToggle,
  onSelectProject,
  batchMode = false,
  checked = false,
}: {
  tf: TaskFoldPalette;
  fonts: ReturnType<typeof useTaskFoldTheme>['fonts'];
  group: ProjectPlaceGroup;
  collapsed: boolean;
  index: number;
  animate: boolean;
  onToggle: () => void;
  onSelectProject?: () => void;
  batchMode?: boolean;
  checked?: boolean;
}) {
  const emptySelectable = !!group.projectCandidate && !group.projectCandidate.blockedReason;
  const emptyLocked = !!group.projectCandidate?.blockedReason;
  const chev = React.useRef(new Animated.Value(collapsed ? 0 : 1)).current;

  React.useEffect(() => {
    Animated.timing(chev, {
      toValue: collapsed ? 0 : 1,
      duration: animate ? TaskFoldMotion.treeExpand * 0.7 : 0,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    }).start();
  }, [animate, chev, collapsed]);

  const rotate = chev.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  });

  const hasTree = group.tree.length > 0;
  const countLabel =
    group.eligibleCount > 0
      ? `${group.eligibleCount}/${group.totalCount} 可入格`
      : `${group.totalCount} 项`;

  return (
    <FoldRiseIn animate={animate} index={index} staggerMs={TaskFoldMotion.rowStagger} fromY={8}>
      <View
        style={[
          styles.projectHead,
          {
            backgroundColor: checked
              ? 'rgba(232,239,217,0.55)'
              : 'rgba(232,239,217,0.28)',
            borderColor: tf.line2,
          },
        ]}>
        {batchMode && emptySelectable ? (
          <Pressable
            onPress={onSelectProject}
            hitSlop={6}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={`选择项目 ${group.projectName}`}
            style={[
              styles.checkBox,
              {
                borderColor: checked ? tf.pond : tf.line2,
                backgroundColor: checked ? tf.pond : 'transparent',
                marginLeft: 4,
              },
            ]}>
            {checked ? <MaterialIcons name="check" size={14} color={tf.onPond} /> : null}
          </Pressable>
        ) : null}
        {hasTree ? (
          <Pressable
            onPress={onToggle}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={collapsed ? '展开项目任务' : '收起项目任务'}
            style={styles.treeChev}>
            <Animated.View style={{ transform: [{ rotate }] }}>
              <MaterialIcons name="chevron-right" size={16} color={tf.muted} />
            </Animated.View>
          </Pressable>
        ) : (
          <View style={styles.treeChev}>
            <MaterialIcons name="folder" size={14} color={tf.frog} />
          </View>
        )}
        <Pressable
          onPress={() => {
            if (emptySelectable && onSelectProject) {
              onSelectProject();
              return;
            }
            if (hasTree) onToggle();
          }}
          disabled={emptyLocked}
          style={({ pressed }) => [
            styles.projectHeadCopy,
            pressed && { opacity: 0.88 },
            emptyLocked && { opacity: 0.55 },
          ]}>
          <Text style={[styles.projectHeadTitle, { color: tf.ink2 }]} numberOfLines={1}>
            {group.projectName}
          </Text>
          <Text style={[styles.projectHeadMeta, { color: tf.faint, fontFamily: fonts.mono }]}>
            {emptySelectable
              ? '空项目可入格'
              : emptyLocked
                ? lockReason(group.projectCandidate!)
                : countLabel}
          </Text>
        </Pressable>
        {emptySelectable ? (
          <View style={[styles.slotChip, { backgroundColor: '#EAF0DA' }]}>
            <Text style={[styles.slotChipText, { color: '#5E8358', fontFamily: fonts.mono }]}>
              可入格
            </Text>
          </View>
        ) : emptyLocked ? (
          <MaterialIcons name="lock-outline" size={16} color={tf.faint} />
        ) : null}
      </View>
    </FoldRiseIn>
  );
}

export function PlaceProjectTreeList({
  tf,
  fonts,
  groups,
  collapsedProjectIds,
  collapsedTaskIds,
  animate,
  batchMode,
  selectedKeys,
  onToggleProject,
  onToggleTask,
  onPick,
}: {
  tf: TaskFoldPalette;
  fonts: ReturnType<typeof useTaskFoldTheme>['fonts'];
  groups: ProjectPlaceGroup[];
  collapsedProjectIds: Record<string, boolean>;
  collapsedTaskIds: Record<string, boolean>;
  animate: boolean;
  batchMode: boolean;
  selectedKeys: Set<string>;
  onToggleProject: (projectId: string) => void;
  onToggleTask: (taskId: string) => void;
  onPick: (item: DisplayCandidate) => void;
}) {
  let rowIndex = 0;

  const renderNodes = (nodes: TaskTreeNode[], depth: number, candidateById: Map<string, DisplayCandidate>) =>
    nodes.map((node) => {
      const children = Array.isArray(node.children) ? node.children : [];
      const hasChildren = children.length > 0;
      const collapsed = hasChildren ? !!collapsedTaskIds[node.id] : false;
      const cand = candidateById.get(node.id);
      const idx = rowIndex++;

      const chev = hasChildren ? (
        <Pressable
          onPress={() => onToggleTask(node.id)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={collapsed ? '展开子任务' : '收起子任务'}
          style={styles.treeChev}>
          <MaterialIcons
            name={collapsed ? 'chevron-right' : 'expand-more'}
            size={16}
            color={tf.faint}
          />
        </Pressable>
      ) : (
        <View style={styles.treeChev}>
          <MaterialIcons name="fiber-manual-record" size={6} color={tf.faint} />
        </View>
      );

      return (
        <View key={node.id}>
          {cand ? (
            <CandRow
              tf={tf}
              fonts={fonts}
              item={cand}
              index={idx}
              animate={animate}
              batchMode={batchMode}
              checked={selectedKeys.has(candidateKey(cand))}
              disabled={!!cand.blockedReason}
              depth={depth}
              leading={chev}
              onPress={cand.blockedReason ? undefined : () => onPick(cand)}
            />
          ) : (
            <View style={[styles.structRow, { paddingLeft: 6 + depth * 14 }]}>
              {chev}
              <Text style={[styles.structTitle, { color: tf.muted }]} numberOfLines={1}>
                {node.title?.trim() || '（无标题）'}
              </Text>
              <Text style={[styles.structHint, { color: tf.faint }]}>结构节点</Text>
            </View>
          )}
          {hasChildren && !collapsed ? renderNodes(children, depth + 1, candidateById) : null}
        </View>
      );
    });

  return (
    <View>
      {groups.map((group) => {
        const collapsed = !!collapsedProjectIds[group.projectId];
        const headIdx = rowIndex++;
        const projectCand = group.projectCandidate;
        const projectChecked =
          !!projectCand && selectedKeys.has(candidateKey(projectCand));
        return (
          <View key={group.key} style={styles.projectGroup}>
            <ProjectGroupHeader
              tf={tf}
              fonts={fonts}
              group={group}
              collapsed={collapsed}
              index={headIdx}
              animate={animate}
              onToggle={() => onToggleProject(group.projectId)}
              onSelectProject={
                projectCand && !projectCand.blockedReason
                  ? () => onPick(projectCand)
                  : undefined
              }
              batchMode={batchMode}
              checked={projectChecked}
            />
            {!collapsed && group.tree.length > 0
              ? renderNodes(group.tree, 1, group.candidateById)
              : null}
          </View>
        );
      })}
    </View>
  );
}
