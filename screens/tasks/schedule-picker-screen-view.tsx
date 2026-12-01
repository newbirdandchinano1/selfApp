/**
 * 日程选择器纯展示（1.G.3c）：组装顶栏 / 日期时刻 Tab / 月历 / 设置面板 / 页脚 / 弹层。
 * 数据与回调全部来自 useSchedulePickerScreen，View 不做 repository / API 调用。
 */
import { SchedulePickerCalendarPane } from '@/components/tasks/schedule-picker-calendar-pane';
import { SchedulePickerDateChrome } from '@/components/tasks/schedule-picker-date-chrome';
import { SchedulePickerOverlays } from '@/components/tasks/schedule-picker-overlays';
import { SchedulePickerSettingsPane } from '@/components/tasks/schedule-picker-settings-pane';
import type { SchedulePickerScreenModel } from '@/hooks/tasks/use-schedule-picker-screen';
import { schedulePickerScreenStyles as styles } from '@/screens/tasks/schedule-picker-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import * as React from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function SchedulePickerScreenView({ state }: { state: SchedulePickerScreenModel }) {
  const { tf, fonts, colors, isDark } = state;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
      <View style={[styles.appbar, { paddingTop: Math.max(state.insetsTop, 8) }]}>
        <Pressable
          onPress={state.onClose}
          hitSlop={8}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.75 }]}>
          <MaterialIcons name="close" size={20} color={tf.ink2} />
        </Pressable>
        <View style={styles.appbarCenter}>
          <Text style={[styles.appbarTitle, { color: tf.ink }]}>日程</Text>
          <Text style={[styles.appbarSub, { color: tf.muted }]} numberOfLines={1}>
            {state.dateLimitSub}
          </Text>
        </View>
        <Pressable
          onPress={state.onClear}
          style={({ pressed }) => [
            styles.pillbtn,
            {
              borderColor: tf.line2,
              backgroundColor: isDark ? 'rgba(255,252,245,0.08)' : 'rgba(255,252,245,0.66)',
              opacity: pressed ? 0.85 : 1,
            },
          ]}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#A56547' }}>清除</Text>
        </Pressable>
      </View>

      {!state.showContent ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={tf.frog} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 88 + state.footPad }]}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled>
          <SchedulePickerDateChrome
            enterAnimate={state.enterAnimate}
            holdEntrance={state.holdEntrance}
            riseStaggerMs={state.riseStaggerMs}
            tab={state.tab}
            onSelectDateTab={state.onSelectDateTab}
            onSelectTimeTab={state.onSelectTimeTab}
            isSingleDayLimit={state.isSingleDayLimit}
            tabSlide={state.tabSlide}
            pickTabWidth={state.pickTabWidth}
            onPickTabLayout={state.onPickTabLayout}
            trackColor={tf.track}
            indicatorColor={isDark ? tf.cream : '#FFFCF4'}
            pond={tf.pond}
            muted={tf.muted}
            chips={state.quickChips}
            selectedQuickChip={state.selectedQuickChip}
            onQuickChipPress={state.onQuickChipPress}
            isDark={isDark}
            paper2={tf.paper2}
            lily2={tf.lily2}
          />

          <SchedulePickerCalendarPane
            foldCardBg={state.foldCardBg}
            borderColor={tf.line2}
            pond={tf.pond}
            faint={tf.faint}
            serifFontFamily={fonts.serif}
            colors={{
              primary: colors.primary,
              onPrimary: colors.onPrimary,
              text: colors.text,
              textSecondary: colors.textSecondary,
              primaryMuted: colors.primaryMuted,
              primaryRing: colors.primaryRing,
            }}
            today={state.today}
            todayStart={state.todayStart}
            monthOffset={state.monthOffset}
            onMonthOffsetChange={state.onMonthOffsetChange}
            tab={state.tab}
            selectedDate={state.selectedDate}
            activeRange={state.activeRange}
            dateLimit={state.dateLimit}
            onDayPress={state.onDayPress}
            enterAnimate={state.enterAnimate}
            holdEntrance={state.holdEntrance}
            riseStaggerMs={state.riseStaggerMs}
            bloomArmed={state.calBloomArmed}
            bloomMonthOffset={state.calBloomMonthOffset}
          />

          <SchedulePickerSettingsPane
            enterAnimate={state.enterAnimate}
            holdEntrance={state.holdEntrance}
            riseStaggerMs={state.riseStaggerMs}
            tab={state.tab}
            hasExactTime={state.hasExactTime}
            allDay={state.allDay}
            onToggleExactOrAllDay={state.onToggleExactOrAllDay}
            selectedDayLabel={state.selectedDayLabel}
            sage={tf.sage}
            ink2={tf.ink2}
            faint={tf.faint}
            muted={tf.muted}
            frog={tf.frog}
            line2={tf.line2}
            foldCardBg={state.foldCardBg}
            monoFontFamily={fonts.mono}
            startTimeLabel={state.startTimeLabel}
            endTimeLabel={state.endTimeLabel}
            onOpenStartTime={state.onOpenStartTime}
            onOpenEndTime={state.onOpenEndTime}
            onOpenAi={state.onOpenAi}
            onOpenReminder={state.onOpenReminder}
            reminderSettingHint={state.reminderSettingHint}
            showReminderTimeRow={state.showReminderTimeRow}
            reminderTimeLabel={state.reminderTimeLabel}
            onOpenReminderTime={state.onOpenReminderTime}
            advanceLabel={state.advanceLabel}
            onOpenAdvance={state.onOpenAdvance}
            onOpenRepeat={state.onOpenRepeat}
            repeatSummary={state.repeatSummary}
            dateLimit={state.dateLimit}
            isDark={isDark}
            amber2={tf.amber2}
            scoreBorder={tf.scoreBorder}
            amberInk={tf.amberInk}
          />
        </ScrollView>
      )}

      <View style={[styles.foldFoot, { paddingBottom: state.footPad, backgroundColor: tf.paper }]}>
        <Pressable
          onPress={state.onCancel}
          style={({ pressed }) => [
            styles.ghostBtn,
            { borderColor: tf.line2, backgroundColor: state.foldCardBg, opacity: pressed ? 0.88 : 1, flex: 1 },
          ]}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: tf.ink2 }}>取消</Text>
        </Pressable>
        <Pressable
          onPress={state.onConfirm}
          style={({ pressed }) => [
            styles.foldPrimary,
            { backgroundColor: tf.pond, opacity: pressed ? 0.9 : 1, flex: 1.5 },
          ]}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: tf.onPond }}>确定</Text>
        </Pressable>
      </View>

      <SchedulePickerOverlays
        colors={{
          overlay: colors.overlay,
          text: colors.text,
          textSecondary: colors.textSecondary,
          primary: colors.primary,
          onPrimary: colors.onPrimary,
          input: colors.input,
          outline: colors.outline,
          primaryMuted: colors.primaryMuted,
          timePickerCardBg: colors.timePickerCardBg,
          settingCardBg: colors.settingCardBg,
        }}
        isDark={isDark}
        aiOpen={state.aiOpen}
        onCloseAi={state.onCloseAi}
        currentDueYmd={state.currentDueYmd}
        currentSchedule={state.currentSchedule}
        onApplyAi={state.onApplyAi}
        timePickerVisible={state.timePickerVisible}
        timePickerTitle={state.timePickerTitle}
        timeDraft={state.timeDraft}
        onChangeTimeDraft={state.onChangeTimeDraft}
        onCancelTimePicker={state.onCancelTimePicker}
        onConfirmTimePicker={state.onConfirmTimePicker}
        reminderTimePickerVisible={state.reminderTimePickerVisible}
        reminderTimeDraft={state.reminderTimeDraft}
        onChangeReminderTimeDraft={state.onChangeReminderTimeDraft}
        onCancelReminderTimePicker={state.onCancelReminderTimePicker}
        onConfirmReminderTimePicker={state.onConfirmReminderTimePicker}
        settingPickerVisible={state.settingPickerVisible}
        onRequestCloseSettingPicker={state.onRequestCloseSettingPicker}
        settingPickerTitle={state.settingPickerTitle}
        settingModalStage={state.settingModalStage}
        settingPickerOptions={state.settingPickerOptions}
        settingPickerValue={state.settingPickerValue}
        displaySettingType={state.displaySettingType}
        showAdvancedReminder={state.showAdvancedReminder}
        onSelectSettingOption={state.onSelectSettingOption}
        onShowAdvancedReminder={state.onShowAdvancedReminder}
        repeatOption={state.repeatOption}
        weeklyDays={state.weeklyDays}
        monthlyDays={state.monthlyDays}
        onToggleWeeklyDay={state.onToggleWeeklyDay}
        onToggleMonthlyDay={state.onToggleMonthlyDay}
        yearlyDate={state.yearlyDate}
        yearlyDatePickerVisible={state.yearlyDatePickerVisible}
        onOpenYearlyDatePicker={state.onOpenYearlyDatePicker}
        onCloseYearlyDatePicker={state.onCloseYearlyDatePicker}
        onChangeYearlyDate={state.onChangeYearlyDate}
        yearlyPickerMinDate={state.yearlyPickerMinDate}
        yearlyPickerMaxDate={state.yearlyPickerMaxDate}
        onCompleteRepeatDetail={state.onCompleteRepeatDetail}
      />
    </SafeAreaView>
  );
}
