/**
 * 习惯情境 · 可拖拽行（1.G.5）。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { habitContextStyles as styles } from '@/components/tasks/habit-context.styles';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ScaleDecorator, ShadowDecorator } from 'react-native-draggable-flatlist';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

export type HabitContextRowData = {
  id: string;
  name: string;
  count: number;
  isDefault?: boolean;
  isLegacy?: boolean;
};

const CTX_EMOJIS = ['☀️', '🚇', '🏃', '🌙', '☕', '🌆', '📚', '🌿', '🎯', '🧺', '💡', '🪴'];
const CTX_TINTS = ['#F5E6CB', '#E0EBE5', '#E9E4EF', '#EFEBDF', '#F5E6CB', '#E0EBE5', '#E8EFD9', '#F1E9E1'];

function contextVisual(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return {
    emoji: CTX_EMOJIS[h % CTX_EMOJIS.length],
    tint: CTX_TINTS[h % CTX_TINTS.length],
  };
}

export type HabitContextRowProps = {
  item: HabitContextRowData;
  drag: () => void;
  isActive: boolean;
  index: number;
  enterAnimate: boolean;
  holdHidden: boolean;
  onRename: (item: HabitContextRowData) => void;
  onDelete: (item: HabitContextRowData) => void;
  onMigrate: () => void;
};

export function HabitContextRow({
  item,
  drag,
  isActive,
  index,
  enterAnimate,
  holdHidden,
  onRename,
  onDelete,
  onMigrate,
}: HabitContextRowProps) {
  const { tf, isDark } = useTaskFoldTheme();
  const staggerDelayRef = React.useRef(index * TaskFoldMotion.rowStagger);
  const locked = item.count > 0;
  const { emoji, tint } = contextVisual(item.name);
  const cardBg = isActive
    ? isDark
      ? 'rgba(255,252,245,0.12)'
      : '#FFFDF8'
    : locked
      ? isDark
        ? 'rgba(245,237,224,0.12)'
        : 'rgba(245,237,224,0.7)'
      : isDark
        ? 'rgba(255,252,245,0.06)'
        : 'rgba(255,252,245,0.8)';

  const meta = locked
    ? `被 ${item.count} 个习惯占用 · 删除前先迁移`
    : item.count > 0
      ? `${item.count} 个习惯`
      : '暂无习惯';

  return (
    <FoldRiseIn
      animate={enterAnimate}
      index={0}
      delayMs={staggerDelayRef.current}
      duration={420}
      staggerMs={0}
      fromY={6}
      holdHidden={holdHidden}>
      <ScaleDecorator activeScale={1.02}>
        <ShadowDecorator elevation={isActive ? 12 : 0} radius={14} opacity={0.16} color="#283028">
          <Pressable
            onLongPress={item.isLegacy ? undefined : drag}
            delayLongPress={TaskFoldMotion.sortLongPress}
            disabled={item.isLegacy}
            style={({ pressed }) => [
              styles.ctxrow,
              {
                backgroundColor: cardBg,
                borderColor: isActive ? '#D9C9AE' : tf.line2,
                opacity: locked ? (pressed && !isActive ? 0.7 : 0.78) : pressed && !isActive ? 0.92 : 1,
                transform: [{ rotate: isActive ? '-0.4deg' : '0deg' }],
              },
            ]}>
            <View style={[styles.ctxic, { backgroundColor: isDark ? tf.lily2 : tint }]}>
              {locked ? (
                <MaterialIcons name="lock-outline" size={16} color={tf.faint} />
              ) : (
                <Text style={styles.ctxEmoji}>{emoji}</Text>
              )}
            </View>
            <View style={styles.ctxcopy}>
              <Text style={[styles.ctxTitle, { color: tf.ink2 }]} numberOfLines={1}>
                {item.name}
                {item.isDefault ? (
                  <Text style={{ color: tf.faint, fontWeight: '500' }}> · 系统</Text>
                ) : null}
              </Text>
              <Text style={[styles.ctxMeta, { color: tf.faint }]} numberOfLines={1}>
                {item.isLegacy ? `遗留情境 · ${meta}` : meta}
              </Text>
            </View>
            <View style={styles.ca}>
              {locked ? (
                <Pressable
                  onPress={onMigrate}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.lockTag,
                    { backgroundColor: isDark ? tf.mist : '#E8EBE4', opacity: pressed ? 0.8 : 1 },
                  ]}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: '#7A857D' }}>锁定</Text>
                </Pressable>
              ) : item.isLegacy ? null : (
                <>
                  <Pressable
                    onPress={() => onRename(item)}
                    hitSlop={8}
                    style={({ pressed }) => [styles.caBtn, pressed && { opacity: 0.7 }]}>
                    <MaterialIcons name="edit" size={16} color={tf.muted} />
                  </Pressable>
                  <Pressable
                    onPress={() => onDelete(item)}
                    hitSlop={8}
                    style={({ pressed }) => [styles.caBtn, pressed && { opacity: 0.7 }]}>
                    <MaterialIcons name="delete-outline" size={16} color={tf.muted} />
                  </Pressable>
                </>
              )}
            </View>
          </Pressable>
        </ShadowDecorator>
      </ScaleDecorator>
    </FoldRiseIn>
  );
}
