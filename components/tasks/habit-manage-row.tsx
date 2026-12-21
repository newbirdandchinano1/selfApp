/**
 * 打卡管理 · 行 / 迷你热力 / 进度条（1.G.5）。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import {
  MINI_HEAT_ROWS,
  MINI_HEAT_WEEKS,
  type HeatLevel,
} from '@/hooks/tasks/habit-manage-helpers';
import { habitManageStyles as styles } from '@/components/tasks/habit-manage.styles';
import {
  habitKindLabel,
  parseBuildHabitExpectedGoal,
  parseTaskHabitExpectedGoal,
  parseTaskRepeatPeriod,
  type HabitKind,
} from '@/hooks/tasks/habit-manage-entity-writes';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type HabitManageItem = {
  id: string;
  name: string;
  context: string;
  tag: string | null;
  icon: string;
  kind: HabitKind;
  /** 已搁置：主页不显示，管理页仍可见并可恢复 */
  shelved: boolean;
  streak: number;
  todayCount: number;
  weekDone: number;
  weekTotal: number;
  todayDone: boolean;
  miniHeat: HeatLevel[];
  reminderClock: string | null;
  subCount: number;
  breakSucceeded: boolean;
  breakCompletedStreak: number | null;
  consecutiveTargetDays: number | null;
  buildSucceeded: boolean;
  buildCompletedAt: string | null;
  buildExpectedGoal: ReturnType<typeof parseBuildHabitExpectedGoal>;
  taskExpectedGoal: ReturnType<typeof parseTaskHabitExpectedGoal>;
  taskRepeatPeriod: ReturnType<typeof parseTaskRepeatPeriod>;
  taskProgress: { current: number; target: number } | null;
  statusLine: string;
};

export function MiniHeat({ levels, colors }: { levels: HeatLevel[]; colors: string[] }) {
  return (
    <View style={styles.hminiheat}>
      {Array.from({ length: MINI_HEAT_WEEKS }, (_, col) => (
        <View key={col} style={styles.hminiheatCol}>
          {Array.from({ length: MINI_HEAT_ROWS }, (_, row) => {
            const idx = col * MINI_HEAT_ROWS + row;
            const lv = levels[idx] ?? 0;
            return (
              <View
                key={row}
                style={[styles.hminiheatCell, { backgroundColor: colors[lv] ?? colors[0] }]}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function ProgressBar({
  ratio,
  from,
  to,
  track,
}: {
  ratio: number;
  from: string;
  to: string;
  track: string;
}) {
  const pct = Math.max(0, Math.min(1, ratio));
  return (
    <View style={[styles.pcprog, { backgroundColor: track }]}>
      <View style={[styles.pcprogFill, { width: `${pct * 100}%`, backgroundColor: from }]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: to, opacity: 0.55 }]} />
      </View>
    </View>
  );
}

export function HabitManageRow({
  item,
  index,
  foldAnimate,
  onDetail,
  onEdit,
  onDelete,
  onShelve,
  onRestart,
  restarting,
}: {
  item: HabitManageItem;
  index: number;
  foldAnimate: boolean;
  onDetail: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onShelve: () => void;
  onRestart: () => void;
  restarting: boolean;
}) {
  const { tf, fonts, isDark } = useTaskFoldTheme();
  const isQuit = item.kind === 'break';
  const isGoal = item.kind === 'task';
  const accent = isQuit ? tf.rose : isGoal ? tf.sun : tf.frog;
  const kindBg = isQuit
    ? isDark
      ? tf.rose2
      : '#F3DED6'
    : isGoal
      ? isDark
        ? tf.sun2
        : '#F5E6CB'
      : isDark
        ? tf.lily2
        : '#EAF0DA';
  const kindFg = isQuit ? '#A35B41' : isGoal ? '#9C6B2B' : '#587752';
  const iconBg = isQuit
    ? isDark
      ? tf.rose2
      : '#F7E6DE'
    : isGoal
      ? isDark
        ? tf.sun2
        : '#F5E6CB'
      : tf.lily2;
  const heatColors = [tf.heat0, '#AFC78F', '#7FA06F', '#477049'];
  const cardBg = isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.82)';

  const metaParts = [item.context];
  if (item.tag) metaParts.push(item.tag);
  if (item.reminderClock) metaParts.push(`${item.reminderClock} 提醒`);

  let rightMeta = item.statusLine;
  if (item.kind === 'build' || (item.kind === 'break' && !item.breakSucceeded)) {
    rightMeta =
      item.weekTotal > 0
        ? `本周 ${item.weekDone} / ${item.weekTotal} · ${item.todayDone ? '今日已打卡' : '今天未打卡'}`
        : item.statusLine;
  }

  const showHeat = item.kind !== 'task';
  const taskRatio =
    item.taskProgress && item.taskProgress.target > 0
      ? item.taskProgress.current / item.taskProgress.target
      : 0;

  return (
    <FoldRiseIn
      animate={foldAnimate}
      index={Math.min(index + 1, 12)}
      duration={460}
      staggerMs={36}
      fromY={8}
      holdHidden={foldAnimate}>
      <View style={[styles.hmrow, { backgroundColor: cardBg, borderColor: tf.line2 }]}>
        <View style={[styles.hmAccent, { backgroundColor: accent }]} />
        <View style={styles.hmhead}>
          <View style={[styles.hmicon, { backgroundColor: iconBg }]}>
            <Text style={styles.hmiconEmoji}>{item.icon || '🌿'}</Text>
          </View>
          <View style={styles.hmname}>
            <View style={styles.hmnameTitle}>
              <Text
                style={[
                  styles.hmnameText,
                  { color: tf.ink2, opacity: item.shelved ? 0.72 : 1 },
                ]}
                numberOfLines={1}>
                {item.name}
              </Text>
              <View style={[styles.kind, { backgroundColor: kindBg }]}>
                <Text style={[styles.kindText, { color: kindFg }]}>{habitKindLabel(item.kind)}</Text>
              </View>
              {item.shelved ? (
                <View style={[styles.kind, { backgroundColor: isDark ? tf.paper2 : '#EDE7DB' }]}>
                  <Text style={[styles.kindText, { color: tf.muted }]}>搁置</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.hmmeta, { color: tf.faint }]} numberOfLines={1}>
              {metaParts.join(' · ')}
            </Text>
          </View>
          <View style={styles.hstreak}>
            {item.kind === 'task' && item.taskProgress ? (
              <Text style={[styles.hstreakNum, { color: '#9C6B2B', fontFamily: fonts.mono }]}>
                {item.taskProgress.current}/{item.taskProgress.target}
              </Text>
            ) : (
              <>
                <MaterialIcons name="local-fire-department" size={14} color={tf.sun} />
                <Text
                  style={[
                    styles.hstreakNum,
                    {
                      color: isQuit ? '#A35B41' : '#5D7C58',
                      fontFamily: fonts.mono,
                    },
                  ]}>
                  {item.breakSucceeded
                    ? (item.breakCompletedStreak ?? item.streak)
                    : item.streak}
                </Text>
              </>
            )}
          </View>
        </View>

        {showHeat ? (
          <View style={styles.heatRow}>
            <MiniHeat levels={item.miniHeat} colors={heatColors} />
            <Text style={[styles.heatRight, { color: isQuit ? '#A56547' : tf.faint }]} numberOfLines={2}>
              {rightMeta}
            </Text>
          </View>
        ) : null}

        {isGoal && item.taskProgress ? (
          <View style={{ marginTop: 6 }}>
            <ProgressBar ratio={taskRatio} from="#E3C38E" to="#D6974B" track={tf.track} />
            <View style={styles.goalMetaRow}>
              <Text style={[styles.goalMeta, { color: tf.faint }]}>{item.statusLine}</Text>
            </View>
          </View>
        ) : null}

        <View style={[styles.hmactions, { borderTopColor: isDark ? tf.line : 'rgba(232,224,210,0.45)' }]}>
          <Pressable
            onPress={onDetail}
            style={({ pressed }) => [styles.hmactionBtn, pressed && { opacity: 0.75 }]}
            hitSlop={4}>
            <MaterialIcons name="visibility" size={12} color={tf.frog} />
            <Text style={[styles.hmactionPrimary, { color: '#4F7450' }]}>详情</Text>
          </Pressable>
          <Pressable
            onPress={onEdit}
            style={({ pressed }) => [styles.hmactionBtn, pressed && { opacity: 0.75 }]}
            hitSlop={4}>
            <MaterialIcons name="edit" size={12} color={tf.muted} />
            <Text style={[styles.hmactionText, { color: tf.muted }]}>编辑</Text>
          </Pressable>
          <Pressable
            onPress={onShelve}
            style={({ pressed }) => [styles.hmactionBtn, pressed && { opacity: 0.75 }]}
            hitSlop={4}>
            <MaterialIcons
              name={item.shelved ? 'unarchive' : 'inventory-2'}
              size={12}
              color={item.shelved ? '#4F7450' : tf.muted}
            />
            <Text
              style={[
                styles.hmactionText,
                { color: item.shelved ? '#4F7450' : tf.muted },
              ]}>
              {item.shelved ? '恢复' : '搁置'}
            </Text>
          </Pressable>
          {item.breakSucceeded || isQuit ? (
            <Pressable
              onPress={onRestart}
              disabled={restarting}
              style={({ pressed }) => [
                styles.hmactionBtn,
                { marginLeft: 'auto' },
                pressed && { opacity: 0.75 },
                restarting && { opacity: 0.5 },
              ]}
              hitSlop={4}>
              <MaterialIcons name="refresh" size={12} color="#A56547" />
              <Text style={[styles.hmactionText, { color: '#A56547' }]}>
                {restarting ? '重启中…' : '重新开始'}
              </Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                onPress={onDelete}
                style={({ pressed }) => [styles.hmactionBtn, pressed && { opacity: 0.75 }]}
                hitSlop={4}>
                <MaterialIcons name="delete-outline" size={12} color={tf.muted} />
                <Text style={[styles.hmactionText, { color: tf.muted }]}>删除</Text>
              </Pressable>
              <Text style={[styles.hmactionTrail, { color: tf.faint, marginLeft: 'auto' }]}>
                {item.shelved
                  ? '主页已隐藏'
                  : item.subCount > 0
                    ? `子习惯 ${item.subCount}`
                    : item.todayDone
                      ? '今日已打卡'
                      : '今天未打卡'}
              </Text>
            </>
          )}
        </View>
      </View>
    </FoldRiseIn>
  );
}

