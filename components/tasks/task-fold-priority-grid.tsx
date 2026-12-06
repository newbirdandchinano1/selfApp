/**
 * 独立待办四象限 — 对齐设计稿 `.prio`：2×2 紧凑格，选中 220ms 灰→绿。
 * 临期/过期时可锁定「不紧急」两格。
 */
import {
  FOLD_MOTION_EASE,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import type { TaskPriorityKey } from '@/components/composer';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import {
  isNonUrgentPriorityKey,
  NON_URGENT_PRIORITY_LOCK_HINT,
} from '@/hooks/bridges/due-soon-priority-bump';
import { toast } from '@/lib/app-feedback';
import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

const CELLS: {
  key: TaskPriorityKey;
  title: string;
  hint: string;
  q1?: boolean;
}[] = [
  { key: 'urgent-important', title: '紧急重要', hint: '立刻做 · 今天', q1: true },
  { key: 'urgent-not-important', title: '紧急不重要', hint: '今天尽快处理' },
  { key: 'not-urgent-important', title: '不紧急重要', hint: '本周安排' },
  { key: 'not-urgent-not-important', title: '不紧急不重要', hint: '稍后 / 收集箱' },
];

function PrioCell({
  title,
  hint,
  q1,
  active,
  locked,
  onPress,
}: {
  title: string;
  hint: string;
  q1?: boolean;
  active: boolean;
  locked?: boolean;
  onPress: () => void;
}) {
  const { tf, isDark } = useTaskFoldTheme();
  const { animate } = useFoldMotionGate();
  const progress = React.useRef(new Animated.Value(active ? 1 : 0)).current;

  React.useEffect(() => {
    Animated.timing(progress, {
      toValue: active ? 1 : 0,
      duration: animate ? TaskFoldMotion.prioSelect : 120,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    }).start();
  }, [active, animate, progress]);

  // 夜间用折页令牌实色/洗色，避免写死的奶油纸叠在深底上发白
  const bgIdle = locked ? (isDark ? tf.paper3 : '#E8E4D8') : isDark ? tf.mist : '#F2EEE2';
  const bgOn = q1 ? tf.rose2 : tf.lily2;
  const borderIdle = 'transparent';
  const borderOn = q1 ? tf.rose : tf.frog2;
  const titleIdle = locked ? tf.faint : tf.ink2;
  const titleOn = q1 ? tf.clay : tf.frog;
  const hintIdle = locked ? tf.faint : tf.muted;
  const hintOn = q1 ? tf.rose : tf.frog2;

  const backgroundColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [bgIdle, bgOn],
  });
  const borderColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [borderIdle, borderOn],
  });
  const titleColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [titleIdle, titleOn],
  });
  const hintColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [hintIdle, hintOn],
  });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled: !!locked }}
      style={({ pressed }) => [styles.cellWrap, { opacity: pressed ? 0.9 : locked ? 0.72 : 1 }]}>
      <Animated.View style={[styles.cell, { backgroundColor, borderColor }]}>
        <Animated.Text style={[styles.cellTitle, { color: titleColor }]}>{title}</Animated.Text>
        <Animated.Text style={[styles.cellHint, { color: hintColor }]}>
          {locked ? '临期锁定' : hint}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

export function TaskFoldPriorityGrid({
  value,
  onChange,
  subtitle = '独立待办使用四象限',
  lockNonUrgent = false,
  lockHint = NON_URGENT_PRIORITY_LOCK_HINT,
}: {
  value: TaskPriorityKey;
  onChange: (key: TaskPriorityKey) => void;
  subtitle?: string;
  /** 截止日期剩余 ≤3 天或已过期：禁止改为不紧急 */
  lockNonUrgent?: boolean;
  lockHint?: string;
}) {
  const { tf } = useTaskFoldTheme();

  const handleChange = React.useCallback(
    (key: TaskPriorityKey) => {
      if (lockNonUrgent && isNonUrgentPriorityKey(key)) {
        toast.info(lockHint);
        return;
      }
      onChange(key);
    },
    [lockHint, lockNonUrgent, onChange],
  );

  return (
    <View>
      <View style={styles.head}>
        <Text style={[styles.headTitle, { color: tf.ink2 }]}>优先级</Text>
        <Text style={[styles.headSub, { color: tf.faint }]}>
          {lockNonUrgent ? lockHint : subtitle}
        </Text>
      </View>
      <View style={styles.grid}>
        {CELLS.map((c) => {
          const locked = lockNonUrgent && isNonUrgentPriorityKey(c.key);
          return (
            <PrioCell
              key={c.key}
              title={c.title}
              hint={c.hint}
              q1={c.q1}
              active={value === c.key}
              locked={locked}
              onPress={() => handleChange(c.key)}
            />
          );
        })}
      </View>
      <Text style={[styles.dragHint, { color: tf.muted }]}>
        {lockNonUrgent ? '临期内仅可在紧急象限改判' : '可点选改判'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  headTitle: { fontSize: 12, fontWeight: '800' },
  headSub: { fontSize: 10, flex: 1 },
  dragHint: { fontSize: 10, marginTop: 6, textAlign: 'right' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  cellWrap: {
    width: '48.5%',
    flexGrow: 1,
  },
  cell: {
    minHeight: 52,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 7,
    justifyContent: 'center',
  },
  cellTitle: { fontSize: 12, fontWeight: '700', lineHeight: 16 },
  cellHint: { fontSize: 10, lineHeight: 14, marginTop: 2 },
});
