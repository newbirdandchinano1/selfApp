/**
 * 记一笔 Sheet 壳：Modal + Chrome + Segment + 各面板 / 相册 + 日期时间账户选择器。
 * Screen 只负责状态与回调接线。
 */
import { FinanceCategoryPicker } from '@/components/finance/finance-category-picker';
import {
  FinanceFoldAlbumScanPanel,
  FinanceFoldExpenseIncomePanel,
  FinanceFoldPhrasePanel,
  FinanceFoldSegment,
  FinanceFoldSheetChrome,
  FinanceFoldSheetHead,
  FinanceFoldTransferPanel,
  type FinanceAlbumMultiItem,
  type FinanceAlbumScanResult,
  type FinanceFoldParsePill,
  type FinanceFoldSheetTab,
} from '@/components/finance/finance-fold-record-sheet';
import {
  FINANCE_FOLD_DARK,
  FINANCE_FOLD_LIGHT,
  financeFoldFonts,
  type FinanceFoldPalette,
} from '@/constants/finance-fold-theme';
import type { SheetCategory } from '@/lib/finance-transaction-sheet/helpers';
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';

type AlbumScanPhase = 'off' | 'scanning' | 'result' | 'error';
type AccountPickerTarget = 'sheet' | 'transferFrom' | 'transferTo';
type MaterialIconName = keyof typeof MaterialIcons.glyphMap;

export type FinanceRecordSheetShellProps = {
  visible: boolean;
  onClose: () => void;
  ff: FinanceFoldPalette;
  isDark: boolean;
  fonts?: typeof financeFoldFonts;
  paddingBottom: number;
  sheetMaxHeight: number;
  sheetBodyMaxHeight: number;
  sheetKeyboardInset: number;
  albumPhase: AlbumScanPhase;
  albumImageUri: string | null;
  albumScanResult: FinanceAlbumScanResult | null;
  albumScanError: string | null;
  albumConfirming: boolean;
  albumSplitLoading: boolean;
  albumMultiItems: FinanceAlbumMultiItem[] | null;
  sheetIncludeInBudget: boolean;
  onToggleBudget: () => void;
  onConfirmAlbum: () => void;
  onCorrectAlbum: () => void;
  onCloseAlbum: () => void;
  onSplitMulti: () => void;
  onConfirmMultiItem: (id: string) => void;
  onConfirmAllMulti: () => void;
  activeSheetTab: FinanceFoldSheetTab;
  onChangeSheetTab: (tab: FinanceFoldSheetTab) => void;
  transferLabel: string;
  amountDisplay: string;
  transferFeeDisplay: string;
  transferAmountTarget: 'amount' | 'fee';
  onFocusTransferAmount: () => void;
  onFocusTransferFee: () => void;
  transferFromLabel: string;
  transferToLabel: string;
  transferFromName: string;
  transferToName: string;
  onPressTransferFrom: () => void;
  onPressTransferTo: () => void;
  onSwapTransfer: () => void;
  transferHint: string | null;
  sheetNote: string;
  onChangeSheetNote: (v: string) => void;
  sheetDateLabel: string;
  sheetTimeLabel: string;
  onPressSheetDate: () => void;
  onPressSheetTime: () => void;
  canSaveTransaction: boolean;
  isSavingTransaction: boolean;
  onSaveTransaction: () => void;
  keypadKeys: string[];
  onKeypadKey: (key: string) => void;
  transferOneLiner: string;
  onChangeTransferOneLiner: (v: string) => void;
  onParseTransferOneLiner: () => void;
  transferParseLoading: boolean;
  onPressSentenceDate: () => void;
  onPressSentenceTime: () => void;
  onPressSentenceAccount: () => void;
  selectedAccountName: string | null;
  sheetSentence: string;
  onChangeSheetSentence: (v: string) => void;
  sentencePills: FinanceFoldParsePill[];
  sentenceAiLine: string;
  canSaveSentence: boolean;
  isParsingSentence: boolean;
  onPreviewSentence: () => void;
  isSentencePreviewBusy: boolean;
  onOpenAlbum: () => void;
  onQuickTag: (tag: string) => void;
  activeCategories: SheetCategory[];
  selectedCategoryKey: string;
  onSelectCategoryKey: (key: string) => void;
  onAddCategory: () => void;
  onLongPressCustomCategory: (item: { key: string; label: string; isCustom?: boolean }) => void;
  onConfirmDeleteCustomCategory: (item: SheetCategory) => void;
  onPressExpenseAccount: () => void;
  onPressExpenseTime: () => void;
  sheetImageUris: string[];
  onRemoveImage: (idx: number) => void;
  subtle: string;
  primary: string;
  text: string;
  surface: string;
  outlineVariant: string;
  tertiary: string;
  addModalVisible: boolean;
  newCategoryName: string;
  onChangeNewCategoryName: (v: string) => void;
  newCategoryIcon: MaterialIconName;
  onChangeNewCategoryIcon: (icon: MaterialIconName) => void;
  isSavingCategory: boolean;
  onCloseAddModal: () => void;
  onSaveNewCategory: () => void;
  isDatePickerVisible: boolean;
  onCloseDatePicker: () => void;
  selectedHappenedAt: Date;
  onDatePickerChange: (event: { type?: string }, date?: Date) => void;
  onPressDateToday: () => void;
  onConfirmDateThenTime: () => void;
  isTimePickerVisible: boolean;
  onCloseTimePicker: () => void;
  onTimePickerChange: (event: { type?: string }, date?: Date) => void;
  onPressTimeNow: () => void;
  isAccountPickerVisible: boolean;
  onCloseAccountPicker: () => void;
  accountPickerTarget: AccountPickerTarget;
  financeAccounts: FinanceAccountBalanceRow[];
  transferFromAccountId: string | null;
  transferToAccountId: string | null;
  selectedAccountId: string | null | undefined;
  onSelectAccount: (accountId: string) => void;
  accountIcon: (account: FinanceAccountBalanceRow) => MaterialIconName;
  formatCurrencyBalanceForAccount: (account: FinanceAccountBalanceRow) => string;
};

export function FinanceRecordSheetShell({
  visible,
  onClose,
  ff,
  isDark,
  fonts = financeFoldFonts,
  paddingBottom,
  sheetMaxHeight,
  sheetBodyMaxHeight,
  sheetKeyboardInset,
  albumPhase,
  albumImageUri,
  albumScanResult,
  albumScanError,
  albumConfirming,
  albumSplitLoading,
  albumMultiItems,
  sheetIncludeInBudget,
  onToggleBudget,
  onConfirmAlbum,
  onCorrectAlbum,
  onCloseAlbum,
  onSplitMulti,
  onConfirmMultiItem,
  onConfirmAllMulti,
  activeSheetTab,
  onChangeSheetTab,
  transferLabel,
  amountDisplay,
  transferFeeDisplay,
  transferAmountTarget,
  onFocusTransferAmount,
  onFocusTransferFee,
  transferFromLabel,
  transferToLabel,
  transferFromName,
  transferToName,
  onPressTransferFrom,
  onPressTransferTo,
  onSwapTransfer,
  transferHint,
  sheetNote,
  onChangeSheetNote,
  sheetDateLabel,
  sheetTimeLabel,
  onPressSheetDate,
  onPressSheetTime,
  canSaveTransaction,
  isSavingTransaction,
  onSaveTransaction,
  keypadKeys,
  onKeypadKey,
  transferOneLiner,
  onChangeTransferOneLiner,
  onParseTransferOneLiner,
  transferParseLoading,
  onPressSentenceDate,
  onPressSentenceTime,
  onPressSentenceAccount,
  selectedAccountName,
  sheetSentence,
  onChangeSheetSentence,
  sentencePills,
  sentenceAiLine,
  canSaveSentence,
  isParsingSentence,
  onPreviewSentence,
  isSentencePreviewBusy,
  onOpenAlbum,
  onQuickTag,
  activeCategories,
  selectedCategoryKey,
  onSelectCategoryKey,
  onAddCategory,
  onLongPressCustomCategory,
  onConfirmDeleteCustomCategory,
  onPressExpenseAccount,
  onPressExpenseTime,
  sheetImageUris,
  onRemoveImage,
  subtle,
  primary,
  text,
  surface,
  outlineVariant,
  tertiary,
  addModalVisible,
  newCategoryName,
  onChangeNewCategoryName,
  newCategoryIcon,
  onChangeNewCategoryIcon,
  isSavingCategory,
  onCloseAddModal,
  onSaveNewCategory,
  isDatePickerVisible,
  onCloseDatePicker,
  selectedHappenedAt,
  onDatePickerChange,
  onPressDateToday,
  onConfirmDateThenTime,
  isTimePickerVisible,
  onCloseTimePicker,
  onTimePickerChange,
  onPressTimeNow,
  isAccountPickerVisible,
  onCloseAccountPicker,
  accountPickerTarget,
  financeAccounts,
  transferFromAccountId,
  transferToAccountId,
  selectedAccountId,
  onSelectAccount,
  accountIcon,
  formatCurrencyBalanceForAccount,
}: FinanceRecordSheetShellProps) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      {albumPhase !== 'off' ? (
        <FinanceFoldSheetChrome
          ff={ff}
          isDark={isDark}
          paddingBottom={paddingBottom}
          maxHeight={sheetMaxHeight}
          marginBottom={sheetKeyboardInset}
          onClose={onClose}>
          <ScrollView
            style={[styles.sheetBodyScroll, { maxHeight: sheetBodyMaxHeight }]}
            contentContainerStyle={styles.sheetBodyScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            nestedScrollEnabled
            bounces>
            <FinanceFoldAlbumScanPanel
              ff={ff}
              fonts={fonts}
              imageUri={albumImageUri}
              scanning={albumPhase === 'scanning'}
              result={albumScanResult}
              error={albumScanError}
              includeInBudget={sheetIncludeInBudget}
              onToggleBudget={onToggleBudget}
              onConfirm={onConfirmAlbum}
              onCorrect={onCorrectAlbum}
              onClose={onCloseAlbum}
              confirming={albumConfirming}
              onSplitMulti={onSplitMulti}
              splitLoading={albumSplitLoading}
              multiItems={albumMultiItems}
              onConfirmMultiItem={onConfirmMultiItem}
              onConfirmAllMulti={onConfirmAllMulti}
            />
          </ScrollView>
        </FinanceFoldSheetChrome>
      ) : (
        <FinanceFoldSheetChrome
          ff={ff}
          isDark={isDark}
          paddingBottom={paddingBottom}
          maxHeight={sheetMaxHeight}
          marginBottom={sheetKeyboardInset}
          onClose={onClose}>
          <FinanceFoldSheetHead
            ff={ff}
            fonts={fonts}
            title="记一笔"
            subtitle="说一句、拍一张，剩下的交给账本。"
            onClose={onClose}
          />
          <FinanceFoldSegment
            ff={ff}
            active={activeSheetTab}
            onChange={onChangeSheetTab}
            transferLabel={transferLabel}
          />

          <ScrollView
            style={[styles.sheetBodyScroll, { maxHeight: sheetBodyMaxHeight }]}
            contentContainerStyle={
              sheetKeyboardInset > 0
                ? [styles.sheetBodyScrollContent, styles.sheetBodyScrollContentKeyboardOpen]
                : styles.sheetBodyScrollContent
            }
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            nestedScrollEnabled
            bounces>
            {activeSheetTab === 'transfer' ? (
              <FinanceFoldTransferPanel
                ff={ff}
                fonts={fonts}
                amountDisplay={amountDisplay}
                feeDisplay={transferFeeDisplay}
                amountTarget={transferAmountTarget}
                onFocusAmount={onFocusTransferAmount}
                onFocusFee={onFocusTransferFee}
                fromLabel={transferFromLabel}
                toLabel={transferToLabel}
                fromName={transferFromName}
                toName={transferToName}
                onPressFrom={onPressTransferFrom}
                onPressTo={onPressTransferTo}
                onSwap={onSwapTransfer}
                hint={transferHint}
                note={sheetNote}
                onChangeNote={onChangeSheetNote}
                timeLabel={`${sheetDateLabel} ${sheetTimeLabel}`}
                onPressTime={onPressSheetDate}
                canSave={canSaveTransaction}
                isSaving={isSavingTransaction}
                onSave={onSaveTransaction}
                keypadKeys={keypadKeys}
                onKeypadKey={onKeypadKey}
                oneLiner={transferOneLiner}
                onChangeOneLiner={onChangeTransferOneLiner}
                onParseOneLiner={onParseTransferOneLiner}
                parseOneLinerLoading={transferParseLoading}
              />
            ) : activeSheetTab === 'sentence' ? (
              <>
                <View style={[styles.sheetConfigRow, { marginBottom: 10 }]}>
                  <Pressable
                    onPress={onPressSentenceDate}
                    style={[styles.configChip, { backgroundColor: ff.cardSoft, borderColor: ff.line }]}>
                    <MaterialIcons name="calendar-today" size={16} color={ff.muted} />
                    <Text style={[styles.configChipText, { color: ff.ink }]}>{sheetDateLabel}</Text>
                  </Pressable>
                  <Pressable
                    onPress={onPressSentenceTime}
                    style={({ pressed }) => [
                      styles.configChip,
                      { backgroundColor: ff.cardSoft, borderColor: ff.line },
                      pressed ? { opacity: 0.8 } : null,
                    ]}>
                    <MaterialIcons name="schedule" size={16} color={ff.muted} />
                    <Text style={[styles.configChipText, { color: ff.ink }]}>{sheetTimeLabel}</Text>
                  </Pressable>
                  <Pressable
                    onPress={onPressSentenceAccount}
                    style={({ pressed }) => [
                      styles.configChip,
                      { backgroundColor: ff.cardSoft, borderColor: ff.line },
                      pressed ? { opacity: 0.8 } : null,
                    ]}>
                    <MaterialIcons name="account-balance-wallet" size={16} color={ff.pine} />
                    <Text style={[styles.configChipText, { color: ff.ink }]}>
                      {selectedAccountName ?? '支付账户'}
                    </Text>
                    <MaterialIcons name="expand-more" size={16} color={ff.muted} />
                  </Pressable>
                </View>
                <FinanceFoldPhrasePanel
                  ff={ff}
                  fonts={fonts}
                  sentence={sheetSentence}
                  onChangeSentence={onChangeSheetSentence}
                  pills={sentencePills}
                  aiLine={sentenceAiLine}
                  includeInBudget={sheetIncludeInBudget}
                  onToggleBudget={onToggleBudget}
                  budgetDetail="占用本月"
                  canSave={canSaveSentence}
                  isSaving={isParsingSentence}
                  onPreview={onPreviewSentence}
                  isPreviewBusy={isSentencePreviewBusy}
                  onConfirm={onSaveTransaction}
                  onOpenAlbum={onOpenAlbum}
                  quickTags={['午餐', '打车', '咖啡', '工资']}
                  onQuickTag={onQuickTag}
                />
              </>
            ) : (
              <>
                <FinanceFoldExpenseIncomePanel
                  ff={ff}
                  fonts={fonts}
                  mode={activeSheetTab === 'income' ? 'income' : 'expense'}
                  amountDisplay={amountDisplay}
                  amountFocused
                  onFocusAmount={() => {}}
                  categories={activeCategories.map((c) => ({
                    key: c.key,
                    label: c.label,
                    isCustom: c.isCustom,
                  }))}
                  selectedCategoryKey={selectedCategoryKey}
                  onSelectCategory={onSelectCategoryKey}
                  onAddCategory={onAddCategory}
                  onLongPressCustomCategory={onLongPressCustomCategory}
                  accountLabel={selectedAccountName ?? '选择账户'}
                  onPressAccount={onPressExpenseAccount}
                  timeLabel={`${sheetDateLabel} ${sheetTimeLabel}`}
                  onPressTime={onPressExpenseTime}
                  title={sheetNote}
                  onChangeTitle={onChangeSheetNote}
                  includeInBudget={sheetIncludeInBudget}
                  onToggleBudget={onToggleBudget}
                  imageUris={sheetImageUris}
                  onRemoveImage={onRemoveImage}
                  onPressImage={onOpenAlbum}
                  canSave={canSaveTransaction}
                  isSaving={isSavingTransaction}
                  onSave={onSaveTransaction}
                  keypadKeys={keypadKeys}
                  onKeypadKey={onKeypadKey}
                />
                {/* modalOnly：折叠面板自绘分类标签，这里只挂添加分类 Modal；勿包 pointerEvents=none */}
                <FinanceCategoryPicker
                  modalOnly
                  categories={activeCategories}
                  selectedKey={selectedCategoryKey}
                  onSelectKey={onSelectCategoryKey}
                  transactionType={activeSheetTab === 'income' ? 'income' : 'expense'}
                  subtle={subtle}
                  primary={primary}
                  text={text}
                  surface={isDark ? FINANCE_FOLD_DARK.paper2 : surface}
                  outlineVariant={outlineVariant}
                  styles={styles}
                  onAddPress={onAddCategory}
                  onLongPressCustom={onConfirmDeleteCustomCategory}
                  addModalVisible={addModalVisible}
                  newCategoryName={newCategoryName}
                  onChangeNewCategoryName={onChangeNewCategoryName}
                  newCategoryIcon={newCategoryIcon}
                  onChangeNewCategoryIcon={onChangeNewCategoryIcon}
                  isSavingCategory={isSavingCategory}
                  onCloseAddModal={onCloseAddModal}
                  onSaveNewCategory={onSaveNewCategory}
                />
              </>
            )}
          </ScrollView>

          <Modal visible={isDatePickerVisible} transparent animationType="fade" onRequestClose={onCloseDatePicker}>
            <View style={styles.pickerModalOverlay}>
              <Pressable style={styles.pickerModalBackdrop} onPress={onCloseDatePicker} />
              <View
                style={[
                  styles.pickerModalCard,
                  {
                    backgroundColor: isDark ? FINANCE_FOLD_DARK.paper2 : FINANCE_FOLD_LIGHT.card,
                    borderColor: ff.line,
                    shadowColor: isDark ? '#000' : '#0f172a',
                  },
                ]}>
                <View style={[styles.pickerModalHeader, { borderBottomColor: ff.line }]}>
                  <Text style={[styles.pickerModalTitle, { color: ff.ink }]}>选择日期</Text>
                  <Pressable onPress={onCloseDatePicker} style={styles.pickerModalCloseBtn}>
                    <MaterialIcons name="close" size={22} color={ff.muted} />
                  </Pressable>
                </View>
                <View style={styles.pickerModalBody}>
                  <DateTimePicker
                    value={selectedHappenedAt}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    locale="zh-CN"
                    themeVariant={isDark ? 'dark' : 'light'}
                    onChange={onDatePickerChange}
                    style={styles.nativePicker}
                  />
                  <View style={styles.pickerModalFooter}>
                    <Pressable
                      onPress={onPressDateToday}
                      style={[styles.pickerModalAction, { borderColor: ff.line, backgroundColor: ff.cardSoft }]}>
                      <Text style={[styles.pickerModalActionText, { color: ff.ink }]}>今天</Text>
                    </Pressable>
                    <Pressable
                      onPress={onConfirmDateThenTime}
                      style={[styles.pickerModalAction, { borderColor: ff.pine, backgroundColor: ff.pine }]}>
                      <Text style={styles.pickerModalPrimaryText}>确定</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          </Modal>
          <Modal visible={isTimePickerVisible} transparent animationType="fade" onRequestClose={onCloseTimePicker}>
            <View style={styles.pickerModalOverlay}>
              <Pressable style={styles.pickerModalBackdrop} onPress={onCloseTimePicker} />
              <View
                style={[
                  styles.pickerModalCard,
                  {
                    backgroundColor: isDark ? FINANCE_FOLD_DARK.paper2 : FINANCE_FOLD_LIGHT.card,
                    borderColor: ff.line,
                    shadowColor: isDark ? '#000' : '#0f172a',
                  },
                ]}>
                <View style={[styles.pickerModalHeader, { borderBottomColor: ff.line }]}>
                  <Text style={[styles.pickerModalTitle, { color: ff.ink }]}>选择时间</Text>
                  <Pressable onPress={onCloseTimePicker} style={styles.pickerModalCloseBtn}>
                    <MaterialIcons name="close" size={22} color={ff.muted} />
                  </Pressable>
                </View>
                <View style={styles.pickerModalBody}>
                  <DateTimePicker
                    value={selectedHappenedAt}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    locale="zh-CN"
                    themeVariant={isDark ? 'dark' : 'light'}
                    onChange={onTimePickerChange}
                    style={styles.nativePicker}
                  />
                  <View style={styles.pickerModalFooter}>
                    <Pressable
                      onPress={onPressTimeNow}
                      style={[styles.pickerModalAction, { borderColor: ff.line, backgroundColor: ff.cardSoft }]}>
                      <Text style={[styles.pickerModalActionText, { color: ff.ink }]}>现在</Text>
                    </Pressable>
                    <Pressable
                      onPress={onCloseTimePicker}
                      style={[styles.pickerModalAction, { borderColor: ff.pine, backgroundColor: ff.pine }]}>
                      <Text style={styles.pickerModalPrimaryText}>确定</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={isAccountPickerVisible}
            transparent
            animationType="fade"
            onRequestClose={onCloseAccountPicker}>
            <View style={styles.pickerModalOverlay}>
              <Pressable style={styles.pickerModalBackdrop} onPress={onCloseAccountPicker} />
              <View
                style={[
                  styles.pickerModalCard,
                  {
                    backgroundColor: isDark ? FINANCE_FOLD_DARK.paper2 : surface,
                    borderColor: outlineVariant,
                    shadowColor: isDark ? '#000' : '#0f172a',
                  },
                ]}>
                <View style={[styles.pickerModalHeader, { borderBottomColor: outlineVariant }]}>
                  <Text style={[styles.pickerModalTitle, { color: text }]}>
                    {accountPickerTarget === 'transferFrom'
                      ? `选择${transferFromLabel}`
                      : accountPickerTarget === 'transferTo'
                        ? `选择${transferToLabel}`
                        : '选择账户'}
                  </Text>
                  <Pressable onPress={onCloseAccountPicker} style={styles.pickerModalCloseBtn}>
                    <MaterialIcons name="close" size={22} color={subtle} />
                  </Pressable>
                </View>
                <View style={styles.pickerModalBody}>
                  <ScrollView
                    style={styles.accountPickerScroll}
                    contentContainerStyle={styles.accountPickerList}
                    showsVerticalScrollIndicator={false}>
                    {financeAccounts.map((account) => {
                      const selected =
                        accountPickerTarget === 'transferFrom'
                          ? account.id === transferFromAccountId
                          : accountPickerTarget === 'transferTo'
                            ? account.id === transferToAccountId
                            : account.id === selectedAccountId;
                      const transferPickBlocked =
                        (accountPickerTarget === 'transferFrom' && account.id === transferToAccountId) ||
                        (accountPickerTarget === 'transferTo' && account.id === transferFromAccountId);
                      return (
                        <Pressable
                          key={account.id}
                          disabled={transferPickBlocked}
                          onPress={() => onSelectAccount(account.id)}
                          style={({ pressed }) => [
                            styles.accountPickerItem,
                            {
                              backgroundColor: selected ? `${tertiary}18` : isDark ? '#161d2b' : '#f2f3ff',
                              borderColor: selected ? tertiary : outlineVariant,
                            },
                            transferPickBlocked ? { opacity: 0.45 } : null,
                            pressed && !transferPickBlocked ? { opacity: 0.84 } : null,
                          ]}>
                          <MaterialIcons name={accountIcon(account)} size={18} color={selected ? tertiary : subtle} />
                          <View style={styles.accountPickerTextCol}>
                            <Text style={[styles.accountPickerName, { color: text }]}>{account.name}</Text>
                            <Text style={[styles.accountPickerBalance, { color: subtle }]}>
                              {formatCurrencyBalanceForAccount(account)}
                            </Text>
                          </View>
                          {selected ? <MaterialIcons name="check" size={18} color={tertiary} /> : null}
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
            </View>
          </Modal>
        </FinanceFoldSheetChrome>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheetBodyScroll: {
    flexGrow: 0,
  },
  sheetBodyScrollContent: {
    paddingBottom: 6,
  },
  sheetBodyScrollContentKeyboardOpen: {
    paddingBottom: 0,
  },
  sheetConfigRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  configChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  configChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  categoryGrid: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 16,
  },
  categoryItem: {
    width: '20%',
    alignItems: 'center',
    gap: 6,
  },
  categoryIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  nativePicker: {
    width: '100%',
    alignSelf: 'center',
  },
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  pickerModalBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  pickerModalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  pickerModalHeader: {
    minHeight: 52,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  pickerModalTitle: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  pickerModalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerModalBody: {
    padding: 12,
    gap: 12,
  },
  pickerModalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  pickerModalAction: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerModalActionText: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  pickerModalPrimaryText: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.3,
    color: '#ffffff',
  },
  accountPickerScroll: {
    maxHeight: 320,
  },
  accountPickerList: {
    gap: 8,
    paddingBottom: 2,
  },
  accountPickerItem: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  accountPickerTextCol: {
    flex: 1,
    gap: 2,
  },
  accountPickerName: {
    fontSize: 13,
    fontWeight: '800',
  },
  accountPickerBalance: {
    fontSize: 11,
    fontWeight: '600',
  },
});
