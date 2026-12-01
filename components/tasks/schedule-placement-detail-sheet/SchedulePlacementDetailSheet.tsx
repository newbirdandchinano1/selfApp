/**
 * 格内详情 · 完成确认 — 对齐设计稿 shot 04
 * 业务态在 use-schedule-placement-detail-sheet；本文件只渲染。
 */
import { FoldProgressRing } from '@/components/tasks/fold-progress-ring';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { styles } from './styles';
import type { SchedulePlacementDetailSheetProps } from './types';
import { DetailFrogMark } from './ui-parts';
import { useSchedulePlacementDetailSheet } from '@/hooks/tasks/use-schedule-placement-detail-sheet';

export type {
  ScheduleSubjectInfo,
  ScheduleDetailSurface,
  ScheduleVirtualSlot,
  SchedulePlacementDetailSheetProps,
} from './types';
export { buildAcceptance } from './helpers';

export function SchedulePlacementDetailSheet(props: SchedulePlacementDetailSheetProps) {
  const m = useSchedulePlacementDetailSheet(props);
  const insets = m.insets;
  const winH = m.winH;
  const tf = m.tf;
  const isDark = m.isDark;
  const fonts = m.fonts;
  const animate = m.animate;
  const confirmOpen = m.confirmOpen;
  const setConfirmOpen = m.setConfirmOpen;
  const confirmKind = m.confirmKind;
  const nowMins = m.nowMins;
  const scrim = m.scrim;
  const sheetY = m.sheetY;
  const dialogScale = m.dialogScale;
  const dialogOpacity = m.dialogOpacity;
  const canManagePlacement = m.canManagePlacement;
  const visible = m.visible;
  const onClose = m.onClose;
  const placement = m.placement;
  const virtualSlot = m.virtualSlot;
  const surface = m.surface;
  const axis = m.axis;
  const subject = m.subject;
  const editable = m.editable;
  const onEdit = m.onEdit;
  const onReassignTime = m.onReassignTime;
  const onToggleDone = m.onToggleDone;
  const onAbandonToday = m.onAbandonToday;
  const onUnabandonToday = m.onUnabandonToday;
  const onRemoveSegment = m.onRemoveSegment;
  const onCancelAssign = m.onCancelAssign;
  const deleted = m.deleted;
  const readOnly = m.readOnly;
  const isOrphaned = m.isOrphaned;
  const rewardPts = m.rewardPts;
  const rewardLabel = m.rewardLabel;
  const assignYmd = m.assignYmd;
  const timeRange = m.timeRange;
  const elapsedMins = m.elapsedMins;
  const progressRatio = m.progressRatio;
  const abandoned = m.abandoned;
  const dateLine = m.dateLine;
  const primaryChipLabel = m.primaryChipLabel;
  const secondaryChipLabel = m.secondaryChipLabel;
  const confirmTitle = m.confirmTitle;
  const confirmStatPrimary = m.confirmStatPrimary;
  const confirmBodyLead = m.confirmBodyLead;
  const confirmPrimaryLabel = m.confirmPrimaryLabel;
  const showCompleteStats = m.showCompleteStats;
  const detailBtnLabel = m.detailBtnLabel;
  const noteText = m.noteText;
  const translateY = m.translateY;
  const openCompleteConfirm = m.openCompleteConfirm;
  const openAbandonConfirm = m.openAbandonConfirm;
  const openCancelAssignConfirm = m.openCancelAssignConfirm;
  const openRemoveSegmentConfirm = m.openRemoveSegmentConfirm;
  const confirmAction = m.confirmAction;
  const mainActionLabel = m.mainActionLabel;
  const mainActionIcon = m.mainActionIcon;
  const canAbandon = m.canAbandon;
  const sheetBg = m.sheetBg;
  const heroIconName = m.heroIconName;
  const TaskFoldMotion = m.TaskFoldMotion;
  const formatPoints = m.formatPoints;
  const formatMinutesAsHm = m.formatMinutesAsHm;
  const priorityLabel = m.priorityLabel;
  const priorityShort = m.priorityShort;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: tf.dim, opacity: scrim }]}
        />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="关闭" />

        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: sheetBg,
              borderTopColor: tf.line,
              paddingBottom: Math.max(insets.bottom, 14),
              maxHeight: winH * 0.72,
              transform: [{ translateY }],
              shadowColor: tf.shadow,
            },
          ]}>
          <View style={[styles.handle, { backgroundColor: tf.line2 }]} />

          {/* pd-hero */}
          <View style={styles.pdHero}>
            {surface === 'frog' ? (
              <DetailFrogMark tf={tf} />
            ) : (
              <View style={[styles.pdi, { width: 34, height: 34, borderRadius: 12, backgroundColor: tf.lily2 }]}>
                <MaterialIcons name={heroIconName} size={20} color={tf.frog} />
              </View>
            )}
            <View style={styles.pdc}>
              <Text style={[styles.pdTitle, { color: tf.ink2 }]} numberOfLines={2}>
                {subject?.title?.trim() ||
                  (surface === 'habit' ? '习惯详情' : surface === 'todo' ? '待办详情' : '青蛙详情')}
              </Text>
              <Text style={[styles.pdSub, { color: tf.faint }]} numberOfLines={2}>
                {dateLine}
              </Text>
            </View>
            <FoldProgressRing
              ratio={progressRatio}
              size={37}
              strokeWidth={3}
              color={tf.sun}
              trackColor={isDark ? tf.line2 : '#E6E1D4'}
            />
          </View>

          {/* pd-meta chips */}
          <View style={styles.pdMeta}>
            <View
              style={[
                styles.fchip,
                styles.fchipOn,
                {
                  backgroundColor:
                    surface === 'habit' ? '#A8BE8C' : surface === 'todo' ? '#D6974B' : tf.pond,
                },
              ]}>
              <Text
                style={[
                  styles.fchipText,
                  {
                    color:
                      surface === 'habit' || surface === 'todo' ? '#FFFCF5' : tf.onPond,
                  },
                ]}>
                {primaryChipLabel}
              </Text>
            </View>
            <View style={[styles.fchip, { backgroundColor: isDark ? tf.paper3 : '#F4EFE2' }]}>
              <Text style={[styles.fchipText, { color: tf.muted }]}>{secondaryChipLabel}</Text>
            </View>
            {surface !== 'habit' ? (
              <View style={[styles.fchip, { backgroundColor: isDark ? tf.paper3 : '#F4EFE2' }]}>
                <Text style={[styles.fchipText, { color: tf.muted }]}>
                  {priorityShort(subject?.priority ?? 0)}
                </Text>
              </View>
            ) : null}
            {subject?.projectName ? (
              <View style={[styles.fchip, { backgroundColor: isDark ? tf.paper3 : '#F4EFE2' }]}>
                <Text style={[styles.fchipText, { color: tf.muted }]} numberOfLines={1}>
                  {subject.projectName}
                </Text>
              </View>
            ) : null}
            {rewardLabel ? (
              <View style={[styles.fchip, { backgroundColor: tf.amber2 }]}>
                <Text style={[styles.fchipText, { color: tf.amberInk }]}>{rewardLabel}</Text>
              </View>
            ) : null}
            {isOrphaned ? (
              <View style={[styles.fchip, { backgroundColor: tf.rose2 }]}>
                <Text style={[styles.fchipText, { color: tf.rose }]}>未入格</Text>
              </View>
            ) : null}
            {abandoned ? (
              <View style={[styles.fchip, { backgroundColor: tf.rose2 }]}>
                <Text style={[styles.fchipText, { color: tf.rose }]}>已放弃</Text>
              </View>
            ) : null}
            {deleted ? (
              <View style={[styles.fchip, { backgroundColor: tf.rose2 }]}>
                <Text style={[styles.fchipText, { color: tf.rose }]}>已删除快照</Text>
              </View>
            ) : null}
          </View>

          {/* pd-actions：完成/放弃/改派/取消指派/详情 */}
          <View style={styles.pdActions}>
            {!deleted ? (
              <Pressable
                disabled={readOnly || (abandoned && !onUnabandonToday)}
                onPress={openCompleteConfirm}
                style={({ pressed }) => [
                  styles.pdAct,
                  styles.pdActMain,
                  {
                    backgroundColor: tf.pond,
                    borderColor: tf.pond,
                    opacity: readOnly ? 0.4 : pressed ? 0.9 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={mainActionLabel}>
                <MaterialIcons name={mainActionIcon} size={16} color={tf.onPond} />
                <Text style={[styles.pdActLabel, { color: tf.onPond }]}>{mainActionLabel}</Text>
              </Pressable>
            ) : null}

            {canAbandon ? (
              <Pressable
                onPress={openAbandonConfirm}
                style={({ pressed }) => [
                  styles.pdAct,
                  {
                    backgroundColor: isDark ? tf.paper3 : 'rgba(255,252,245,0.7)',
                    borderColor: isDark ? tf.line : 'rgba(216,205,187,0.7)',
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="放弃今日">
                <MaterialIcons name="block" size={16} color={tf.clay} />
                <Text style={[styles.pdActLabel, { color: '#A56547' }]}>放弃今日</Text>
              </Pressable>
            ) : null}

            {canManagePlacement && onReassignTime ? (
              <Pressable
                disabled={readOnly}
                onPress={() => {
                  // 先关本 Sheet，再让父级延后开入格 Modal，避免双 Modal 叠层卡死
                  onClose();
                  onReassignTime();
                }}
                style={({ pressed }) => [
                  styles.pdAct,
                  {
                    backgroundColor: isDark ? tf.paper3 : 'rgba(255,252,245,0.7)',
                    borderColor: isDark ? tf.line : 'rgba(216,205,187,0.7)',
                    opacity: readOnly ? 0.4 : pressed ? 0.88 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={isOrphaned ? '重新指派时间' : '改派'}>
                <MaterialIcons name="refresh" size={16} color={tf.muted} />
                <Text style={[styles.pdActLabel, { color: '#748478' }]}>
                  {isOrphaned ? '重新指派' : '改派'}
                </Text>
              </Pressable>
            ) : null}

            {canManagePlacement && onCancelAssign ? (
              <Pressable
                disabled={readOnly}
                onPress={openCancelAssignConfirm}
                style={({ pressed }) => [
                  styles.pdAct,
                  {
                    backgroundColor: isDark ? tf.paper3 : 'rgba(255,252,245,0.7)',
                    borderColor: isDark ? tf.line : 'rgba(216,205,187,0.7)',
                    opacity: readOnly ? 0.4 : pressed ? 0.88 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="取消指派">
                <MaterialIcons name="close" size={16} color={tf.clay} />
                <Text style={[styles.pdActLabel, { color: '#A56547' }]}>取消指派</Text>
              </Pressable>
            ) : null}

            {onEdit ? (
              <Pressable
                disabled={deleted}
                onPress={onEdit}
                style={({ pressed }) => [
                  styles.pdAct,
                  {
                    backgroundColor: isDark ? tf.paper3 : 'rgba(255,252,245,0.7)',
                    borderColor: isDark ? tf.line : 'rgba(216,205,187,0.7)',
                    opacity: deleted ? 0.4 : pressed ? 0.88 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={detailBtnLabel}>
                <MaterialIcons name="north-east" size={16} color={tf.muted} />
                <Text style={[styles.pdActLabel, { color: '#748478' }]}>{detailBtnLabel}</Text>
              </Pressable>
            ) : null}
          </View>

          {canManagePlacement && !isOrphaned && onRemoveSegment ? (
            <Pressable
              disabled={readOnly}
              onPress={openRemoveSegmentConfirm}
              style={({ pressed }) => [{ opacity: readOnly ? 0.4 : pressed ? 0.7 : 1, paddingVertical: 4 }]}>
              <Text style={{ fontSize: 11, color: tf.faint, textAlign: 'center' }}>
                仅移除本格段 · {priorityLabel(subject?.priority ?? 0)}
              </Text>
            </Pressable>
          ) : null}

          <Text style={[styles.pdNote, { color: tf.faint }]}>{noteText}</Text>

          {(subject?.acceptanceCriteria || '').trim() ? (
            <Text style={[styles.pdAccept, { color: tf.muted }]} numberOfLines={2}>
              验收 · {(subject?.acceptanceCriteria || '').trim()}
            </Text>
          ) : null}

          <View style={styles.foot2}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.ghostBtn,
                {
                  borderColor: tf.line2,
                  backgroundColor: isDark ? tf.paper3 : 'rgba(255,252,245,0.55)',
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Text style={[styles.ghostBtnText, { color: tf.ink2 }]}>关闭</Text>
            </Pressable>
            {!deleted ? (
              <Pressable
                disabled={readOnly || (abandoned && !onUnabandonToday)}
                onPress={openCompleteConfirm}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: readOnly ? tf.faint : tf.pond,
                    opacity: pressed && !readOnly ? 0.92 : 1,
                    shadowColor: tf.shadow,
                  },
                ]}>
                <MaterialIcons name={mainActionIcon} size={16} color={tf.onPond} />
                <Text style={[styles.primaryBtnText, { color: tf.onPond }]}>
                  {abandoned
                    ? '撤销放弃'
                    : subject?.done
                      ? surface === 'habit'
                        ? '撤销打卡'
                        : '撤销完成'
                      : surface === 'habit'
                        ? '确认打卡'
                        : '标记完成'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>

        {/* 完成确认弹窗 */}
        {confirmOpen ? (
          <View style={styles.dialogWrap} pointerEvents="box-none">
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setConfirmOpen(false)}
              accessibilityLabel="关闭确认"
            />
            <Animated.View
              style={[
                styles.dialog,
                {
                  backgroundColor: isDark ? tf.paper2 : '#FBF7ED',
                  borderColor: isDark ? tf.line : 'rgba(255,255,255,0.65)',
                  opacity: dialogOpacity,
                  transform: [{ scale: dialogScale }],
                  shadowColor: tf.shadow,
                },
              ]}>
              <View style={[styles.dic, { backgroundColor: tf.lily2 }]}>
                <MaterialIcons name={heroIconName} size={20} color={tf.frog} />
              </View>
              <Text style={[styles.dialogTitle, { color: tf.pond, fontFamily: fonts.serif }]}>
                {confirmTitle}
              </Text>
              <Text style={[styles.dialogBody, { color: '#7E8C81' }]}>
                {confirmBodyLead}
                {confirmKind === 'complete' && rewardPts !== 0 ? `，并结算 ` : '。'}
                {confirmKind === 'complete' && rewardPts !== 0 ? (
                  <Text style={{ fontWeight: '800', color: tf.pond }}>
                    {rewardPts > 0 ? '+' : ''}
                    {formatPoints(rewardPts)}
                  </Text>
                ) : null}
                {confirmKind === 'complete' && rewardPts !== 0 ? ' 积分。' : ''}
                {confirmKind === 'complete' ? '若误点，可撤销。' : ''}
              </Text>
              {showCompleteStats ? (
                <View style={styles.dstats}>
                  <View style={[styles.dstat, { backgroundColor: 'rgba(232,239,217,0.65)' }]}>
                    <Text style={[styles.dstatText, { color: '#5D7A57', fontFamily: fonts.mono }]}>
                      {confirmStatPrimary}
                    </Text>
                  </View>
                  <View style={[styles.dstat, { backgroundColor: 'rgba(232,239,217,0.65)' }]}>
                    <Text style={[styles.dstatText, { color: '#5D7A57', fontFamily: fonts.mono }]}>
                      积分{' '}
                      {confirmKind === 'undo'
                        ? rewardPts !== 0
                          ? `${rewardPts > 0 ? '-' : '+'}${formatPoints(Math.abs(rewardPts))}`
                          : '—'
                        : rewardPts !== 0
                          ? `${rewardPts > 0 ? '+' : ''}${formatPoints(rewardPts)}`
                          : '—'}
                    </Text>
                  </View>
                  <View style={[styles.dstat, { backgroundColor: 'rgba(232,239,217,0.65)' }]}>
                    <Text style={[styles.dstatText, { color: '#5D7A57', fontFamily: fonts.mono }]}>
                      {confirmKind === 'undo' ? '热力 ↓' : '热力 ↑'}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={[styles.dstats, { justifyContent: 'center' }]}>
                  <View style={[styles.dstat, { backgroundColor: 'rgba(245,222,214,0.75)' }]}>
                    <Text style={[styles.dstatText, { color: '#A56547', fontFamily: fonts.mono }]}>
                      {confirmStatPrimary}
                    </Text>
                  </View>
                </View>
              )}
              <View style={styles.dbtns}>
                <Pressable
                  onPress={() => setConfirmOpen(false)}
                  style={({ pressed }) => [
                    styles.dbtn,
                    { backgroundColor: '#EDE7D9', opacity: pressed ? 0.88 : 1 },
                  ]}>
                  <Text style={[styles.dbtnText, { color: '#7C887D' }]}>再看看</Text>
                </Pressable>
                <Pressable
                  onPress={confirmAction}
                  style={({ pressed }) => [
                    styles.dbtn,
                    {
                      backgroundColor:
                        confirmKind === 'cancelAssign' ||
                        confirmKind === 'removeSegment' ||
                        confirmKind === 'abandon'
                          ? tf.clay
                          : tf.pond,
                      opacity: pressed ? 0.92 : 1,
                    },
                  ]}>
                  <Text style={[styles.dbtnText, { color: tf.onPond }]}>{confirmPrimaryLabel}</Text>
                </Pressable>
              </View>
            </Animated.View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
