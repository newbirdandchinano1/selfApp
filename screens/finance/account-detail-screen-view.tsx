/**
 * account-detail 纯展示（2.G.4）。数据与回调来自 useAccountDetailScreen。
 */
// @ts-nocheck
import { AppInput } from '@/components/ui';
import {
  FoldCountUpText,
  FoldPopIn,
  FoldRiseIn,
  FOLD_MOTION_SPRING,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { Layout, Spacing } from '@/constants/design-tokens';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { FINANCE_ACCOUNT_ICON_OPTIONS } from '@/lib/constants/finance-account-icons';
import {
  accountDetailBalanceInputText,
  accountDetailTargetLedger,
  applyAccountDetailBalanceCorrection,
  deleteAccountDetailEntity,
  isAccountDetailExcludedFromAggregates,
  loadFinanceAccountDetailLocal,
  loadFinanceAccountDetailPage,
  mergeAccountExcludeFromTotalAssets,
  txnLedgerEffect,
  updateAccountDetailEntity,
} from '@/hooks/finance/account-detail-entity-writes';
import { clearFinanceLastUsedAccountIfDeleted } from '@/hooks/bridges/finance-last-used-account';
import { openFinanceSheet, subscribeFinanceSheetSaved } from '@/hooks/bridges/finance-transaction-sheet/controller';
import type { FinanceAccountBalanceRow, FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type DetailItem = {
  id: string;
  time: string;
  tag: string;
  amount: number;
  flowLabel: string;
  dayLabel: string;
};

type MonthSection = {
  id: string;
  monthLabel: string;
  count: number;
  net: number;
  expanded: boolean;
  items: DetailItem[];
};

const PAGE_API_KEY = 'account-detail';

function formatMoney(amount: number) {
  return `¥${Math.abs(amount).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatSignedMoney(amount: number) {
  if (!Number.isFinite(amount) || Math.abs(amount) < 0.005) return '¥0.00';
  const sign = amount > 0 ? '+' : '−';
  return `${sign}${formatMoney(amount)}`;
}

function ledgerInitial(name: string) {
  const t = name.trim();
  if (!t) return '记';
  return t.slice(0, 1);
}
import { accountDetailScreenStyles as styles } from '@/screens/finance/account-detail-screen.styles';

import type { AccountDetailScreenModel } from '@/hooks/finance/use-account-detail-screen';

export type AccountDetailScreenViewProps = AccountDetailScreenModel;

export function AccountDetailScreenView(m: AccountDetailScreenViewProps) {
  const {
    account,
    accountIcon,
    accountNo,
    accountNote,
    accountSignRule,
    accountSubParts,
    balanceDraft,
    balanceModalOpen,
    bg,
    card,
    clay,
    deleting,
    detailName,
    displayBalance,
    error,
    excludeFromTotalAssets,
    expandedMonthIds,
    expense,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    getDisplayAmount,
    handleBalanceDraftChange,
    headerScrim,
    headerSub,
    iconPressScale,
    includeInTotalAssets,
    income,
    insets,
    isDark,
    isLiabilityAccount,
    line,
    loadAccountDetail,
    loadAccountDetailSeqRef,
    loading,
    monthSections,
    motionOn,
    onConfirmBalanceEdit,
    onDeleteAccount,
    onPressBookkeeping,
    onPressEditAccountMeta,
    onPressTransfer,
    onToggleIncludeInTotalAssets,
    openBalanceEditor,
    params,
    pine,
    rawBalance,
    refreshControl,
    reloadAccountDetail,
    resolvedAccountId,
    routeAccountId,
    routeAccountName,
    router,
    savingBalance,
    savingExcludeFromTotal,
    setAccount,
    setBalanceDraft,
    setBalanceModalOpen,
    setDeleting,
    setError,
    setExpandedMonthIds,
    setLoading,
    setSavingBalance,
    setSavingExcludeFromTotal,
    setTransactions,
    subtle,
    text,
    toggleMonthExpanded,
    transactions,
    wrapLoad,
  } = m;

return (
    <SafeAreaView style={[styles.container, { backgroundColor: bg }]} edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top, backgroundColor: headerScrim, borderBottomColor: line }]}>
        <View style={styles.headerInner}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.foldIconBtn,
              { borderColor: line, backgroundColor: card },
              pressed && { opacity: 0.85, transform: [{ scale: 0.94 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="返回">
            <MaterialIcons name="arrow-back" size={16} color={ff.ink2} />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: text, fontFamily: ffFonts.serif }]}>账户详情</Text>
            <Text style={[styles.headerSub, { color: subtle }]} numberOfLines={1}>
              {headerSub}
            </Text>
          </View>
          <Pressable
            onPress={onDeleteAccount}
            disabled={deleting || !resolvedAccountId}
            style={({ pressed }) => [
              styles.foldIconBtn,
              { borderColor: line, backgroundColor: card },
              (pressed || deleting) && { opacity: 0.7, transform: [{ scale: 0.94 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="删除账户">
            <MaterialIcons name="delete-outline" size={16} color={clay} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={pine} />
          <Text style={{ color: subtle, marginTop: 10, fontSize: 13 }}>加载账户…</Text>
        </View>
      ) : error ? (
        <View style={styles.loadingWrap}>
          <Text style={{ color: clay, fontSize: 14 }}>{error}</Text>
          <Pressable
            onPress={() => {
              setLoading(true);
              void reloadAccountDetail(true);
            }}
            style={[styles.retryBtn, { backgroundColor: pine, marginTop: 14 }]}>
            <Text style={{ color: ff.onPine, fontWeight: '700' }}>重试</Text>
          </Pressable>
        </View>
      ) : !account ? (
        <View style={styles.loadingWrap}>
          <Text style={{ color: subtle, fontSize: 14 }}>未找到该账户</Text>
        </View>
      ) : (
        <ScrollView
          refreshControl={refreshControl}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: Spacing['6xl'] + Math.max(insets.bottom, Spacing.md),
              maxWidth: Layout.contentMaxWidth,
              alignSelf: 'center',
              width: '100%',
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <FoldRiseIn animate={motionOn} index={0} fromY={11}>
            <View style={styles.detailTop}>
              <FoldPopIn animate={motionOn} delayMs={80}>
                <Animated.View style={{ transform: [{ scale: iconPressScale }] }}>
                  <Pressable
                    onPress={onPressEditAccountMeta}
                    onPressIn={() => {
                      Animated.timing(iconPressScale, {
                        toValue: 0.94,
                        duration: 120,
                        easing: FOLD_MOTION_SPRING,
                        useNativeDriver: true,
                      }).start();
                    }}
                    onPressOut={() => {
                      Animated.timing(iconPressScale, {
                        toValue: 1,
                        duration: 220,
                        easing: FOLD_MOTION_SPRING,
                        useNativeDriver: true,
                      }).start();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="编辑账户"
                    style={styles.accountIcon}>
                    <MaterialIcons name={accountIcon(account)} size={26} color="#F3DDB8" />
                    <View style={[styles.accountIconBadge, { backgroundColor: card, borderColor: isDark ? line : '#D8CCB9' }]}>
                      <MaterialIcons name="edit" size={9} color="#68756C" />
                    </View>
                  </Pressable>
                </Animated.View>
              </FoldPopIn>
              <Text style={[styles.accountName, { color: pine, fontFamily: ffFonts.serif }]}>{detailName}</Text>
              {accountSubParts.length > 0 ? (
                <Text style={[styles.accountSub, { color: faint }]}>{accountSubParts.join(' · ')}</Text>
              ) : null}
            </View>
          </FoldRiseIn>

          <FoldRiseIn animate={motionOn} index={1} fromY={11}>
            <View style={[styles.balanceCard, { backgroundColor: card, borderColor: line }]}>
              <Text style={[styles.eyebrow, { color: faint }]}>
                {isLiabilityAccount ? 'Current liability' : 'Current balance'}
              </Text>
              <FoldCountUpText
                value={displayBalance}
                animate={motionOn}
                duration={760}
                textStyle={[
                  styles.balanceNum,
                  {
                    color: isLiabilityAccount && displayBalance < 0 ? clay : pine,
                    fontFamily: ffFonts.mono,
                  },
                ]}
                formatter={(n) => {
                  const prefix = n < 0 ? '-' : '';
                  return `${prefix}${formatMoney(n)}`;
                }}
              />
              <Pressable
                onPress={openBalanceEditor}
                accessibilityRole="button"
                accessibilityLabel="校正余额"
                style={({ pressed }) => [styles.balanceEdit, pressed && { opacity: 0.7 }]}>
                <MaterialIcons name="edit" size={12} color={subtle} />
                <Text style={{ color: subtle, fontSize: 12 }}>校正余额</Text>
              </Pressable>
              <Text style={[styles.miniNote, { color: faint }]}>
                修改余额会生成一笔「余额校正」流水，不参与预算
              </Text>
            </View>
          </FoldRiseIn>

          {!isLiabilityAccount ? (
            <FoldRiseIn animate={motionOn} index={2} fromY={11}>
              <View style={styles.countToggle}>
                <View style={styles.countToggleLeft}>
                  <MaterialIcons name="pie-chart-outline" size={16} color={subtle} />
                  <Text style={[styles.countToggleLabel, { color: subtle }]}>计入总资产</Text>
                  <Text style={[styles.countToggleTip, { color: faint }]}>关闭后净资产会同步减少</Text>
                </View>
                <Switch
                  value={includeInTotalAssets}
                  disabled={savingExcludeFromTotal}
                  onValueChange={(v) => void onToggleIncludeInTotalAssets(v)}
                  trackColor={{ false: isDark ? ff.line2 : '#D8D5CB', true: ff.sage }}
                  thumbColor={card}
                />
              </View>
            </FoldRiseIn>
          ) : null}

          <FoldRiseIn animate={motionOn} index={3} fromY={11}>
            <View style={styles.accountActions}>
              <Pressable
                onPress={onPressBookkeeping}
                style={({ pressed }) => [
                  styles.actionPrimary,
                  { backgroundColor: pine },
                  pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
                ]}
                accessibilityRole="button"
                accessibilityLabel="记账">
                <MaterialIcons name="add" size={16} color={ff.onPine} />
                <Text style={[styles.actionPrimaryText, { color: ff.onPine }]}>记账</Text>
              </Pressable>
              <Pressable
                onPress={onPressTransfer}
                style={({ pressed }) => [
                  styles.actionGhost,
                  {
                    backgroundColor: isDark ? ff.paper2 : '#F7F2E7',
                    borderColor: ff.line2,
                  },
                  pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
                ]}
                accessibilityRole="button"
                accessibilityLabel={isLiabilityAccount ? '还款' : '转账 / 还款'}>
                <MaterialIcons name="swap-horiz" size={16} color="#56645B" />
                <Text style={styles.actionGhostText}>{isLiabilityAccount ? '还款' : '转账 / 还款'}</Text>
              </Pressable>
            </View>
          </FoldRiseIn>

          <FoldRiseIn animate={motionOn} index={4} fromY={11}>
            <View style={styles.sectionH}>
              <Text style={[styles.sectionHT, { color: subtle }]}>Monthly ledger / 月流水</Text>
              <Text style={[styles.sectionHA, { color: faint }]}>本页只读</Text>
            </View>
          </FoldRiseIn>

          {monthSections.length === 0 ? (
            <FoldRiseIn animate={motionOn} index={5} fromY={11}>
              <View style={[styles.monthFold, { backgroundColor: card, borderColor: line, paddingVertical: 18 }]}>
                <Text style={{ color: faint, textAlign: 'center', fontSize: 12 }}>暂无流水</Text>
              </View>
            </FoldRiseIn>
          ) : (
            monthSections.map((section, sIdx) => (
              <FoldRiseIn key={section.id} animate={motionOn} index={5 + sIdx} fromY={11}>
                <View style={[styles.monthFold, { backgroundColor: card, borderColor: line }]}>
                  <Pressable
                    onPress={() => toggleMonthExpanded(section.id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: section.expanded }}
                    accessibilityLabel={`${section.monthLabel}，${section.expanded ? '收起' : '展开'}明细`}
                    style={({ pressed }) => [styles.monthH, pressed && { opacity: 0.82 }]}>
                    <MaterialIcons
                      name="keyboard-arrow-down"
                      size={18}
                      color={subtle}
                      style={{ transform: [{ rotate: section.expanded ? '0deg' : '-90deg' }] }}
                    />
                    <Text style={[styles.monthTitle, { color: '#3B4A41' }]}>{section.monthLabel}</Text>
                    <Text style={[styles.monthCount, { color: faint, fontFamily: ffFonts.mono }]}>
                      {section.count} 笔
                    </Text>
                    <Text
                      style={[
                        styles.monthSum,
                        {
                          color: section.net > 0.009 ? income : section.net < -0.009 ? expense : subtle,
                          fontFamily: ffFonts.mono,
                        },
                      ]}>
                      {formatSignedMoney(section.net)}
                    </Text>
                    {!section.expanded ? <MaterialIcons name="chevron-right" size={16} color={faint} /> : null}
                  </Pressable>

                  {section.expanded ? (
                    <View style={styles.monthBody}>
                      {section.items.map((item, i) => {
                        const amtColor =
                          item.amount > 0.009 ? income : item.amount < -0.009 ? expense : text;
                        const icBg =
                          item.amount > 0.009
                            ? isDark
                              ? 'rgba(106,160,131,0.22)'
                              : '#E7EFE9'
                            : item.amount < -0.009
                              ? isDark
                                ? 'rgba(198,106,76,0.2)'
                                : '#F4E4DC'
                              : isDark
                                ? 'rgba(255,255,255,0.08)'
                                : '#F0EBE0';
                        const icFg =
                          item.amount > 0.009 ? income : item.amount < -0.009 ? expense : subtle;
                        return (
                          <FoldRiseIn key={item.id} animate={motionOn} index={i} staggerMs={45} delayMs={40} fromY={8}>
                            <View
                              style={[
                                styles.ledgerRow,
                                i < section.items.length - 1
                                  ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: isDark ? line : '#ECE4D6' }
                                  : null,
                              ]}>
                              <View style={[styles.ledgerIc, { backgroundColor: icBg }]}>
                                <Text style={[styles.ledgerIcText, { color: icFg }]}>{ledgerInitial(item.tag)}</Text>
                              </View>
                              <View style={styles.ledgerMain}>
                                <Text style={[styles.ledgerTitle, { color: text }]} numberOfLines={1}>
                                  {item.tag}
                                </Text>
                                <Text style={[styles.ledgerMeta, { color: faint }]}>
                                  {item.dayLabel} · {item.time} · {item.flowLabel}
                                </Text>
                              </View>
                              <Text style={[styles.ledgerAmt, { color: amtColor, fontFamily: ffFonts.mono }]}>
                                {formatSignedMoney(item.amount)}
                              </Text>
                            </View>
                          </FoldRiseIn>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              </FoldRiseIn>
            ))
          )}

          <Text style={[styles.readOnlyNote, { color: faint }]}>
            流水编辑请回到首页或财务日历 · 这里只负责核对
          </Text>
        </ScrollView>
      )}

      <Modal
        transparent
        animationType="fade"
        visible={balanceModalOpen}
        onRequestClose={() => {
          if (!savingBalance) setBalanceModalOpen(false);
        }}>
        <View style={styles.balanceModalRoot}>
          <Pressable
            style={[styles.balanceModalBackdrop, { backgroundColor: 'rgba(29,41,35,0.42)' }]}
            onPress={() => {
              if (!savingBalance) setBalanceModalOpen(false);
            }}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.balanceModalCenter}
            pointerEvents="box-none">
            <View style={[styles.balanceModalCard, { backgroundColor: card, borderColor: line }]}>
              <Text style={[styles.balanceModalTitle, { color: text, fontFamily: ffFonts.serif }]}>
                校正{isLiabilityAccount ? '负债' : '余额'}
              </Text>
              <Text style={[styles.balanceModalHint, { color: subtle }]}>
                {isLiabilityAccount
                  ? '请输入负债金额（正数表示欠款规模）。保存后将记一笔「余额校正」流水。'
                  : '保存后将记一笔「余额校正」流水，与当前流水汇总对齐。'}
              </Text>
              <View
                style={[
                  styles.balanceModalInputRow,
                  { borderColor: line, backgroundColor: isDark ? ff.paper2 : '#F7F2E7' },
                ]}>
                <Text style={[styles.balanceModalYuan, { color: text, fontFamily: ffFonts.mono }]}>¥</Text>
                <AppInput
                  value={balanceDraft}
                  onChangeText={handleBalanceDraftChange}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  editable={!savingBalance}
                  inputStyle={[styles.balanceModalInputText, { color: text, fontFamily: ffFonts.mono }]}
                  inputWrapStyle={[
                    styles.balanceModalInputWrap,
                    { flex: 1, borderWidth: 0, backgroundColor: 'transparent', paddingHorizontal: 0 },
                  ]}
                  containerStyle={styles.balanceModalInputContainerInline}
                />
              </View>
              <View style={styles.balanceModalActions}>
                <Pressable
                  onPress={() => !savingBalance && setBalanceModalOpen(false)}
                  disabled={savingBalance}
                  style={({ pressed }) => [
                    styles.balanceModalBtnGhost,
                    { borderColor: ff.line2, backgroundColor: isDark ? ff.paper2 : '#F7F2E7' },
                    pressed && { opacity: 0.85 },
                  ]}>
                  <Text style={{ color: '#56645B', fontWeight: '700' }}>取消</Text>
                </Pressable>
                <Pressable
                  onPress={() => void onConfirmBalanceEdit()}
                  disabled={savingBalance}
                  style={({ pressed }) => [
                    styles.balanceModalBtnPrimary,
                    { backgroundColor: pine },
                    pressed && { opacity: 0.9 },
                  ]}>
                  <Text style={{ color: ff.onPine, fontWeight: '700' }}>
                    {savingBalance ? '保存中…' : '保存'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
