import { Spacing } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  Text,
  View,
} from 'react-native';
import {
  SchedulePlaceFrogSheet,
} from '@/components/tasks/SchedulePlaceFrogSheet';
import { FrogScheduleSettingsSheet } from '@/components/tasks/FrogScheduleSettingsSheet';
import { SchedulePlacementDetailSheet } from '@/components/tasks/SchedulePlacementDetailSheet';
import {
  getSlotCount,
  slotEndMinutes,
  slotStartMinutes,
} from '@/hooks/bridges/schedule/axis';
import {
  dayOffsetFromToday,
  formatDayScheduleLabel,
  getWeekStartMondayYmd,
  isEditableScheduleDay,
  weekdayFromYmd,
  ymdForWeekday,
} from '@/hooks/bridges/schedule/week';
import type {
  ScheduleChangedDetail,
  SchedulePendingPlace,
  ScheduleZoomMode,
  WeeklyFrogScheduleProps,
} from '@/components/tasks/weekly-frog-schedule/types';
import { dayEditable, runAfterUiSettles, MODAL_HANDOFF_MS } from '@/components/tasks/weekly-frog-schedule/helpers';
import { styles } from '@/components/tasks/weekly-frog-schedule/styles';
import { WeeklyFrogCompactRow, compactRowKey } from '@/components/tasks/weekly-frog-schedule/compact-row';
import { WeeklyFrogTimelineGrid } from '@/components/tasks/weekly-frog-schedule/timeline-grid';
import { WeeklyFrogOrphanListModal } from '@/components/tasks/weekly-frog-schedule/orphan-list-modal';
import { WeeklyFrogQuotaDetailModal } from '@/components/tasks/weekly-frog-schedule/quota-detail-modal';
import { useWeeklyFrogSchedule } from '@/hooks/tasks/use-weekly-frog-schedule';

export type { ScheduleZoomMode, SchedulePendingPlace, ScheduleChangedDetail };

export function WeeklyFrogSchedule(props: WeeklyFrogScheduleProps) {
  const m = useWeeklyFrogSchedule(props);
  const {
    theme, isDark, shadows, tf, foldFonts, atmosphereActive,
    primary, outline, surfaceLow, gridLineSoft, todayWash,
    scheduleShellBg, scheduleShellBorder,
    timelineWrite, periodIndex, setPeriodIndex, centerYmd, view, loading,
    gridWidth, timelineHeightExpanded, setTimelineHeightExpanded,
    placeTarget, setPlaceTarget, orphanListOpen, setOrphanListOpen,
    quotaDetailBucket, setQuotaDetailBucket, reassignPending, setReassignPending,
    detail, setDetail, settingsOpen, setSettingsOpen,
    zoomMode, isDay, isMinimal, bodyOpacity, bodyScale, bodyTranslateY, bodyTranslateX, goZoom,
    axisNowMins, timelineDay, axisKey, colWidth, pageWidth, onGridLayout,
    orphanedPlacements, frogPlaceStats, dailyAssignQuota, quotaDetailStat, quotaDetailItems,
    minimalFocus,
    openPlace, handlePlaceConfirm, startReassignTime,
    tapVirtualHabit, tapVirtualTask, openDetail, handleTimelineEventPress,
    logicalTodayYmd, sectionCardStyle, lockedProjectIds, subjects, pendingPlace,
    onClearPendingPlace, onOpenSubject, onOpenHabit,
    onAbandonToday, onUnabandonToday, onHabitAbandonToday, onHabitUnabandonToday,
    cancelOrphanAssign, handleDetailRemoveSegment, handleDetailCancelAssign,
    handleDetailToggleDone, handleDetailAbandonToday, handleDetailUnabandonToday,
    handleDetailEdit,
  } = m;

  const renderScheduleGrid = () => {
    if (!view || !timelineDay) return null;
    return (
      <WeeklyFrogTimelineGrid
        view={view}
        timelineDay={timelineDay}
        logicalTodayYmd={logicalTodayYmd}
        axisNowMins={axisNowMins}
        axisKey={axisKey}
        gridWidth={gridWidth}
        pageWidth={pageWidth}
        colWidth={colWidth}
        timelineHeightExpanded={timelineHeightExpanded}
        setTimelineHeightExpanded={setTimelineHeightExpanded}
        onGridLayout={onGridLayout}
        themeSurface={theme.surface}
        gridLineSoft={gridLineSoft}
        primary={primary}
        outline={outline}
        isDark={isDark}
        tf={tf}
        reassignPending={reassignPending}
        openPlace={openPlace}
        onPressEvent={handleTimelineEventPress}
      />
    );
  };

  const zoomSegOptions: { key: ScheduleZoomMode; label: string }[] = [
    { key: 'minimal', label: '最简' },
    { key: 'day', label: '时间线' },
  ];

  return (
    <View style={styles.section}>
      <View
        style={
          isDay
            ? [
                sectionCardStyle,
                {
                  backgroundColor: scheduleShellBg,
                  borderColor: scheduleShellBorder,
                  overflow: 'hidden',
                  paddingTop: 0,
                  paddingHorizontal: 0,
                },
              ]
            : [
                styles.summaryCard,
                atmosphereActive ? null : shadows.card,
                {
                  backgroundColor: scheduleShellBg,
                  borderColor: scheduleShellBorder,
                  overflow: 'hidden',
                  paddingTop: 0,
                  paddingHorizontal: 0,
                },
              ]
        }>
        <View
          style={[
            styles.scHead,
            {
              borderBottomColor: isDark ? tf.line : 'rgba(230,221,206,0.7)',
              marginBottom: 0,
            },
          ]}>
          <Text style={[styles.scHeadTitle, { color: tf.ink2 }]}>青蛙周日程</Text>
          <Text style={[styles.scHeadCnt, { color: tf.faint }]}>
            <Text style={{ color: tf.frog, fontFamily: foldFonts.mono, fontWeight: '700' }}>
              {frogPlaceStats.inGrid}
            </Text>
            /{Math.max(frogPlaceStats.total, frogPlaceStats.inGrid)} 只已入格
          </Text>
          <View style={[styles.zseg, { backgroundColor: tf.track }]}>
            {zoomSegOptions.map((opt) => {
              const on = zoomMode === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => goZoom(opt.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={opt.label}
                  style={[
                    styles.zsegBtn,
                    on && {
                      backgroundColor: tf.cream,
                      shadowColor: tf.shadow,
                      shadowOpacity: 0.1,
                      shadowRadius: 6,
                      shadowOffset: { width: 0, height: 2 },
                      elevation: 2,
                    },
                  ]}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: on ? tf.pond : tf.muted,
                    }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {isDay && orphanedPlacements.length > 0 ? (
            <Pressable
              onPress={() => setOrphanListOpen(true)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`查看未入格任务 ${orphanedPlacements.length} 项`}
              style={[styles.orphanChip, { backgroundColor: `${tf.rose}18` }]}>
              <Text style={{ color: tf.rose, fontSize: 11, fontWeight: '700' }}>
                未入格 {orphanedPlacements.length}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => setSettingsOpen(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="课表设置"
            style={({ pressed }) => [
              styles.copyBtn,
              {
                backgroundColor: isDark ? tf.paper3 : '#F4EFE2',
                borderColor: isDark ? tf.line : 'rgba(216,205,187,0.6)',
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <MaterialIcons name="tune" size={14} color={tf.muted} />
          </Pressable>
        </View>

        <View
          style={[styles.quotaRow, { borderBottomColor: isDark ? tf.line : 'rgba(230,221,206,0.55)' }]}
          accessibilityLabel={`当日指派配额 ${dailyAssignQuota
            .map((q) => `${q.shortLabel}已指派${q.used}剩余${q.remaining}`)
            .join('，')}`}>
          {dailyAssignQuota.map((q) => {
            const full = q.remaining <= 0;
            return (
              <Pressable
                key={q.bucket}
                onPress={() => setQuotaDetailBucket(q.bucket)}
                accessibilityRole="button"
                accessibilityLabel={`${q.shortLabel} ${q.label}，已指派 ${q.used}，剩余 ${q.remaining}，点按查看`}
                style={({ pressed }) => [
                  styles.quotaChip,
                  {
                    backgroundColor: full
                      ? isDark
                        ? `${tf.rose}22`
                        : 'rgba(186,26,26,0.08)'
                      : isDark
                        ? tf.paper3
                        : '#F4EFE2',
                    opacity: pressed ? 0.82 : 1,
                  },
                ]}>
                <Text style={[styles.quotaChipLabel, { color: full ? tf.rose : tf.muted }]}>
                  {q.shortLabel}
                </Text>
                <Text
                  style={[
                    styles.quotaChipValue,
                    { color: full ? tf.rose : tf.ink2, fontFamily: foldFonts.mono },
                  ]}>
                  {q.used}/{q.max}
                </Text>
                <Text style={[styles.quotaChipRemain, { color: full ? tf.rose : tf.faint }]}>
                  余{q.remaining}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {isMinimal && minimalFocus.kind !== 'empty' ? (
          <Text
            style={[styles.summaryMeta, { color: outline, paddingHorizontal: Spacing['2xl'], paddingTop: 6 }]}
            numberOfLines={1}>
            {minimalFocus.kind === 'finished'
              ? minimalFocus.countdownLabel
              : minimalFocus.kind === 'break'
                ? `${minimalFocus.breakLabel} ${minimalFocus.rangeLabel} · ${minimalFocus.countdownLabel}`
                : `${minimalFocus.rangeLabel} · ${minimalFocus.countdownLabel}`}
          </Text>
        ) : null}

        {reassignPending ? (
          <View
            style={[
              styles.pendingBanner,
              styles.preselectHint,
              {
                backgroundColor: isDark ? tf.amber2 : '#F8ECD7',
                borderColor: isDark ? tf.line2 : '#E8CDA2',
              },
            ]}>
            <Pressable
              onPress={() => {
                openPlace(centerYmd, 0, {
                  rematerializePlacementId: reassignPending.placement.id,
                  rematerializePreselected: {
                    kind: reassignPending.subject.kind,
                    id: reassignPending.subject.id,
                    title: reassignPending.subject.title,
                    priority: reassignPending.subject.priority,
                    dueDate: reassignPending.subject.dueDate,
                    acceptanceCriteria: reassignPending.subject.acceptanceCriteria,
                    projectName: reassignPending.subject.projectName,
                  },
                });
              }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }}
              accessibilityRole="button"
              accessibilityLabel="打开入格确认">
              <MaterialIcons name="cruelty-free" size={16} color={tf.amberInk} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: tf.amberInk, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>
                  重新指派「{reassignPending.subject.title}」· 点此确认时段
                </Text>
              </View>
              <Text style={{ color: tf.sun, fontWeight: '700' }}>→</Text>
            </Pressable>
            <Pressable
              onPress={() => setReassignPending(null)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="取消重新指派"
              style={styles.pendingClose}>
              <MaterialIcons name="close" size={18} color={tf.amberInk} />
            </Pressable>
          </View>
        ) : pendingPlace ? (
          <View
            style={[
              styles.pendingBanner,
              styles.preselectHint,
              {
                backgroundColor: isDark ? tf.amber2 : '#F8ECD7',
                borderColor: isDark ? tf.line2 : '#E8CDA2',
              },
            ]}>
            <Pressable
              onPress={() => openPlace(centerYmd, 0)}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }}
              accessibilityRole="button"
              accessibilityLabel="打开入格确认">
              <MaterialIcons name="cruelty-free" size={16} color={tf.amberInk} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: tf.amberInk, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>
                  已预选「{pendingPlace.title}」· 点此确认时段
                </Text>
              </View>
              <Text style={{ color: tf.sun, fontWeight: '700' }}>→</Text>
            </Pressable>
            <Pressable
              onPress={() => onClearPendingPlace?.()}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="取消放置"
              style={styles.pendingClose}>
              <MaterialIcons name="close" size={18} color={tf.amberInk} />
            </Pressable>
          </View>
        ) : null}

        <Animated.View
          style={{
            opacity: bodyOpacity,
            transform: [
              { translateX: bodyTranslateX },
              { scale: bodyScale },
              { translateY: bodyTranslateY },
            ],
            paddingHorizontal: Spacing['2xl'],
            paddingBottom: Spacing.xl,
            paddingTop: Spacing.md,
          }}>
        {isMinimal ? (
          loading && !view ? (
            <ActivityIndicator color={primary} style={{ marginVertical: Spacing.lg }} />
          ) : (
            <View style={styles.minimalBody}>
              <View
                style={[
                  styles.minimalCountdownRow,
                  { backgroundColor: surfaceLow, borderColor: gridLineSoft },
                ]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.minimalCountdownLabel, { color: outline }]}>
                    {minimalFocus.kind === 'current'
                      ? '当前时段'
                      : minimalFocus.kind === 'break'
                        ? minimalFocus.breakLabel
                        : minimalFocus.kind === 'upcoming'
                          ? '下一时段'
                          : minimalFocus.kind === 'finished'
                            ? '日程'
                            : '今日'}
                  </Text>
                  {minimalFocus.rangeLabel ? (
                    <Text
                      style={[styles.minimalRange, { color: theme.text }]}
                      numberOfLines={1}>
                      {minimalFocus.rangeLabel}
                    </Text>
                  ) : null}
                </View>
                {dayEditable(centerYmd, logicalTodayYmd) ? (
                  <Pressable
                    onPress={() => openPlace(centerYmd, 0, { preferAllDay: true })}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="添加全天安排"
                    style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, marginRight: 4 }]}>
                    <MaterialIcons name="add" size={16} color={tf.pond} />
                  </Pressable>
                ) : null}
                <Text
                  style={[
                    styles.minimalCountdown,
                    {
                      color:
                        minimalFocus.kind === 'current' ||
                        minimalFocus.kind === 'upcoming' ||
                        minimalFocus.kind === 'break'
                          ? primary
                          : outline,
                    },
                  ]}
                  numberOfLines={1}>
                  {minimalFocus.countdownLabel}
                </Text>
              </View>
              {minimalFocus.items.length > 0 ? (
                <View style={styles.todayAgenda}>
                  {minimalFocus.items.map((item, index) => (
                    <WeeklyFrogCompactRow
                      key={compactRowKey(item)}
                      item={item}
                      index={index}
                      listLength={minimalFocus.items.length}
                      dense
                      isDark={isDark}
                      outline={outline}
                      primary={primary}
                      rose={tf.rose}
                      onPress={() => {
                        if (item.habit) {
                          tapVirtualHabit(item.habit);
                          return;
                        }
                        if (item.virtualTask) {
                          tapVirtualTask(item.virtualTask);
                          return;
                        }
                        if (item.placement) openDetail(item.placement);
                      }}
                    />
                  ))}
                </View>
              ) : minimalFocus.kind === 'empty' || minimalFocus.kind === 'finished' ? (
                <Pressable
                  onPress={() => goZoom('day')}
                  style={({ pressed }) => [
                    styles.todayEmpty,
                    styles.todayEmptyCompact,
                    {
                      backgroundColor: surfaceLow,
                      borderColor: gridLineSoft,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}>
                  <Text style={[styles.todayEmptyHint, { color: outline }]}>
                    {minimalFocus.kind === 'finished'
                      ? '点开时间线查看今日安排'
                      : '点开时间线添加或查看安排'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )
        ) : null}

        {isDay ? (
          <>
            {periodIndex !== 0 ? (
              <View style={styles.weekNavCompact}>
                <Pressable
                  onPress={() => setPeriodIndex(0)}
                  accessibilityRole="button"
                  accessibilityLabel="回到今天"
                  style={styles.weekTitleHit}>
                  <Text style={[styles.weekSub, { color: primary }]}>
                    {formatDayScheduleLabel(centerYmd)} · 回今天
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {loading && !view ? (
              <ActivityIndicator color={primary} style={{ marginVertical: 24 }} />
            ) : view ? (
              <View style={styles.gridFrame}>{renderScheduleGrid()}</View>
            ) : null}
          </>
        ) : null}
        </Animated.View>
      </View>


      <SchedulePlaceFrogSheet
        visible={!!placeTarget}
        onClose={() => {
          setPlaceTarget(null);
        }}
        assignYmd={placeTarget?.assignYmd ?? logicalTodayYmd}
        maxSpan={placeTarget?.maxSpan ?? 1}
        daySlotCount={view ? getSlotCount(view.axis) : placeTarget?.maxSpan ?? 1}
        initialAllDay={!!placeTarget?.preferAllDay}
        lockedProjectIds={lockedProjectIds}
        preselected={
          placeTarget?.rematerializePreselected ?? pendingPlace ?? null
        }
        minuteMode={timelineWrite}
        axis={view?.axis ?? null}
        defaultStartMinutes={
          view && placeTarget
            ? slotStartMinutes(view.axis, placeTarget.startSlotIndex)
            : undefined
        }
        defaultEndMinutes={
          view && placeTarget
            ? slotEndMinutes(view.axis, placeTarget.startSlotIndex)
            : undefined
        }
        onAssignYmdChange={(ymd) => {
          if (!isEditableScheduleDay(ymd, logicalTodayYmd)) return;
          setPeriodIndex(dayOffsetFromToday(ymd, logicalTodayYmd));
          setPlaceTarget((prev) =>
            prev
              ? {
                  ...prev,
                  assignYmd: ymd,
                  weekStartYmd: getWeekStartMondayYmd(ymd),
                  weekday: weekdayFromYmd(ymd),
                }
              : prev,
          );
        }}
        onConfirm={handlePlaceConfirm}
      />

      <FrogScheduleSettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <WeeklyFrogOrphanListModal
        visible={orphanListOpen}
        onClose={() => setOrphanListOpen(false)}
        orphanedPlacements={orphanedPlacements}
        subjects={subjects}
        logicalTodayYmd={logicalTodayYmd}
        theme={theme}
        shadows={shadows}
        outline={outline}
        surfaceLow={surfaceLow}
        primary={primary}
        todayWash={todayWash}
        onOpenDetail={openDetail}
        onStartReassign={startReassignTime}
        onCancelAssign={cancelOrphanAssign}
      />

      <WeeklyFrogQuotaDetailModal
        visible={quotaDetailBucket != null}
        onClose={() => setQuotaDetailBucket(null)}
        centerYmd={centerYmd}
        quotaDetailStat={quotaDetailStat}
        quotaDetailItems={quotaDetailItems}
        theme={theme}
        shadows={shadows}
        outline={outline}
        surfaceLow={surfaceLow}
        isDark={isDark}
        tf={tf}
        onOpenSubject={(kind, id) => {
          setQuotaDetailBucket(null);
          runAfterUiSettles(() => {
            onOpenSubject?.(kind, id);
          }, MODAL_HANDOFF_MS);
        }}
      />

      <SchedulePlacementDetailSheet
        visible={!!detail}
        onClose={() => setDetail(null)}
        placement={detail?.placement ?? null}
        virtualSlot={detail?.virtualSlot ?? null}
        surface={detail?.surface ?? 'frog'}
        axis={view?.axis ?? { startMinutes: 480, endMinutes: 1320, slotHours: 2, breaks: [] }}
        subject={detail?.subject ?? null}
        editable={
          !!detail &&
          dayEditable(
            detail.virtualSlot?.assignYmd ??
              (detail.placement
                ? ymdForWeekday(detail.placement.weekStartYmd, detail.placement.weekday)
                : logicalTodayYmd),
            logicalTodayYmd,
          )
        }
        onToggleDone={handleDetailToggleDone}
        onAbandonToday={
          onAbandonToday || onHabitAbandonToday ? handleDetailAbandonToday : undefined
        }
        onUnabandonToday={
          onUnabandonToday || onHabitUnabandonToday ? handleDetailUnabandonToday : undefined
        }
        onRemoveSegment={detail?.placement ? handleDetailRemoveSegment : undefined}
        onCancelAssign={detail?.placement ? handleDetailCancelAssign : undefined}
        onReassignTime={
          detail?.placement
            ? () => startReassignTime(detail.placement!, detail.subject)
            : undefined
        }
        onEdit={
          detail
            ? detail.surface === 'habit'
              ? detail.habitId && onOpenHabit
                ? handleDetailEdit
                : undefined
              : handleDetailEdit
            : undefined
        }
      />
    </View>
  );
}
