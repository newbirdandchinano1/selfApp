/**
 * 我的页 · 身体与档案（1.E.1）：体征网格、体重柱图、档案摘要。纯展示。
 */
import { AppIcon } from '@/components/ui/app-icon';
import { foldFonts } from '@/constants/review-fold-theme';
import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';

type WeightPoint = { ymd: string; weight_kg: number };

function formatWeightRecordLabel(ymd: string | null): string {
  if (!ymd || ymd.length < 10) return '暂无记录';
  const m = Number(ymd.slice(5, 7));
  const day = Number(ymd.slice(8, 10));
  return `最近记录 ${m}月${day}日`;
}

/** 体重柱生长（设计稿 sparkGrow，35ms 错峰） */
function WeightSparkline({ points, animate }: { points: WeightPoint[]; animate: boolean }) {
  const { fold } = useFoldTheme();
  const progress = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 650,
      delay: 160,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, progress, points.length]);

  if (points.length < 2) {
    return (
      <View style={[styles.sparkEmpty, { backgroundColor: fold.paper2 }]}>
        <Text style={{ color: fold.faint, fontSize: 11 }}>
          {points.length === 1 ? '再记一次即可看趋势' : '保存体重后开始记录趋势'}
        </Text>
      </View>
    );
  }

  const values = points.map((p) => p.weight_kg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.1, max - min);
  const last = points.length - 1;

  return (
    <View style={styles.sparkRow}>
      {points.map((p, i) => {
        const ratio = (p.weight_kg - min) / span;
        const targetH = 6 + ratio * 28;
        const height = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [2, targetH],
        });
        const isNow = i === last;
        return (
          <View key={p.ymd} style={styles.sparkBarWrap}>
            <Animated.View
              style={[
                styles.sparkBar,
                {
                  height,
                  backgroundColor: isNow ? fold.pine2 : fold.sage,
                  opacity: isNow ? 1 : 0.55 + ratio * 0.35,
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

export type ProfileBodyPaneProps = {
  heightText: string;
  weightText: string;
  bmiText: string;
  ageText: string;
  weightDeltaLabel: string;
  pointsLength: number;
  points: WeightPoint[];
  lastRecordYmd: string | null;
  animate: boolean;
  onEditBody: () => void;
  onOpenWeightComment: () => void;
  onEditBasic: () => void;
  archive: {
    goal?: string | null;
    lifestyle?: string | null;
    workoutDaysLabel?: string | null;
    personaFilled?: boolean;
    personaCharCount?: number;
    dietaryEmpty?: boolean;
    dietarySummary?: string | null;
  } | null;
};

export function ProfileBodyPane({
  heightText,
  weightText,
  bmiText,
  ageText,
  weightDeltaLabel,
  pointsLength,
  points,
  lastRecordYmd,
  animate,
  onEditBody,
  onOpenWeightComment,
  onEditBasic,
  archive,
}: ProfileBodyPaneProps) {
  const { fold } = useFoldTheme();
  const cardSurface = {
    backgroundColor: fold.card,
    borderColor: fold.line,
  } as const;

  const archiveGoal = archive?.goal && archive.goal !== '无' ? archive.goal : '未设置';

  return (
    <>
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionKicker, { color: fold.muted }]}>身体与档案</Text>
        <Text style={[styles.sectionHint, { color: fold.faint }]}>体征与画像，按需完善</Text>
      </View>
      <Pressable
        onPress={onEditBody}
        accessibilityRole="button"
        accessibilityLabel="身体数据，进入体征"
        style={({ pressed }) => [
          styles.card,
          cardSurface,
          { opacity: pressed ? 0.94 : 1 },
        ]}>
        <View style={[styles.rowBetween, { marginBottom: 6 }]}>
          <Text style={[styles.cardTitle, { color: fold.ink2 }]}>身体数据</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {pointsLength >= 1 ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onOpenWeightComment();
                }}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.insightChip,
                  {
                    borderColor: fold.line,
                    backgroundColor: fold.paper2,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}>
                <AppIcon name="auto-awesome" size={11} color={fold.pine} />
                <Text style={[styles.insightChipText, { color: fold.pine }]}>短评</Text>
              </Pressable>
            ) : null}
            <Text style={[styles.cardHint, { color: fold.faint }]}>进入体征 ›</Text>
          </View>
        </View>
        <View style={styles.bodyGrid}>
          {[
            { v: heightText, u: '身高 cm' },
            { v: weightText, u: '体重 kg' },
            { v: bmiText, u: 'BMI' },
            { v: ageText, u: '年龄' },
          ].map((cell) => (
            <View key={cell.u} style={[styles.bodyCell, { backgroundColor: fold.paper2 }]}>
              <Text style={[styles.bodyNum, { color: fold.pine, fontFamily: foldFonts.mono }]}>
                {cell.v}
              </Text>
              <Text style={[styles.bodyUnit, { color: fold.muted }]}>{cell.u}</Text>
            </View>
          ))}
        </View>
        <WeightSparkline points={points} animate={animate} />
        <View style={styles.miniNote}>
          <AppIcon name="insights" size={12} color={fold.muted} />
          <Text style={[styles.miniNoteText, { color: fold.muted }]}>
            近 30 天{' '}
            <Text style={{ color: fold.pine2, fontWeight: '700' }}>{weightDeltaLabel}</Text>
            {' · '}
            {formatWeightRecordLabel(lastRecordYmd ?? null)}
          </Text>
        </View>
      </Pressable>
      <Pressable
        onPress={onEditBasic}
        accessibilityRole="button"
        accessibilityLabel="档案摘要，点击编辑资料"
        style={({ pressed }) => [
          styles.card,
          cardSurface,
          { opacity: pressed ? 0.94 : 1 },
        ]}>
        <View style={[styles.rowBetween, { marginBottom: 5 }]}>
          <Text style={[styles.cardTitle, { color: fold.ink2 }]}>档案摘要</Text>
          <Text style={[styles.cardHint, { color: fold.faint }]}>点击编辑资料 ›</Text>
        </View>
        <View style={styles.sumGrid}>
          <View style={[styles.sumItem, { backgroundColor: fold.paper2 }]}>
            <Text style={[styles.sumKey, { color: fold.ink2 }]}>目标</Text>
            <Text style={[styles.sumVal, { color: fold.muted }]} numberOfLines={1}>
              {archiveGoal}
            </Text>
          </View>
          <View style={[styles.sumItem, { backgroundColor: fold.paper2 }]}>
            <Text style={[styles.sumKey, { color: fold.ink2 }]}>生活习惯</Text>
            <Text style={[styles.sumVal, { color: fold.muted }]} numberOfLines={1}>
              {archive?.lifestyle ?? '未设置'}
            </Text>
          </View>
          <View style={[styles.sumItem, { backgroundColor: fold.paper2 }]}>
            <Text style={[styles.sumKey, { color: fold.ink2 }]}>健身日</Text>
            <Text style={[styles.sumVal, { color: fold.muted }]} numberOfLines={1}>
              {archive?.workoutDaysLabel ?? '未设置'}
            </Text>
          </View>
          <View style={[styles.sumItem, { backgroundColor: fold.paper2 }]}>
            <Text style={[styles.sumKey, { color: fold.ink2 }]}>人物画像</Text>
            <Text style={[styles.sumVal, { color: fold.muted }]} numberOfLines={1}>
              {archive?.personaFilled ? `已填写 · ${archive.personaCharCount} 字` : '未填写'}
            </Text>
          </View>
        </View>
        <View style={[styles.sumItem, { backgroundColor: fold.paper2, marginTop: 5 }]}>
          <Text style={[styles.sumKey, { color: fold.ink2 }]}>饮食偏好</Text>
          <Text style={[styles.sumVal, { color: fold.muted }]} numberOfLines={2}>
            {archive?.dietaryEmpty ? '未设置' : archive?.dietarySummary ?? '未设置'}
          </Text>
        </View>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 4,
    paddingTop: 10,
    marginBottom: -2,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  sectionHint: {
    fontSize: 10,
    fontWeight: '500',
  },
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
  insightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  insightChipText: { fontSize: 10, fontWeight: '800' },
  bodyGrid: {
    flexDirection: 'row',
    gap: 5,
  },
  bodyCell: {
    flex: 1,
    borderRadius: 9,
    paddingVertical: 6,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  bodyNum: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 18,
  },
  bodyUnit: { fontSize: 9, marginTop: 2 },
  sparkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 34,
    marginTop: 8,
  },
  sparkBarWrap: {
    flex: 1,
    height: 34,
    justifyContent: 'flex-end',
  },
  sparkBar: {
    width: '100%',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    minHeight: 2,
  },
  sparkEmpty: {
    marginTop: 8,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniNote: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniNoteText: { fontSize: 11, flex: 1 },
  sumGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  sumItem: {
    width: '48%',
    flexGrow: 1,
    minWidth: '46%',
    borderRadius: 9,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  sumKey: { fontSize: 11, fontWeight: '700' },
  sumVal: { fontSize: 11, marginTop: 2 },
});
