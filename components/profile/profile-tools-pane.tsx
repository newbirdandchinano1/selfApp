/**
 * 我的页 · 常用工具（1.E.1）：高频入口网格 + 全部入口。纯展示。
 */
import { AppIcon } from '@/components/ui/app-icon';
import type { ProfileMoreMenuItem } from '@/components/profile/ProfileMoreSheet';
import { foldFonts } from '@/constants/review-fold-theme';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFoldTheme } from '@/hooks/use-fold-theme';

export type ProfileToolsPaneProps = {
  tools: ProfileMoreMenuItem[];
  animate: boolean;
  onOpenMore: () => void;
};

export function ProfileToolsPane({ tools, animate, onOpenMore }: ProfileToolsPaneProps) {
  const { fold } = useFoldTheme();
  const cardSurface = {
    backgroundColor: fold.card,
    borderColor: fold.line,
  } as const;

  return (
    <>
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionKicker, { color: fold.muted }]}>常用工具</Text>
        <Pressable onPress={onOpenMore} hitSlop={8}>
          <Text style={[styles.sectionHint, { color: fold.pine }]}>全部 ›</Text>
        </Pressable>
      </View>
      <View style={[styles.card, cardSurface, styles.toolsCard]}>
        <View style={styles.toolsGrid}>
          {tools.map((item) => (
            <Pressable
              key={item.key}
              onPress={item.onPress}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              style={({ pressed }) => [
                styles.toolCell,
                {
                  backgroundColor: fold.paper2,
                  opacity: pressed ? 0.88 : 1,
                  minHeight: 41,
                },
              ]}>
              <View style={[styles.toolIconWrap, { backgroundColor: fold.sage2 }]}>
                <AppIcon name={item.icon} size={16} color={fold.pine} />
              </View>
              <Text style={[styles.toolTitle, { color: fold.ink2 }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[styles.toolMeta, { color: fold.faint }]} numberOfLines={1}>
                {item.meta.replace(' ›', '')}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 4,
    paddingTop: 10,
    marginBottom: -2,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  sectionHint: {
    fontSize: 10,
    fontWeight: '500',
  },
  card: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 11,
  },
  toolsCard: {
    paddingVertical: 10,
  },
  toolsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  toolCell: {
    width: '31.5%',
    flexGrow: 1,
    minWidth: '30%',
    maxWidth: '33%',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  toolIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTitle: {
    fontSize: 11,
    fontWeight: '700',
  },
  toolMeta: {
    fontSize: 9,
  },
});
