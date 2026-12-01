import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export type TasksEmptyPlaceholderProps = {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  subtitle?: string;
  color: string;
  muted: string;
  cardBg: string;
};

/** 任务页空态：给什么文案/色就画什么，无业务逻辑。 */
export function TasksEmptyPlaceholder({
  icon,
  title,
  subtitle,
  color,
  muted,
  cardBg,
}: TasksEmptyPlaceholderProps) {
  return (
    <View style={[styles.emptyWrap, { backgroundColor: cardBg, borderColor: `${muted}22` }]}>
      <View style={[styles.emptyIcon, { backgroundColor: `${color}14` }]}>
        <MaterialIcons name={icon} size={26} color={color} />
      </View>
      <Text style={[styles.emptyTitle, { color: muted }]}>{title}</Text>
      {!!subtitle && (
        <Text style={[styles.emptySubtitle, { color: muted }]} numberOfLines={2}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  emptyWrap: {
    flex: 1,
    minHeight: 160,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    gap: 8,
  },
  emptyIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    opacity: 0.9,
  },
  emptySubtitle: {
    fontSize: 11,
    fontWeight: '700',
    opacity: 0.7,
    textAlign: 'center',
    lineHeight: 16,
  },
});
