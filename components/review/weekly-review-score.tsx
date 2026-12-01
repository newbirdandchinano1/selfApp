/** 周复盘表单：执行自评分数与三项调整开关（1.F.2b 周评分块）。 */
import { FoldCard, FoldSwitch, useFoldTheme } from '@/components/review/fold-ui';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ScoreNote } from '@/hooks/review/weekly-review-form-helpers';
import { SCORE_NOTES } from '@/hooks/review/weekly-review-form-helpers';
import { styles } from '@/screens/review/weekly-review-form.styles';

export type WeeklyReviewScoreProps = {
  executionScore: number;
  scoreNote: ScoreNote;
  canEdit: boolean;
  onToggleScore: (n: number) => void;
  adjustTasks: boolean;
  adjustSavings: boolean;
  adjustPlans: boolean;
  onChangeAdjust: (key: 'tasks' | 'savings' | 'plans', value: boolean) => void;
};

const ADJUST_ITEMS: { key: 'tasks' | 'savings' | 'plans'; icon: 'checklist' | 'savings' | 'event-note'; title: string; desc: string }[] = [
  { key: 'tasks', icon: 'checklist', title: '调整任务', desc: '下周减少并行项目，优先三只青蛙' },
  { key: 'savings', icon: 'savings', title: '调整储蓄', desc: '把外食预算换到每周 ¥300' },
  { key: 'plans', icon: 'event-note', title: '调整计划', desc: '周三晚留空，不安排任何会议' },
];

export function WeeklyReviewScore({
  executionScore,
  scoreNote,
  canEdit,
  onToggleScore,
  adjustTasks,
  adjustSavings,
  adjustPlans,
  onChangeAdjust,
}: WeeklyReviewScoreProps) {
  const { fold } = useFoldTheme();
  const adjustValues: Record<'tasks' | 'savings' | 'plans', boolean> = { tasks: adjustTasks, savings: adjustSavings, plans: adjustPlans };

  return (
    <>
      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <Text style={[styles.heroTitle, { color: fold.pine }]} maxFontSizeMultiplier={1.3}>
            这一周，你给自己打几分？
          </Text>
          <Text style={[styles.heroSub, { color: fold.muted }]} maxFontSizeMultiplier={1.35}>
            凭第一直觉选择，不需要完美。
          </Text>
        </View>
        <View style={[styles.scoreChip, { backgroundColor: fold.sage2 }]}>
          <Text style={[styles.scoreChipText, { color: fold.pine }]} maxFontSizeMultiplier={1.25}>
            {executionScore > 0 ? `${executionScore} / 5` : '— / 5'}
          </Text>
        </View>
      </View>

      <FoldCard style={styles.scoreCard}>
        <View style={styles.cardTopRow}>
          <Text style={[styles.cardTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
            本周期执行结果
          </Text>
          <Text style={[styles.cardHint, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            1 星 = 偏离 · 5 星 = 达成
          </Text>
        </View>
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map((n) => {
            const on = executionScore >= n;
            return (
              <Pressable
                key={n}
                disabled={!canEdit}
                onPress={() => onToggleScore(n)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`${n} 星`}
                accessibilityState={{ selected: executionScore === n }}
                style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }]}>
                <MaterialIcons
                  name={on ? 'star' : 'star-border'}
                  size={38}
                  color={on ? fold.amber : fold.starEmpty}
                />
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.scoreLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.35}>
          <Text style={{ color: fold.pine, fontWeight: '800' }}>{scoreNote.label}</Text>
          {'  '}
          {scoreNote.hint}
        </Text>
      </FoldCard>

      <FoldCard padded={false} style={styles.toggleCard}>
        {ADJUST_ITEMS.map((item, index) => (
          <View key={item.key}>
            {index > 0 ? <View style={[styles.divider, { backgroundColor: fold.line }]} /> : null}
            <View style={styles.toggleRow}>
              <View style={[styles.toggleIcon, { backgroundColor: fold.paper2 }]}>
                <MaterialIcons name={item.icon} size={15} color={fold.ink2} />
              </View>
              <View style={styles.toggleCopy}>
                <Text style={[styles.toggleTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
                  {item.title}
                </Text>
                <Text style={[styles.toggleDesc, { color: fold.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.25}>
                  {item.desc}
                </Text>
              </View>
              <FoldSwitch
                value={adjustValues[item.key]}
                onValueChange={(next) => canEdit && onChangeAdjust(item.key, next)}
                disabled={!canEdit}
                accessibilityLabel={item.title}
              />
            </View>
          </View>
        ))}
      </FoldCard>
    </>
  );
}
