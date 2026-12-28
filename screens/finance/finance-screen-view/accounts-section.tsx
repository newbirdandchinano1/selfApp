/** 财务 Tab 账户轮播 + 异常提示 + 流水窗格（7.C.1） */
import { FinanceLedgerPane } from '@/components/finance/finance-ledger-pane';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { isFinanceLiabilityAccount } from '@/hooks/bridges/finance-net-worth';
import { Shadows } from '@/constants/design-tokens';
import { styles } from '@/screens/finance/finance-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export type FinanceAccountLike = {
  id: string;
  name: string;
  account_no?: string | null;
  [key: string]: unknown;
};

export type FinanceScreenAccountsSectionProps = {
  animate: boolean;
  atmosphereShellBg: string;
  atmosphereShellBorder: string;
  atmosphereActive: boolean;
  ink2: string;
  subtle: string;
  text: string;
  surface: string;
  ffCard: string;
  budgetFrom: string;
  onPine: string;
  amber2: string;
  amberInk: string;
  line: string;
  isDark: boolean;
  monoFont?: string;
  accounts: FinanceAccountLike[];
  accountsSorted: FinanceAccountLike[];
  accountIcon: (acc: FinanceAccountLike) => keyof typeof MaterialIcons.glyphMap;
  formatCurrencyBalanceForAccount: (acc: FinanceAccountLike) => string;
  anomalyHintDismissed: boolean;
  anomalyHints: { title: string; body: string }[];
  onDismissAnomaly: () => void;
  // ledger
  bg: string;
  swipeBg: string;
  outlineVariant: string;
  sage: string;
  sage2: string;
  clay2: string;
  todayTitle: string;
  todayExpenseText: string;
  todayTxns: any[];
  historySections: any[];
  yesterdayDayKey: string;
  weekdayLabels: readonly string[];
  formatCurrency: (n: number) => string;
  hasDisplayTxns: boolean;
  isLoadingMoreDays: boolean;
  hasMoreHistoryDays: boolean;
  onPressTxn: (id: string) => void;
  onDeleteTxn: (id: string, title: string) => void;
  onCancelPending: (id: string) => void;
};

export function FinanceScreenAccountsSection(p: FinanceScreenAccountsSectionProps) {
  return (
    <FoldRiseIn animate={p.animate} index={3} fromY={12}>
      <View
        style={[
          styles.sectionStack,
          styles.sectionPanel,
          {
            backgroundColor: p.atmosphereShellBg,
            borderColor: p.atmosphereShellBorder,
          },
          p.atmosphereActive ? null : Shadows.card,
        ]}>
        <View style={styles.sectionEyebrowRow}>
          <Text style={[styles.sectionEyebrow, { color: p.ink2 }]}>ACCOUNTS / 账户</Text>
          <Pressable
            onPress={() => router.push('/assets')}
            style={({ pressed }) => [styles.sectionLink, pressed && { opacity: 0.8 }]}>
            <Text style={[styles.sectionLinkText, { color: p.subtle }]}>全部</Text>
            <MaterialIcons name="chevron-right" size={14} color={p.subtle} />
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
          {p.accounts.length === 0 ? (
            <Pressable
              onPress={() => router.push('/add-account')}
              style={({ pressed }) => [
                styles.accountCardFoldAdd,
                {
                  borderColor: p.atmosphereShellBorder,
                  backgroundColor: p.atmosphereActive ? p.ffCard : p.surface,
                },
                pressed && { opacity: 0.92 },
              ]}>
              <MaterialIcons name="add" size={18} color={p.subtle} />
              <Text style={{ color: p.subtle, fontSize: 11, fontWeight: '600' }}>添加账户</Text>
            </Pressable>
          ) : (
            <>
              {p.accountsSorted.map((acc, idx) => {
                const isLiab = isFinanceLiabilityAccount(acc as any);
                const tone = isLiab ? 'warm' : idx % 3 === 1 ? 'soft' : 'pine';
                const cardBg = p.atmosphereActive
                  ? p.ffCard
                  : tone === 'warm'
                    ? '#C88947'
                    : tone === 'soft'
                      ? '#E9DED0'
                      : p.budgetFrom;
                const cardFg = p.atmosphereActive
                  ? p.text
                  : tone === 'soft'
                    ? '#3D473F'
                    : p.onPine;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() =>
                      router.push({
                        pathname: '/account-detail',
                        params: {
                          accountId: acc.id,
                          accountName: acc.name,
                          accountNo: acc.account_no ?? '',
                        },
                      })
                    }
                    style={({ pressed }) => [
                      styles.accountCardFold,
                      {
                        backgroundColor: cardBg,
                        borderWidth: p.atmosphereActive ? StyleSheet.hairlineWidth : 0,
                        borderColor: p.atmosphereActive ? p.atmosphereShellBorder : 'transparent',
                      },
                      pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] },
                    ]}>
                    <View style={styles.accountFoldTop}>
                      <Text style={[styles.accountFoldName, { color: cardFg }]} numberOfLines={1}>
                        {acc.account_no ? `${acc.name} · ${acc.account_no}` : acc.name}
                      </Text>
                      <MaterialIcons
                        name={p.accountIcon(acc)}
                        size={14}
                        color={cardFg}
                        style={{ opacity: 0.7 }}
                      />
                    </View>
                    <Text style={[styles.accountFoldBal, { color: cardFg, fontFamily: p.monoFont }]}>
                      {p.formatCurrencyBalanceForAccount(acc)}
                    </Text>
                    <View style={styles.accountFoldFoot}>
                      <Text style={{ color: cardFg, opacity: 0.7, fontSize: 10 }}>
                        {isLiab ? '负债' : '资产'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => router.push('/add-account')}
                style={({ pressed }) => [
                  styles.accountCardFoldAdd,
                  {
                    borderColor: p.atmosphereShellBorder,
                    backgroundColor: p.atmosphereActive ? p.ffCard : p.surface,
                  },
                  pressed && { opacity: 0.92 },
                ]}>
                <MaterialIcons name="add" size={18} color={p.subtle} />
                <Text style={{ color: p.subtle, fontSize: 11, fontWeight: '600' }}>添加账户</Text>
              </Pressable>
            </>
          )}
        </ScrollView>

        {!p.anomalyHintDismissed && p.anomalyHints.length > 0 ? (
          <View
            style={[
              styles.anomalyHintCard,
              {
                backgroundColor: p.isDark ? p.amber2 : '#F4EAD9',
                borderColor: p.isDark ? p.line : '#E8D4B6',
              },
            ]}>
            <View style={styles.anomalyHintHead}>
              <MaterialIcons name="report-problem" size={14} color={p.amberInk} />
              <Text style={[styles.anomalyHintTitle, { color: p.amberInk }]} numberOfLines={1}>
                {p.anomalyHints[0]!.title}
              </Text>
              <Pressable
                onPress={p.onDismissAnomaly}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="关闭提示">
                <MaterialIcons name="close" size={16} color={p.subtle} />
              </Pressable>
            </View>
            <Text style={[styles.anomalyHintBody, { color: p.ink2 }]}>{p.anomalyHints[0]!.body}</Text>
            {p.anomalyHints.length > 1 ? (
              <Text style={[styles.anomalyHintMore, { color: p.subtle }]}>
                另有 {p.anomalyHints.length - 1} 条弱提示
              </Text>
            ) : null}
          </View>
        ) : null}

        <FinanceLedgerPane
          bg={p.bg}
          swipeBg={p.swipeBg}
          text={p.text}
          subtle={p.subtle}
          ink2={p.ink2}
          outlineVariant={p.outlineVariant}
          surface={p.surface}
          sage={p.sage}
          sage2={p.sage2}
          clay2={p.clay2}
          monoFont={p.monoFont ?? ''}
          todayTitle={p.todayTitle}
          todayExpenseText={p.todayExpenseText}
          todayTxns={p.todayTxns}
          historySections={p.historySections}
          yesterdayDayKey={p.yesterdayDayKey}
          weekdayLabels={p.weekdayLabels}
          formatCurrency={p.formatCurrency}
          hasDisplayTxns={p.hasDisplayTxns}
          isLoadingMoreDays={p.isLoadingMoreDays}
          hasMoreHistoryDays={p.hasMoreHistoryDays}
          onPressTxn={p.onPressTxn}
          onDeleteTxn={p.onDeleteTxn}
          onCancelPending={p.onCancelPending}
        />
      </View>
    </FoldRiseIn>
  );
}
