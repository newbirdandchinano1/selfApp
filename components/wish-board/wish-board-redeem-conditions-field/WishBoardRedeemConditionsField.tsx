/**
 * 兑换条件字段薄壳（2.I.5）：业务在 useWishBoardRedeemConditionsField。
 */
import { WishFormLabel, WishToggleRow } from '@/components/wish-board/wish-board-form-ui';
import { useWishBoardRedeemConditionsField } from '@/hooks/wish-board/use-wish-board-redeem-conditions-field';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import {
  AvailableFromPickerModal,
  BindPickerModal,
} from './picker-modals';
import type { Props } from './types';

export function WishBoardRedeemConditionsField(props: Props) {
  const m = useWishBoardRedeemConditionsField(props);
  const {
    insets,
    c,
    gradients,
    isDark,
    styles,
    disabled,
    loading,
    aiBindBusy,
    aiBindReason,
    runAiBind,
    bindingSubtitle,
    bindingOn,
    openPicker,
    toggleBinding,
    netWorthOn,
    toggleNetWorth,
    netWorthText,
    onNetWorthChange,
    currentNetWorthLabel,
    availableFromOn,
    availableFromSubtitle,
    availableFromValueLabel,
    openAvailablePicker,
    toggleAvailableFrom,
    availablePickerVisible,
    availableDraftDate,
    availablePickerMode,
    setAvailablePickerMode,
    closeAvailablePicker,
    onAvailablePickerChange,
    pickerOpen,
    pickerTab,
    setPickerTab,
    draft,
    expandedIds,
    projectTreeSections,
    roadTreeRoots,
    habitOptions,
    todoOptions,
    closePicker,
    confirmPicker,
    toggleExpanded,
    openProjectDetail,
    openTaskDetail,
    openHabitDetail,
    openTodoDetail,
    toggleProject,
    toggleTask,
    toggleHabit,
    toggleTodo,
    toggleLifeRoadNode,
    toggleLifeRoadAcceptance,
  } = m;

  return (
    <View>
      <WishFormLabel label="兑换条件" hint="可选 · 不满足时不可兑换" />
      {disabled ? null : (
        <Pressable
          onPress={runAiBind}
          disabled={disabled || loading || aiBindBusy}
          style={({ pressed }) => [
            styles.aiBindBtn,
            { opacity: pressed || loading || aiBindBusy ? 0.65 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="帮我绑">
          {aiBindBusy ? (
            <ActivityIndicator size="small" color={c.pri} />
          ) : (
            <MaterialIcons name="auto-awesome" size={14} color={c.pri} />
          )}
          <Text style={styles.aiBindBtnText}>{aiBindBusy ? '绑定中…' : '帮我绑'}</Text>
        </Pressable>
      )}
      {aiBindReason ? <Text style={styles.aiBindReason}>{aiBindReason}</Text> : null}

      <WishToggleRow
        emoji="🔗"
        title="绑定项目 / 任务 / 道路 / 待办"
        subtitle={loading ? '加载中…' : bindingSubtitle}
        subtitleLink={bindingOn ? '更换' : undefined}
        onPressLink={openPicker}
        on={bindingOn}
        disabled={disabled || loading}
        onToggle={toggleBinding}
      />

      <WishToggleRow
        emoji="💰"
        title="最低净资产门槛"
        subtitle="资产达标后才可兑换"
        on={netWorthOn}
        disabled={disabled}
        onToggle={toggleNetWorth}
      />

      {netWorthOn ? (
        <View style={styles.netWorthRow}>
          <Text style={styles.netWorthLabel}>净资产 ≥</Text>
          <TextInput
            value={netWorthText}
            onChangeText={onNetWorthChange}
            editable={!disabled}
            placeholder="输入门槛金额"
            placeholderTextColor={c.muted}
            keyboardType="decimal-pad"
            style={styles.netWorthInput}
          />
          <Text style={styles.netWorthCurrent}>{currentNetWorthLabel}</Text>
        </View>
      ) : null}

      <WishToggleRow
        emoji="🕒"
        title="开放兑换时间"
        subtitle={availableFromSubtitle}
        subtitleLink={availableFromOn ? '更改' : undefined}
        onPressLink={openAvailablePicker}
        on={availableFromOn}
        disabled={disabled}
        onToggle={toggleAvailableFrom}
      />

      {availableFromOn ? (
        <Pressable
          onPress={openAvailablePicker}
          disabled={disabled}
          style={({ pressed }) => [styles.timeRow, { opacity: pressed || disabled ? 0.72 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel="选择开放兑换时间">
          <Text style={styles.timeLabel}>开放时间</Text>
          <Text style={styles.timeValue}>{availableFromValueLabel}</Text>
          <MaterialIcons name="event" size={18} color={c.pri} />
        </Pressable>
      ) : null}

      <AvailableFromPickerModal
        visible={availablePickerVisible}
        bottomInset={insets.bottom}
        availableDraftDate={availableDraftDate}
        availablePickerMode={availablePickerMode}
        isDark={isDark}
        styles={styles}
        onClose={closeAvailablePicker}
        setAvailablePickerMode={setAvailablePickerMode}
        onAvailablePickerChange={onAvailablePickerChange}
      />

      <BindPickerModal
        visible={pickerOpen}
        bottomInset={insets.bottom}
        pickerTab={pickerTab}
        setPickerTab={setPickerTab}
        draft={draft}
        expandedIds={expandedIds}
        projectTreeSections={projectTreeSections}
        roadTreeRoots={roadTreeRoots}
        habitOptions={habitOptions}
        todoOptions={todoOptions}
        styles={styles}
        c={c}
        gradients={{
          primary: gradients.primary as readonly [string, string, ...string[]],
        }}
        onClose={closePicker}
        onConfirm={confirmPicker}
        toggleExpanded={toggleExpanded}
        openProjectDetail={openProjectDetail}
        openTaskDetail={openTaskDetail}
        openHabitDetail={openHabitDetail}
        openTodoDetail={openTodoDetail}
        toggleProject={toggleProject}
        toggleTask={toggleTask}
        toggleHabit={toggleHabit}
        toggleTodo={toggleTodo}
        toggleLifeRoadNode={toggleLifeRoadNode}
        toggleLifeRoadAcceptance={toggleLifeRoadAcceptance}
      />
    </View>
  );
}
