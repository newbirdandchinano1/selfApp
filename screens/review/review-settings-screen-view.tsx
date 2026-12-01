/**
 * 复盘设置展示（2.F.5）：只消费 Model。
 */
import { FoldCard, FoldIconButton, FoldSwitch, useFoldTheme } from '@/components/review/fold-ui';
import { FoldReviewFooter, FoldReviewHeader } from '@/components/review/fold-review-chrome';
import type { ReviewSettingsScreenModel } from '@/hooks/review/use-review-settings-screen';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from './review-settings-screen.styles';

function CardHead({ title, hint }: { title: string; hint?: string }) {
  const { fold } = useFoldTheme();
  return (
    <View style={styles.cardHead}>
      <Text style={[styles.cardTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      {hint ? (
        <Text
          style={[styles.cardHint, { color: fold.faint }]}
          numberOfLines={2}
          maxFontSizeMultiplier={1.2}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

function InfoRow({
  icon,
  title,
  subtitle,
  actionLabel,
  onPress,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  subtitle: string;
  actionLabel: string;
  onPress?: () => void;
}) {
  const { fold, palette } = useFoldTheme();
  const content = (
    <View style={styles.infoRowInner}>
      <View style={[styles.rowIcon, { backgroundColor: fold.paper2 }]}>
        <MaterialIcons name={icon} size={16} color={fold.ink2} />
      </View>
      <View style={styles.infoRowText}>
        <Text style={[styles.rowTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
          {title}
        </Text>
        <Text
          style={[styles.rowSub, { color: fold.muted }]}
          numberOfLines={2}
          maxFontSizeMultiplier={1.3}>
          {subtitle}
        </Text>
      </View>
      <View style={styles.rowAction}>
        <Text style={[styles.rowActionText, { color: palette.sage }]} maxFontSizeMultiplier={1.25}>
          {actionLabel}
        </Text>
        {onPress ? <MaterialIcons name="chevron-right" size={14} color={fold.faint} /> : null}
      </View>
    </View>
  );

  if (!onPress) {
    return (
      <View style={[styles.infoRow, { backgroundColor: fold.card, borderColor: fold.line }]}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}，${actionLabel}`}
      style={({ pressed }) => [
        styles.infoRow,
        { backgroundColor: fold.card, borderColor: fold.line, opacity: pressed ? 0.88 : 1 },
      ]}>
      {content}
    </Pressable>
  );
}

export function ReviewSettingsScreenView({ model }: { model: ReviewSettingsScreenModel }) {
  const { fold, palette } = useFoldTheme();
  const {
    isDark,
    loading,
    synced,
    configuredDow,
    weekRangeLabel,
    filledCount,
    editableCount,
    weekdayBusy,
    dailyReminderEnabled,
    dailyReminderTime,
    dailyReminderTimePickerOpen,
    dailyReminderBusy,
    weeklyReminderEnabled,
    weeklyReminderTime,
    weeklyReminderTimePickerOpen,
    weeklyReminderBusy,
    pointsSettings,
    dailyRewardText,
    streak7BonusText,
    pointsBusy,
    todayWeekdayLabel,
    remainingDays,
    progressRatio,
    weekEarned,
    streakReached,
    tierPoints,
    refreshControl,
    weekOrder,
    weekCn,
    weekEn,
    weekdayLabels,
    formatDailyClock,
    formatWeeklyClock,
    formatPoints,
    setDailyRewardText,
    setStreak7BonusText,
    setDailyReminderTimePickerOpen,
    setWeeklyReminderTimePickerOpen,
    onPickWeekday,
    onToggleDailyReminder,
    onConfirmDailyReminderTime,
    onDailyReminderTimePickerChange,
    onToggleWeeklyReminder,
    onConfirmWeeklyReminderTime,
    onWeeklyReminderTimePickerChange,
    onTogglePointsEnabled,
    onBlurDailyReward,
    onBlurStreak7Bonus,
    systemSettings,
    openHub,
    openCalendar,
    openTemplate,
    onBack,
  } = model;

    return (
    <SafeAreaView style={[styles.root, { backgroundColor: fold.paper }]} edges={['left', 'right']}>
      <FoldReviewHeader
        title="复盘设置"
        subtitle="FOLD SETTINGS · 本机优先"
        onBack={() => onBack()}
        right={
          <>
            <View style={styles.syncPill}>
              <MaterialIcons
                name="check-circle"
                size={12}
                color={synced ? palette.sage : fold.faint}
              />
              <Text
                style={[styles.syncText, { color: synced ? palette.sage : fold.faint }]}
                maxFontSizeMultiplier={1.2}>
                {synced ? '已同步' : '本机'}
              </Text>
            </View>
            <FoldIconButton
              icon="calendar-month"
              variant="soft"
              onPress={() => openCalendar()}
              accessibilityLabel="打开复盘日历"
            />
          </>
        }
      />

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={fold.pine} />
        </View>
      ) : (
        <ScrollView
          refreshControl={refreshControl}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}>
          <FoldCard style={styles.card}>
            <CardHead title="每周复盘日" hint="决定周复盘可写日与 7 天周期" />
            <View style={styles.weekRow}>
              {weekOrder.map((d, index) => {
                const active = configuredDow === d;
                return (
                  <Pressable
                    key={d}
                    onPress={() => onPickWeekday(d)}
                    disabled={weekdayBusy}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`每周${weekdayLabels[d]}`}
                    style={({ pressed }) => [
                      styles.weekCell,
                      {
                        backgroundColor: active ? palette.pineSolid : fold.card,
                        borderColor: active ? palette.pineSolid : fold.line,
                        opacity: weekdayBusy ? 0.6 : pressed ? 0.85 : 1,
                      },
                    ]}>
                    <Text
                      style={[styles.weekCellCn, { color: active ? fold.onPineButton : fold.ink2 }]}
                      maxFontSizeMultiplier={1.2}>
                      {weekCn[index]}
                    </Text>
                    <Text
                      style={[
                        styles.weekCellEn,
                        { color: active ? fold.onPineButton : fold.faint },
                      ]}
                      maxFontSizeMultiplier={1.1}>
                      {weekEn[index]}
                    </Text>
                    {active ? <View style={[styles.weekDot, { backgroundColor: fold.amber }]} /> : null}
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.hintLine}>
              <MaterialIcons name="schedule" size={12} color={fold.faint} />
              <Text style={[styles.hintText, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
                {configuredDow === null
                  ? `今天是${todayWeekdayLabel}，点选一周中的某天作为复盘日；未选时暂以今日倒推 7 天。`
                  : `今天是${todayWeekdayLabel}，复盘日设为每${weekdayLabels[configuredDow]}；本期 ${weekRangeLabel || '7 天'}。`}
              </Text>
            </View>
          </FoldCard>

          <FoldCard style={styles.card}>
            <CardHead title="每日提醒" hint="本机通知 · 跳过已填与复盘日" />
            <View style={styles.toggleRow}>
              <View style={[styles.rowIcon, { backgroundColor: fold.sage2 }]}>
                <MaterialIcons name="notifications-none" size={18} color={fold.pine} />
              </View>
              <View style={styles.toggleText}>
                <Text style={[styles.rowTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
                  每天提醒我写日复盘
                </Text>
                <Text style={[styles.rowSub, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
                  仅在当天尚未落笔时送达
                </Text>
              </View>
              <FoldSwitch
                value={dailyReminderEnabled}
                onValueChange={onToggleDailyReminder}
                disabled={dailyReminderBusy}
                accessibilityLabel="每日复盘提醒开关"
              />
            </View>

            <Pressable
              onPress={() => {
                if (Platform.OS === 'web') return;
                if (!dailyReminderEnabled) return;
                setDailyReminderTimePickerOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="设置提醒时间"
              style={({ pressed }) => [styles.timeRow, { opacity: pressed ? 0.85 : 1 }]}>
              <Text style={[styles.timeLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
                提醒时间
              </Text>
              <View style={styles.timeRight}>
                <View
                  style={[
                    styles.timeChip,
                    {
                      backgroundColor: fold.paper2,
                      borderColor: fold.line,
                      opacity: dailyReminderEnabled ? 1 : 0.55,
                    },
                  ]}>
                  <Text style={[styles.timeValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
                    {formatDailyClock(
                      dailyReminderTime.getHours(),
                      dailyReminderTime.getMinutes(),
                    )}
                  </Text>
                </View>
                <Text style={[styles.timeMeta, { color: fold.faint }]} maxFontSizeMultiplier={1.2}>
                  {remainingDays > 0 ? `本期还差 ${remainingDays} 天` : '本期已写满'}
                </Text>
              </View>
            </Pressable>

            <View style={[styles.previewCard, { backgroundColor: fold.paper2, borderColor: fold.line }]}>
              <View style={[styles.previewMark, { backgroundColor: fold.amber2 }]}>
                <Text style={[styles.previewMarkText, { color: palette.amberInk }]} maxFontSizeMultiplier={1.1}>
                  折
                </Text>
              </View>
              <View style={styles.previewBody}>
                <Text style={[styles.previewTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
                  折页 · 今日复盘
                </Text>
                <Text
                  style={[styles.previewText, { color: fold.muted }]}
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.25}>
                  {filledCount >= editableCount && editableCount > 0
                    ? `本期 ${filledCount}/${editableCount} 天都已写完，继续保持。`
                    : `本期已复盘 ${filledCount}/${editableCount || 7}，还差 ${remainingDays} 天，留 3 分钟给今天？`}
                </Text>
              </View>
              <Text style={[styles.previewClock, { color: fold.faint }]} maxFontSizeMultiplier={1.15}>
                {formatDailyClock(
                  dailyReminderTime.getHours(),
                  dailyReminderTime.getMinutes(),
                )}
              </Text>
            </View>

            <View style={styles.hintLine}>
              <MaterialIcons name="notifications-active" size={12} color={palette.sage} />
              <Text style={[styles.hintText, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
                点通知会打开当日复盘，并尽量进入第一个未写维度。
              </Text>
            </View>
          </FoldCard>

          <FoldCard style={styles.card}>
            <CardHead title="周复盘提醒" hint="仅复盘日 · 写完停催" />
            <View style={styles.toggleRow}>
              <View style={[styles.rowIcon, { backgroundColor: fold.sage2 }]}>
                <MaterialIcons name="event-note" size={18} color={fold.pine} />
              </View>
              <View style={styles.toggleText}>
                <Text style={[styles.rowTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
                  复盘日提醒我写周刊
                </Text>
                <Text style={[styles.rowSub, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
                  {configuredDow === null
                    ? '请先选定上方每周复盘日'
                    : `每${weekdayLabels[configuredDow]}催一次`}
                </Text>
              </View>
              <FoldSwitch
                value={weeklyReminderEnabled}
                onValueChange={onToggleWeeklyReminder}
                disabled={weeklyReminderBusy || configuredDow === null}
                accessibilityLabel="周复盘提醒开关"
              />
            </View>

            <Pressable
              onPress={() => {
                if (Platform.OS === 'web') return;
                if (!weeklyReminderEnabled || configuredDow === null) return;
                setWeeklyReminderTimePickerOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="设置周复盘提醒时间"
              style={({ pressed }) => [styles.timeRow, { opacity: pressed ? 0.85 : 1 }]}>
              <Text style={[styles.timeLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
                提醒时间
              </Text>
              <View style={styles.timeRight}>
                <View
                  style={[
                    styles.timeChip,
                    {
                      backgroundColor: fold.paper2,
                      borderColor: fold.line,
                      opacity: weeklyReminderEnabled ? 1 : 0.55,
                    },
                  ]}>
                  <Text style={[styles.timeValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
                    {formatWeeklyClock(
                      weeklyReminderTime.getHours(),
                      weeklyReminderTime.getMinutes(),
                    )}
                  </Text>
                </View>
              </View>
            </Pressable>

            <View style={styles.hintLine}>
              <MaterialIcons name="notifications-active" size={12} color={palette.sage} />
              <Text style={[styles.hintText, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
                复盘日当天只推周提醒，不推日提醒。
              </Text>
            </View>
          </FoldCard>

          <FoldCard style={styles.card}>
            <CardHead title="积分奖励" hint="写入自动发放 · 清空自动冲正" />

            <View style={styles.toggleRow}>
              <View style={[styles.rowIcon, { backgroundColor: fold.amber2 }]}>
                <MaterialIcons name="auto-awesome" size={16} color={palette.amberInk} />
              </View>
              <View style={styles.toggleText}>
                <Text style={[styles.rowTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
                  完成每日复盘
                </Text>
                <Text style={[styles.rowSub, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
                  当天完成任意维度即算完成
                </Text>
              </View>
              {/* 设计稿 point-row：开关在前，积分编辑在后 */}
              <FoldSwitch
                value={pointsSettings.enabled}
                onValueChange={onTogglePointsEnabled}
                disabled={pointsBusy}
                accessibilityLabel="复盘积分奖励开关"
              />
              <View
                style={[
                  styles.amountPill,
                  { backgroundColor: fold.amber2, borderColor: fold.line },
                ]}>
                <Text style={[styles.amountPlus, { color: palette.amberInk }]} maxFontSizeMultiplier={1.2}>
                  +
                </Text>
                <TextInput
                  value={dailyRewardText}
                  onChangeText={setDailyRewardText}
                  onBlur={onBlurDailyReward}
                  onSubmitEditing={onBlurDailyReward}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  editable={!pointsBusy && pointsSettings.enabled}
                  placeholder="5"
                  placeholderTextColor={palette.amberInk}
                  style={[styles.amountInput, { color: palette.amberInk }]}
                  accessibilityLabel="每日复盘奖励积分"
                />
              </View>
            </View>

            <View style={styles.toggleRow}>
              <View style={[styles.rowIcon, { backgroundColor: fold.clay2 }]}>
                <MaterialIcons name="local-fire-department" size={16} color={palette.clayInk} />
              </View>
              <View style={styles.toggleText}>
                <Text style={[styles.rowTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
                  七天坚持奖励
                </Text>
                <Text style={[styles.rowSub, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
                  7 / 14 / 21 / 30 天各发放一次
                </Text>
              </View>
              <View
                style={[styles.amountPill, { backgroundColor: fold.clay2, borderColor: fold.line }]}>
                <Text style={[styles.amountPlus, { color: palette.clayInk }]} maxFontSizeMultiplier={1.2}>
                  +
                </Text>
                <TextInput
                  value={streak7BonusText}
                  onChangeText={setStreak7BonusText}
                  onBlur={onBlurStreak7Bonus}
                  onSubmitEditing={onBlurStreak7Bonus}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  editable={!pointsBusy && pointsSettings.enabled}
                  placeholder="20"
                  placeholderTextColor={palette.clayInk}
                  style={[styles.amountInput, { color: palette.clayInk }]}
                  accessibilityLabel="七天坚持复盘奖励积分"
                />
              </View>
            </View>

            <View style={styles.tierRow}>
              {tierPoints.map(tier => {
                const reached = filledCount >= tier.days;
                return (
                  <View
                    key={tier.days}
                    style={[
                      styles.tierCell,
                      {
                        backgroundColor: reached ? fold.sage2 : fold.paper2,
                        borderColor: reached ? fold.sage : fold.line,
                      },
                    ]}>
                    <Text style={[styles.tierDays, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
                      {tier.days} 天
                    </Text>
                    <Text
                      style={[styles.tierPoints, { color: reached ? fold.pine : fold.ink2 }]}
                      maxFontSizeMultiplier={1.2}>
                      +{formatPoints(tier.points)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </FoldCard>

          <FoldCard style={styles.card}>
            <View style={styles.progressHead}>
              <Text style={[styles.cardTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
                本周奖励进度
              </Text>
              <Text style={[styles.progressCount, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
                {filledCount} / {editableCount || 7}
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: fold.paper2 }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: fold.pine, width: `${Math.round(progressRatio * 100)}%` },
                ]}
              />
            </View>
            <View style={styles.progressFooter}>
              <Text style={[styles.progressHint, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
                {streakReached
                  ? `已连续写满 7 天，七天奖励已计入。`
                  : remainingDays > 0
                    ? `再写 ${remainingDays} 天，领取 7 天奖励 +${formatPoints(pointsSettings.streak7BonusPoints)}`
                    : '本期已完成'}
              </Text>
              <View style={[styles.earnedPill, { backgroundColor: fold.amber2 }]}>
                <Text style={[styles.earnedText, { color: palette.amberInk }]} maxFontSizeMultiplier={1.2}>
                  本周 +{formatPoints(weekEarned)}
                </Text>
              </View>
            </View>
          </FoldCard>

          <View style={styles.infoGroup}>
            <InfoRow
              icon="notifications-paused"
              title="通知权限与排期失败提示"
              subtitle="权限关闭时显示诊断与修复；失败项可单独重试，不影响复盘保存。"
              actionLabel="去设置"
              onPress={systemSettings}
            />
            <InfoRow
              icon="sync"
              title="同步状态"
              subtitle="页面聚焦、本地变更与脏数据都会触发轻量刷新。"
              actionLabel={synced ? '正常' : '本机优先'}
            />
          </View>

          <Text style={[styles.footnote, { color: fold.faint }]} maxFontSizeMultiplier={1.25}>
            积分仅用于激励记录，不影响复盘内容。关闭奖励不会回收已发放积分；删除或清空当日日复盘时，会按实际完成状态自动冲正。
          </Text>

          <View style={[styles.lockChip, { backgroundColor: fold.paper2 }]}>
            <MaterialIcons name="lock-outline" size={12} color={fold.muted} />
            <Text style={[styles.lockText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              数据仅保存在本机与应用账户
            </Text>
          </View>

          <FoldCard style={styles.templateCard} onPress={() => openTemplate()}>
            <View style={styles.templateIcon}>
              <MaterialIcons name="dashboard-customize" size={17} color={palette.pine} />
            </View>
            <View style={styles.templateBody}>
              <Text style={[styles.rowTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
                复盘模板 · 日 / 周 / 月
              </Text>
              <Text style={[styles.rowSub, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
                三个 scope 一次管理，内置维度固定置顶
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={fold.faint} />
          </FoldCard>
        </ScrollView>
      )}

      <FoldReviewFooter
        sibling="calendar"
        onOpenHub={openHub}
        onOpenSibling={() => openCalendar()}
      />

      {dailyReminderTimePickerOpen && Platform.OS === 'android' ? (
        <DateTimePicker
          value={dailyReminderTime}
          mode="time"
          display="default"
          is24Hour
          onChange={onDailyReminderTimePickerChange}
        />
      ) : null}

      <Modal
        visible={dailyReminderTimePickerOpen && Platform.OS === 'ios'}
        transparent
        animationType="fade"
        onRequestClose={() => setDailyReminderTimePickerOpen(false)}>
        <View style={styles.reminderTimeModalRoot}>
          <Pressable
            style={[styles.reminderTimeModalBackdrop, { backgroundColor: 'rgba(18,26,22,0.35)' }]}
            onPress={() => setDailyReminderTimePickerOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="关闭"
          />
          <View
            style={[
              styles.reminderTimePickerCard,
              { backgroundColor: fold.card, borderColor: fold.line },
            ]}>
            <Text style={[styles.modalTitle, { color: fold.ink }]}>选择提醒时间</Text>
            <DateTimePicker
              value={dailyReminderTime}
              mode="time"
              display="spinner"
              is24Hour
              themeVariant={isDark ? 'dark' : 'light'}
              locale="zh_CN"
              onChange={onDailyReminderTimePickerChange}
            />
            <View style={styles.reminderPickerActions}>
              <Pressable
                onPress={() => setDailyReminderTimePickerOpen(false)}
                style={({ pressed }) => [
                  styles.reminderPickerBtn,
                  { borderColor: fold.line, opacity: pressed ? 0.85 : 1 },
                ]}>
                <Text style={[styles.reminderPickerBtnText, { color: fold.muted }]}>取消</Text>
              </Pressable>
              <Pressable
                onPress={onConfirmDailyReminderTime}
                style={({ pressed }) => [
                  styles.reminderPickerBtn,
                  {
                    backgroundColor: fold.pine,
                    borderColor: fold.pine,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                <Text style={[styles.reminderPickerBtnText, { color: fold.onPineButton }]}>确定</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {weeklyReminderTimePickerOpen && Platform.OS === 'android' ? (
        <DateTimePicker
          value={weeklyReminderTime}
          mode="time"
          display="default"
          is24Hour
          onChange={onWeeklyReminderTimePickerChange}
        />
      ) : null}

      <Modal
        visible={weeklyReminderTimePickerOpen && Platform.OS === 'ios'}
        transparent
        animationType="fade"
        onRequestClose={() => setWeeklyReminderTimePickerOpen(false)}>
        <View style={styles.reminderTimeModalRoot}>
          <Pressable
            style={[styles.reminderTimeModalBackdrop, { backgroundColor: 'rgba(18,26,22,0.35)' }]}
            onPress={() => setWeeklyReminderTimePickerOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="关闭"
          />
          <View
            style={[
              styles.reminderTimePickerCard,
              { backgroundColor: fold.card, borderColor: fold.line },
            ]}>
            <Text style={[styles.modalTitle, { color: fold.ink }]}>选择周复盘提醒时间</Text>
            <DateTimePicker
              value={weeklyReminderTime}
              mode="time"
              display="spinner"
              is24Hour
              themeVariant={isDark ? 'dark' : 'light'}
              locale="zh_CN"
              onChange={onWeeklyReminderTimePickerChange}
            />
            <View style={styles.reminderPickerActions}>
              <Pressable
                onPress={() => setWeeklyReminderTimePickerOpen(false)}
                style={({ pressed }) => [
                  styles.reminderPickerBtn,
                  { borderColor: fold.line, opacity: pressed ? 0.85 : 1 },
                ]}>
                <Text style={[styles.reminderPickerBtnText, { color: fold.muted }]}>取消</Text>
              </Pressable>
              <Pressable
                onPress={onConfirmWeeklyReminderTime}
                style={({ pressed }) => [
                  styles.reminderPickerBtn,
                  {
                    backgroundColor: fold.pine,
                    borderColor: fold.pine,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                <Text style={[styles.reminderPickerBtnText, { color: fold.onPineButton }]}>确定</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
