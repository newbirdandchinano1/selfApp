/** 财务 Tab 顶栏（7.C.1）— 复盘同款 PageDateTitle */
import { AgentHeaderEntry } from '@/components/assistant';
import { MessagesHeaderEntry } from '@/components/notifications';
import { InboxSourceDot } from '@/components/ui/inbox-source-dot';
import { PageDateTitle } from '@/components/ui/page-date-title';
import { acknowledgeInboxSources } from '@/hooks/bridges/repositories/notifications/notification-inbox';
import { toast } from '@/lib/app-feedback';
import { styles } from '@/screens/finance/finance-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type FinanceScreenHeaderProps = {
  headerScrim: string;
  outlineVariant: string;
  insetsTop: number;
  text: string;
  subtle: string;
  surface: string;
  serifFont?: string;
  ink2: string;
  headerDateLabel: string;
  headerWeekdayLabel: string;
  headerSubLabel: string;
  financeReminderLine: string | null | undefined;
  hasFinanceHomeUnread: boolean;
  markPageDirty: () => void;
  reloadPage: () => void | Promise<void>;
};

export function FinanceScreenHeader(p: FinanceScreenHeaderProps) {
  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: p.headerScrim,
          borderBottomColor: p.outlineVariant,
          paddingTop: p.insetsTop,
        },
      ]}
      collapsable={false}>
      <PageDateTitle
        dateLabel={p.headerDateLabel}
        weekdayLabel={p.headerWeekdayLabel}
        ink={p.text}
        muted={p.subtle}
        serifFontFamily={p.serifFont}
        style={{ marginHorizontal: 2 }}
        sub={
          <Pressable
            onPress={() => {
              if (p.financeReminderLine) {
                void acknowledgeInboxSources({
                  anchors: ['budget', 'savings', 'scheduled-expense', 'ledger-wrap', 'auto-ledger'],
                });
                router.push('/notification-channel/finance' as never);
              }
            }}
            disabled={!p.financeReminderLine}
            accessibilityRole={p.financeReminderLine ? 'button' : undefined}
            accessibilityLabel={
              p.financeReminderLine
                ? p.hasFinanceHomeUnread
                  ? '财务提醒，有未读'
                  : '打开财务提醒设置'
                : undefined
            }
            style={styles.headerSubFoldRow}>
            <Text style={[styles.headerSubFold, { color: p.subtle, flexShrink: 1 }]} numberOfLines={1}>
              {p.headerSubLabel}
            </Text>
            <InboxSourceDot
              visible={p.hasFinanceHomeUnread}
              size={7}
              style={{ position: 'relative', top: 0, right: 0, marginLeft: 6 }}
            />
          </Pressable>
        }
        trailing={
          <>
            <AgentHeaderEntry
              color={p.ink2}
              size={16}
              style={[
                styles.foldIconBtn,
                { borderColor: p.outlineVariant, backgroundColor: p.surface },
              ]}
            />
            <MessagesHeaderEntry
              color={p.ink2}
              size={16}
              badgeBorderColor={p.headerScrim}
              style={[
                styles.foldIconBtn,
                { borderColor: p.outlineVariant, backgroundColor: p.surface },
              ]}
            />
            <Pressable
              onPress={() => router.push('/finance-calendar')}
              style={({ pressed }) => [
                styles.foldIconBtn,
                { borderColor: p.outlineVariant, backgroundColor: p.surface },
                pressed && { opacity: 0.85, transform: [{ scale: 0.94 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="财务日历">
              <MaterialIcons name="calendar-today" size={16} color={p.ink2} />
            </Pressable>
            <Pressable
              onPress={() => {
                p.markPageDirty();
                void p.reloadPage();
                toast.success('已同步');
              }}
              style={({ pressed }) => [
                styles.foldIconBtn,
                { borderColor: p.outlineVariant, backgroundColor: p.surface },
                pressed && { opacity: 0.85, transform: [{ scale: 0.94 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="同步">
              <MaterialIcons name="sync" size={16} color={p.ink2} />
            </Pressable>
          </>
        }
      />
    </View>
  );
}
