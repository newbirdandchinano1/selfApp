/**
 * intake-record-detail 纯展示（2.G.6）。
 */
// @ts-nocheck
import { AdjustIntakeSheet } from '@/components/health/adjust-intake-sheet';
import { HealthIntakeDeleteConfirmSheet } from '@/components/health/health-intake-delete-confirm-sheet';
import { HealthPopIn, HealthRiseIn } from '@/hooks/health/health-motion';
import { StoredImage } from '@/components/ui/stored-image';
import { useHealthHomeTheme } from '@/hooks/use-health-home-theme';

import type { IntakeRecordDetailScreenModel } from '@/hooks/health/use-intake-record-detail-screen';
import {
  sourceLabel,
  sourceDetail,
  heroTitle,
  heroSubtitle,
  heroKicker,
  formatRecordDateTime,
  otherRecordPrimary,
} from '@/hooks/health/use-intake-record-detail-screen';
import { intakeRecordDetailScreenStyles as styles } from '@/screens/health/intake-record-detail-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function InfoRow({
  icon,
  iconBg,
  iconColor,
  title,
  value,
  badge,
  badgeTone,
  hh,
  divider,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  iconBg: string;
  iconColor: string;
  title: string;
  value: string;
  badge: string;
  badgeTone: 'ok' | 'warn' | 'points';
  hh: ReturnType<typeof useHealthHomeTheme>['hh'];
  divider?: boolean;
}) {
  const badgeBg =
    badgeTone === 'points'
      ? 'rgba(196,120,82,0.18)'
      : badgeTone === 'warn'
        ? 'rgba(196,160,74,0.18)'
        : hh.sageSoft;
  const badgeFg =
    badgeTone === 'points' ? '#C47852' : badgeTone === 'warn' ? '#A8842E' : hh.pine;

  return (
    <View style={[styles.infoRow, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: hh.line }]}>
      <View style={[styles.infoIcon, { backgroundColor: iconBg }]}>
        <MaterialIcons name={icon} size={18} color={iconColor} />
      </View>
      <View style={styles.infoMid}>
        <Text style={[styles.infoTitle, { color: hh.muted }]}>{title}</Text>
        <Text style={[styles.infoValue, { color: hh.ink }]} numberOfLines={2}>
          {value}
        </Text>
      </View>
      <View style={[styles.badge, { backgroundColor: badgeBg }]}>
        <Text style={[styles.badgeText, { color: badgeFg }]}>{badge}</Text>
      </View>
    </View>
  );
}

export function IntakeRecordDetailScreenView(model: IntakeRecordDetailScreenModel) {
  const {
    adjustOpen,
    catalog,
    commentRegenBusy,
    contentReady,
    dateParam,
    dateYmd,
    deletePreview,
    deleteSheetOpen,
    deleting,
    detailEnterOn,
    enterKeyRef,
    entranceOn,
    focusMetric,
    forbidden,
    hh,
    imageLoadError,
    insets,
    intakePhotoUri,
    isDark,
    loading,
    menuOpen,
    metricCells,
    metricParam,
    nutrients,
    onConfirmAdjust,
    onEdit,
    onRegenComment,
    openDeleteSheet,
    performDelete,
    pointImpact,
    pointsSettings,
    recordId,
    recordIdParam,
    recordTimeHm,
    refreshControl,
    reload,
    router,
    row,
    sameDayRows,
    setAdjustOpen,
    setCatalog,
    setCommentRegenBusy,
    setContentReady,
    setDeleteSheetOpen,
    setDeleting,
    setForbidden,
    setImageLoadError,
    setLoading,
    setMenuOpen,
    setPointsSettings,
    setRow,
    setSameDayRows,
    sync,
    targetSnapshot,
    wrapLoad,
  } = model;

    return (
    <SafeAreaView style={[styles.safe, { backgroundColor: hh.paper }]} edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top + 4, borderBottomColor: hh.line }]}>
        <Pressable style={styles.headerBtn} onPress={() => router.back()} hitSlop={10} accessibilityLabel="返回">
          <MaterialIcons name="arrow-back" size={22} color={hh.ink} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: hh.ink }]}>摄入详情</Text>
          <Text style={[styles.headerSub, { color: hh.muted }]}>
            RECORD · {recordTimeHm || '—'}
          </Text>
        </View>
        <Pressable
          style={styles.headerBtn}
          onPress={() => setMenuOpen((v) => !v)}
          hitSlop={10}
          accessibilityLabel="更多">
          <MaterialIcons name="more-horiz" size={22} color={hh.ink} />
        </Pressable>
      </View>

      {menuOpen && row ? (
        <View style={[styles.menuPop, { backgroundColor: hh.card, borderColor: hh.line, shadowColor: hh.shadow }]}>
          <Pressable
            onPress={() => {
              setMenuOpen(false);
              onEdit();
            }}
            style={styles.menuItem}>
            <Text style={[styles.menuItemText, { color: hh.ink }]}>份量修正</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              openDeleteSheet();
            }}
            style={styles.menuItem}>
            <Text style={[styles.menuItemText, { color: '#C45C4A' }]}>删除</Text>
          </Pressable>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={hh.pine} />
        </View>
      ) : !row ? (
        <View style={styles.centered}>
          <MaterialIcons name="search-off" size={48} color={hh.faint} />
          <Text style={[styles.emptyTitle, { color: hh.ink }]}>
            {forbidden ? '无权查看该记录' : '记录不存在或已删除'}
          </Text>
          <Text style={[styles.emptySub, { color: hh.muted }]}>请返回上一页刷新列表</Text>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.ghostBtn,
              { borderColor: hh.pine, opacity: pressed ? 0.85 : 1 },
            ]}>
            <Text style={[styles.ghostBtnText, { color: hh.pine }]}>返回</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          refreshControl={refreshControl}
          contentContainerStyle={[styles.scroll, { paddingBottom: 28 + Math.max(insets.bottom, 12) }]}
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={() => setMenuOpen(false)}>
          <HealthRiseIn animate={detailEnterOn} duration={420} fromY={14}>
            <View style={[styles.hero, { backgroundColor: hh.pine, shadowColor: hh.shadow }]}>
              <Text style={[styles.heroKicker, { color: hh.sage }]}>{heroKicker(row)}</Text>
              <Text style={[styles.heroTitle, { color: hh.onPine }]} numberOfLines={2}>
                {heroTitle(row, catalog)}
              </Text>
              <Text style={[styles.heroSub, { color: 'rgba(247,245,236,0.72)' }]} numberOfLines={3}>
                {heroSubtitle(row)}
              </Text>
              <View style={styles.metricGrid}>
                {metricCells.map((cell, cellIndex) => (
                  <HealthPopIn
                    key={cell.key}
                    animate={detailEnterOn}
                    index={cellIndex}
                    staggerMs={40}
                    delayMs={120}
                    duration={380}
                    style={styles.metricCellWrap}
                  >
                    <View
                      style={[
                        styles.metricCell,
                        { backgroundColor: isDark ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.18)' },
                      ]}>
                      <Text style={[styles.metricLabel, { color: 'rgba(247,245,236,0.65)' }]}>{cell.label}</Text>
                      <Text style={[styles.metricValue, { color: hh.onPine }]}>{cell.value}</Text>
                    </View>
                  </HealthPopIn>
                ))}
              </View>
            </View>
          </HealthRiseIn>

          <HealthRiseIn animate={detailEnterOn} index={1} staggerMs={70} delayMs={180} duration={360}>
            <View style={[styles.aiStrip, { backgroundColor: hh.sageSoft, borderLeftColor: hh.sage }]}>
              <MaterialIcons name="eco" size={16} color={hh.pine} style={{ marginTop: 2 }} />
              <View style={styles.aiStripBody}>
                <View style={styles.aiStripHead}>
                  <Text style={[styles.aiStripLabel, { color: hh.pine }]}>AI 评价</Text>
                  <Pressable
                    onPress={() => void onRegenComment()}
                    disabled={commentRegenBusy}
                    hitSlop={8}
                    style={({ pressed }) => [
                      styles.regenBtn,
                      { opacity: commentRegenBusy || pressed ? 0.65 : 1 },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="换一句点评">
                    {commentRegenBusy ? (
                      <ActivityIndicator size="small" color={hh.pine} />
                    ) : (
                      <>
                        <MaterialIcons name="sync" size={12} color={hh.pine} />
                        <Text style={[styles.regenText, { color: hh.pine }]}>换一句</Text>
                      </>
                    )}
                  </Pressable>
                </View>
                <Text style={[styles.aiStripText, { color: hh.inkSoft }]}>
                  {row.intake_ai_comment?.trim() ||
                    '暂无点评。可点右上角「换一句」生成。'}
                </Text>
              </View>
            </View>
          </HealthRiseIn>

          {intakePhotoUri ? (
            <View style={[styles.photoCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
              {!imageLoadError ? (
                <StoredImage
                  uri={intakePhotoUri}
                  style={styles.photoImage}
                  contentFit="cover"
                  onError={() => setImageLoadError(true)}
                />
              ) : (
                <View style={styles.photoFail}>
                  <MaterialIcons name="error-outline" size={28} color={hh.faint} />
                  <Text style={[styles.photoFailText, { color: hh.muted }]}>图片无法加载</Text>
                </View>
              )}
            </View>
          ) : null}

          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>记录信息</Text>
            <Text style={[styles.sectionHint, { color: hh.faint }]}>本地 SQLite</Text>
          </View>

          <View style={[styles.infoCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
            <InfoRow
              icon="schedule"
              iconBg={hh.sageSoft}
              iconColor={hh.pine}
              title="记录时间"
              value={formatRecordDateTime(row.created_at, row.record_date)}
              badge={sync.label}
              badgeTone={sync.tone}
              hh={hh}
              divider
            />
            <InfoRow
              icon="auto-awesome"
              iconBg={`${nutrients.protein}22`}
              iconColor={nutrients.protein}
              title="来源"
              value={sourceDetail(row, catalog)}
              badge={row.intake_display_title?.trim() ? '原文' : sourceLabel(row, catalog)}
              badgeTone="ok"
              hh={hh}
              divider
            />
            <InfoRow
              icon="track-changes"
              iconBg={`${nutrients.hydration}22`}
              iconColor={nutrients.hydration}
              title="目标快照"
              value={targetSnapshot}
              badge="已锁定"
              badgeTone="ok"
              hh={hh}
              divider
            />
            <InfoRow
              icon="stars"
              iconBg={`${nutrients.carbohydrate}22`}
              iconColor={nutrients.carbohydrate}
              title="积分影响"
              value={pointImpact?.text ?? '—'}
              badge={pointImpact?.pointsLabel ?? '0 分'}
              badgeTone="points"
              hh={hh}
            />
          </View>

          <View style={styles.actionRow}>
            <Pressable
              onPress={onEdit}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: hh.card,
                  borderColor: hh.line,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}>
              <MaterialIcons name="tune" size={18} color={hh.inkSoft} />
              <Text style={[styles.actionBtnText, { color: hh.inkSoft }]}>份量修正</Text>
            </Pressable>
            <Pressable
              onPress={openDeleteSheet}
              disabled={deleting}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: isDark ? 'rgba(196,92,74,0.16)' : 'rgba(196,92,74,0.1)',
                  borderColor: isDark ? 'rgba(196,92,74,0.35)' : 'rgba(196,92,74,0.28)',
                  opacity: deleting || pressed ? 0.75 : 1,
                },
              ]}>
              <MaterialIcons name="delete-outline" size={18} color="#C45C4A" />
              <Text style={[styles.actionBtnText, { color: '#C45C4A' }]}>
                {deleting ? '删除中…' : '删除'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>同一天的其他记录</Text>
            <Text style={[styles.sectionHint, { color: hh.faint }]}>{sameDayRows.length} 条</Text>
          </View>

          {sameDayRows.length === 0 ? (
            <View style={[styles.emptyDay, { backgroundColor: hh.cardMuted, borderColor: hh.line }]}>
              <Text style={[styles.emptyDayText, { color: hh.muted }]}>当天暂无其他记录</Text>
            </View>
          ) : (
            <View style={styles.sameDayList}>
              {sameDayRows.map((other) => {
                const item = otherRecordPrimary(other, nutrients);
                return (
                  <Pressable
                    key={other.id}
                    onPress={() =>
                      router.push({
                        pathname: '/intake-record-detail',
                        params: {
                          recordId: other.id,
                          date: other.record_date.slice(0, 10),
                        },
                      })
                    }
                    style={({ pressed }) => [
                      styles.sameDayRow,
                      {
                        backgroundColor: hh.card,
                        borderColor: hh.line,
                        opacity: pressed ? 0.9 : 1,
                      },
                    ]}>
                    <View style={[styles.sameDayIcon, { backgroundColor: `${item.color}22` }]}>
                      <MaterialIcons name={item.icon} size={18} color={item.color} />
                    </View>
                    <View style={styles.sameDayBody}>
                      <Text style={[styles.sameDayTitle, { color: hh.ink }]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={[styles.sameDayMeta, { color: hh.muted }]} numberOfLines={1}>
                        {item.meta}
                      </Text>
                    </View>
                    <Text style={[styles.sameDayAmount, { color: hh.ink }]}>{item.amount}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.footerNote}>
            <MaterialIcons name="schedule" size={13} color={hh.faint} />
            <Text style={[styles.footerNoteText, { color: hh.faint }]}>
              历史百分比始终使用记录写入时的目标快照：修改全局目标不会回改这一天。
            </Text>
          </View>
        </ScrollView>
      )}

      <HealthIntakeDeleteConfirmSheet
        visible={deleteSheetOpen}
        preview={deletePreview}
        confirming={deleting}
        onClose={() => {
          if (deleting) return;
          setDeleteSheetOpen(false);
        }}
        onConfirm={() => {
          void performDelete();
        }}
      />

      <AdjustIntakeSheet
        visible={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        source={
          row
            ? {
                title: heroTitle(row, catalog),
                hydration: row.hydration,
                protein: row.protein,
                carbohydrate: row.carbohydrate,
                calories: row.calories,
                aiComment: row.intake_ai_comment,
              }
            : null
        }
        onConfirm={onConfirmAdjust}
      />
    </SafeAreaView>
  );
}
