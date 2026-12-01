import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SchedulePlaceListStep } from '@/components/tasks/schedule-place-frog-sheet/list-step';
import { SchedulePlaceSpanStep } from '@/components/tasks/schedule-place-frog-sheet/span-step';
import { styles } from '@/components/tasks/schedule-place-frog-sheet/styles';
import type { SchedulePlaceFrogSheetProps } from '@/components/tasks/schedule-place-frog-sheet/types';
import { FrogMark } from '@/components/tasks/schedule-place-frog-sheet/ui-parts';
import { useSchedulePlaceFrogSheet } from '@/hooks/tasks/use-schedule-place-frog-sheet';

export type {
  SchedulePlaceResult,
  ScheduleMinuteAxis,
  SchedulePlacePreselected,
  SchedulePlaceTag,
} from '@/components/tasks/schedule-place-frog-sheet/types';

export function SchedulePlaceFrogSheet(props: SchedulePlaceFrogSheetProps) {
  const m = useSchedulePlaceFrogSheet(props);
  const {
    insets, winH, tf, isDark, fonts, animate,
    fullDaySlots, canAssignAllDay, loading, saving,
    eligible, blocked, collapsedProjectIds, collapsedTaskIds,
    pickedItems, setPickedItems, batchMode, setBatchMode, setSelectedByKey,
    span, setSpan, allDay, setAllDay,
    datePickerOpen, setDatePickerOpen, datePickerDraft, setDatePickerDraft,
    seg, setSeg, query, setQuery, onlyEligible, setOnlyEligible, blockedOpen, setBlockedOpen,
    axisStart, axisEnd, startM, setStartM, endM, setEndM,
    scrim, sheetY, applySelectedYmd,
    minuteConflictLabel, minuteDurationLabel, quickPeriods, quickDurations,
    pickedCount, selectedCount, selectedKeys, batchPackError, quotaBlockMessage,
    canConfirm, showList, effectiveYmd, todayYmd, dateLabel, dayQuickChips,
    openDatePicker, commitDatePicker, filteredEligible, filteredBlocked, projectPlaceGroups,
    toggleProjectCollapsed, toggleTaskCollapsed, handlePickCandidate, enterSpanFromBatch,
    submit, sheetBg, translateY, maxSheetH, visible, onClose, maxSpan, minuteMode, axis, preselected,
    ymdToPickerDate,
  } = m;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: tf.dim, opacity: scrim },
          ]}
        />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="关闭" />
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: sheetBg,
              borderTopColor: tf.line,
              paddingBottom: Math.max(insets.bottom, 14),
              maxHeight: maxSheetH,
              transform: [{ translateY }],
              shadowColor: tf.shadow,
            },
          ]}>
          <View style={[styles.handle, { backgroundColor: tf.line2 }]} />

          <View style={styles.sheetHead}>
            <FrogMark tf={tf} size={32} hop />
            <View style={styles.sheetHeadCopy}>
              <Text
                style={[
                  styles.sheetTitle,
                  { color: tf.pond, fontFamily: fonts.serif },
                ]}>
                {showList
                  ? batchMode
                    ? `批量放入 ${dateLabel}`
                    : `把这件事放进 ${dateLabel}`
                  : pickedCount > 1
                    ? '批量选择时段'
                    : minuteMode
                      ? '选择时段'
                      : '选择占用格数'}
              </Text>
              <Text style={[styles.sheetSub, { color: tf.muted }]}>
                {showList
                  ? batchMode
                    ? '勾选多项待办 / 项目，再点下一步统一入格'
                    : '先选日期，再选任务或项目 · 可开多选批量指派'
                  : minuteMode
                    ? `放入 ${dateLabel} · 选起止时刻或指派全天`
                    : `放入 ${dateLabel} · 选格数或指派全天`}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityLabel="关闭"
              style={({ pressed }) => [
                styles.closeBtn,
                { backgroundColor: isDark ? tf.paper3 : '#EFEADD', opacity: pressed ? 0.8 : 1 },
              ]}>
              <MaterialIcons name="close" size={16} color={tf.muted} />
            </Pressable>
          </View>

          <View style={styles.datePickRow}>
            {dayQuickChips.map((chip) => {
              const active = chip.ymd === effectiveYmd;
              return (
                <Pressable
                  key={chip.key}
                  onPress={() => applySelectedYmd(chip.ymd)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`指派到${chip.label}`}
                  style={[
                    styles.dateChip,
                    {
                      borderColor: active ? tf.pond : tf.line2,
                      backgroundColor: active ? tf.lily2 : 'transparent',
                    },
                  ]}>
                  <Text
                    style={{
                      color: active ? tf.pond : tf.ink,
                      fontWeight: '700',
                      fontSize: 12,
                    }}>
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={openDatePicker}
              accessibilityRole="button"
              accessibilityLabel="选择具体日期"
              style={[
                styles.dateChip,
                styles.dateChipCalendar,
                {
                  borderColor: datePickerOpen ? tf.pond : tf.line2,
                  backgroundColor: datePickerOpen ? tf.lily2 : 'transparent',
                },
              ]}>
              <MaterialIcons
                name="event"
                size={14}
                color={datePickerOpen ? tf.pond : tf.muted}
              />
              <Text
                style={{
                  color: datePickerOpen ? tf.pond : tf.ink,
                  fontWeight: '700',
                  fontSize: 12,
                }}>
                选日期
              </Text>
            </Pressable>
          </View>

          {showList ? (
            <SchedulePlaceListStep
              tf={tf}
              fonts={fonts}
              isDark={isDark}
              animate={animate}
              winH={winH}
              seg={seg}
              setSeg={setSeg}
              query={query}
              setQuery={setQuery}
              onlyEligible={onlyEligible}
              setOnlyEligible={setOnlyEligible}
              loading={loading}
              batchMode={batchMode}
              setBatchMode={setBatchMode}
              setSelectedByKey={setSelectedByKey}
              selectedKeys={selectedKeys}
              selectedCount={selectedCount}
              eligible={eligible}
              blocked={blocked}
              filteredEligible={filteredEligible}
              filteredBlocked={filteredBlocked}
              blockedOpen={blockedOpen}
              setBlockedOpen={setBlockedOpen}
              projectPlaceGroups={projectPlaceGroups}
              collapsedProjectIds={collapsedProjectIds}
              collapsedTaskIds={collapsedTaskIds}
              toggleProjectCollapsed={toggleProjectCollapsed}
              toggleTaskCollapsed={toggleTaskCollapsed}
              handlePickCandidate={handlePickCandidate}
              enterSpanFromBatch={enterSpanFromBatch}
            />
          ) : pickedItems && pickedItems.length > 0 ? (
            <SchedulePlaceSpanStep
              items={pickedItems}
              tf={tf}
              fonts={fonts}
              isDark={isDark}
              animate={animate}
              minuteMode={minuteMode}
              allDay={allDay}
              span={span}
              maxSpan={maxSpan}
              canAssignAllDay={canAssignAllDay}
              fullDaySlots={fullDaySlots}
              batchPackError={batchPackError || null}
              quickPeriods={quickPeriods}
              quickDurations={quickDurations}
              startM={startM}
              endM={endM}
              setStartM={setStartM}
              setEndM={setEndM}
              setAllDay={setAllDay}
              setSpan={setSpan}
              axis={axis}
              axisStart={axisStart}
              axisEnd={axisEnd}
              minuteConflictLabel={minuteConflictLabel}
              minuteDurationLabel={minuteDurationLabel}
              quotaBlockMessage={quotaBlockMessage}
              canConfirm={canConfirm}
              saving={saving}
              pickedCount={pickedCount}
              preselected={preselected}
              onClose={onClose}
              setPickedItems={setPickedItems}
              submit={() => void submit()}
            />
          ) : null}
        </Animated.View>
      </View>

      <Modal
        visible={datePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDatePickerOpen(false)}>
        <View style={styles.timePickerBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDatePickerOpen(false)} />
          <View
            style={[
              styles.timePickerCard,
              {
                backgroundColor: isDark ? tf.paper2 : '#FFFCF5',
                borderColor: isDark ? tf.line2 : 'rgba(216,205,187,0.7)',
              },
            ]}>
            <Text style={[styles.timePickerTitle, { color: tf.ink2 }]}>选择指派日期</Text>
            <DateTimePicker
              value={datePickerDraft}
              mode="date"
              // Modal 内必须用 spinner：Android default 是系统对话框，组件本身空白
              display="spinner"
              minimumDate={ymdToPickerDate(todayYmd, todayYmd)}
              locale="zh-CN"
              themeVariant={isDark ? 'dark' : 'light'}
              textColor={tf.ink2}
              onChange={(_, date) => {
                if (!date) return;
                const next = new Date(date);
                next.setHours(12, 0, 0, 0);
                setDatePickerDraft(next);
              }}
              style={styles.nativeTimePicker}
            />
            <View style={styles.timePickerActions}>
              <Pressable
                onPress={() => setDatePickerOpen(false)}
                style={[
                  styles.timePickerBtn,
                  { backgroundColor: isDark ? tf.paper3 : 'rgba(241,237,225,0.9)' },
                ]}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: tf.muted }}>取消</Text>
              </Pressable>
              <Pressable
                onPress={commitDatePicker}
                style={[styles.timePickerBtn, { backgroundColor: tf.pond }]}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: tf.onPond }}>确定</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}
