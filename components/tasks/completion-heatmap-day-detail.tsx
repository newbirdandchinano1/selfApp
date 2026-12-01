/**
 * 完成热力·日明细卡：青蛙 / 待办 / 习惯 三段明细 + 取消选中提示。
 * 纯展示：条目由外层传入，点击走外层回调（打开青蛙项/待办/习惯）。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { completionHeatmapStyles } from './completion-heatmap-styles';

export type HeatFrogItem = {
  id: string;
  task_title?: string | null;
  subject?: string | null;
  task_id?: string | null;
};
export type HeatTodoItem = {
  id: string;
  task_title?: string | null;
  task_id?: string | null;
};
export type HeatHabitItem = {
  id: string;
  name: string;
  icon: string;
  count: number;
};

type HistRowProps = {
  icon: React.ReactNode;
  title: string;
  meta: string;
  right?: string;
  pts?: string;
  onPress?: () => void;
  ink: string;
  muted: string;
  frogColor: string;
  /** 首次展开明细时级联；切日不重播 */
  riseAnimate?: boolean;
  riseIndex?: number;
  riseDuration?: number;
  riseStagger?: number;
  riseFromY?: number;
};

function HistRow({
  icon,
  title,
  meta,
  right,
  pts,
  onPress,
  ink,
  muted,
  frogColor,
  riseAnimate,
  riseIndex,
  riseDuration = 520,
  riseStagger = 42,
  riseFromY = 10,
}: HistRowProps) {
  const styles = completionHeatmapStyles;
  const row = (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.histrow, pressed && onPress ? { opacity: 0.85 } : null]}>
      <View style={styles.hi}>{icon}</View>
      <View style={styles.hc2}>
        <Text style={[styles.histTitle, { color: ink }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.histMeta, { color: muted }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      {right ? <Text style={[styles.ht2, { color: muted }]}>{right}</Text> : null}
      {pts ? <Text style={[styles.pts, { color: frogColor }]}>{pts}</Text> : null}
      {onPress ? (
        <MaterialIcons name="chevron-right" size={16} color={muted} style={{ marginLeft: 2 }} />
      ) : null}
    </Pressable>
  );
  if (!riseAnimate) return row;
  return (
    <FoldRiseIn
      animate
      index={riseIndex ?? 0}
      duration={riseDuration}
      staggerMs={riseStagger}
      fromY={riseFromY}
      holdHidden>
      {row}
    </FoldRiseIn>
  );
}

export type CompletionHeatmapDayDetailProps = {
  selectedYmd: string;
  frogCount: number;
  todoCount: number;
  habitCount: number;
  frogItems: HeatFrogItem[];
  todoItems: HeatTodoItem[];
  habitItems: HeatHabitItem[];
  dayLoading: boolean;
  listRevealed: boolean;
  listEntranceArmed: boolean;
  listEntranceToken: number;
  riseDuration: number;
  riseStagger: number;
  riseFromY: number;
  ink2: string;
  faint: string;
  frog: string;
  /** 明细卡背景 */
  cardBackgroundColor?: string;
  /** 明细卡边框色 */
  cardBorderColor?: string;
  /** 外层回调：点击青蛙条目 */
  onOpenFrogItem?: (item: HeatFrogItem) => void;
  /** 外层回调：点击待办条目 */
  onOpenTodoItem?: (taskId: string) => void;
  /** 外层回调：点击习惯条目 */
  onOpenHabitItem?: (habitId: string) => void;
};

function shortMonthDay(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  return `${Number(m[2])}月${Number(m[3])}日`;
}

export function CompletionHeatmapDayDetail(props: CompletionHeatmapDayDetailProps) {
  const {
    selectedYmd,
    frogCount,
    todoCount,
    habitCount,
    frogItems,
    todoItems,
    habitItems,
    dayLoading,
    listRevealed,
    listEntranceArmed,
    listEntranceToken,
    riseDuration,
    riseStagger,
    riseFromY,
    ink2 = '#1F2937',
    faint = '#6B7280',
    frog = '#4A7C59',
    cardBackgroundColor = 'rgba(255,252,245,0.92)',
    cardBorderColor = '#E5DECF',
    onOpenFrogItem,
    onOpenTodoItem,
    onOpenHabitItem,
  } = props;
  const router = useRouter();
  const styles = completionHeatmapStyles;

  let histRiseIndex = 0;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: cardBackgroundColor, borderColor: cardBorderColor, marginTop: 8 },
      ]}>
      {dayLoading || !listRevealed ? (
        <ActivityIndicator color={frog} style={{ marginVertical: 16 }} />
      ) : (
        <>
          <View style={styles.hdr}>
            <Text style={[styles.hdrTitle, { color: ink2 }]}>青蛙</Text>
            <Text style={[styles.hdrMeta, { color: faint }]}>
              {frogCount} 项 · 计入项目进度
            </Text>
            <View style={[styles.hdrLine, { backgroundColor: cardBorderColor }]} />
            <Text style={[styles.hdrGo, { color: '#6C8567' }]}>全部 ›</Text>
          </View>
          {frogItems.length === 0 ? (
            <Text style={[styles.empty, { color: faint }]}>该日暂无青蛙完成</Text>
          ) : (
            frogItems.map((item) => {
              const title = (item.task_title ?? '').trim() || '（无标题）';
              const canOpen = Boolean(item.task_id?.trim());
              const riseIndex = histRiseIndex++;
              return (
                <HistRow
                  key={`${item.id}-e${listEntranceToken}`}
                  ink={ink2}
                  muted={faint}
                  frogColor={frog}
                  riseAnimate={listEntranceArmed}
                  riseIndex={riseIndex}
                  riseDuration={riseDuration}
                  riseStagger={riseStagger}
                  riseFromY={riseFromY}
                  icon={
                    <MaterialIcons
                      name={item.subject === 'project' ? 'folder-special' : 'eco'}
                      size={12}
                      color={frog}
                    />
                  }
                  title={title}
                  meta={item.subject === 'project' ? '项目青蛙' : '任务青蛙'}
                  right="已完成"
                  onPress={canOpen && onOpenFrogItem ? () => onOpenFrogItem(item) : undefined}
                />
              );
            })
          )}

          <View style={[styles.hdr, { marginTop: 8 }]}>
            <Text style={[styles.hdrTitle, { color: ink2 }]}>待办</Text>
            <Text style={[styles.hdrMeta, { color: faint }]}>{todoCount} 项 · 仅独立待办</Text>
            <View style={[styles.hdrLine, { backgroundColor: cardBorderColor }]} />
            <Pressable onPress={() => router.push('/tasks-overview')}>
              <Text style={[styles.hdrGo, { color: '#6C8567' }]}>查看总览 ›</Text>
            </Pressable>
          </View>
          {todoItems.length === 0 ? (
            <Text style={[styles.empty, { color: faint }]}>该日暂无待办完成</Text>
          ) : (
            todoItems.map((item) => {
              const title = (item.task_title ?? '').trim() || '（无标题）';
              const canOpen = Boolean(item.task_id);
              const riseIndex = histRiseIndex++;
              return (
                <HistRow
                  key={`${item.id}-e${listEntranceToken}`}
                  ink={ink2}
                  muted={faint}
                  frogColor={frog}
                  riseAnimate={listEntranceArmed}
                  riseIndex={riseIndex}
                  riseDuration={riseDuration}
                  riseStagger={riseStagger}
                  riseFromY={riseFromY}
                  icon={<Text style={{ fontSize: 12 }}>✓</Text>}
                  title={title}
                  meta="独立待办"
                  onPress={
                    canOpen && onOpenTodoItem ? () => onOpenTodoItem(item.task_id!) : undefined
                  }
                />
              );
            })
          )}

          <View style={[styles.hdr, { marginTop: 8 }]}>
            <Text style={[styles.hdrTitle, { color: ink2 }]}>习惯</Text>
            <Text style={[styles.hdrMeta, { color: faint }]}>{habitCount} 项 · 由打卡对齐</Text>
            <View style={[styles.hdrLine, { backgroundColor: cardBorderColor }]} />
            <Pressable onPress={() => router.push('/habit-manage')}>
              <Text style={[styles.hdrGo, { color: '#6C8567' }]}>管理 ›</Text>
            </Pressable>
          </View>
          {habitItems.length === 0 ? (
            <Text style={[styles.empty, { color: faint }]}>该日暂无习惯打卡</Text>
          ) : (
            habitItems.map((item) => {
              const riseIndex = histRiseIndex++;
              return (
                <HistRow
                  key={`${item.id}-e${listEntranceToken}`}
                  ink={ink2}
                  muted={faint}
                  frogColor={frog}
                  riseAnimate={listEntranceArmed}
                  riseIndex={riseIndex}
                  riseDuration={riseDuration}
                  riseStagger={riseStagger}
                  riseFromY={riseFromY}
                  icon={<Text style={{ fontSize: 13 }}>{item.icon}</Text>}
                  title={item.name}
                  meta={`打卡 ${item.count} 次`}
                  onPress={() => onOpenHabitItem?.(item.id)}
                />
              );
            })
          )}

          <View style={styles.hintline}>
            <MaterialIcons name="lightbulb-outline" size={12} color="#E8A33D" />
            <Text style={[styles.hintText, { color: faint }]}>
              再点一次 {shortMonthDay(selectedYmd)} 可取消选中
            </Text>
          </View>
        </>
      )}
    </View>
  );
}
