/** 财务 Tab 顶栏（7.C.1）— 统一 TabPageHeader */
import { InboxSourceDot } from '@/components/ui/inbox-source-dot';
import { TabPageHeader } from '@/components/ui/tab-page-header';
import { acknowledgeInboxSources } from '@/hooks/bridges/repositories/notifications/notification-inbox';
import { toast } from '@/lib/app-feedback';
import { styles } from '@/screens/finance/finance-screen.styles';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text } from 'react-native';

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
    <TabPageHeader
      tab="finance"
      dateLabel={p.headerDateLabel}
      weekdayLabel={p.headerWeekdayLabel}
      ink={p.text}
      muted={p.subtle}
      serifFontFamily={p.serifFont}
      pageBackground={p.headerScrim}
      borderColor={p.outlineVariant}
      insetsTop={p.insetsTop}
      iconColor={p.ink2}
      messagesBadgeBorderColor={p.headerScrim}
      weatherChipBg="transparent"
      onCalendarPress={() => router.push('/finance-calendar')}
      onSyncPress={() => {
        p.markPageDirty();
        void p.reloadPage();
        toast.success('已同步');
      }}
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
    />
  );
}
