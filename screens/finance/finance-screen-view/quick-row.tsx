/** 财务 Tab 快捷入口行（7.C.1） */
import { InboxSourceDot } from '@/components/ui/inbox-source-dot';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { acknowledgeInboxSources } from '@/hooks/bridges/repositories/notifications/notification-inbox';
import { styles } from '@/screens/finance/finance-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type FinanceScreenQuickRowProps = {
  animate: boolean;
  outlineVariant: string;
  text: string;
  subtle: string;
  surface: string;
  atmosphereActive: boolean;
  atmosphereShellBg: string;
  atmosphereShellBorder: string;
  isDark: boolean;
  accountCount: number;
  scheduledEnabledCount: number;
  hasScheduledUnread: boolean;
  sage2: string;
  pine2: string;
  amber2: string;
  amberInk: string;
};

export function FinanceScreenQuickRow(p: FinanceScreenQuickRowProps) {
  const btnBg = {
    backgroundColor: p.atmosphereActive ? p.atmosphereShellBg : p.surface,
    borderColor: p.atmosphereShellBorder,
  };
  return (
    <FoldRiseIn animate={p.animate} index={2} fromY={11}>
      <View
        style={[
          styles.sectionPanel,
          styles.quickRowPanel,
          { backgroundColor: 'transparent', borderColor: p.outlineVariant },
        ]}>
        <View style={styles.quickRow}>
          <Pressable
            onPress={() => router.push('/assets')}
            style={({ pressed }) => [styles.quickBtn, btnBg, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
            accessibilityLabel="资产">
            <View style={[styles.quickIcon, { backgroundColor: p.sage2 }]}>
              <MaterialIcons name="account-balance" size={14} color={p.pine2} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.quickTitle, { color: p.text }]}>资产</Text>
              <Text style={[styles.quickSub, { color: p.subtle }]} numberOfLines={1}>
                {p.accountCount} 个账户
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => {
              void acknowledgeInboxSources({ anchors: ['scheduled-expense'] });
              router.push('/scheduled-expenses');
            }}
            style={({ pressed }) => [styles.quickBtn, btnBg, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
            accessibilityLabel={p.hasScheduledUnread ? '定时支出，有未读提醒' : '定时支出'}>
            <View style={[styles.quickIcon, { backgroundColor: p.amber2 }]}>
              <MaterialIcons name="event-repeat" size={14} color={p.amberInk} />
              <InboxSourceDot visible={p.hasScheduledUnread} size={7} style={{ top: -2, right: -2 }} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.quickTitle, { color: p.text }]}>定时支出</Text>
              <Text style={[styles.quickSub, { color: p.subtle }]} numberOfLines={1}>
                {p.scheduledEnabledCount} 项启用
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => router.push('/cash-flow')}
            style={({ pressed }) => [styles.quickBtn, btnBg, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
            accessibilityLabel="现金流">
            <View
              style={[
                styles.quickIcon,
                { backgroundColor: p.isDark ? 'rgba(100,131,140,0.22)' : '#E7EEF0' },
              ]}>
              <MaterialIcons
                name="show-chart"
                size={14}
                color={p.isDark ? '#9BB5BC' : '#587A83'}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.quickTitle, { color: p.text }]}>现金流</Text>
              <Text style={[styles.quickSub, { color: p.subtle }]} numberOfLines={1}>
                象限与覆盖率
              </Text>
            </View>
          </Pressable>
        </View>
      </View>
    </FoldRiseIn>
  );
}
