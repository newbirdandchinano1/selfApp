/**
 * 储蓄目标块薄壳（2.I.6）：业务在 useFinanceSavingsGoalBlock。
 */
import { useFinanceSavingsGoalBlock } from '@/hooks/finance/use-finance-savings-goal-block';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { FinanceSavingsGoalBlockProps } from './types';

export type { FinanceSavingsGoalBlockProps } from './types';

export function FinanceSavingsGoalBlock(props: FinanceSavingsGoalBlockProps) {
  const m = useFinanceSavingsGoalBlock(props);
  const {
    loaded,
    styles,
    insets,
    goal,
    progress,
    sheetVisible,
    amountDraft,
    setAmountDraftDigits,
    dateDraft,
    showDatePicker,
    saving,
    openSheet,
    closeSheet,
    openDatePicker,
    closeDatePicker,
    selectCalendarDay,
    shiftCalendarMonth,
    handleSave,
    handleClear,
    todayDate,
    minDate,
    monthCells,
    canGoPrevMonth,
    monthTitle,
    dangerColor,
    successColor,
    iconBg,
    iconFg,
    trackBg,
    fillFrom,
    progressPct,
    rightSub,
    progressLeftSub,
    predictLabel,
    dateDraftLabel,
    dateDraftIsTomorrow,
    toIsoDate,
    sameDay,
    WEEKDAY_HEADERS,
    showAmounts,
    hiddenAmountText,
    formatCurrency,
    isDark,
    text,
    subtle,
    primary,
    surface,
    outlineVariant,
    tertiary,
    currentNetWorth,
    embedded,
  } = m;

  if (!loaded) return null;

  return (
    <>
      <Pressable
        onPress={openSheet}
        style={({ pressed }) => [
          styles.goalCard,
          embedded ? styles.goalCardEmbedded : null,
          {
            backgroundColor: embedded ? 'transparent' : surface,
            borderColor: embedded ? 'transparent' : outlineVariant,
            borderWidth: embedded ? 0 : StyleSheet.hairlineWidth,
            opacity: pressed ? 0.92 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={goal ? '编辑储蓄目标' : '设置储蓄目标'}>
        <View style={[styles.goalIc, { backgroundColor: iconBg }]}>
          <MaterialIcons name="flag" size={16} color={iconFg} />
        </View>
        <View style={styles.goalMain}>
          <View style={styles.goalTop}>
            <Text style={[styles.goalTitle, { color: text }]} numberOfLines={1}>
              {goal ? '储蓄目标' : '设置储蓄目标'}
            </Text>
            <Text
              style={[
                styles.goalAmount,
                { color: progress?.achieved ? successColor : primary },
              ]}
              numberOfLines={1}>
              {!goal
                ? '去设置'
                : progress?.achieved
                  ? '已达成'
                  : showAmounts
                    ? `${formatCurrency(progress?.dailyTarget ?? 0)} / 日`
                    : hiddenAmountText}
            </Text>
          </View>
          <View style={[styles.goalTrack, { backgroundColor: trackBg }]}>
            <View
              style={[
                styles.goalFill,
                {
                  width: `${goal ? progressPct : 0}%`,
                  backgroundColor: progress?.achieved ? successColor : fillFrom,
                },
              ]}
            />
          </View>
          <View style={styles.goalSub}>
            <Text style={[styles.goalSubText, { color: subtle }]} numberOfLines={1}>
              {progressLeftSub}
            </Text>
            <Text
              style={[
                styles.goalSubText,
                { color: progress?.overdue ? dangerColor : subtle },
              ]}
              numberOfLines={1}>
              {rightSub}
            </Text>
          </View>
          {predictLabel ? (
            <Text style={[styles.goalPredict, { color: subtle }]} numberOfLines={1}>
              {predictLabel}
            </Text>
          ) : null}
        </View>
        <MaterialIcons name="chevron-right" size={18} color={subtle} />
      </Pressable>

      <Modal visible={sheetVisible} animationType="slide" transparent onRequestClose={closeSheet}>
        <KeyboardAvoidingView
          style={styles.kav}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.overlayInner}>
            <Pressable style={styles.backdrop} onPress={closeSheet} />
            <View
              style={[
                styles.sheet,
                { backgroundColor: surface, paddingBottom: Math.max(24, insets.bottom) },
              ]}>
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: text }]}>
                  {goal ? '编辑存款目标' : '设置存款目标'}
                </Text>
                {goal ? (
                  <Pressable
                    onPress={handleClear}
                    style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.85 }]}
                    accessibilityRole="button"
                    accessibilityLabel="清除存款目标">
                    <MaterialIcons name="delete-outline" size={16} color="#ef4444" />
                    <Text style={styles.clearBtnText}>清除</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={closeSheet}
                    style={({ pressed }) => [pressed && { opacity: 0.75 }]}
                    accessibilityRole="button"
                    accessibilityLabel="关闭">
                    <MaterialIcons name="close" size={22} color={subtle} />
                  </Pressable>
                )}
              </View>

              <Text style={[styles.sheetHint, { color: subtle }]}>
                目标金额须大于当前净资产 {showAmounts ? formatCurrency(currentNetWorth) : hiddenAmountText}
                ，并选择希望达成的日期。
              </Text>

              <View
                style={[
                  styles.inputRow,
                  { backgroundColor: isDark ? 'rgba(148,163,184,0.12)' : '#f9fafb' },
                ]}>
                <Text style={[styles.inputLabel, { color: subtle }]}>目标金额</Text>
                <Text style={[styles.yuan, { color: text }]}>¥</Text>
                <TextInput
                  value={amountDraft}
                  onChangeText={setAmountDraftDigits}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={subtle}
                  style={[styles.amountInput, { color: text }]}
                  selectTextOnFocus
                />
              </View>

              <Pressable
                onPress={openDatePicker}
                style={({ pressed }) => [
                  styles.inputRow,
                  styles.dateRow,
                  { backgroundColor: isDark ? 'rgba(148,163,184,0.12)' : '#f9fafb' },
                  pressed && { opacity: 0.92 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="选择目标日期">
                <Text style={[styles.inputLabel, { color: subtle }]}>目标日期</Text>
                <Text style={[styles.dateValue, { color: text }]}>
                  {dateDraftLabel}
                  {dateDraftIsTomorrow ? ' · 明天' : ''}
                </Text>
                <MaterialIcons name="event" size={18} color={subtle} />
              </Pressable>

              <Pressable
                onPress={() => void handleSave()}
                disabled={saving}
                style={({ pressed }) => [
                  styles.saveBtn,
                  { backgroundColor: tertiary, opacity: saving ? 0.7 : pressed ? 0.92 : 1 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="保存存款目标">
                <Text style={styles.saveBtnText}>{saving ? '保存中…' : '完成'}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>

        {sheetVisible && showDatePicker ? (
          <View style={[StyleSheet.absoluteFill, styles.dateOverlayRoot]} pointerEvents="box-none">
            <View style={styles.dateOverlay}>
              <Pressable
                style={styles.dateScrim}
                onPress={closeDatePicker}
                accessibilityRole="button"
                accessibilityLabel="关闭日期选择"
              />
              <View
                style={[
                  styles.dateSheet,
                  {
                    backgroundColor: surface,
                    paddingBottom: Math.max(20, insets.bottom + 8),
                  },
                ]}>
                <View style={[styles.dateSheetHeader, { borderBottomColor: outlineVariant }]}>
                  <Text style={[styles.dateSheetTitle, { color: text }]}>选择目标日期</Text>
                  <Pressable onPress={closeDatePicker} hitSlop={12} accessibilityRole="button">
                    <Text style={[styles.dateSheetDone, { color: primary }]}>完成</Text>
                  </Pressable>
                </View>

                <Text style={[styles.datePreview, { color: text }]}>{dateDraftLabel}</Text>

                <View style={styles.monthNav}>
                  <Pressable
                    onPress={() => shiftCalendarMonth(-1)}
                    disabled={!canGoPrevMonth}
                    style={({ pressed }) => [
                      styles.monthNavBtn,
                      { opacity: !canGoPrevMonth ? 0.35 : pressed ? 0.7 : 1 },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="上一月">
                    <MaterialIcons name="chevron-left" size={26} color={text} />
                  </Pressable>
                  <Text style={[styles.monthTitle, { color: text }]}>{monthTitle}</Text>
                  <Pressable
                    onPress={() => shiftCalendarMonth(1)}
                    style={({ pressed }) => [styles.monthNavBtn, pressed && { opacity: 0.7 }]}
                    accessibilityRole="button"
                    accessibilityLabel="下一月">
                    <MaterialIcons name="chevron-right" size={26} color={text} />
                  </Pressable>
                </View>

                <View style={styles.weekdayRow}>
                  {WEEKDAY_HEADERS.map((label) => (
                    <Text key={label} style={[styles.weekdayCell, { color: subtle }]}>
                      {label}
                    </Text>
                  ))}
                </View>

                <View style={styles.monthGrid}>
                  {monthCells.map((day, index) => {
                    if (!day) {
                      return <View key={`empty-${index}`} style={styles.dayCell} />;
                    }
                    const disabled = day.getTime() < minDate.getTime();
                    const selected = sameDay(day, dateDraft);
                    const isToday = sameDay(day, todayDate);
                    return (
                      <Pressable
                        key={toIsoDate(day)}
                        disabled={disabled}
                        onPress={() => selectCalendarDay(day)}
                        style={({ pressed }) => [
                          styles.dayCell,
                          pressed && !disabled && !selected && { opacity: 0.72 },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`${day.getMonth() + 1}月${day.getDate()}日 周${WEEKDAY_HEADERS[day.getDay()]}`}
                        accessibilityState={{ selected, disabled }}>
                        <View
                          style={[
                            styles.dayHit,
                            {
                              backgroundColor: selected ? primary : 'transparent',
                              borderColor: selected
                                ? primary
                                : isToday
                                  ? primary
                                  : 'transparent',
                            },
                          ]}>
                          <Text
                            style={[
                              styles.dayCellText,
                              {
                                color: disabled
                                  ? isDark
                                    ? 'rgba(148,163,184,0.35)'
                                    : '#cbd5e1'
                                  : selected
                                    ? '#ffffff'
                                    : text,
                              },
                            ]}>
                            {day.getDate()}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </View>
        ) : null}
      </Modal>
    </>
  );
}
