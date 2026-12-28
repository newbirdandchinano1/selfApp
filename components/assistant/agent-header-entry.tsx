/**
 * 一级页右上角 Agent 入口：打开全局助手聊天页。
 * 与侧边桌宠并列；桌宠关闭时仍可从顶栏进入。
 */
import { openGlobalAssistant } from '@/hooks/bridges/assistant/host-controller';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

export type AgentHeaderEntryProps = {
  color: string;
  /** 外层按钮样式（各页顶栏视觉对齐用） */
  style?: StyleProp<ViewStyle>;
  size?: number;
  accessibilityLabel?: string;
};

export function AgentHeaderEntry({
  color,
  style,
  size = 18,
  accessibilityLabel = '打开 Agent',
}: AgentHeaderEntryProps) {
  return (
    <Pressable
      onPress={() => openGlobalAssistant({ openOnly: true })}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => [styles.hit, style, pressed && styles.pressed]}>
      <MaterialIcons name="smart-toy" size={size} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.82,
  },
});
