/**
 * 记一笔 Sheet Body 薄壳（2.I.6）：业务在 useFinanceTransactionSheetBody。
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
} from '@/components/finance/finance-fold-record-sheet';
import { FINANCE_FOLD_DARK, FINANCE_FOLD_LIGHT } from '@/constants/finance-fold-theme';
import type { FinanceTransactionSheetController } from '@/hooks/bridges/finance-transaction-sheet/controller';
import { useFinanceTransactionSheetBody } from '@/hooks/finance/use-finance-transaction-sheet-body';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';

export function FinanceTransactionSheetBody({ c }: { c: FinanceTransactionSheetController }) {
  const m = useFinanceTransactionSheetBody({ c });
  const {
    ff,
    foldDark,
    ffFonts,
    styles,
    insets,
    isDark,
    surface,
    text,
    subtle,
    outlineVariant,
    primary,
    sheetKeyboardInset,
    sheetModalMaxHeight,
    sheetModalBodyMaxHeight,
    activeSheetTab,
    switchSheetTab,
    transferFromAccount,
    transferToAccount,
    transferFromAccountId,
    transferToAccountId,
    transferPairMeta,
    setTransferFromAccountId,
    setTransferToAccountId,
    transferAmountTarget,
    setTransferAmountTarget,
    transferFeeDisplay,
    setIsDatePickerVisible,
    setIsTimePickerVisible,
    setIsAccountPickerVisible,
    setAccountPickerTarget,
    accountIcon,
    amountDisplay,
    sheetDateLabel,
    sheetTimeLabel,
    sheetNote,
    setSheetNote,
    isDatePickerVisible,
    isTimePickerVisible,
    selectedHappenedAt,
    handleAmountKeyPress,
    handleSaveTransaction,
    canSaveTransaction,
    isSavingTransaction,
    activeCategories,
    selectedCategoryKey,
    setSelectedCategoryKey,
    openAddCategoryModal,
    closeAddCategoryModal,
    saveNewCategory,
    confirmDeleteCustomCategory,
    addModalVisible,
    newCategoryName,
    setNewCategoryName,
    newCategoryIcon,
    setNewCategoryIcon,
    isSavingCategory,
    sheetSentence,
    setSheetSentence,
    isSentencePreviewBusy,
    handleSentenceLedgerPreview,
    canSaveSentence,
    isParsingSentence,
    sheetIncludeInBudget,
    applySheetIncludeInBudget,
    selectedAccount,
    sheetImageUris,
    setSheetImageUris,
    handleDatePickerChange,
    handleTimePickerChange,
    isAccountPickerVisible,
    accountPickerTarget,
    financeAccounts,
    handleSelectAccount,
    formatCurrencyBalanceForAccount,
    keypadRows,
    setSelectedHappenedAt,
    albumScanPhase,
    albumImageUri,
    albumScanError,
    albumScanResult,
    albumConfirming,
    resetAlbumScanState,
    guardedCloseSheet,
    openAlbumScanFlow,
    confirmAlbumScan,
    applyAlbumScanToForm,
    sentenceFoldPills,
    sentenceAiLine,
    foldTransferLabel,
    softSurface,
    accent,
  } = m;

  if (albumScanPhase !== 'off') {
    return (
      <FinanceFoldSheetChrome
        ff={ff}
        isDark={foldDark}
        paddingBottom={sheetKeyboardInset > 0 ? 0 : Math.max(16, insets.bottom)}
        maxHeight={sheetModalMaxHeight}
        marginBottom={sheetKeyboardInset}
        onClose={guardedCloseSheet}>
        <ScrollView
          style={[styles.sheetBodyScroll, { maxHeight: sheetModalBodyMaxHeight }]}
          contentContainerStyle={styles.sheetBodyScrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
          nestedScrollEnabled
          bounces>
          <FinanceFoldAlbumScanPanel
            ff={ff}
            fonts={ffFonts}
            imageUri={albumImageUri}
            scanning={albumScanPhase === 'scanning'}
            result={albumScanResult}
            error={albumScanError}
            includeInBudget={sheetIncludeInBudget}
            onToggleBudget={() => applySheetIncludeInBudget((prev) => !prev)}
            onConfirm={() => void confirmAlbumScan()}
            onCorrect={applyAlbumScanToForm}
            onClose={() => {
              if (!albumConfirming) resetAlbumScanState();
            }}
            confirming={albumConfirming}
          />
        </ScrollView>
      </FinanceFoldSheetChrome>
    );
  }

  return (
    <FinanceFoldSheetChrome
      ff={ff}
      isDark={foldDark}
      paddingBottom={sheetKeyboardInset > 0 ? 0 : Math.max(16, insets.bottom)}
      maxHeight={sheetModalMaxHeight}
      marginBottom={sheetKeyboardInset}
      onClose={guardedCloseSheet}>
      <FinanceFoldSheetHead
        ff={ff}
        fonts={ffFonts}
        title="记一笔"
        subtitle="说一句、拍一张，剩下的交给账本。"
        onClose={guardedCloseSheet}
      />
      <FinanceFoldSegment
        ff={ff}
        active={activeSheetTab}
        onChange={switchSheetTab}
        transferLabel={foldTransferLabel}
      />

      <ScrollView
        style={[styles.sheetBodyScroll, { maxHeight: sheetModalBodyMaxHeight }]}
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
            fonts={ffFonts}
            amountDisplay={amountDisplay}
            feeDisplay={transferFeeDisplay}
            amountTarget={transferAmountTarget}
            onFocusAmount={() => setTransferAmountTarget('amount')}
            onFocusFee={() => setTransferAmountTarget('fee')}
            fromLabel={transferPairMeta.fromLabel}
            toLabel={transferPairMeta.toLabel}
            fromName={transferFromAccount?.name ?? '选择账户'}
            toName={transferToAccount?.name ?? '选择账户'}
            onPressFrom={() => {
              setIsDatePickerVisible(false);
              setIsTimePickerVisible(false);
              setAccountPickerTarget('transferFrom');
              setIsAccountPickerVisible(true);
            }}
            onPressTo={() => {
              setIsDatePickerVisible(false);
              setIsTimePickerVisible(false);
              setAccountPickerTarget('transferTo');
              setIsAccountPickerVisible(true);
            }}
            onSwap={() => {
              setTransferFromAccountId(transferToAccountId);
              setTransferToAccountId(transferFromAccountId);
            }}
            hint={
              transferFromAccount && transferToAccount
                ? transferFromAccount.id === transferToAccount.id
                  ? '请选择两个不同的账户。'
                  : transferPairMeta.hint
                : null
            }
            note={sheetNote}
            onChangeNote={setSheetNote}
            timeLabel={`${sheetDateLabel} ${sheetTimeLabel}`}
            onPressTime={() => {
              setIsAccountPickerVisible(false);
              setIsTimePickerVisible(false);
              setIsDatePickerVisible(true);
            }}
            canSave={canSaveTransaction}
            isSaving={isSavingTransaction}
            onSave={() => void handleSaveTransaction()}
            keypadKeys={keypadRows.flat()}
            onKeypadKey={handleAmountKeyPress}
          />
        ) : activeSheetTab === 'sentence' ? (
          <>
            <View style={[styles.sheetConfigRow, { marginBottom: 10 }]}>
              <Pressable
                onPress={() => {
                  setIsTimePickerVisible(false);
                  setIsAccountPickerVisible(false);
                  setIsDatePickerVisible(true);
                }}
                style={[styles.configChip, { backgroundColor: softSurface, borderColor: ff.line }]}>
                <MaterialIcons name="calendar-today" size={16} color={ff.muted} />
                <Text style={[styles.configChipText, { color: ff.ink }]}>{sheetDateLabel}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setIsTimePickerVisible(false);
                  setIsAccountPickerVisible(false);
                  setIsDatePickerVisible(true);
                }}
                style={({ pressed }) => [
                  styles.configChip,
                  { backgroundColor: softSurface, borderColor: ff.line },
                  pressed ? { opacity: 0.8 } : null,
                ]}>
                <MaterialIcons name="schedule" size={16} color={ff.muted} />
                <Text style={[styles.configChipText, { color: ff.ink }]}>{sheetTimeLabel}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setIsDatePickerVisible(false);
                  setIsTimePickerVisible(false);
                  setIsAccountPickerVisible((prev) => {
                    if (!prev) setAccountPickerTarget('sheet');
                    return !prev;
                  });
                }}
                style={({ pressed }) => [
                  styles.configChip,
                  { backgroundColor: softSurface, borderColor: ff.line },
                  pressed ? { opacity: 0.8 } : null,
                ]}>
                <MaterialIcons name="account-balance-wallet" size={16} color={accent} />
                <Text style={[styles.configChipText, { color: ff.ink }]}>
                  {selectedAccount?.name ?? '支付账户'}
                </Text>
                <MaterialIcons name="expand-more" size={16} color={ff.muted} />
              </Pressable>
            </View>
            <FinanceFoldPhrasePanel
              ff={ff}
              fonts={ffFonts}
              sentence={sheetSentence}
              onChangeSentence={setSheetSentence}
              pills={sentenceFoldPills}
              aiLine={sentenceAiLine}
              includeInBudget={sheetIncludeInBudget}
              onToggleBudget={() => applySheetIncludeInBudget((prev) => !prev)}
              budgetDetail="占用本月"
              canSave={canSaveSentence}
              isSaving={isParsingSentence}
              onPreview={() => void handleSentenceLedgerPreview()}
              isPreviewBusy={isSentencePreviewBusy}
              onConfirm={() => void handleSaveTransaction()}
              onOpenAlbum={() => void openAlbumScanFlow()}
              quickTags={['午餐', '打车', '咖啡', '工资']}
              onQuickTag={(tag) =>
                setSheetSentence((prev) => {
                  const t = prev.trim();
                  return t ? `${t} ${tag}` : tag;
                })
              }
            />
          </>
        ) : (
          <>
            <FinanceFoldExpenseIncomePanel
              ff={ff}
              fonts={ffFonts}
              mode={activeSheetTab === 'income' ? 'income' : 'expense'}
              amountDisplay={amountDisplay}
              amountFocused
              onFocusAmount={() => {}}
              categories={activeCategories.map((cat) => ({
                key: cat.key,
                label: cat.label,
                isCustom: cat.isCustom,
              }))}
              selectedCategoryKey={selectedCategoryKey}
              onSelectCategory={setSelectedCategoryKey}
              onAddCategory={() =>
                openAddCategoryModal(activeSheetTab === 'income' ? 'income' : 'expense')
              }
              onLongPressCustomCategory={(item) => {
                const cat = activeCategories.find((c) => c.key === item.key);
                if (cat) confirmDeleteCustomCategory(cat);
              }}
              accountLabel={selectedAccount?.name ?? '选择账户'}
              onPressAccount={() => {
                setIsDatePickerVisible(false);
                setIsTimePickerVisible(false);
                setIsAccountPickerVisible((prev) => {
                  if (!prev) setAccountPickerTarget('sheet');
                  return !prev;
                });
              }}
              timeLabel={`${sheetDateLabel} ${sheetTimeLabel}`}
              onPressTime={() => {
                setIsTimePickerVisible(false);
                setIsAccountPickerVisible(false);
                setIsDatePickerVisible(true);
              }}
              title={sheetNote}
              onChangeTitle={setSheetNote}
              includeInBudget={sheetIncludeInBudget}
              onToggleBudget={() => applySheetIncludeInBudget((prev) => !prev)}
              imageUris={sheetImageUris}
              onRemoveImage={(idx) =>
                setSheetImageUris((prev) => prev.filter((_, i) => i !== idx))
              }
              onPressImage={() => void openAlbumScanFlow()}
              canSave={canSaveTransaction}
              isSaving={isSavingTransaction}
              onSave={() => void handleSaveTransaction()}
              keypadKeys={keypadRows.flat()}
              onKeypadKey={handleAmountKeyPress}
            />
            {/* modalOnly：折叠面板自绘分类标签，这里只挂添加分类 Modal；勿包 pointerEvents=none */}
            <FinanceCategoryPicker
              modalOnly
              categories={activeCategories}
              selectedKey={selectedCategoryKey}
              onSelectKey={setSelectedCategoryKey}
              transactionType={activeSheetTab === 'income' ? 'income' : 'expense'}
              subtle={subtle}
              primary={primary}
              text={text}
              surface={isDark ? FINANCE_FOLD_DARK.paper2 : surface}
              outlineVariant={outlineVariant}
              styles={styles}
              onAddPress={() => openAddCategoryModal(activeSheetTab === 'income' ? 'income' : 'expense')}
              onLongPressCustom={confirmDeleteCustomCategory}
              addModalVisible={addModalVisible}
              newCategoryName={newCategoryName}
              onChangeNewCategoryName={setNewCategoryName}
              newCategoryIcon={newCategoryIcon}
              onChangeNewCategoryIcon={setNewCategoryIcon}
              isSavingCategory={isSavingCategory}
              onCloseAddModal={closeAddCategoryModal}
              onSaveNewCategory={() => void saveNewCategory(setSelectedCategoryKey)}
            />
          </>
        )}
      </ScrollView>

      <Modal
        visible={isDatePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsDatePickerVisible(false)}>
        <View style={styles.pickerModalOverlay}>
          <Pressable style={styles.pickerModalBackdrop} onPress={() => setIsDatePickerVisible(false)} />
          <View
            style={[
              styles.pickerModalCard,
              {
                backgroundColor: foldDark ? FINANCE_FOLD_DARK.paper2 : FINANCE_FOLD_LIGHT.card,
                borderColor: ff.line,
                shadowColor: foldDark ? '#000' : '#0f172a',
              },
            ]}>
            <View style={[styles.pickerModalHeader, { borderBottomColor: ff.line }]}>
              <Text style={[styles.pickerModalTitle, { color: ff.ink }]}>选择日期</Text>
              <Pressable onPress={() => setIsDatePickerVisible(false)} style={styles.pickerModalCloseBtn}>
                <MaterialIcons name="close" size={22} color={ff.muted} />
              </Pressable>
            </View>
            <View style={styles.pickerModalBody}>
              <DateTimePicker
                value={selectedHappenedAt}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                locale="zh-CN"
                themeVariant={foldDark ? 'dark' : 'light'}
                onChange={handleDatePickerChange}
                style={styles.nativePicker}
              />
              <View style={styles.pickerModalFooter}>
                <Pressable
                  onPress={() => setSelectedHappenedAt(new Date())}
                  style={[styles.pickerModalAction, { borderColor: ff.line, backgroundColor: ff.cardSoft }]}>
                  <Text style={[styles.pickerModalActionText, { color: ff.ink }]}>今天</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setIsDatePickerVisible(false);
                    setIsTimePickerVisible(true);
                  }}
                  style={[styles.pickerModalAction, { borderColor: ff.pine, backgroundColor: ff.pine }]}>
                  <Text style={styles.pickerModalPrimaryText}>确定</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={isTimePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsTimePickerVisible(false)}>
        <View style={styles.pickerModalOverlay}>
          <Pressable style={styles.pickerModalBackdrop} onPress={() => setIsTimePickerVisible(false)} />
          <View
            style={[
              styles.pickerModalCard,
              {
                backgroundColor: foldDark ? FINANCE_FOLD_DARK.paper2 : FINANCE_FOLD_LIGHT.card,
                borderColor: ff.line,
                shadowColor: foldDark ? '#000' : '#0f172a',
              },
            ]}>
            <View style={[styles.pickerModalHeader, { borderBottomColor: ff.line }]}>
              <Text style={[styles.pickerModalTitle, { color: ff.ink }]}>选择时间</Text>
              <Pressable onPress={() => setIsTimePickerVisible(false)} style={styles.pickerModalCloseBtn}>
                <MaterialIcons name="close" size={22} color={ff.muted} />
              </Pressable>
            </View>
            <View style={styles.pickerModalBody}>
              <DateTimePicker
                value={selectedHappenedAt}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                locale="zh-CN"
                themeVariant={foldDark ? 'dark' : 'light'}
                onChange={handleTimePickerChange}
                style={styles.nativePicker}
              />
              <View style={styles.pickerModalFooter}>
                <Pressable
                  onPress={() => setSelectedHappenedAt(new Date())}
                  style={[styles.pickerModalAction, { borderColor: ff.line, backgroundColor: ff.cardSoft }]}>
                  <Text style={[styles.pickerModalActionText, { color: ff.ink }]}>现在</Text>
                </Pressable>
                <Pressable
                  onPress={() => setIsTimePickerVisible(false)}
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
        onRequestClose={() => {
          setIsAccountPickerVisible(false);
          setAccountPickerTarget('sheet');
        }}>
        <View style={styles.pickerModalOverlay}>
          <Pressable
            style={styles.pickerModalBackdrop}
            onPress={() => {
              setIsAccountPickerVisible(false);
              setAccountPickerTarget('sheet');
            }}
          />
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
                  ? `选择${transferPairMeta.fromLabel}`
                  : accountPickerTarget === 'transferTo'
                    ? `选择${transferPairMeta.toLabel}`
                    : '选择账户'}
              </Text>
              <Pressable
                onPress={() => {
                  setIsAccountPickerVisible(false);
                  setAccountPickerTarget('sheet');
                }}
                style={styles.pickerModalCloseBtn}>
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
                        : account.id === selectedAccount?.id;
                  const transferPickBlocked =
                    (accountPickerTarget === 'transferFrom' && account.id === transferToAccountId) ||
                    (accountPickerTarget === 'transferTo' && account.id === transferFromAccountId);
                  return (
                    <Pressable
                      key={account.id}
                      disabled={transferPickBlocked}
                      onPress={() => handleSelectAccount(account.id)}
                      style={({ pressed }) => [
                        styles.accountPickerItem,
                        {
                          backgroundColor: selected ? `${accent}18` : softSurface,
                          borderColor: selected ? accent : ff.line,
                        },
                        transferPickBlocked ? { opacity: 0.45 } : null,
                        pressed && !transferPickBlocked ? { opacity: 0.84 } : null,
                      ]}>
                      <MaterialIcons name={accountIcon(account)} size={18} color={selected ? accent : subtle} />
                      <View style={styles.accountPickerTextCol}>
                        <Text style={[styles.accountPickerName, { color: text }]}>{account.name}</Text>
                        <Text style={[styles.accountPickerBalance, { color: subtle }]}>
                          {formatCurrencyBalanceForAccount(account)}
                        </Text>
                      </View>
                      {selected ? <MaterialIcons name="check" size={18} color={accent} /> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </View>
      </Modal>
    </FinanceFoldSheetChrome>
  );
}
