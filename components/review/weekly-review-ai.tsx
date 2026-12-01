/** 周复盘表单：AI 建议按钮、结果面板与保存状态条（1.F.2b AI 区块）。 */
import { useFoldTheme } from '@/components/review/fold-ui';
import { MaterialIcons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { formatReviewAiPayloadForCopy, parseReviewAiPayload } from '@/hooks/bridges/review-ai-sections';
import { styles } from '@/screens/review/weekly-review-form.styles';
import React from 'react';

export type WeeklyReviewAiProps = {
  aiBusy: boolean;
  aiReady: boolean;
  canEdit: boolean;
  aiCoaching: string | null;
  saving: boolean;
  lastSavedAt: string | null;
  onCopyDailyDigest: () => void;
  onInsertDailyDigest: () => void;
  onGenerateAi: () => void;
  onGoTasks: () => void;
  onGoFinanceCalendar: () => void;
};

export function WeeklyReviewAi({
  aiBusy,
  aiReady,
  canEdit,
  aiCoaching,
  saving,
  lastSavedAt,
  onCopyDailyDigest,
  onInsertDailyDigest,
  onGenerateAi,
  onGoTasks,
  onGoFinanceCalendar,
}: WeeklyReviewAiProps) {
  const { fold } = useFoldTheme();

  return (
    <>
      <View style={styles.actionChips}>
        <Pressable
          onPress={onCopyDailyDigest}
          style={({ pressed }) => [
            styles.actionChip,
            { borderColor: fold.line2, backgroundColor: fold.cardSoft, opacity: pressed ? 0.8 : 1 },
          ]}
          accessibilityRole="button">
          <MaterialIcons name="content-copy" size={14} color={fold.ink2} />
          <Text style={[styles.actionChipText, { color: fold.ink2 }]}>复制摘要</Text>
        </Pressable>
        <Pressable
          onPress={onInsertDailyDigest}
          style={({ pressed }) => [
            styles.actionChip,
            { borderColor: fold.line2, backgroundColor: fold.cardSoft, opacity: pressed ? 0.8 : 1 },
          ]}
          accessibilityRole="button">
          <MaterialIcons name="playlist-add" size={16} color={fold.ink2} />
          <Text style={[styles.actionChipText, { color: fold.ink2 }]}>插入空栏目</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => void onGenerateAi()}
        disabled={aiBusy || !canEdit}
        accessibilityRole="button"
        accessibilityState={{ disabled: aiBusy || !canEdit, busy: aiBusy }}
        style={({ pressed }) => [
          styles.aiButton,
          {
            backgroundColor: aiReady ? fold.pineButton : fold.pine2,
            opacity: aiBusy || !canEdit ? 0.6 : pressed ? 0.9 : 1,
          },
        ]}>
        {aiBusy ? (
          <ActivityIndicator color={fold.onPineButton} />
        ) : (
          <>
            <MaterialIcons name="auto-awesome" size={17} color={fold.badgeText} />
            <Text style={[styles.aiButtonText, { color: fold.onPineButton }]} maxFontSizeMultiplier={1.3}>
              生成 AI 建议 · {aiReady ? '评分与文字已满足' : '还需自评与文字'}
            </Text>
          </>
        )}
      </Pressable>

      {aiCoaching ? (
        <View style={[styles.aiResult, { backgroundColor: fold.aiBg, borderColor: fold.aiBorder }]}>
          <View style={styles.aiResultHead}>
            <View style={[styles.aiOrb, { backgroundColor: fold.pineButton }]}>
              <MaterialIcons name="auto-awesome" size={14} color={fold.badgeText} />
            </View>
            <Text style={[styles.aiResultTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
              AI 周教练 · 本周建议
            </Text>
          </View>
          <Text style={[styles.aiResultBody, { color: fold.ink2 }]} maxFontSizeMultiplier={1.4}>
            {formatReviewAiPayloadForCopy(parseReviewAiPayload(aiCoaching)) || aiCoaching}
          </Text>
          <View style={styles.aiLinks}>
            <Pressable onPress={onGoTasks} hitSlop={6} accessibilityRole="button">
              <Text style={[styles.linkTiny, { color: fold.aiInk }]}>去任务 ›</Text>
            </Pressable>
            <Pressable onPress={onGoFinanceCalendar} hitSlop={6} accessibilityRole="button">
              <Text style={[styles.linkTiny, { color: fold.aiInk }]}>财务日历 ›</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={styles.footerStatus}>
        <View style={[styles.footerDot, { backgroundColor: saving ? fold.amber : fold.sage }]} />
        <Text style={[styles.footerText, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
          {saving
            ? '正在保存…'
            : lastSavedAt
              ? `已保存草稿 · ${lastSavedAt} · 自动保存 900ms`
              : '尚未保存 · 自动保存 900ms'}
        </Text>
      </View>
    </>
  );
}
