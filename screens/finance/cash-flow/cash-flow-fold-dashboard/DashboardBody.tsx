import {
  FoldCountUpText,
  FoldRiseIn,
} from '@/hooks/fold-motion';
import {
  buildCashFlowAiSummaryText,
  computeCashFlowAiFingerprint,
  type CashFlowMetrics,
} from '@/hooks/bridges/cash-flow/cash-flow-metrics';
import type { CashFlowState } from '@/lib/repositories/cash-flow/cash-flow.types';
import { analyzeCashFlowDashboardFromText } from '@/hooks/bridges/zhipu-image-parse';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from 'react-native';

import {
  CASH_FLOW_AI_CACHE_KEY,
  formatCompactK,
  formatMoney,
  formatSignedMoney,
  mono,
  type NavTab,
} from './helpers';
import { styles } from './styles';
import {
  CashFlowSankey,
  CoverageForecastBars,
  CoverageTrack,
  FreedomGauge,
  HealthScoreTag,
} from './widgets';

export function DashboardBody({
  state,
  metrics,
  onNavigate,
  animate,
}: {
  state: CashFlowState;
  metrics: CashFlowMetrics;
  onNavigate: (tab: NavTab) => void;
  animate: boolean;
}) {
  const fp01 = Math.min(1, Math.max(0, metrics.freedomProgress / 100));
  const savingsRate =
    metrics.totalIncome > 0 ? (metrics.freeCashFlow / metrics.totalIncome) * 100 : 0;
  const gapToFreedom = Math.max(0, state.necessaryExpenses - metrics.totalPassiveIncome);
  const now = new Date();

  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiRefreshTick, setAiRefreshTick] = useState(0);
  const forceAiRefreshRef = useRef(false);
  const aiRequestId = useRef(0);

  const aiFingerprint = useMemo(() => computeCashFlowAiFingerprint(state, metrics), [state, metrics]);
  const aiSummaryText = useMemo(() => buildCashFlowAiSummaryText(state, metrics), [state, metrics]);

  const onRefreshAiAdvice = useCallback(() => {
    forceAiRefreshRef.current = true;
    setAiLoading(true);
    setAiError(null);
    setAiRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const reqId = ++aiRequestId.current;
    let cancelled = false;

    (async () => {
      const force = forceAiRefreshRef.current;
      forceAiRefreshRef.current = false;

      if (!force) {
        try {
          const raw = await AsyncStorage.getItem(CASH_FLOW_AI_CACHE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as { fp: string; analysis: string };
            if (parsed.fp === aiFingerprint && typeof parsed.analysis === 'string' && parsed.analysis.trim()) {
              if (cancelled || reqId !== aiRequestId.current) return;
              setAiAnalysis(parsed.analysis.trim());
              setAiError(null);
              setAiLoading(false);
              return;
            }
          }
        } catch {
          /* ignore */
        }
        if (cancelled || reqId !== aiRequestId.current) return;
        setAiAnalysis(null);
        setAiError(null);
        setAiLoading(false);
        return;
      }

      if (cancelled || reqId !== aiRequestId.current) return;
      setAiLoading(true);
      setAiError(null);

      try {
        const res = await analyzeCashFlowDashboardFromText({
          summaryText: aiSummaryText,
        });
        if (cancelled || reqId !== aiRequestId.current) return;
        if (res.ok) {
          setAiAnalysis(res.analysis);
          try {
            await AsyncStorage.setItem(
              CASH_FLOW_AI_CACHE_KEY,
              JSON.stringify({ fp: aiFingerprint, analysis: res.analysis }),
            );
          } catch {
            /* ignore */
          }
        } else {
          setAiAnalysis(null);
          setAiError(res.error);
        }
      } catch (e) {
        if (cancelled || reqId !== aiRequestId.current) return;
        setAiAnalysis(null);
        setAiError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled && reqId === aiRequestId.current) setAiLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [aiFingerprint, aiSummaryText, aiRefreshTick]);

  const insightFallback = useMemo(() => {
    const cover = metrics.freedomProgress.toFixed(0);
    if (metrics.freeCashFlow >= 0) {
      return `你的自由现金流为正，但被动收入覆盖率仍只有 ${cover}%。持续提高资产净流入，是拉开与「老鼠赛跑」距离的关键杠杆。`;
    }
    return `当前自由现金流为负，被动覆盖 ${cover}%。优先压低必要支出与负债月供，再把结余投入能产生流入的资产。`;
  }, [metrics.freeCashFlow, metrics.freedomProgress]);

  return (
    <View style={styles.body}>
      <FoldRiseIn animate={animate} index={0} fromY={11} holdHidden>
        <View style={styles.hero}>
          <View style={styles.heroDecor} pointerEvents="none" />
          <View style={styles.cfHead}>
            <Text style={styles.cfLab}>Financial freedom / 财务自由进度</Text>
            <HealthScoreTag />
          </View>
          <View style={styles.cfProgress}>
            <FreedomGauge progress01={fp01} animate={animate} />
            <View style={styles.cfMain}>
              <FoldCountUpText
                value={metrics.freeCashFlow}
                animate={animate}
                duration={760}
                delayMs={120}
                textStyle={[styles.cfMainAmt, { fontFamily: mono }]}
                formatter={(n) => formatSignedMoney(n)}
              />
              <Text style={styles.cfMainSub}>
                本月自由现金流 · {metrics.pattern.replace(/\s*[🎉🐀🚀]\s*/g, '').trim() || '模型'}
              </Text>
              <View style={styles.cfMiniRow}>
                <View style={styles.cfMini}>
                  <Text style={styles.cfMiniLab}>被动收入</Text>
                  <FoldCountUpText
                    value={metrics.totalPassiveIncome}
                    animate={animate}
                    duration={760}
                    delayMs={220}
                    textStyle={[styles.cfMiniVal, { fontFamily: mono }]}
                    formatter={(n) => formatMoney(n)}
                  />
                </View>
                <View style={styles.cfMini}>
                  <Text style={styles.cfMiniLab}>必要支出</Text>
                  <FoldCountUpText
                    value={state.necessaryExpenses}
                    animate={animate}
                    duration={760}
                    delayMs={260}
                    textStyle={[styles.cfMiniVal, { fontFamily: mono }]}
                    formatter={(n) => formatMoney(n)}
                  />
                </View>
                <View style={styles.cfMini}>
                  <Text style={styles.cfMiniLab}>储蓄率</Text>
                  <FoldCountUpText
                    value={savingsRate}
                    animate={animate}
                    duration={760}
                    delayMs={300}
                    textStyle={[styles.cfMiniVal, { fontFamily: mono }]}
                    formatter={(n) => `${Math.round(n)}%`}
                  />
                </View>
              </View>
            </View>
          </View>
          <View style={styles.coverage}>
            <View style={styles.covLabels}>
              <Text style={styles.covLab}>被动收入 / 必要支出</Text>
              <Text style={styles.covLab}>
                {gapToFreedom > 0 ? `还差 ${formatMoney(gapToFreedom)} 达成 100%` : '已覆盖必要支出'}
              </Text>
            </View>
            <CoverageTrack ratio={fp01} animate={animate} />
          </View>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={1} fromY={11} holdHidden>
        <View style={styles.cfActions}>
          <Pressable
            onPress={() => onNavigate('entry')}
            style={({ pressed }) => [styles.cfAction, styles.cfActionHot, pressed && { opacity: 0.88 }]}>
            <MaterialIcons name="add" size={18} color="#F0D0A0" />
            <Text style={styles.cfActionHotText}>记一笔流水</Text>
          </Pressable>
          <Pressable
            onPress={() => onNavigate('ledger')}
            style={({ pressed }) => [styles.cfAction, pressed && { opacity: 0.88 }]}>
            <MaterialIcons name="account-balance" size={16} color="#4B6B59" />
            <Text style={styles.cfActionText}>资产台账</Text>
          </Pressable>
          <Pressable
            onPress={() => onNavigate('simulator')}
            style={({ pressed }) => [styles.cfAction, pressed && { opacity: 0.88 }]}>
            <MaterialIcons name="track-changes" size={16} color="#4B6B59" />
            <Text style={styles.cfActionText}>决策模拟</Text>
          </Pressable>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={2} fromY={11} holdHidden>
        <View style={styles.sankeyCard}>
          <View style={styles.sankeyHead}>
            <Text style={styles.sankeyTitle}>全景流向</Text>
            <Text style={styles.sankeyUnit}>单位：元 / 月</Text>
          </View>
          <Pressable onPress={() => onNavigate('detail_active')} accessibilityRole="button">
            <CashFlowSankey animate={animate} />
          </Pressable>
          <View style={styles.skLabels}>
            <Pressable style={styles.skLabel} onPress={() => onNavigate('detail_active')}>
              <Text style={styles.skLabelB}>主动收入</Text>
              <Text style={styles.skLabelS}>工资 {formatCompactK(metrics.activeIncome)}</Text>
            </Pressable>
            <Pressable style={[styles.skLabel, styles.skMid]} onPress={() => onNavigate('detail_asset')}>
              <Text style={styles.skLabelB}>资产池</Text>
              <Text style={styles.skLabelS}>月流入 {formatCompactK(metrics.assetInflow)}</Text>
            </Pressable>
            <Pressable style={[styles.skLabel, styles.skMid]} onPress={() => onNavigate('detail_expense')}>
              <Text style={styles.skLabelB}>必要流出</Text>
              <Text style={styles.skLabelS}>{formatCompactK(state.necessaryExpenses)}</Text>
            </Pressable>
            <Pressable style={[styles.skLabel, styles.skRt]} onPress={() => onNavigate('detail_passive')}>
              <Text style={styles.skLabelB}>自由现金流</Text>
              <Text style={styles.skLabelS}>{formatCompactK(metrics.freeCashFlow)}</Text>
            </Pressable>
          </View>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={3} fromY={11} holdHidden>
        <View style={styles.forecastCard}>
          <View style={styles.forecastHead}>
            <Text style={styles.sankeyTitle}>12 个月覆盖预测</Text>
            <View style={[styles.tag, styles.tagAmber]}>
              <Text style={styles.tagAmberText}>保守情景</Text>
            </View>
          </View>
          <CoverageForecastBars coverStart={fp01} animate={animate} />
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={4} fromY={11} holdHidden>
        <View style={styles.insight}>
          <MaterialIcons name="auto-awesome" size={16} color="#A57635" style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <View style={styles.insightHeadRow}>
              <Text style={styles.insightTitle}>AI 综合判断：</Text>
              <Pressable
                onPress={onRefreshAiAdvice}
                disabled={aiLoading}
                hitSlop={8}
                style={({ pressed }) => [{ opacity: pressed || aiLoading ? 0.45 : 1 }]}>
                {aiLoading ? (
                  <ActivityIndicator size="small" color="#A57635" />
                ) : (
                  <MaterialIcons name="refresh" size={18} color="#A57635" />
                )}
              </Pressable>
            </View>
            {aiError && !aiAnalysis ? (
              <Text style={styles.insightBody}>{aiError}</Text>
            ) : (
              <Text style={styles.insightBody}>{aiAnalysis?.trim() || insightFallback}</Text>
            )}
          </View>
        </View>
      </FoldRiseIn>

      <Text style={styles.footNote}>
        FREEDOM MODEL · {now.getFullYear()}.{String(now.getMonth() + 1).padStart(2, '0')} · 与日常流水分开建模
      </Text>
    </View>
  );
}
