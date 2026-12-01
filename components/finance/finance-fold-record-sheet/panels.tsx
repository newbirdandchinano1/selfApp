import {
  financeFoldFonts,
  type FinanceFoldPalette,
} from '@/constants/finance-fold-theme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  FinanceFoldAmountInput,
  FinanceFoldCategoryTags,
  FinanceFoldFieldCell,
  FinanceFoldFormSwitchRow,
  FinanceFoldFormValueRow,
  FinanceFoldKeypad,
} from './form-parts';
import { softField, softTrack } from './helpers';
import { styles } from './styles';
import type { FinanceFoldCategoryChip } from './types';

/**
 * 设计稿 03 · 支出 / 收入面板
 * 布局与稿一致；键盘、自定义分类、附件为 APP 保留能力。
 */
export function FinanceFoldExpenseIncomePanel({
  ff,
  fonts = financeFoldFonts,
  mode,
  amountDisplay,
  amountFocused,
  onFocusAmount,
  categories,
  selectedCategoryKey,
  onSelectCategory,
  onAddCategory,
  onLongPressCustomCategory,
  accountLabel,
  onPressAccount,
  timeLabel,
  onPressTime,
  title,
  onChangeTitle,
  includeInBudget,
  onToggleBudget,
  imageUris,
  onRemoveImage,
  onPressImage,
  canSave,
  isSaving,
  onSave,
  keypadKeys,
  onKeypadKey,
}: {
  ff: FinanceFoldPalette;
  fonts?: typeof financeFoldFonts;
  mode: 'expense' | 'income';
  amountDisplay: string;
  amountFocused: boolean;
  onFocusAmount: () => void;
  categories: FinanceFoldCategoryChip[];
  selectedCategoryKey: string;
  onSelectCategory: (key: string) => void;
  onAddCategory: () => void;
  onLongPressCustomCategory?: (item: FinanceFoldCategoryChip) => void;
  accountLabel: string;
  onPressAccount: () => void;
  timeLabel: string;
  onPressTime: () => void;
  title: string;
  onChangeTitle: (v: string) => void;
  includeInBudget: boolean;
  onToggleBudget: () => void;
  imageUris: string[];
  onRemoveImage: (index: number) => void;
  onPressImage: () => void;
  canSave: boolean;
  isSaving: boolean;
  onSave: () => void;
  keypadKeys: string[];
  onKeypadKey: (key: string) => void;
}) {
  return (
    <View style={styles.manualPanel}>
      <FinanceFoldAmountInput
        ff={ff}
        fonts={fonts}
        amountDisplay={amountDisplay}
        tone={mode}
        focused={amountFocused}
        onPress={onFocusAmount}
      />
      <FinanceFoldCategoryTags
        ff={ff}
        categories={categories}
        selectedKey={selectedCategoryKey}
        onSelectKey={onSelectCategory}
        onAddPress={onAddCategory}
        onLongPressCustom={onLongPressCustomCategory}
      />
      <View style={styles.fieldGrid}>
        <FinanceFoldFieldCell ff={ff} label="账户" value={accountLabel} onPress={onPressAccount} />
        <FinanceFoldFieldCell ff={ff} label="时间" value={timeLabel} onPress={onPressTime} />
        <FinanceFoldFieldCell
          ff={ff}
          label="标题"
          value={title}
          wide
          editable
          placeholder={mode === 'income' ? '例如：10 月工资' : '例如：午饭 · 山野面馆'}
          onChangeText={onChangeTitle}
        />
      </View>
      <FinanceFoldFormSwitchRow
        ff={ff}
        label={mode === 'income' ? '计入本月收入' : '计入本月预算'}
        value={includeInBudget}
        onToggle={onToggleBudget}
      />
      {imageUris.length ? (
        <View style={styles.attachRow}>
          {imageUris.map((uri, idx) => (
            <View key={`${uri}-${idx}`} style={styles.attachThumbWrap}>
              <Image source={{ uri }} style={styles.attachThumb} />
              <Pressable
                onPress={() => onRemoveImage(idx)}
                style={({ pressed }) => [styles.attachRemove, pressed && { opacity: 0.85 }]}>
                <MaterialIcons name="close" size={12} color="#fff" />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.actions}>
        <Pressable
          onPress={onPressImage}
          style={({ pressed }) => [
            styles.ghostBtn,
            { backgroundColor: softTrack(ff), borderColor: ff.line, opacity: pressed ? 0.85 : 1 },
          ]}>
          <MaterialIcons name="image" size={20} color={ff.pine} />
        </Pressable>
        <Pressable
          onPress={onSave}
          disabled={!canSave || isSaving}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: canSave ? ff.pine : ff.faint,
              opacity: pressed && canSave ? 0.9 : 1,
            },
          ]}>
          {isSaving ? (
            <ActivityIndicator color={ff.onPine} />
          ) : (
            <Text style={[styles.primaryBtnText, { color: ff.onPine }]}>
              {mode === 'income' ? '保存收入' : '保存支出'}
            </Text>
          )}
        </Pressable>
      </View>
      {amountFocused ? (
        <FinanceFoldKeypad
          ff={ff}
          keys={keypadKeys}
          canSave={canSave}
          onKey={onKeypadKey}
          onDone={onSave}
        />
      ) : null}
    </View>
  );
}

/**
 * 设计稿 03 · 转账面板
 * 保留手续费编辑、账户对调、还款/取款提示与数字键盘。
 */
export function FinanceFoldTransferPanel({
  ff,
  fonts = financeFoldFonts,
  amountDisplay,
  feeDisplay,
  amountTarget,
  onFocusAmount,
  onFocusFee,
  fromLabel,
  toLabel,
  fromName,
  toName,
  onPressFrom,
  onPressTo,
  onSwap,
  hint,
  note,
  onChangeNote,
  timeLabel,
  onPressTime,
  canSave,
  isSaving,
  onSave,
  keypadKeys,
  onKeypadKey,
  oneLiner,
  onChangeOneLiner,
  onParseOneLiner,
  parseOneLinerLoading,
}: {
  ff: FinanceFoldPalette;
  fonts?: typeof financeFoldFonts;
  amountDisplay: string;
  feeDisplay: string;
  amountTarget: 'amount' | 'fee';
  onFocusAmount: () => void;
  onFocusFee: () => void;
  fromLabel: string;
  toLabel: string;
  fromName: string;
  toName: string;
  onPressFrom: () => void;
  onPressTo: () => void;
  onSwap: () => void;
  hint: string | null;
  note: string;
  onChangeNote: (v: string) => void;
  /** APP 保留：设计稿无转账时间，但业务需要 */
  timeLabel?: string;
  onPressTime?: () => void;
  canSave: boolean;
  isSaving: boolean;
  onSave: () => void;
  keypadKeys: string[];
  onKeypadKey: (key: string) => void;
  /** 一句话转账（可选） */
  oneLiner?: string;
  onChangeOneLiner?: (v: string) => void;
  onParseOneLiner?: () => void;
  parseOneLinerLoading?: boolean;
}) {
  return (
    <View style={styles.manualPanel}>
      {onChangeOneLiner && onParseOneLiner ? (
        <View style={[styles.transferOneLiner, { backgroundColor: softField(ff), borderColor: ff.line2 }]}>
          <TextInput
            value={oneLiner ?? ''}
            onChangeText={onChangeOneLiner}
            placeholder="例如：工资卡转到招行信用卡 2000"
            placeholderTextColor={ff.faint}
            style={[styles.transferOneLinerInput, { color: ff.ink }]}
          />
          <Pressable
            onPress={onParseOneLiner}
            disabled={parseOneLinerLoading || !(oneLiner ?? '').trim()}
            style={({ pressed }) => [
              styles.transferOneLinerBtn,
              {
                backgroundColor: ff.pine,
                opacity:
                  parseOneLinerLoading || !(oneLiner ?? '').trim() ? 0.55 : pressed ? 0.88 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="AI 解析转账">
            {parseOneLinerLoading ? (
              <ActivityIndicator color={ff.onPine} size="small" />
            ) : (
              <MaterialIcons name="auto-awesome" size={16} color={ff.onPine} />
            )}
          </Pressable>
        </View>
      ) : null}
      <FinanceFoldAmountInput
        ff={ff}
        fonts={fonts}
        amountDisplay={amountTarget === 'fee' ? feeDisplay : amountDisplay}
        tone="transfer"
        focused={amountTarget === 'amount' || amountTarget === 'fee'}
        onPress={onFocusAmount}
      />
      {amountTarget === 'fee' ? (
        <Text style={[styles.feeHint, { color: ff.muted }]}>正在编辑手续费 · 对方实收 = 转账额 − 手续费</Text>
      ) : null}
      <View style={styles.fieldGrid}>
        <FinanceFoldFieldCell ff={ff} label={fromLabel} value={fromName} onPress={onPressFrom} />
        <FinanceFoldFieldCell ff={ff} label={toLabel} value={toName} onPress={onPressTo} />
      </View>
      {hint ? <Text style={[styles.transferHint, { color: ff.muted }]}>{hint}</Text> : null}
      <FinanceFoldFormValueRow
        ff={ff}
        fonts={fonts}
        label="手续费"
        value={`¥${feeDisplay}`}
        muted={feeDisplay === '0.00'}
        onPress={onFocusFee}
      />
      <View style={[styles.formRow, { borderBottomColor: ff.line, alignItems: 'flex-start' }]}>
        <Text style={[styles.formLabel, { color: ff.muted, marginTop: 4 }]}>备注</Text>
        <TextInput
          value={note}
          onChangeText={onChangeNote}
          placeholder="可选"
          placeholderTextColor={ff.faint}
          style={[styles.formNoteInput, { color: ff.ink2 }]}
        />
      </View>
      {timeLabel && onPressTime ? (
        <FinanceFoldFormValueRow
          ff={ff}
          fonts={fonts}
          label="时间"
          value={timeLabel}
          onPress={onPressTime}
        />
      ) : null}
      <View style={styles.actions}>
        <Pressable
          onPress={onSwap}
          accessibilityLabel="交换扣款与入账账户"
          style={({ pressed }) => [
            styles.ghostBtn,
            { backgroundColor: softTrack(ff), borderColor: ff.line, opacity: pressed ? 0.85 : 1 },
          ]}>
          <MaterialIcons name="swap-horiz" size={22} color={ff.pine} />
        </Pressable>
        <Pressable
          onPress={onSave}
          disabled={!canSave || isSaving}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: canSave ? ff.pine : ff.faint,
              opacity: pressed && canSave ? 0.9 : 1,
            },
          ]}>
          {isSaving ? (
            <ActivityIndicator color={ff.onPine} />
          ) : (
            <Text style={[styles.primaryBtnText, { color: ff.onPine }]}>确认转账</Text>
          )}
        </Pressable>
      </View>
      <FinanceFoldKeypad
        ff={ff}
        keys={keypadKeys}
        canSave={canSave}
        onKey={onKeypadKey}
        onDone={onSave}
      />
    </View>
  );
}
