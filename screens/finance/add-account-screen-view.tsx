/**
 * add-account 纯展示（2.G.4）。数据与回调来自 useAddAccountScreen。
 */
// @ts-nocheck
import { AppInput, Skeleton } from '@/components/ui';
import { FoldPopIn, FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { Layout, Spacing } from '@/constants/design-tokens';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { formatFinanceHappenedAt } from '@/lib/api-mysql-datetime';
import {
  FINANCE_ACCOUNT_ICON_OPTIONS,
  type FinanceAccountIconOption,
} from '@/lib/constants/finance-account-icons';
import { clearFinanceLastUsedAccountIfDeleted } from '@/hooks/bridges/finance-last-used-account';
import { fetchFinanceCatalog } from '@/hooks/bridges/finance-page-api';
import {
  applyFinanceAccountBalanceCorrection,
  createFinanceAccount,
  createFinanceTransaction,
  deleteFinanceAccount,
  deleteFinanceAccountTypeByName,
  financeBalanceInputTextFromLedger,
  financeTargetLedgerFromUserBalanceInput,
  getFinanceAccounts,
  loadFinanceAccountDetail,
  updateFinanceAccount,
  upsertFinanceAccountType,
} from '@/hooks/bridges/repositories/finance/finance';
import {
  FINANCE_ACCOUNT_EXTRA_EXCLUDE_FROM_TOTAL_ASSETS,
  FINANCE_ACCOUNT_EXTRA_HIDE_FROM_HOME,
  isFinanceAccountExcludedFromAggregates,
  isFinanceAccountHiddenFromHome,
} from '@/hooks/bridges/repositories/finance/finance-account-extra';
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import {
  getCustomAccountTypeDraft,
  getCustomAccountTypeOptions,
  removeCustomAccountTypeOption,
  setCustomAccountTypeDraft,
  upsertCustomAccountTypeOption,
} from '@/lib/state/account-type-draft';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const ICON_ROW_COUNT = 5;

type AccountType = 'cash_wallet' | 'bank' | 'investment' | 'liability' | 'custom';

const BASE_TYPE_OPTIONS: {
  key: Exclude<AccountType, 'custom'>;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
}[] = [
  { key: 'cash_wallet', label: '现金', icon: 'wallet' },
  { key: 'bank', label: '银行', icon: 'account-balance' },
  { key: 'investment', label: '投资', icon: 'show-chart' },
  { key: 'liability', label: '负债', icon: 'credit-card-off' },
];

function resolveAccountTypeLabel(accountType: AccountType, customTypeName: string): string {
  if (accountType === 'custom') return customTypeName.trim() || '自定义类型';
  return BASE_TYPE_OPTIONS.find((t) => t.key === accountType)?.label ?? '银行';
}

function applyExtraFlags(
  base: Record<string, unknown>,
  opts: { excludeFromTotalAssets: boolean; hideFromHome: boolean; isLiability: boolean },
): Record<string, unknown> {
  const next = { ...base };
  if (opts.excludeFromTotalAssets && !opts.isLiability) {
    next[FINANCE_ACCOUNT_EXTRA_EXCLUDE_FROM_TOTAL_ASSETS] = true;
  } else {
    delete next[FINANCE_ACCOUNT_EXTRA_EXCLUDE_FROM_TOTAL_ASSETS];
  }
  if (opts.hideFromHome) {
    next[FINANCE_ACCOUNT_EXTRA_HIDE_FROM_HOME] = true;
  } else {
    delete next[FINANCE_ACCOUNT_EXTRA_HIDE_FROM_HOME];
  }
  return next;
}

const PAGE_API_KEY = 'add-account';
import { addAccountScreenStyles as styles } from '@/screens/finance/add-account-screen.styles';

import type { AddAccountScreenModel } from '@/hooks/finance/use-add-account-screen';

export type AddAccountScreenViewProps = AddAccountScreenModel;

export function AddAccountScreenView(m: AddAccountScreenViewProps) {
  const {
    accountName,
    accountNo,
    accountType,
    accountTypeLabel,
    balance,
    bg,
    canExpandIcons,
    canSave,
    card,
    clay,
    closeCustomTypeModal,
    collapsedIconOptions,
    confirmDeleteCustomType,
    customIsLiability,
    customTypeModalOpen,
    customTypeName,
    customTypeOptions,
    deleting,
    editAccountId,
    editExtraBaselineRef,
    editLedgerMetaRef,
    editSheetReady,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    handleBalanceChange,
    hasAccountsForCustomType,
    headerScrim,
    headerSub,
    headerTitle,
    iconCellLayout,
    iconGridGap,
    iconGridWidth,
    iconKey,
    iconOptionsToShow,
    iconPickerExpanded,
    includeInTotalAssets,
    insets,
    isDark,
    isEditMode,
    isSelectedLiability,
    line,
    modalIsLiability,
    modalSaving,
    modalTypeName,
    motionOn,
    notes,
    onDeleteAccount,
    onSave,
    onSaveCustomType,
    openCustomTypeModal,
    params,
    pine,
    refreshControl,
    reload,
    reloadCustomTypes,
    router,
    saveBarBottom,
    savePop,
    saving,
    setAccountName,
    setAccountNo,
    setAccountType,
    setBalance,
    setCustomIsLiability,
    setCustomTypeModalOpen,
    setCustomTypeName,
    setCustomTypeOptions,
    setDeleting,
    setEditSheetReady,
    setIconGridWidth,
    setIconKey,
    setIconPickerExpanded,
    setIncludeInTotalAssets,
    setModalIsLiability,
    setModalSaving,
    setModalTypeName,
    setNotes,
    setSavePop,
    setSaving,
    setShowOnHome,
    showOnHome,
    subtle,
    text,
    typeChipsLocked,
    wrapLoad,
  } = m;


  const renderTypeChip = (
    key: string,
    active: boolean,
    onPress: (() => void) | undefined,
    onLongPress: (() => void) | undefined,
    label: string,
    icon?: keyof typeof MaterialIcons.glyphMap,
    opts?: { liabilityTint?: boolean; locked?: boolean },
  ) => (
    <Pressable
      key={key}
      onPress={opts?.locked ? undefined : onPress}
      onLongPress={opts?.locked ? undefined : onLongPress}
      disabled={opts?.locked && !active}
      style={({ pressed }) => [
        styles.typeChip,
        {
          backgroundColor: active ? pine : isDark ? ff.paper2 : '#F8F3E9',
          borderColor: active ? pine : line,
          opacity: opts?.locked && !active ? 0.55 : 1,
        },
        pressed && !opts?.locked && styles.pressed,
      ]}>
      {icon ? (
        <MaterialIcons
          name={icon}
          size={13}
          color={active ? ff.onPine : opts?.liabilityTint ? clay : subtle}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          styles.typeChipLabel,
          {
            color: active ? ff.onPine : opts?.liabilityTint ? clay : subtle,
            fontWeight: active ? '700' : '600',
          },
        ]}>
        {label}
      </Text>
    </Pressable>
  );


  const renderIconOption = (it: FinanceAccountIconOption, index: number) => {
    const active = it.key === iconKey;
    const col = index % ICON_ROW_COUNT;
    const row = Math.floor(index / ICON_ROW_COUNT);
    const totalRows = Math.ceil(iconOptionsToShow.length / ICON_ROW_COUNT);
    const cellWidth =
      iconCellLayout.base + (col === ICON_ROW_COUNT - 1 ? iconCellLayout.lastColExtra : 0);
    const cellHeight = Math.max(iconCellLayout.base, 35);

    return (
      <Pressable
        key={it.key}
        onPress={() => setIconKey(it.key)}
        style={({ pressed }) => [
          {
            width: cellWidth,
            height: cellHeight,
            marginRight: col === ICON_ROW_COUNT - 1 ? 0 : iconGridGap,
            marginBottom: row === totalRows - 1 ? 0 : iconGridGap,
          },
          pressed && styles.pressed,
        ]}>
        <View
          style={[
            styles.iconOpt,
            {
              backgroundColor: active
                ? isDark
                  ? 'rgba(134,167,149,0.22)'
                  : '#E7EFE9'
                : isDark
                  ? ff.paper2
                  : '#F8F3E9',
              borderColor: active ? (isDark ? ff.sage : '#9DBAAB') : isDark ? line : '#E5DBC9',
            },
          ]}>
          <MaterialIcons name={it.icon} size={18} color={active ? pine : subtle} />
        </View>
      </Pressable>
    );
  };

return (
    <SafeAreaView style={[styles.root, { backgroundColor: bg }]} edges={['left', 'right']}>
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
            <Text style={[styles.headerTitle, { color: text, fontFamily: ffFonts.serif }]}>{headerTitle}</Text>
            <Text style={[styles.headerSub, { color: subtle }]} numberOfLines={1}>
              {headerSub}
            </Text>
          </View>
          <Pressable
            onPress={() => void onSave()}
            disabled={!canSave}
            style={({ pressed }) => [
              styles.pillSave,
              {
                backgroundColor: canSave ? pine : isDark ? ff.paper2 : '#EAE6DC',
                borderColor: canSave ? pine : line,
                opacity: canSave ? 1 : 0.7,
              },
              pressed && canSave && { opacity: 0.9, transform: [{ scale: 0.96 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="保存">
            {savePop ? (
              <FoldPopIn animate={foldAnimate} delayMs={0} duration={320}>
                <Text style={[styles.pillSaveText, { color: canSave ? ff.onPine : faint }]}>
                  {saving ? '…' : '保存'}
                </Text>
              </FoldPopIn>
            ) : (
              <Text style={[styles.pillSaveText, { color: canSave ? ff.onPine : faint }]}>
                {saving ? '…' : '保存'}
              </Text>
            )}
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        {isEditMode && !editSheetReady ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={pine} />
            <Text style={{ color: subtle, marginTop: 10, fontSize: 13 }}>加载账户…</Text>
            <Skeleton width={120} height={10} borderRadius={6} style={{ marginTop: 14 }} />
          </View>
        ) : (
          <ScrollView
            refreshControl={refreshControl}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingBottom: 82 + saveBarBottom,
                maxWidth: Layout.contentMaxWidth,
                alignSelf: 'center',
                width: '100%',
              },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag">
            <FoldRiseIn animate={motionOn} index={0} staggerMs={45} fromY={11}>
              <View style={[styles.formCard, { backgroundColor: card, borderColor: line, paddingVertical: 10 }]}>
                <View style={styles.blockHead}>
                  <Text style={[styles.blockT, { color: faint }]}>账户类型</Text>
                  {typeChipsLocked ? (
                    <View style={[styles.lockTag, { backgroundColor: isDark ? ff.paper2 : '#EAE6DC' }]}>
                      <MaterialIcons name="lock-outline" size={10} color={subtle} />
                      <Text style={[styles.lockTagText, { color: subtle }]}>编辑时不可修改</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.typeRow}>
                  {BASE_TYPE_OPTIONS.filter((t) => t.key !== 'liability').map((t) =>
                    renderTypeChip(
                      t.key,
                      t.key === accountType,
                      () => setAccountType(t.key),
                      undefined,
                      t.label,
                      t.icon,
                      { locked: typeChipsLocked },
                    ),
                  )}
                  {!isEditMode
                    ? customTypeOptions.map((t) => {
                        const active = accountType === 'custom' && customTypeName === t.name;
                        return renderTypeChip(
                          `custom-type-${t.name}`,
                          active,
                          () => {
                            setAccountType('custom');
                            setCustomTypeName(t.name);
                            setCustomIsLiability(t.isLiability);
                          },
                          () => confirmDeleteCustomType(t.name, t.isLiability),
                          t.name,
                          t.isLiability ? 'credit-card' : 'tune',
                        );
                      })
                    : null}
                  {isEditMode && accountType === 'custom'
                    ? renderTypeChip(
                        'custom-current',
                        true,
                        undefined,
                        undefined,
                        accountTypeLabel,
                        customIsLiability ? 'credit-card' : 'tune',
                        { locked: true },
                      )
                    : null}
                  {!isEditMode
                    ? renderTypeChip('custom-add', false, openCustomTypeModal, undefined, '自定义', 'add')
                    : null}
                  {BASE_TYPE_OPTIONS.filter((t) => t.key === 'liability').map((t) =>
                    renderTypeChip(
                      t.key,
                      t.key === accountType,
                      () => setAccountType(t.key),
                      undefined,
                      t.label,
                      t.icon,
                      { locked: typeChipsLocked, liabilityTint: true },
                    ),
                  )}
                </View>

                <View
                  style={styles.iconGrid}
                  onLayout={(event) => {
                    const nextWidth = Math.floor(event.nativeEvent.layout.width);
                    setIconGridWidth((prev) => (prev === nextWidth ? prev : nextWidth));
                  }}>
                  {iconOptionsToShow.map((it, index) => renderIconOption(it, index))}
                </View>
                {canExpandIcons ? (
                  <Pressable
                    onPress={() => setIconPickerExpanded((expanded) => !expanded)}
                    accessibilityRole="button"
                    accessibilityLabel={iconPickerExpanded ? '收起图标列表' : '展开查看更多图标'}
                    style={({ pressed }) => [styles.iconExpandToggle, pressed && styles.pressed]}>
                    <Text style={{ color: pine, fontSize: 12, fontWeight: '700' }}>
                      {iconPickerExpanded
                        ? '收起'
                        : `查看更多（${FINANCE_ACCOUNT_ICON_OPTIONS.length - ICON_ROW_COUNT}+）`}
                    </Text>
                    <MaterialIcons
                      name={iconPickerExpanded ? 'expand-less' : 'expand-more'}
                      size={18}
                      color={pine}
                    />
                  </Pressable>
                ) : null}
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={1} staggerMs={45} fromY={11}>
              <View style={[styles.formCard, { backgroundColor: card, borderColor: line }]}>
                <Text style={[styles.blockT, { color: faint, marginBottom: 4 }]}>基本信息</Text>

                <View style={[styles.inputLine, { borderBottomColor: isDark ? line : '#ECE4D6' }]}>
                  <Text style={[styles.inputLab, { color: faint }]}>名称</Text>
                  <TextInput
                    value={accountName}
                    onChangeText={setAccountName}
                    placeholder="例如：招商银行"
                    placeholderTextColor={faint}
                    style={[styles.inputVal, { color: text }]}
                  />
                  <MaterialIcons name="edit" size={12} color={faint} />
                </View>

                <View style={[styles.inputLine, { borderBottomColor: isDark ? line : '#ECE4D6' }]}>
                  <Text style={[styles.inputLab, { color: faint }]}>卡号</Text>
                  <TextInput
                    value={accountNo}
                    onChangeText={setAccountNo}
                    placeholder="选填 · 尾号"
                    placeholderTextColor={faint}
                    style={[styles.inputVal, { color: text, fontFamily: ffFonts.mono }]}
                  />
                  <MaterialIcons name="edit" size={12} color={faint} />
                </View>

                <View style={[styles.inputLine, { borderBottomColor: isDark ? line : '#ECE4D6' }]}>
                  <Text style={[styles.inputLab, { color: faint }]}>
                    {isSelectedLiability ? '负债' : '余额'}
                  </Text>
                  <Text style={[styles.inputYuan, { color: isSelectedLiability ? clay : ff.income, fontFamily: ffFonts.mono }]}>
                    ¥
                  </Text>
                  <TextInput
                    value={balance}
                    onChangeText={handleBalanceChange}
                    placeholder="0.00"
                    placeholderTextColor={faint}
                    keyboardType="decimal-pad"
                    editable={!isEditMode || editSheetReady}
                    style={[
                      styles.inputVal,
                      {
                        color: isSelectedLiability ? clay : ff.income,
                        fontFamily: ffFonts.mono,
                        fontWeight: '600',
                      },
                    ]}
                  />
                  <MaterialIcons name="edit" size={12} color={faint} />
                </View>

                <View style={[styles.inputLine, { borderBottomWidth: 0 }]}>
                  <Text style={[styles.inputLab, { color: faint }]}>备注</Text>
                  <TextInput
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="选填"
                    placeholderTextColor={faint}
                    style={[styles.inputVal, { color: subtle }]}
                  />
                  <MaterialIcons name="edit" size={12} color={faint} />
                </View>
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={2} staggerMs={45} fromY={11}>
              <View
                style={[
                  styles.formCard,
                  { backgroundColor: card, borderColor: line, paddingTop: 4, paddingBottom: 4 },
                ]}>
                {!isSelectedLiability ? (
                  <View style={[styles.formRow, { borderBottomColor: isDark ? line : '#ECE4D7' }]}>
                    <Text style={[styles.formRowLabel, { color: subtle }]}>计入总资产</Text>
                    <Switch
                      value={includeInTotalAssets}
                      onValueChange={setIncludeInTotalAssets}
                      trackColor={{ false: isDark ? ff.line2 : '#D8D5CB', true: ff.sage }}
                      thumbColor={card}
                    />
                  </View>
                ) : null}
                <View style={[styles.formRow, { borderBottomWidth: 0 }]}>
                  <Text style={[styles.formRowLabel, { color: subtle }]}>在首页账户卡片中显示</Text>
                  <Switch
                    value={showOnHome}
                    onValueChange={setShowOnHome}
                    trackColor={{ false: isDark ? ff.line2 : '#D8D5CB', true: ff.sage }}
                    thumbColor={card}
                  />
                </View>
              </View>
            </FoldRiseIn>

            {isEditMode ? (
              <FoldRiseIn animate={motionOn} index={3} staggerMs={45} fromY={11}>
                <View
                  style={[
                    styles.helperBox,
                    {
                      backgroundColor: isDark ? ff.amber2 : '#F5F0E5',
                      borderColor: isDark ? line : '#E8DFCF',
                    },
                  ]}>
                  <MaterialIcons name="info-outline" size={14} color={ff.amberInk} style={{ marginTop: 1 }} />
                  <Text style={[styles.helperText, { color: subtle }]}>
                    修改当前余额会生成一笔「余额校正」流水，用于解释账实差异，不占用预算。
                  </Text>
                </View>
              </FoldRiseIn>
            ) : null}

            {isEditMode ? (
              <FoldRiseIn animate={motionOn} index={4} staggerMs={45} fromY={11}>
                <Pressable
                  onPress={onDeleteAccount}
                  disabled={deleting}
                  style={({ pressed }) => [styles.dangerLink, (pressed || deleting) && { opacity: 0.7 }]}
                  accessibilityRole="button"
                  accessibilityLabel="删除此账户">
                  <MaterialIcons name="delete-outline" size={15} color={clay} />
                  <Text style={[styles.dangerLinkText, { color: clay }]}>
                    {deleting ? '删除中…' : '删除此账户'}
                  </Text>
                </Pressable>
              </FoldRiseIn>
            ) : null}
          </ScrollView>
        )}

        <View
          style={[
            styles.saveBar,
            {
              paddingBottom: saveBarBottom,
              backgroundColor: bg,
              borderTopColor: line,
            },
          ]}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.saveGhost,
              {
                borderColor: ff.line2,
                backgroundColor: isDark ? ff.paper2 : 'rgba(255,252,245,0.55)',
              },
              pressed && { opacity: 0.85 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="取消">
            <Text style={{ color: ff.ink2, fontWeight: '700', fontSize: 13 }}>取消</Text>
          </Pressable>
          <Pressable
            onPressIn={() => Keyboard.dismiss()}
            onPress={() => void onSave()}
            disabled={!canSave}
            style={({ pressed }) => [
              styles.savePrimary,
              {
                backgroundColor: pine,
                opacity: canSave ? 1 : 0.55,
                shadowColor: ff.shadow,
              },
              pressed && canSave && { opacity: 0.9, transform: [{ scale: 0.985 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="保存账户">
            <Text style={{ color: ff.onPine, fontWeight: '700', fontSize: 14 }}>
              {saving ? '保存中…' : '保存账户'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal transparent animationType="fade" visible={customTypeModalOpen} onRequestClose={closeCustomTypeModal}>
        <View style={styles.modalRoot}>
          <Pressable
            style={[styles.modalBackdrop, { backgroundColor: 'rgba(29,41,35,0.42)' }]}
            onPress={closeCustomTypeModal}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalCenter}
            pointerEvents="box-none">
            <View style={[styles.modalCard, { backgroundColor: card, borderColor: line }]}>
              <View style={[styles.modalIconWrap, { backgroundColor: isDark ? ff.sage2 : '#E7EFE9' }]}>
                <MaterialIcons name="tune" size={22} color={pine} />
              </View>
              <Text style={[styles.modalTitle, { color: text, fontFamily: ffFonts.serif }]}>自定义类型</Text>
              <Text style={{ color: subtle, fontSize: 13, marginBottom: 4 }}>创建后可在账户类型里快速选用</Text>

              <AppInput
                label="类型名称"
                value={modalTypeName}
                onChangeText={setModalTypeName}
                placeholder="例如：房产 / 保险 / 借款"
                editable={!modalSaving}
              />

              <View style={styles.modalField}>
                <Text style={[styles.blockT, { color: faint, marginBottom: 6 }]}>类型性质</Text>
                <View style={[styles.segmented, { backgroundColor: isDark ? ff.paper2 : '#F0EBE0' }]}>
                  <Pressable
                    onPress={() => setModalIsLiability(false)}
                    disabled={modalSaving}
                    style={({ pressed }) => [
                      styles.segmentItem,
                      !modalIsLiability && [
                        styles.segmentItemActive,
                        { backgroundColor: card, borderColor: line },
                      ],
                      pressed && styles.pressed,
                    ]}>
                    <Text
                      style={{
                        color: !modalIsLiability ? pine : subtle,
                        fontWeight: '700',
                        fontSize: 14,
                      }}>
                      资产
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setModalIsLiability(true)}
                    disabled={modalSaving}
                    style={({ pressed }) => [
                      styles.segmentItem,
                      modalIsLiability && [
                        styles.segmentItemActive,
                        { backgroundColor: card, borderColor: line },
                      ],
                      pressed && styles.pressed,
                    ]}>
                    <Text
                      style={{
                        color: modalIsLiability ? pine : subtle,
                        fontWeight: '700',
                        fontSize: 14,
                      }}>
                      负债
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.modalActions}>
                <Pressable
                  onPress={closeCustomTypeModal}
                  disabled={modalSaving}
                  style={({ pressed }) => [
                    styles.modalBtnGhost,
                    {
                      borderColor: ff.line2,
                      backgroundColor: isDark ? ff.paper2 : '#F7F2E7',
                    },
                    pressed && { opacity: 0.85 },
                  ]}>
                  <Text style={{ color: '#56645B', fontWeight: '700' }}>取消</Text>
                </Pressable>
                <Pressable
                  onPress={() => void onSaveCustomType()}
                  disabled={modalSaving || modalTypeName.trim().length === 0}
                  style={({ pressed }) => [
                    styles.modalBtnPrimary,
                    {
                      backgroundColor: pine,
                      opacity: modalSaving || modalTypeName.trim().length === and0 ? 0.55 : 1,
                    },
                    pressed && { opacity: 0.9 },
                  ]}>
                  <Text style={{ color: ff.onPine, fontWeight: '700' }}>
                    {modalSaving ? '保存中…' : '保存'}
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
