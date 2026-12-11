/**
 * 折页 · 预算调整弹层 — 对齐 `finance-screens/财务APP-设计稿.html` 21
 * 环形重算 · 滑杆联动 · 预扣明细 · 弹簧弹层（380ms / 遮罩 280ms）
 */
import {
  FinanceFoldSheetChrome,
  FinanceFoldSheetHead,
} from '@/components/finance/finance-fold-record-sheet';
import {
  FOLD_MOTION_EASE,
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import {
  financeFoldFonts,
  type FinanceFoldPalette,
} from '@/constants/finance-fold-theme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import Reanimated from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** 预算刷新日可选 1–31（与定时支出「每月日期」一致） */
const REFRESH_DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => i + 1);

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function normalizeRefreshDay(raw: number) {
  return Math.min(31, Math.max(1, Math.floor(Number.isFinite(raw) ? raw : 1) || 1));
}

function formatMoney0(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  return `¥${Math.round(safe).toLocaleString('zh-CN')}`;
}

function formatMoney2(n: number) {
  const abs = Math.abs(n);
  return `¥${abs.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 预算滑杆：按轨道位置连续映射；区间由净资产固定，拖动中不变。 */
function BudgetSlider({
  value,
  min,
  max,
  onChange,
  trackColor,
  fillColors,
  thumbBorder,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  trackColor: string;
  fillColors: [string, string];
  thumbBorder: string;
}) {
  const widthRef = useRef(1);
  const minRef = useRef(min);
  const maxRef = useRef(max);
  minRef.current = min;
  maxRef.current = max;

  const setFromX = useCallback(
    (x: number) => {
      const width = widthRef.current;
      if (width <= 0) return;
      const lo = minRef.current;
      const hi = maxRef.current;
      if (hi <= lo) {
        onChange(lo);
        return;
      }
      const ratio = clamp(x / width, 0, 1);
      const raw = lo + ratio * (hi - lo);
      // 1 元步进
      onChange(Math.round(raw));
    },
    [onChange],
  );

  // minDistance(0)：按下即激活，才能连续跟手；勿再叠 Tap（会变成点一下跳一截）
  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      runOnJS(setFromX)(e.x);
    })
    .onUpdate((e) => {
      runOnJS(setFromX)(e.x);
    });
  const ratio = max > min ? clamp((value - min) / (max - min), 0, 1) : 0;

  return (
    <GestureDetector gesture={pan}>
      <Reanimated.View
        style={styles.sliderHit}
        onLayout={(e) => {
          widthRef.current = Math.max(1, e.nativeEvent.layout.width);
        }}>
        <View style={[styles.sliderTrack, { backgroundColor: trackColor }]}>
          <View
            style={[
              styles.sliderFill,
              {
                width: `${ratio * 100}%`,
                backgroundColor: fillColors[0],
              },
            ]}
          />
          <View
            style={[
              styles.sliderThumb,
              {
                left: `${ratio * 100}%`,
                borderColor: thumbBorder,
              },
            ]}
          />
        </View>
      </Reanimated.View>
    </GestureDetector>
  );
}

/** 首次 760ms count-up；之后跟手更新。点击可手输，提交时钳在 [min, max]。 */
function BudgetAmountDisplay({
  value,
  animate,
  color,
  mono,
  min,
  max,
  editingEnabled,
  onChange,
}: {
  value: number;
  animate: boolean;
  color: string;
  mono: string;
  min: number;
  max: number;
  editingEnabled: boolean;
  onChange: (next: number) => void;
}) {
  const [display, setDisplay] = useState(animate ? 0 : value);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const entered = useRef(false);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!editingEnabled) setEditing(false);
  }, [editingEnabled]);

  useEffect(() => {
    if (editing) return;
    if (!animate) {
      setDisplay(value);
      entered.current = true;
      return;
    }
    if (!entered.current) {
      entered.current = true;
      anim.setValue(0);
      setDisplay(0);
      const id = anim.addListener(({ value: v }) => setDisplay(v));
      const runner = Animated.timing(anim, {
        toValue: value,
        duration: 760,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: false,
      });
      runner.start(() => anim.removeListener(id));
      return () => {
        anim.removeListener(id);
        runner.stop();
      };
    }
    setDisplay(value);
  }, [animate, anim, editing, value]);

  const commitEdit = useCallback(() => {
    const parsed = parseFloat(draft.replace(/,/g, '').replace(/¥/g, '').trim());
    const fallback = Number.isFinite(value) ? value : min;
    const next = Number.isFinite(parsed)
      ? clamp(Math.round(parsed), min, max)
      : clamp(Math.round(fallback), min, max);
    onChange(next);
    setEditing(false);
  }, [draft, max, min, onChange, value]);

  if (editing) {
    return (
      <TextInput
        value={draft}
        onChangeText={setDraft}
        keyboardType="number-pad"
        returnKeyType="done"
        autoFocus
        selectTextOnFocus
        onBlur={commitEdit}
        onSubmitEditing={commitEdit}
        style={[styles.heroAmount, styles.heroAmountInput, { color, fontFamily: mono }]}
        accessibilityLabel="输入预算金额"
      />
    );
  }

  return (
    <Pressable
      onPress={() => {
        if (!editingEnabled) return;
        setDraft(String(Math.round(Number.isFinite(value) ? value : 0)));
        setEditing(true);
      }}
      accessibilityRole="button"
      accessibilityLabel="点击编辑预算金额"
      accessibilityHint={max > min ? `可输入 ${min} 到 ${max} 之间的整数` : '当前无法上调'}>
      <Text style={[styles.heroAmount, { color, fontFamily: mono }]}>{formatMoney0(display)}</Text>
    </Pressable>
  );
}

function TodayAvailableRing({
  pct,
  amountLabel,
  animate,
  ff,
  fonts,
}: {
  pct: number;
  amountLabel: string;
  animate: boolean;
  ff: FinanceFoldPalette;
  fonts: typeof financeFoldFonts;
}) {
  const size = 92;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = clamp(pct, 0, 1);
  const progress = useRef(new Animated.Value(animate ? 0 : p)).current;
  const drawnOnce = useRef(false);

  useEffect(() => {
    if (!animate) {
      progress.setValue(p);
      drawnOnce.current = true;
      return;
    }
    // 首次入场 1.05s 描边；拖动滑杆时仅短补间，不重新入场
    const first = !drawnOnce.current;
    if (first) {
      drawnOnce.current = true;
      progress.setValue(0);
    }
    const anim = Animated.timing(progress, {
      toValue: p,
      duration: first ? 1050 : 220,
      delay: first ? 180 : 0,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, p, progress]);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={ff.line2}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={ff.amber}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c}`}
          strokeDashoffset={progress.interpolate({
            inputRange: [0, 1],
            outputRange: [c, 0],
          })}
          strokeLinecap="round"
        />
      </Svg>
      <View style={styles.ringCenter}>
        <Text style={[styles.ringValue, { color: ff.pine, fontFamily: fonts.mono }]} numberOfLines={1}>
          {amountLabel}
        </Text>
        <Text style={[styles.ringLabel, { color: ff.muted }]}>今日可用</Text>
      </View>
    </View>
  );
}

export type FinanceFoldBudgetSheetProps = {
  visible: boolean;
  ff: FinanceFoldPalette;
  isDark: boolean;
  paddingBottom: number;
  maxHeight: number;
  /** 弹层标题月/周期文案，如「本月」 */
  scopeLabel: string;
  budgetAmount: number;
  /** 滑杆上限：当前净资产（≤0 时滑杆不可上调） */
  netWorthAmount: number;
  /** 预算周期刷新日草稿（1–31），保存时一并写入 */
  refreshDay: number;
  onChangeRefreshDay: (day: number) => void;
  budgetUsedAmount: number;
  budgetUsedPercent: number;
  todayAvailable: number;
  todayRingPct: number;
  scheduledDeduction: number;
  /** 是否已配置本月预算（用于「可撤销」） */
  hasSavedBudget: boolean;
  aiHint: string;
  /** AI 建议本周期预算（可选） */
  aiSuggestLoading?: boolean;
  onAiSuggest?: () => void;
  /** 刷新日自动 AI 设预算（默认关） */
  aiAutoApplyEnabled?: boolean;
  onToggleAiAutoApply?: () => void;
  onClose: () => void;
  onChangeBudget: (amount: number) => void;
  onManageScheduled: () => void;
  onReset: () => void;
  onSave: () => void;
};

export function FinanceFoldBudgetSheet({
  visible,
  ff,
  isDark,
  paddingBottom,
  maxHeight,
  scopeLabel,
  budgetAmount,
  netWorthAmount,
  refreshDay,
  onChangeRefreshDay,
  budgetUsedAmount,
  budgetUsedPercent,
  todayAvailable,
  todayRingPct,
  scheduledDeduction,
  hasSavedBudget,
  aiHint,
  aiSuggestLoading = false,
  onAiSuggest,
  aiAutoApplyEnabled = false,
  onToggleAiAutoApply,
  onClose,
  onChangeBudget,
  onManageScheduled,
  onReset,
  onSave,
}: FinanceFoldBudgetSheetProps) {
  const { animate } = useFoldMotionGate();
  const fonts = financeFoldFonts;
  const [refreshDayPickerOpen, setRefreshDayPickerOpen] = useState(false);
  const safeRefreshDay = normalizeRefreshDay(refreshDay);

  useEffect(() => {
    if (!visible) setRefreshDayPickerOpen(false);
  }, [visible]);

  // 上限固定为当前净资产，不随拖动值变化，避免正反馈与「点一下跳一截」
  const sliderBounds = useMemo(() => {
    const max = Math.max(0, Number.isFinite(netWorthAmount) ? Math.round(netWorthAmount) : 0);
    return { min: 0, max };
  }, [netWorthAmount]);
  const handleSliderChange = useCallback(
    (next: number) => {
      const amount = Number.isFinite(next) ? next : 0;
      onChangeBudget(clamp(amount, sliderBounds.min, sliderBounds.max));
    },
    [onChangeBudget, sliderBounds.max, sliderBounds.min],
  );

  const suggestLo = Math.round(sliderBounds.max * 0.5);
  const suggestHi = Math.round(sliderBounds.max * 0.7);
  const chipIdle = isDark ? 'rgba(235,219,189,0.08)' : '#F3EEE4';
  const chipBorder = isDark ? 'rgba(235,219,189,0.16)' : '#E7E1D5';

  if (!visible) return null;

  return (
    <FinanceFoldSheetChrome
      ff={ff}
      isDark={isDark}
      paddingBottom={paddingBottom}
      maxHeight={maxHeight}
      marginBottom={0}
      onClose={onClose}
      style={styles.sheet}>
      <FinanceFoldSheetHead
        ff={ff}
        fonts={fonts}
        title={`调整${scopeLabel}预算`}
        subtitle="调高或调低都会实时更新「今日可用」。"
        onClose={onClose}
      />

      <FoldRiseIn animate={animate} index={0} staggerMs={45} fromY={11} delayMs={80}>
        <View style={styles.heroRow}>
          <TodayAvailableRing
            pct={todayRingPct}
            amountLabel={formatMoney0(todayAvailable)}
            animate={animate}
            ff={ff}
            fonts={fonts}
          />
          <View style={styles.heroCopy}>
            <Text style={[styles.heroKicker, { color: ff.muted }]}>
              {scopeLabel}预算 · 点按可编辑
            </Text>
            {/* 入场用 count-up；拖动/手输时只同步数字，不重新入场 */}
            <BudgetAmountDisplay
              value={budgetAmount}
              animate={animate}
              color={ff.pine}
              mono={fonts.mono}
              min={sliderBounds.min}
              max={sliderBounds.max}
              editingEnabled={visible}
              onChange={handleSliderChange}
            />
            <Text style={[styles.heroUsed, { color: ff.muted }]}>
              已用 {formatMoney2(budgetUsedAmount)} · {Math.round(budgetUsedPercent)}%
            </Text>
          </View>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={1} staggerMs={45} fromY={8} delayMs={80}>
        <View style={styles.sliderLabels}>
          <Text style={[styles.sliderEdge, { color: ff.faint, fontFamily: fonts.mono }]}>
            {formatMoney0(sliderBounds.min)}
          </Text>
          <Text style={[styles.sliderHint, { color: ff.faint }]}>
            {sliderBounds.max > 0
              ? `建议 ${formatMoney0(suggestLo)} – ${formatMoney0(suggestHi)} · 上限净资产`
              : '净资产为 0，无法上调预算'}
          </Text>
          <Text style={[styles.sliderEdge, { color: ff.faint, fontFamily: fonts.mono }]}>
            {formatMoney0(sliderBounds.max)}
          </Text>
        </View>
        <BudgetSlider
          value={clamp(
            Number.isFinite(budgetAmount) ? budgetAmount : 0,
            sliderBounds.min,
            sliderBounds.max,
          )}
          min={sliderBounds.min}
          max={sliderBounds.max}
          onChange={handleSliderChange}
          trackColor={isDark ? 'rgba(235,219,189,0.14)' : '#E7E1D5'}
          fillColors={['#D8A35E', '#E8C68F']}
          thumbBorder="#D08E40"
        />
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={2} staggerMs={45} fromY={8} delayMs={100}>
        <Pressable
          onPress={() => setRefreshDayPickerOpen((open) => !open)}
          style={({ pressed }) => [
            styles.formRow,
            { borderBottomColor: refreshDayPickerOpen ? 'transparent' : ff.line },
            pressed && { opacity: 0.75 },
          ]}
          accessibilityRole="button"
          accessibilityState={{ expanded: refreshDayPickerOpen }}
          accessibilityLabel={`预算刷新日，当前每月 ${safeRefreshDay} 日`}>
          <View style={styles.refreshDayTextCol}>
            <Text style={[styles.formLabel, { color: ff.muted }]}>预算刷新日</Text>
            <Text style={[styles.refreshDayHint, { color: ff.faint }]}>
              每月 {safeRefreshDay} 日起算新周期
              {safeRefreshDay === 1 ? '（自然月）' : ''}
            </Text>
          </View>
          <View style={styles.formRight}>
            <Text style={[styles.formValue, { color: ff.ink, fontFamily: fonts.mono }]}>
              每月 {safeRefreshDay} 日
            </Text>
            <MaterialIcons
              name={refreshDayPickerOpen ? 'expand-less' : 'expand-more'}
              size={18}
              color={ff.faint}
            />
          </View>
        </Pressable>
        {refreshDayPickerOpen ? (
          <View style={[styles.refreshDayGridWrap, { borderBottomColor: ff.line }]}>
            <View style={styles.refreshDayGrid}>
              {REFRESH_DAY_OPTIONS.map((day) => {
                const active = day === safeRefreshDay;
                return (
                  <Pressable
                    key={day}
                    onPress={() => {
                      onChangeRefreshDay(day);
                      setRefreshDayPickerOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.refreshDayChip,
                      {
                        backgroundColor: active ? ff.pine : chipIdle,
                        borderColor: active ? ff.pine : chipBorder,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`每月 ${day} 日`}>
                    <Text
                      style={[
                        styles.refreshDayChipText,
                        { color: active ? ff.onPine : ff.muted, fontFamily: fonts.mono },
                      ]}>
                      {day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
        <Pressable
          onPress={onManageScheduled}
          style={({ pressed }) => [styles.formRow, { borderBottomColor: ff.line }, pressed && { opacity: 0.75 }]}
          accessibilityRole="button"
          accessibilityLabel="管理定时支出预扣">
          <Text style={[styles.formLabel, { color: ff.muted }]}>定时支出已预扣</Text>
          <View style={styles.formRight}>
            <Text style={[styles.formValue, { color: ff.ink, fontFamily: fonts.mono }]}>
              {formatMoney0(scheduledDeduction)}
            </Text>
            <MaterialIcons name="chevron-right" size={16} color={ff.faint} />
          </View>
        </Pressable>
        <Pressable
          onPress={hasSavedBudget ? onReset : undefined}
          disabled={!hasSavedBudget}
          style={({ pressed }) => [
            styles.formRow,
            { borderBottomColor: 'transparent' },
            pressed && hasSavedBudget && { opacity: 0.75 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={hasSavedBudget ? '撤销本月预算调整' : undefined}>
          <Text style={[styles.formLabel, { color: ff.muted }]}>{scopeLabel}已有预算调整</Text>
          <Text style={[styles.formMuted, { color: ff.faint }]}>
            {hasSavedBudget ? '已设置 · 可撤销' : '尚未设置'}
          </Text>
        </Pressable>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={3} staggerMs={45} fromY={8} delayMs={120}>
        <View style={styles.aiBlock}>
          <View style={styles.aiLine}>
            <MaterialIcons name="auto-awesome" size={14} color={ff.amber} />
            <Text style={[styles.aiText, { color: ff.muted }]}>{aiHint}</Text>
          </View>
          {onAiSuggest ? (
            <Pressable
              onPress={onAiSuggest}
              disabled={aiSuggestLoading}
              style={({ pressed }) => [
                styles.aiSuggestBtn,
                {
                  borderColor: ff.line,
                  backgroundColor: isDark ? ff.paper2 : ff.paper,
                  opacity: aiSuggestLoading ? 0.65 : pressed ? 0.85 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="AI 建议本周期预算">
              <MaterialIcons name="auto-awesome" size={14} color={ff.amber} />
              <Text style={[styles.aiSuggestText, { color: ff.pine }]}>
                {aiSuggestLoading ? 'AI 建议中…' : 'AI 建议本周期预算'}
              </Text>
            </Pressable>
          ) : null}
          {onToggleAiAutoApply ? (
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: aiAutoApplyEnabled }}
              accessibilityLabel="刷新日自动用 AI 设置本周期预算"
              onPress={onToggleAiAutoApply}
              style={[styles.aiAutoRow, { borderTopColor: ff.line }]}>
              <View style={styles.aiAutoTextCol}>
                <Text style={[styles.aiAutoTitle, { color: ff.ink }]}>刷新日自动设预算</Text>
                <Text style={[styles.aiAutoHint, { color: ff.faint }]}>
                  打开后，在预算刷新日进入财务页时自动请求并写入本周期基数
                </Text>
              </View>
              <Switch
                value={aiAutoApplyEnabled}
                pointerEvents="none"
                trackColor={{ false: ff.line2, true: ff.pine }}
                thumbColor={ff.card}
              />
            </Pressable>
          ) : null}
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={4} staggerMs={45} fromY={10} delayMs={140}>
        <View style={styles.actions}>
          <Pressable
            onPress={onManageScheduled}
            style={({ pressed }) => [
              styles.ghostBtn,
              {
                backgroundColor: isDark ? ff.paper2 : ff.paper,
                borderColor: ff.line,
              },
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="管理定时支出">
            <MaterialIcons name="event-repeat" size={16} color={ff.pine} />
            <Text style={[styles.ghostText, { color: ff.pine }]}>管理</Text>
          </Pressable>
          <Pressable
            onPress={onSave}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: ff.pine },
              pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="保存新预算">
            <Text style={[styles.primaryText, { color: ff.onPine }]}>保存新预算</Text>
          </Pressable>
        </View>
      </FoldRiseIn>
    </FinanceFoldSheetChrome>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: 16,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 8,
    marginBottom: 14,
  },
  heroCopy: { flex: 1, minWidth: 0 },
  heroKicker: { fontSize: 11 },
  heroAmount: { fontSize: 26, fontWeight: '750', marginTop: 2, letterSpacing: -0.4 },
  heroAmountInput: {
    padding: 0,
    margin: 0,
    minWidth: 120,
  },
  heroUsed: { fontSize: 11, marginTop: 4 },
  ringCenter: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  ringValue: { fontSize: 15, fontWeight: '750' },
  ringLabel: { fontSize: 10, marginTop: 1 },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sliderEdge: { fontSize: 10 },
  sliderHint: { fontSize: 10 },
  sliderHit: { height: 28, justifyContent: 'center', marginBottom: 10 },
  sliderTrack: { height: 5, borderRadius: 4, overflow: 'visible', position: 'relative' },
  sliderFill: { height: '100%', borderRadius: 4 },
  sliderThumb: {
    position: 'absolute',
    top: '50%',
    width: 15,
    height: 15,
    marginLeft: -7.5,
    marginTop: -7.5,
    borderRadius: 8,
    backgroundColor: '#FFFCF5',
    borderWidth: 2,
    shadowColor: '#322A1E',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  formLabel: { fontSize: 13 },
  formRight: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  formValue: { fontSize: 13, fontWeight: '650' },
  formMuted: { fontSize: 13, fontWeight: '500' },
  refreshDayTextCol: { flex: 1, minWidth: 0, gap: 2, paddingRight: 8 },
  refreshDayHint: { fontSize: 11, lineHeight: 15 },
  refreshDayGridWrap: {
    paddingBottom: 12,
    marginBottom: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  refreshDayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  refreshDayChip: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshDayChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  aiBlock: {
    marginTop: 4,
    marginBottom: 4,
    gap: 8,
  },
  aiLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  aiText: { flex: 1, fontSize: 12, lineHeight: 18 },
  aiSuggestBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  aiSuggestText: { fontSize: 12, fontWeight: '700' },
  aiAutoRow: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  aiAutoTextCol: { flex: 1, minWidth: 0, gap: 2 },
  aiAutoTitle: { fontSize: 13, fontWeight: '650' },
  aiAutoHint: { fontSize: 11, lineHeight: 15 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  ghostBtn: {
    width: 84,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  ghostText: { fontSize: 13, fontWeight: '700' },
  primaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: 14, fontWeight: '750' },
});
