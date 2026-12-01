/**
 * schedule-picker · 弹层纯展示（1.G.3b）：AI 解析、时间/提醒时刻、提醒/重复/每年设置。
 * 数据与回调全部由外部传入，组件内不写业务逻辑。
 */
import { AiParseScheduleSheet } from '@/components/tasks/ai-parse-schedule-sheet';
import {
  MONTH_DAY_OPTIONS,
  WEEKDAY_OPTIONS,
  type RepeatOption,
  type SettingModalStage,
  type SettingPickerType,
} from '@/hooks/tasks/schedule-picker-helpers';
import { schedulePickerSettingsStyles as styles } from '@/components/tasks/schedule-picker-settings.styles';
import type { TaskAiScheduleDraft, TaskParseScheduleJson } from '@/lib/ai-api-client';
import { formatTaskReminderOptionLabel } from '@/lib/tasks/task-reminder-schedule';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as React from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';

export type SchedulePickerOverlayColors = {
  overlay: string;
  text: string;
  textSecondary: string;
  primary: string;
  onPrimary: string;
  input: string;
  outline: string;
  primaryMuted: string;
  timePickerCardBg: string;
  settingCardBg: string;
};

export type SchedulePickerOverlaysProps = {
  colors: SchedulePickerOverlayColors;
  isDark: boolean;

  aiOpen: boolean;
  onCloseAi: () => void;
  currentDueYmd: string | null;
  currentSchedule: TaskAiScheduleDraft | Record<string, unknown> | null;
  onApplyAi: (draft: TaskParseScheduleJson) => void;

  timePickerVisible: boolean;
  timePickerTitle: string;
  timeDraft: Date;
  onChangeTimeDraft: (date: Date) => void;
  onCancelTimePicker: () => void;
  onConfirmTimePicker: () => void;

  reminderTimePickerVisible: boolean;
  reminderTimeDraft: Date;
  onChangeReminderTimeDraft: (date: Date) => void;
  onCancelReminderTimePicker: () => void;
  onConfirmReminderTimePicker: () => void;

  settingPickerVisible: boolean;
  onRequestCloseSettingPicker: () => void;
  settingPickerTitle: string;
  settingModalStage: SettingModalStage;
  settingPickerOptions: string[];
  settingPickerValue: string;
  displaySettingType: SettingPickerType;
  showAdvancedReminder: boolean;
  onSelectSettingOption: (option: string) => void;
  onShowAdvancedReminder: () => void;
  repeatOption: RepeatOption;
  weeklyDays: number[];
  monthlyDays: number[];
  onToggleWeeklyDay: (day: number) => void;
  onToggleMonthlyDay: (day: number) => void;
  yearlyDate: Date;
  yearlyDatePickerVisible: boolean;
  onOpenYearlyDatePicker: () => void;
  onCloseYearlyDatePicker: () => void;
  onChangeYearlyDate: (date: Date) => void;
  yearlyPickerMinDate: Date;
  yearlyPickerMaxDate: Date;
  onCompleteRepeatDetail: () => void;
};

export function SchedulePickerOverlays({
  colors,
  isDark,
  aiOpen,
  onCloseAi,
  currentDueYmd,
  currentSchedule,
  onApplyAi,
  timePickerVisible,
  timePickerTitle,
  timeDraft,
  onChangeTimeDraft,
  onCancelTimePicker,
  onConfirmTimePicker,
  reminderTimePickerVisible,
  reminderTimeDraft,
  onChangeReminderTimeDraft,
  onCancelReminderTimePicker,
  onConfirmReminderTimePicker,
  settingPickerVisible,
  onRequestCloseSettingPicker,
  settingPickerTitle,
  settingModalStage,
  settingPickerOptions,
  settingPickerValue,
  displaySettingType,
  showAdvancedReminder,
  onSelectSettingOption,
  onShowAdvancedReminder,
  repeatOption,
  weeklyDays,
  monthlyDays,
  onToggleWeeklyDay,
  onToggleMonthlyDay,
  yearlyDate,
  yearlyDatePickerVisible,
  onOpenYearlyDatePicker,
  onCloseYearlyDatePicker,
  onChangeYearlyDate,
  yearlyPickerMinDate,
  yearlyPickerMaxDate,
  onCompleteRepeatDetail,
}: SchedulePickerOverlaysProps) {
  return (
    <>
      <AiParseScheduleSheet
        visible={aiOpen}
        onClose={onCloseAi}
        currentDueYmd={currentDueYmd}
        currentSchedule={currentSchedule}
        onApply={onApplyAi}
      />

      <Modal
        visible={timePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={onCancelTimePicker}>
        <View style={[styles.pickerBackdrop, { backgroundColor: colors.overlay }]}>
          {/* 弹层用实心底：半透明 surface 会让滚轮文字与背景糊成一团 */}
          <View style={[styles.pickerCard, { backgroundColor: colors.timePickerCardBg }]}>
            <Text style={[styles.pickerTitle, { color: colors.text }]}>{timePickerTitle}</Text>
            <DateTimePicker
              value={timeDraft}
              mode="time"
              // Modal 内必须用 spinner：Android default 是系统对话框，组件本身空白
              display="spinner"
              is24Hour
              locale="zh-CN"
              themeVariant={isDark ? 'dark' : 'light'}
              textColor={colors.text}
              onChange={(_, date) => {
                if (date) onChangeTimeDraft(date);
              }}
              style={styles.nativeTimePicker}
            />
            <View style={styles.pickerActions}>
              <Pressable
                onPress={onCancelTimePicker}
                style={[styles.pickerBtn, { backgroundColor: colors.input }]}>
                <Text style={[styles.pickerBtnText, { color: colors.textSecondary }]}>取消</Text>
              </Pressable>
              <Pressable
                onPress={onConfirmTimePicker}
                style={[styles.pickerBtn, { backgroundColor: colors.primary }]}>
                <Text style={[styles.pickerBtnText, { color: colors.onPrimary }]}>确定</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={reminderTimePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={onCancelReminderTimePicker}>
        <View style={[styles.pickerBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.pickerCard, { backgroundColor: colors.timePickerCardBg }]}>
            <Text style={[styles.pickerTitle, { color: colors.text }]}>选择提醒时间</Text>
            <DateTimePicker
              value={reminderTimeDraft}
              mode="time"
              display="spinner"
              is24Hour
              locale="zh-CN"
              themeVariant={isDark ? 'dark' : 'light'}
              textColor={colors.text}
              onChange={(_, date) => {
                if (date) onChangeReminderTimeDraft(date);
              }}
              style={styles.nativeTimePicker}
            />
            <View style={styles.pickerActions}>
              <Pressable
                onPress={onCancelReminderTimePicker}
                style={[styles.pickerBtn, { backgroundColor: colors.input }]}>
                <Text style={[styles.pickerBtnText, { color: colors.textSecondary }]}>取消</Text>
              </Pressable>
              <Pressable
                onPress={onConfirmReminderTimePicker}
                style={[styles.pickerBtn, { backgroundColor: colors.primary }]}>
                <Text style={[styles.pickerBtnText, { color: colors.onPrimary }]}>确定</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={settingPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={onRequestCloseSettingPicker}>
        {yearlyDatePickerVisible ? (
          <View style={[styles.pickerBackdrop, { backgroundColor: colors.overlay }]}>
            <View style={[styles.pickerCard, { backgroundColor: colors.settingCardBg }]}>
              <Text style={[styles.pickerTitle, { color: colors.text }]}>选择每年日期</Text>
              <DateTimePicker
                value={yearlyDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'spinner'}
                minimumDate={yearlyPickerMinDate}
                maximumDate={yearlyPickerMaxDate}
                onChange={(_, date) => {
                  if (date) onChangeYearlyDate(date);
                }}
              />
              <View style={styles.pickerActions}>
                <Pressable
                  onPress={onCloseYearlyDatePicker}
                  style={[styles.pickerBtn, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.pickerBtnText, { color: colors.onPrimary }]}>确定</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : (
          <Pressable
            style={[styles.pickerBackdrop, { backgroundColor: colors.overlay }]}
            onPress={onRequestCloseSettingPicker}>
            <View
              // Prevent backdrop onPress from firing when tapping inside card (iOS can otherwise "leak" the press).
              onStartShouldSetResponder={() => true}
              style={[styles.pickerCard, { backgroundColor: colors.settingCardBg }]}>
              <Text style={[styles.pickerTitle, { color: colors.text }]}>{settingPickerTitle}</Text>

              {settingModalStage === 'options' ? (
                <View style={styles.optionList}>
                  {settingPickerOptions.map((option) => {
                    const selected = option === settingPickerValue;
                    return (
                      <Pressable
                        key={option}
                        style={[
                          styles.optionRow,
                          {
                            borderColor: selected ? colors.primary : colors.outline,
                            backgroundColor: selected ? colors.primaryMuted : 'transparent',
                          },
                        ]}
                        onPress={() => onSelectSettingOption(option)}>
                        <Text
                          style={[
                            styles.optionText,
                            { color: selected ? colors.primary : colors.text },
                          ]}>
                          {displaySettingType === 'reminder'
                            ? formatTaskReminderOptionLabel(option) || option
                            : option}
                        </Text>
                        {selected ? (
                          <MaterialIcons name="check" size={18} color={colors.primary} />
                        ) : null}
                      </Pressable>
                    );
                  })}
                  {displaySettingType === 'reminder' && !showAdvancedReminder ? (
                    <Pressable
                      style={[styles.optionRow, { borderColor: colors.outline }]}
                      onPress={onShowAdvancedReminder}>
                      <Text style={[styles.optionText, { color: colors.textSecondary }]}>
                        高级：自定义提前天数…
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : (
                <>
                  {repeatOption === '每周' ? (
                    <View style={styles.tagWrap}>
                      {WEEKDAY_OPTIONS.map((item) => {
                        const active = weeklyDays.includes(item.value);
                        return (
                          <Pressable
                            key={item.value}
                            style={[
                              styles.tagItem,
                              {
                                borderColor: active ? colors.primary : colors.outline,
                                backgroundColor: active ? colors.primaryMuted : 'transparent',
                              },
                            ]}
                            onPress={() => onToggleWeeklyDay(item.value)}>
                            <Text
                              style={[
                                styles.tagText,
                                { color: active ? colors.primary : colors.text },
                              ]}>
                              {item.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}

                  {repeatOption === '每月' ? (
                    <View style={styles.tagWrap}>
                      {MONTH_DAY_OPTIONS.map((day) => {
                        const active = monthlyDays.includes(day);
                        return (
                          <Pressable
                            key={day}
                            style={[
                              styles.tagItem,
                              {
                                borderColor: active ? colors.primary : colors.outline,
                                backgroundColor: active ? colors.primaryMuted : 'transparent',
                              },
                            ]}
                            onPress={() => onToggleMonthlyDay(day)}>
                            <Text
                              style={[
                                styles.tagText,
                                { color: active ? colors.primary : colors.text },
                              ]}>
                              {day}日
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}

                  {repeatOption === '每年' ? (
                    <View style={styles.yearlyWrap}>
                      <Pressable
                        style={[styles.yearlyDateBtn, { borderColor: colors.outline }]}
                        onPress={onOpenYearlyDatePicker}>
                        <Text style={[styles.settingLabel, { color: colors.text }]}>
                          {yearlyDate.getMonth() + 1}月{yearlyDate.getDate()}日
                        </Text>
                        <MaterialIcons name="calendar-month" size={18} color={colors.outline} />
                      </Pressable>
                    </View>
                  ) : null}

                  <View style={styles.pickerActions}>
                    <Pressable
                      onPress={onCompleteRepeatDetail}
                      style={[styles.pickerBtn, { backgroundColor: colors.primary }]}>
                      <Text style={[styles.pickerBtnText, { color: colors.onPrimary }]}>完成</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          </Pressable>
        )}
      </Modal>
    </>
  );
}
