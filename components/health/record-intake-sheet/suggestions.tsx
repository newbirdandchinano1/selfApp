import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { AI_TIPS, PHOTO_LABEL_TIPS, PHOTO_TIPS, UNIT_HINTS } from './constants';
import { getManualMeta } from './helpers';
import { RecentPhotoThumb } from './motion-parts';
import { styles } from './styles';
import type {
  ManualIntakeType,
  PhotoScanMode,
  RecordIntakeRecentManual,
  RecordIntakeRecentPhoto,
} from './types';

type ThemeLike = {
  ink: string;
  inkSoft: string;
  muted: string;
  faint: string;
  card: string;
  cardMuted: string;
  line: string;
  pine: string;
  sage: string;
};

type NutrientsLike = {
  hydration: string;
  protein: string;
  carbohydrate: string;
  calories: string;
};

/** 搜索建议：最近常用短语 */
export function RecordIntakeRecentPhrases({
  phrases,
  hh,
  onAppend,
}: {
  phrases: string[];
  hh: ThemeLike;
  onAppend: (phrase: string) => void;
}) {
  if (phrases.length === 0) return null;
  return (
    <View style={styles.helperBlock}>
      <Text style={[styles.helperTitle, { color: hh.ink }]}>最近常用</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {phrases.map((phrase) => (
          <Pressable
            key={phrase}
            onPress={() => onAppend(phrase)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: hh.card,
                borderColor: hh.line,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <Text style={[styles.chipText, { color: hh.inkSoft }]}>{phrase}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** AI 记录小贴士 */
export function RecordIntakeAiTips({ hh }: { hh: ThemeLike }) {
  return (
    <View style={[styles.tipsCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
      <Text style={[styles.helperTitle, { color: hh.ink }]}>AI 记录小贴士</Text>
      {AI_TIPS.map((tip) => (
        <View key={tip.label} style={[styles.tipRow, { borderTopColor: hh.line }]}>
          <Text style={[styles.tipLabel, { color: hh.inkSoft }]}>{tip.label}</Text>
          <Text style={[styles.tipExample, { color: hh.muted }]}>{tip.example}</Text>
        </View>
      ))}
    </View>
  );
}

/** 拍照拍摄建议 */
export function RecordIntakePhotoTips({
  hh,
  photoScanMode,
}: {
  hh: ThemeLike;
  photoScanMode: PhotoScanMode;
}) {
  return (
    <View style={[styles.tipsCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
      <View style={styles.todayHeader}>
        <Text style={[styles.helperTitle, { color: hh.ink, marginBottom: 0 }]}>拍摄建议</Text>
        <Text style={[styles.todayHint, { color: hh.faint }]}>
          {photoScanMode === 'label' ? '读表更准' : '识别率更高'}
        </Text>
      </View>
      {(photoScanMode === 'label' ? PHOTO_LABEL_TIPS : PHOTO_TIPS).map((tip) => (
        <View key={tip.label} style={[styles.tipRow, { borderTopColor: hh.line }]}>
          <Text style={[styles.tipLabel, { color: hh.inkSoft }]}>{tip.label}</Text>
          <Text style={[styles.tipExample, { color: hh.muted }]}>{tip.detail}</Text>
        </View>
      ))}
    </View>
  );
}

/** 最近拍照建议列表 */
export function RecordIntakeRecentPhotos({
  items,
  hh,
  onAgain,
}: {
  items: RecordIntakeRecentPhoto[];
  hh: ThemeLike;
  onAgain: (item: RecordIntakeRecentPhoto) => void;
}) {
  if (items.length === 0) return null;
  return (
    <View style={[styles.tipsCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
      <View style={styles.todayHeader}>
        <Text style={[styles.helperTitle, { color: hh.ink, marginBottom: 0 }]}>最近拍照</Text>
        <Text style={[styles.todayHint, { color: hh.faint }]}>可再次识别</Text>
      </View>
      {items.map((item) => (
        <View key={item.id} style={[styles.recentPhotoRow, { borderTopColor: hh.line }]}>
          <RecentPhotoThumb uri={item.imageUri} />
          <View style={styles.recentPhotoMeta}>
            <Text style={[styles.recentPhotoTitle, { color: hh.ink }]} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={[styles.recentPhotoSub, { color: hh.muted }]}>
              {item.timeLabel}
              {item.caloriesLabel ? ` · ${item.caloriesLabel}` : ''}
            </Text>
          </View>
          <Pressable
            onPress={() => onAgain(item)}
            style={({ pressed }) => [
              styles.againBtn,
              {
                backgroundColor: hh.cardMuted,
                borderColor: hh.line,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <Text style={[styles.againBtnText, { color: hh.pine }]}>再来一次</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

/** 单位换算提示 */
export function RecordIntakeUnitHints({ hh }: { hh: ThemeLike }) {
  return (
    <View style={styles.helperBlock}>
      <View style={styles.labelRow}>
        <Text style={[styles.sectionLabel, { color: hh.ink }]}>单位换算</Text>
        <Text style={[styles.sectionHint, { color: hh.faint }]}>常用参照</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {UNIT_HINTS.map((hint) => (
          <View key={hint} style={[styles.chip, { backgroundColor: hh.card, borderColor: hh.line }]}>
            <Text style={[styles.chipText, { color: hh.muted }]}>{hint}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** 最近手动记录建议 */
export function RecordIntakeRecentManuals({
  items,
  hh,
  nutrients,
  waterCupMl,
  onReuse,
}: {
  items: RecordIntakeRecentManual[];
  hh: ThemeLike;
  nutrients: NutrientsLike;
  waterCupMl?: number | null;
  onReuse: (item: RecordIntakeRecentManual) => void;
}) {
  if (items.length === 0) return null;
  return (
    <View style={[styles.tipsCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
      <View style={styles.todayHeader}>
        <Text style={[styles.helperTitle, { color: hh.ink, marginBottom: 0 }]}>最近手动记录</Text>
        <Text style={[styles.todayHint, { color: hh.faint }]}>点一下复用</Text>
      </View>
      {items.map((item) => {
        const meta = getManualMeta(item.type, waterCupMl);
        const accent =
          item.type === 'hydration'
            ? nutrients.hydration
            : item.type === 'protein'
              ? nutrients.protein
              : item.type === 'carbohydrate'
                ? nutrients.carbohydrate
                : nutrients.calories;
        return (
          <Pressable
            key={item.id}
            onPress={() => onReuse(item)}
            style={({ pressed }) => [
              styles.recentManualRow,
              { borderTopColor: hh.line, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <View style={[styles.recentManualIcon, { backgroundColor: `${accent}22` }]}>
              <MaterialIcons name={meta.icon} size={18} color={accent} />
            </View>
            <View style={styles.recentPhotoMeta}>
              <Text style={[styles.recentPhotoTitle, { color: hh.ink }]}>
                {item.label} · {item.amountLabel}
              </Text>
              <Text style={[styles.recentPhotoSub, { color: hh.muted }]}>{item.timeLabel}</Text>
            </View>
            <MaterialIcons name="replay" size={18} color={hh.sage} />
          </Pressable>
        );
      })}
    </View>
  );
}

export type { ManualIntakeType };
