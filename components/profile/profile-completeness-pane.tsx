/**
 * 我的页 · 资料完善卡（1.E.1）：待完善芯片、AI 建议、进度条。纯展示。
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useWeatherAwareFoldTheme } from '@/hooks/use-weather-aware-fold-theme';

export type ProfileCompletenessChip = {
  key: string;
  label: string;
  filled: boolean;
  tab: string;
};

export type ProfileCompletenessPaneProps = {
  fillChips: ProfileCompletenessChip[];
  completenessNudge: {
    reason?: string | null;
    example_fill?: string | null;
    primary_chip?: string | null;
  } | null;
  primaryNudgeChip?: string | null;
  completenessPercent: number;
  animate: boolean;
  onEdit: (tab?: string) => void;
  /** 嵌入身体与资料卡时不包外层卡片边框 */
  embedded?: boolean;
};

export function ProfileCompletenessPane({
  fillChips,
  completenessNudge,
  primaryNudgeChip,
  completenessPercent,
  animate,
  onEdit,
  embedded = false,
}: ProfileCompletenessPaneProps) {
  const { fold } = useWeatherAwareFoldTheme();
  if (fillChips.length === 0 || completenessPercent >= 100) return null;

  const cardSurface = {
    backgroundColor: fold.card,
    borderColor: fold.line,
  } as const;

  const body = (
    <>
      <View style={styles.rowBetween}>
        <Text style={[styles.cardTitle, { color: fold.ink2 }]}>资料待完善</Text>
        <Text style={[styles.cardHint, { color: fold.faint }]}>补全后 AI 建议更准</Text>
      </View>
      {completenessNudge?.reason ? (
        <Pressable
          onPress={() => {
            const chip = fillChips.find((c) => c.key === primaryNudgeChip);
            onEdit(chip?.tab ?? 'basic');
          }}
          style={[styles.nudgeBanner, { backgroundColor: fold.sage2 }]}>
          <Text style={[styles.nudgeReason, { color: fold.ink2 }]}>
            {completenessNudge.reason}
          </Text>
          {completenessNudge.example_fill ? (
            <Text style={[styles.nudgeExample, { color: fold.muted }]} numberOfLines={2}>
              示例 · {completenessNudge.example_fill}
            </Text>
          ) : null}
        </Pressable>
      ) : null}
      <View style={styles.chipRow}>
        {fillChips.map((chip) => {
          const isPrimary = !chip.filled && chip.key === primaryNudgeChip;
          return (
            <Pressable
              key={chip.key}
              onPress={() => onEdit(chip.tab)}
              style={({ pressed }) => [
                styles.chip,
                chip.filled
                  ? { backgroundColor: fold.sage2, borderColor: fold.line }
                  : isPrimary
                    ? {
                        backgroundColor: fold.sage2,
                        borderColor: fold.pine,
                        borderWidth: 1.5,
                      }
                    : { backgroundColor: fold.paper2, borderColor: fold.line2 },
                pressed && { transform: [{ scale: 0.94 }] },
              ]}>
              <Text
                style={[
                  styles.chipText,
                  {
                    color: chip.filled
                      ? fold.pine2
                      : isPrimary
                        ? fold.pine
                        : fold.ink2,
                    fontWeight: isPrimary ? '800' : '600',
                  },
                ]}>
                {isPrimary ? '优先 · ' : ''}
                {chip.label}
                {chip.filled ? ' ✓' : ' ›'}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={[styles.progressTrack, { backgroundColor: fold.paper2 }]}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${Math.min(100, Math.max(0, completenessPercent))}%`,
              backgroundColor: fold.sage,
            },
          ]}
        />
      </View>
    </>
  );

  if (embedded) {
    return <View>{body}</View>;
  }

  return <View style={[styles.card, cardSurface]}>{body}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 11,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: { fontSize: 12, fontWeight: '700' },
  cardHint: { fontSize: 10 },
  nudgeBanner: {
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    gap: 4,
  },
  nudgeReason: { fontSize: 12, lineHeight: 18, fontWeight: '600' },
  nudgeExample: { fontSize: 11, lineHeight: 16 },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 7,
  },
  chip: {
    minHeight: 22,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 11, fontWeight: '700' },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});
