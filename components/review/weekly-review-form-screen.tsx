/**
 * 周复盘经典表单薄壳（2.F.4）：业务在 useWeeklyReviewForm，本文件只渲染。
 */
import { FoldCard, useFoldTheme } from '@/components/review/fold-ui';
import { WeeklyReviewAi } from '@/components/review/weekly-review-ai';
import { WeeklyReviewDailyDigest } from '@/components/review/weekly-review-daily-digest';
import { WeeklyReviewFields } from '@/components/review/weekly-review-fields';
import { WeeklyReviewScore } from '@/components/review/weekly-review-score';
import { WEEKLY_REVIEW_WEEKDAY_LABELS } from '@/hooks/review/review-utils';
import { useWeeklyReviewForm } from '@/hooks/review/use-weekly-review-form';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type RefreshControlProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '@/screens/review/weekly-review-form.styles';

export function WeeklyReviewFormScreen({
  embedded = false,
  pageApiKey,
  refreshControl: externalRefreshControl,
  onRegisterReload,
}: {
  embedded?: boolean;
  pageApiKey?: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onRegisterReload?: (reload: () => Promise<void>) => void;
} = {}) {
  const { fold } = useFoldTheme();
  const m = useWeeklyReviewForm({
    embedded,
    pageApiKey,
    refreshControl: externalRefreshControl,
    onRegisterReload,
  });

  const body = (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={8}>
      {m.loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={fold.pine} />
        </View>
      ) : (
        <ScrollView
          refreshControl={m.refreshControl}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scroll,
            embedded && styles.scrollEmbedded,
            { paddingBottom: 28 + Math.max(m.insetsBottom, 12) },
          ]}>
          {!m.canEdit ? (
            <FoldCard style={styles.gateCard}>
              <View style={[styles.gateIcon, { backgroundColor: fold.amber2 }]}>
                <MaterialIcons name="lock-clock" size={22} color={fold.amber} />
              </View>
              <Text style={[styles.gateTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.4}>
                {m.configuredDow === null ? '请先设置每周复盘日' : '今天不是复盘日'}
              </Text>
              <Text style={[styles.gateBody, { color: fold.muted }]} maxFontSizeMultiplier={1.4}>
                {m.configuredDow === null
                  ? '指定每周的固定一天进行复盘；仅在当天可填写内容并保存。'
                  : `今天是「${WEEKLY_REVIEW_WEEKDAY_LABELS[new Date().getDay()]}」，已设定为每周「${
                      WEEKLY_REVIEW_WEEKDAY_LABELS[m.configuredDow]
                    }」复盘。请在对应日期再来填写。`}
              </Text>
              <Pressable
                onPress={m.onOpenReviewSettings}
                style={({ pressed }) => [
                  styles.gateBtn,
                  { backgroundColor: fold.pineButton, opacity: pressed ? 0.9 : 1 },
                ]}>
                <Text style={[styles.gateBtnText, { color: fold.onPineButton }]}>去设置复盘日</Text>
              </Pressable>
            </FoldCard>
          ) : (
            <>
              <WeeklyReviewScore
                executionScore={m.executionScore}
                scoreNote={m.scoreNote}
                canEdit={m.canEdit}
                onToggleScore={m.onToggleScore}
                adjustTasks={m.adjustTasks}
                adjustSavings={m.adjustSavings}
                adjustPlans={m.adjustPlans}
                onChangeAdjust={m.onChangeAdjust}
              />
              <WeeklyReviewDailyDigest
                metrics={m.metrics}
                weekRangeLabel={m.weekRangeLabel}
                metricsOpen={m.metricsOpen}
                onToggleMetrics={m.toggleMetricsRefs}
                dailyFilledCount={m.dailyFilledCount}
                editableDayTotal={m.editableDayTotal}
                dayDots={m.dayDots}
                goDailyReview={m.goDailyReview}
                referenceEntries={m.referenceEntries}
                filledDailyEntries={m.filledDailyEntries}
                dailyReviewsOpen={m.dailyReviewsOpen}
                onToggleDailyRefs={m.toggleDailyRefs}
                allDailyColumns={m.allDailyColumns}
                onOpenDailyList={m.onOpenDailyList}
                quoteColumnId={m.quoteColumnId}
                quoteValue={m.quoteValue}
                onChangeQuote={text => {
                  if (m.quoteColumnId) m.setWeeklyField(m.quoteColumnId, text);
                }}
                canEdit={m.canEdit}
              />
              <WeeklyReviewFields
                weeklyTemplate={m.weeklyTemplate}
                fieldsOpen={m.fieldsOpen}
                onToggleFields={m.toggleFieldsOpen}
                filledFieldCount={m.filledFieldCount}
                weeklyColumnIds={m.weeklyColumnIds}
                detailDimensions={m.detailDimensions}
                weeklyFields={m.weeklyFields}
                onFieldChange={m.setWeeklyField}
                canEdit={m.canEdit}
                onOpenTemplateSettings={m.onOpenTemplateSettings}
              />
              <WeeklyReviewAi
                aiBusy={m.aiBusy}
                aiReady={m.aiReady}
                canEdit={m.canEdit}
                aiCoaching={m.aiCoaching}
                saving={m.saving}
                lastSavedAt={m.lastSavedAt}
                onCopyDailyDigest={m.onCopyDailyDigest}
                onInsertDailyDigest={m.onInsertDailyDigest}
                onGenerateAi={m.onGenerateAi}
                onGoTasks={m.onGoTasks}
                onGoFinanceCalendar={m.onGoFinanceCalendar}
              />
            </>
          )}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );

  if (embedded) {
    return <View style={[styles.flex, { backgroundColor: fold.paper }]}>{body}</View>;
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: fold.paper }]} edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: m.insetsTop + 4, borderBottomColor: fold.line }]}>
        <Pressable
          onPress={m.onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="返回"
          style={({ pressed }) => [styles.headerBack, { opacity: pressed ? 0.6 : 1 }]}>
          <MaterialIcons name="arrow-back-ios-new" size={20} color={fold.ink2} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text
            style={[styles.headerTitle, { color: fold.ink }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}>
            周复盘 · 经典表单
          </Text>
          <Text
            style={[styles.headerSub, { color: fold.muted }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}>
            {m.weekSubtitle || m.weekRangeLabel}
          </Text>
        </View>
        <Pressable
          onPress={m.onSaveDraft}
          disabled={!m.canEdit || m.saving}
          accessibilityRole="button"
          accessibilityLabel="保存草稿"
          style={({ pressed }) => [
            styles.headerPill,
            {
              borderColor: fold.line2,
              backgroundColor: fold.cardSoft,
              opacity: !m.canEdit || m.saving ? 0.55 : pressed ? 0.8 : 1,
            },
          ]}>
          {m.saving ? (
            <ActivityIndicator size="small" color={fold.ink2} />
          ) : (
            <Text style={[styles.headerPillText, { color: fold.ink2 }]}>保存草稿</Text>
          )}
        </Pressable>
      </View>
      {body}
    </SafeAreaView>
  );
}
