/**
 * 决策模拟 · 对齐设计稿 16（滑杆情景 / 对比卡 / 差额 / 24 月柱 / AI 建议）
 */
import {
  FoldCountUpText,
  FoldPopIn,
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';
import { calculateCashFlowMetrics, type CashFlowMetrics } from '@/hooks/bridges/cash-flow/cash-flow-metrics';
import type { CashFlowState } from '@/lib/repositories/cash-flow/cash-flow.types';
import { analyzeFinanceSimulateAdvice } from '@/hooks/bridges/zhipu-image-parse';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { FoldSlider, SimForecastBars } from './components';
import {
  DOWN_MAX,
  DOWN_MIN,
  FLOW_MAX,
  FLOW_MIN,
  formatMoney,
  formatSignedMoney,
  monthsToCover,
  PRICE_MAX,
  PRICE_MIN,
  SCENARIO_PRESETS,
  type ScenarioId,
} from './helpers';
import { styles } from './styles';

export function CashFlowFoldSimulator({
  state,
  currentMetrics,
  showToast,
  onSaveRequest,
}: {
  state: CashFlowState;
  currentMetrics: CashFlowMetrics;
  showToast: (m: string, t?: 'success' | 'warning') => void;
  /** 顶栏「保存」可触发同一逻辑 */
  onSaveRequest?: (handler: () => void) => void;
}) {
  const { ff, isDark, fonts } = useFinanceFoldTheme();
  const { animate } = useFoldMotionGate();
  const mono = fonts.mono;

  const [scenario, setScenario] = useState<ScenarioId>('A');
  const [price, setPrice] = useState(SCENARIO_PRESETS.A.price);
  const [downPct, setDownPct] = useState(SCENARIO_PRESETS.A.downPct);
  const [monthlyIn, setMonthlyIn] = useState(
    Math.round(currentMetrics.totalIncome) || SCENARIO_PRESETS.A.monthlyIn,
  );
  const [monthlyOut, setMonthlyOut] = useState(
    Math.round(currentMetrics.totalExpenses) || SCENARIO_PRESETS.A.monthlyOut,
  );

  const applyPreset = useCallback(
    (id: ScenarioId) => {
      const p = SCENARIO_PRESETS[id];
      setScenario(id);
      setPrice(p.price);
      setDownPct(p.downPct);
      setMonthlyIn(Math.round(currentMetrics.totalIncome) || p.monthlyIn);
      // 情景 B：月供更低；相对当前流出做偏移
      const baseOut = Math.round(currentMetrics.totalExpenses) || p.monthlyOut;
      setMonthlyOut(id === 'B' ? Math.max(FLOW_MIN, baseOut - 1000) : Math.max(baseOut, p.monthlyOut));
    },
    [currentMetrics.totalExpenses, currentMetrics.totalIncome],
  );

  const downPayment = Math.round((price * downPct) / 100);
  const loanPrincipal = Math.max(0, price - downPayment);
  /** 相对当前模型，多出的月流出视作新增负债月供；多出的流入视作资产回报 */
  const extraOut = Math.max(0, monthlyOut - currentMetrics.totalExpenses);
  const extraIn = Math.max(0, monthlyIn - currentMetrics.totalIncome);
  const reducedOut = Math.max(0, currentMetrics.totalExpenses - monthlyOut);
  const reducedIn = Math.max(0, currentMetrics.totalIncome - monthlyIn);

  const simulatedState = useMemo((): CashFlowState => {
    const holdings = [...state.holdings];
    // 买房：首付不进月度模型；贷款本金 + 月供差额写入台账项
    holdings.push({
      id: 'cf-sim-temp',
      name: SCENARIO_PRESETS[scenario].label,
      principal: loanPrincipal,
      inflow: extraIn,
      outflow: extraOut > 0 ? extraOut : 0,
      extra: extraOut > 0 ? { repayMonths: 240 } : undefined,
    });
    let necessary = state.necessaryExpenses;
    let unnecessary = state.unnecessaryExpenses;
    // 若整体月流出下降，优先压缩非必要
    if (reducedOut > 0) {
      const cutUn = Math.min(unnecessary, reducedOut);
      unnecessary -= cutUn;
      necessary = Math.max(0, necessary - (reducedOut - cutUn));
    }
    let incomes = state.incomes;
    if (reducedIn > 0 && incomes.length > 0) {
      // 等比下调主动收入预览（不落库）
      const active = incomes.filter((i) => i.quadrant === 'E' || i.quadrant === 'S');
      const activeSum = active.reduce((s, i) => s + i.amount, 0) || 1;
      incomes = incomes.map((i) => {
        if (i.quadrant !== 'E' && i.quadrant !== 'S') return i;
        const share = i.amount / activeSum;
        return { ...i, amount: Math.max(0, i.amount - reducedIn * share) };
      });
    }
    return { ...state, holdings, necessaryExpenses: necessary, unnecessaryExpenses: unnecessary, incomes };
  }, [
    extraIn,
    extraOut,
    loanPrincipal,
    reducedIn,
    reducedOut,
    scenario,
    state,
  ]);

  const simMetrics = useMemo(() => calculateCashFlowMetrics(simulatedState), [simulatedState]);

  const deltaFcf = simMetrics.freeCashFlow - currentMetrics.freeCashFlow;
  const deltaProgress = simMetrics.freedomProgress - currentMetrics.freedomProgress;
  const baseGainPerMonth = Math.max(0.15, (50 - Math.min(49, currentMetrics.freedomProgress)) / 36);
  const simGainPerMonth = Math.max(0.05, baseGainPerMonth + deltaProgress / 36);
  const monthsBase = monthsToCover(currentMetrics.freedomProgress, baseGainPerMonth, 50);
  const monthsSim = monthsToCover(simMetrics.freedomProgress, simGainPerMonth, 50);
  const delayMonths = monthsSim - monthsBase;

  const ruleAiTip = useMemo(() => {
    if (deltaFcf >= 0 && deltaProgress >= 0) {
      return '此情景对自由现金流与覆盖率均为正向，可考虑推进；仍建议保留至少 6 个月应急金。';
    }
    if (downPct > 28 && extraOut > 2500) {
      return `若把首付降到 25% 并将月供控制在 ¥5,000 内，自由现金流仍可保持为正；否则建议先积累 6 个月应急金。`;
    }
    if (simMetrics.freeCashFlow < 0) {
      return '模拟后自由现金流转负，短期抗风险能力下降。建议下调总价、提高首付或推迟购买。';
    }
    return `自由现金流每月减少 ${formatMoney(Math.abs(deltaFcf))}。可对比「首付更低方案」，或先把应急金补到 6 个月再决策。`;
  }, [deltaFcf, deltaProgress, downPct, extraOut, simMetrics.freeCashFlow]);

  const [aiTip, setAiTip] = useState(ruleAiTip);
  const [aiTipLoading, setAiTipLoading] = useState(false);
  const aiTipReqId = useRef(0);

  useEffect(() => {
    setAiTip(ruleAiTip);
    const reqId = ++aiTipReqId.current;
    const timer = setTimeout(() => {
      const emergencyMonths =
        monthlyOut > 0 ? Math.max(0, currentMetrics.freeCashFlow / Math.max(1, monthlyOut)) : 0;
      const summary = [
        `情景：${SCENARIO_PRESETS[scenario].label}`,
        `房屋总价 ¥${price}，首付 ${downPct}%（¥${downPayment}），贷款本金 ¥${loanPrincipal}`,
        `月流入 ¥${monthlyIn}，月流出 ¥${monthlyOut}`,
        `当前 FCF ¥${currentMetrics.freeCashFlow.toFixed(0)}，自由进度 ${currentMetrics.freedomProgress.toFixed(1)}%`,
        `模拟后 FCF ¥${simMetrics.freeCashFlow.toFixed(0)}，自由进度 ${simMetrics.freedomProgress.toFixed(1)}%`,
        `FCF 差分 ${deltaFcf >= 0 ? '+' : ''}${deltaFcf.toFixed(0)}，进度差分 ${deltaProgress >= 0 ? '+' : ''}${deltaProgress.toFixed(1)} pt`,
        `达成 50% 覆盖率预计变化：${delayMonths === 0 ? '几乎不变' : delayMonths > 0 ? `推迟 ${delayMonths} 个月` : `提前 ${Math.abs(delayMonths)} 个月`}`,
        `应急金粗算（FCF/月流出）：约 ${emergencyMonths.toFixed(1)} 个月`,
      ].join('\n');
      setAiTipLoading(true);
      void analyzeFinanceSimulateAdvice({ summaryText: summary })
        .then((result) => {
          if (aiTipReqId.current !== reqId) return;
          if (result.ok && result.data.advice.trim()) {
            const risk =
              result.data.risk_level === 'high'
                ? '（风险偏高）'
                : result.data.risk_level === 'medium'
                  ? '（需谨慎）'
                  : result.data.risk_level === 'low'
                    ? '（风险可控）'
                    : '';
            setAiTip(`${result.data.advice.trim()}${risk}`);
          } else {
            setAiTip(ruleAiTip);
          }
        })
        .catch(() => {
          if (aiTipReqId.current !== reqId) return;
          setAiTip(ruleAiTip);
        })
        .finally(() => {
          if (aiTipReqId.current === reqId) setAiTipLoading(false);
        });
    }, 650);
    return () => {
      clearTimeout(timer);
    };
  }, [
    currentMetrics.freeCashFlow,
    currentMetrics.freedomProgress,
    delayMonths,
    deltaFcf,
    deltaProgress,
    downPayment,
    downPct,
    loanPrincipal,
    monthlyIn,
    monthlyOut,
    price,
    ruleAiTip,
    scenario,
    simMetrics.freeCashFlow,
    simMetrics.freedomProgress,
  ]);

  const handleSave = useCallback(() => {
    showToast('已保存决策模拟', 'success');
  }, [showToast]);

  useEffect(() => {
    onSaveRequest?.(handleSave);
  }, [handleSave, onSaveRequest]);

  const cardBg = ff.card;
  const softBg = isDark ? ff.paper2 : '#F7F2E7';
  const softBorder = isDark ? ff.line : '#E5DBC9';
  const afterBg = isDark ? ff.sage2 : '#E9F0E9';
  const afterBorder = isDark ? ff.line : '#C9DDD0';
  const deltaBg = isDark ? ff.amber2 : '#F4E5D7';
  const deltaBorder = isDark ? ff.line : '#E8CEB5';
  const aiBg = isDark ? ff.amber2 : '#F3EDE0';
  const aiBorder = isDark ? ff.line : '#E8D9BF';
  const track = isDark ? 'rgba(255,255,255,0.1)' : '#E7E1D5';
  const fill = isDark ? ff.sage : '#6F9A83';
  const rowBorder = isDark ? ff.line : '#ECE4D6';

  let rise = 0;
  const nextRise = () => rise++;

  const deltaIcon =
    deltaFcf < 0 ? ('arrow-downward' as const) : deltaFcf > 0 ? ('arrow-upward' as const) : ('remove' as const);

  return (
    <View style={styles.root}>
      <FoldRiseIn animate={animate} index={nextRise()} fromY={11}>
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: ff.line }]}>
          <View style={styles.simHead}>
            <View style={[styles.simIcon, { backgroundColor: isDark ? ff.amber2 : '#F4E9D7' }]}>
              <MaterialIcons name="home" size={12} color={isDark ? ff.amberInk : '#996A2F'} />
            </View>
            <Text style={[styles.simTitle, { color: ff.ink }]}>{SCENARIO_PRESETS[scenario].label}</Text>
            <View style={[styles.tagAmber, { backgroundColor: isDark ? ff.amber2 : '#F4EAD9' }]}>
              <Text style={[styles.tagAmberText, { color: ff.amberInk }]}>情景 {scenario}</Text>
            </View>
          </View>

          <View style={[styles.simRow, { borderBottomColor: rowBorder }]}>
            <Text style={[styles.sl, { color: ff.muted }]}>房屋总价</Text>
            <Text style={[styles.sv, { color: ff.ink2, fontFamily: mono }]}>{formatMoney(price)}</Text>
          </View>
          <FoldSlider
            value={price}
            min={PRICE_MIN}
            max={PRICE_MAX}
            onChange={setPrice}
            trackColor={track}
            fillColor={fill}
            thumbBorder={fill}
          />

          <View style={[styles.simRow, { borderBottomColor: rowBorder }]}>
            <Text style={[styles.sl, { color: ff.muted }]}>首付比例</Text>
            <Text style={[styles.sv, { color: ff.ink2, fontFamily: mono }]}>
              {downPct}% · {formatMoney(downPayment)}
            </Text>
          </View>
          <FoldSlider
            value={downPct}
            min={DOWN_MIN}
            max={DOWN_MAX}
            onChange={setDownPct}
            trackColor={track}
            fillColor={fill}
            thumbBorder={fill}
          />

          <View style={[styles.simRow, { borderBottomColor: rowBorder }]}>
            <Text style={[styles.sl, { color: ff.muted }]}>月流入</Text>
            <Text style={[styles.sv, { color: ff.ink2, fontFamily: mono }]}>{formatMoney(monthlyIn)}</Text>
          </View>
          <FoldSlider
            value={monthlyIn}
            min={FLOW_MIN}
            max={FLOW_MAX}
            onChange={setMonthlyIn}
            trackColor={track}
            fillColor={fill}
            thumbBorder={fill}
          />

          <View style={[styles.simRow, { borderBottomWidth: 0 }]}>
            <Text style={[styles.sl, { color: ff.muted }]}>月流出（含月供）</Text>
            <Text style={[styles.sv, { color: ff.ink2, fontFamily: mono }]}>{formatMoney(monthlyOut)}</Text>
          </View>
          <FoldSlider
            value={monthlyOut}
            min={FLOW_MIN}
            max={FLOW_MAX}
            onChange={setMonthlyOut}
            trackColor={track}
            fillColor={fill}
            thumbBorder={fill}
          />
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={nextRise()} fromY={11}>
        <View style={styles.compare}>
          <View style={[styles.compareCard, { backgroundColor: softBg, borderColor: softBorder }]}>
            <Text style={[styles.compareLab, { color: ff.faint }]}>当前自由现金流</Text>
            <FoldCountUpText
              value={currentMetrics.freeCashFlow}
              animate={animate}
              duration={760}
              delayMs={60}
              textStyle={[styles.compareVal, { color: ff.ink2, fontFamily: mono }]}
              formatter={(n) => formatSignedMoney(n)}
            />
            <Text style={[styles.compareSub, { color: ff.faint }]}>
              自由进度 {currentMetrics.freedomProgress.toFixed(0)}%
            </Text>
          </View>
          <View style={[styles.compareCard, { backgroundColor: afterBg, borderColor: afterBorder }]}>
            <Text style={[styles.compareLab, { color: isDark ? ff.muted : '#6B8B7A' }]}>模拟后</Text>
            <FoldCountUpText
              value={simMetrics.freeCashFlow}
              animate={animate}
              duration={760}
              delayMs={100}
              textStyle={[styles.compareVal, { color: isDark ? ff.pine : '#316148', fontFamily: mono }]}
              formatter={(n) => formatSignedMoney(n)}
            />
            <Text style={[styles.compareSub, { color: isDark ? ff.muted : '#6B8B7A' }]}>
              自由进度 {simMetrics.freedomProgress.toFixed(0)}%
            </Text>
          </View>
        </View>
      </FoldRiseIn>

      <FoldPopIn animate={animate} delayMs={120} duration={380}>
        <View style={[styles.deltaCard, { backgroundColor: deltaBg, borderColor: deltaBorder }]}>
          <MaterialIcons name={deltaIcon} size={16} color={ff.amberInk} />
          <Text style={[styles.deltaText, { color: isDark ? ff.amberInk : '#8A5A37' }]}>
            {deltaFcf === 0 && delayMonths === 0
              ? '情景对自由现金流与达成节奏影响很小。'
              : `自由现金流每月${deltaFcf <= 0 ? '减少' : '增加'} `}
            {deltaFcf !== 0 ? (
              <Text style={{ fontFamily: mono, fontWeight: '700' }}>{formatMoney(Math.abs(deltaFcf))}</Text>
            ) : null}
            {delayMonths !== 0 ? (
              <>
                {deltaFcf !== 0 ? '，' : ''}
                达成 50% 覆盖率预计{delayMonths > 0 ? '推迟' : '提前'}{' '}
                <Text style={{ fontFamily: mono, fontWeight: '700' }}>{Math.abs(delayMonths)} 个月</Text>
                。
              </>
            ) : deltaFcf !== 0 ? (
              '。'
            ) : null}
          </Text>
        </View>
      </FoldPopIn>

      <FoldRiseIn animate={animate} index={nextRise()} fromY={11}>
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: ff.line }]}>
          <View style={styles.chartHead}>
            <Text style={[styles.chartTitle, { color: ff.ink }]}>未来 24 个月进度</Text>
            <View style={styles.legend2}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: isDark ? ff.sage : '#779887' }]} />
                <Text style={[styles.legendText, { color: ff.muted }]}>不买房</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: isDark ? ff.clay : '#C8785C' }]} />
                <Text style={[styles.legendText, { color: ff.muted }]}>情景 {scenario}</Text>
              </View>
            </View>
          </View>
          <SimForecastBars
            baseStart={Math.max(0.05, Math.min(0.95, currentMetrics.freedomProgress / 100))}
            simStart={Math.max(0.05, Math.min(0.95, simMetrics.freedomProgress / 100))}
            animate={animate}
          />
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={nextRise()} fromY={11}>
        <View style={[styles.aiInsight, { backgroundColor: aiBg, borderColor: aiBorder }]}>
          <MaterialIcons name="auto-awesome" size={14} color={ff.amber} style={{ marginTop: 2 }} />
          <Text style={[styles.aiBody, { color: isDark ? ff.ink2 : '#6D6658' }]}>
            <Text style={{ fontWeight: '700', color: isDark ? ff.ink : '#514B40' }}>
              {aiTipLoading ? 'AI 建议（更新中）：' : 'AI 建议：'}
            </Text>
            {aiTip}
          </Text>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={nextRise()} fromY={11}>
        <View style={styles.actions}>
          <Pressable
            onPress={() => {
              const next: ScenarioId = scenario === 'A' ? 'B' : 'A';
              applyPreset(next);
              showToast('已切换另一个情景', 'success');
            }}
            style={({ pressed }) => [
              styles.ghostBtn,
              { borderColor: ff.line, backgroundColor: cardBg, opacity: pressed ? 0.85 : 1 },
            ]}>
            <Text style={[styles.ghostBtnText, { color: ff.ink2 }]}>对比另一方案</Text>
          </Pressable>
          <Pressable
            onPress={handleSave}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: ff.pine, opacity: pressed ? 0.9 : 1 },
            ]}>
            <Text style={styles.primaryBtnText}>保存这个判断</Text>
          </Pressable>
        </View>
      </FoldRiseIn>
    </View>
  );
}
