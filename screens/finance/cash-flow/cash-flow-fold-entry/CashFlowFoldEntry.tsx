/**
 * 现金流记入薄壳（2.I.6）：业务在 useCashFlowFoldEntry。
 */
import {
  FoldCountUpText,
  FoldPopIn,
  FoldRiseIn,
} from '@/hooks/fold-motion';
import { useCashFlowFoldEntry } from '@/hooks/finance/use-cash-flow-fold-entry';
import type { CashFlowMetrics } from '@/hooks/bridges/cash-flow/cash-flow-metrics';
import type { CashFlowState } from '@/lib/repositories/cash-flow/cash-flow.types';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

export function CashFlowFoldEntry({
  state,
  metrics,
  setState,
  showToast,
}: {
  state: CashFlowState;
  metrics: CashFlowMetrics;
  setState: React.Dispatch<React.SetStateAction<CashFlowState>>;
  showToast: (m: string, t?: 'success' | 'warning') => void;
}) {
  const m = useCashFlowFoldEntry({ state, metrics, setState, showToast });
  const {
    styles,
    ff,
    isDark,
    mono,
    animate,
    quadIdleBg,
    quadOnBg,
    tagIdleBg,
    tagOnBg,
    impactBg,
    impactBorder,
    aiBg,
    aiBorder,
    entryType,
    setEntryType,
    amount,
    setAmountDigits,
    name,
    setName,
    quadrant,
    setQuadrant,
    expenseType,
    submitting,
    assetReturnAmount,
    setAssetReturnAmount,
    liabilityRepayMonths,
    setLiabilityRepayMonths,
    linkRealAccount,
    setLinkRealAccount,
    aiSentence,
    setAiSentence,
    aiParsing,
    onParseAiSentence,
    amountNum,
    projected,
    activeCashTag,
    onSelectCashTag,
    submit,
    healthScore,
    suggestAssetDisplay,
    QUAD_OPTIONS,
    CASH_TAGS,
    formatSignedMoney,
  } = m;

  return (
    <View style={styles.root}>
      <FoldRiseIn animate={animate} index={0} fromY={11}>
        <View style={[styles.aiParseCard, { backgroundColor: aiBg, borderColor: aiBorder }]}>
          <Text style={[styles.aiParseLab, { color: ff.amberInk }]}>一句话填入</Text>
          <View style={styles.aiParseRow}>
            <TextInput
              value={aiSentence}
              onChangeText={setAiSentence}
              placeholder="例：每月房租 3200 记必要支出"
              placeholderTextColor={ff.faint}
              style={[styles.aiParseInput, { color: ff.ink, backgroundColor: ff.card, borderColor: ff.line }]}
              editable={!aiParsing}
              returnKeyType="done"
              onSubmitEditing={() => void onParseAiSentence()}
            />
            <Pressable
              onPress={() => void onParseAiSentence()}
              disabled={aiParsing}
              style={({ pressed }) => [
                styles.aiParseBtn,
                { backgroundColor: ff.pine, opacity: aiParsing ? 0.55 : pressed ? 0.88 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="AI 填入现金流">
              {aiParsing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.aiParseBtnText}>AI 填入</Text>
              )}
            </Pressable>
          </View>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={0} fromY={11}>
        <View style={[styles.segment, { backgroundColor: ff.paper2 }]}>
          <Pressable
            onPress={() => setEntryType('income')}
            style={[
              styles.segmentBtn,
              entryType === 'income' && { backgroundColor: ff.card, borderColor: ff.line2, borderWidth: 1 },
            ]}>
            <Text style={[styles.segmentText, { color: entryType === 'income' ? ff.pine : ff.muted }]}>收入</Text>
          </Pressable>
          <Pressable
            onPress={() => setEntryType('expense')}
            style={[
              styles.segmentBtn,
              entryType === 'expense' && { backgroundColor: ff.card, borderColor: ff.line2, borderWidth: 1 },
            ]}>
            <Text style={[styles.segmentText, { color: entryType === 'expense' ? ff.pine : ff.muted }]}>
              去向 / 支出
            </Text>
          </Pressable>
        </View>
      </FoldRiseIn>

      {entryType === 'income' ? (
        <FoldRiseIn animate={animate} index={1} fromY={11}>
          <View style={styles.quadrant}>
            {QUAD_OPTIONS.map((q) => {
              const on = quadrant === q.id;
              return (
                <Pressable
                  key={q.id}
                  onPress={() => setQuadrant(q.id)}
                  style={[
                    styles.quad,
                    {
                      borderColor: on ? ff.sage : ff.line,
                      backgroundColor: on ? quadOnBg : quadIdleBg,
                    },
                  ]}>
                  {on ? <Text style={[styles.quadCheck, { color: ff.income }]}>✓</Text> : null}
                  <Text style={[styles.quadLabel, { fontFamily: mono, color: ff.ink2 }]}>{q.label}</Text>
                  <Text style={[styles.quadDesc, { color: ff.muted }]}>{q.desc}</Text>
                </Pressable>
              );
            })}
          </View>
        </FoldRiseIn>
      ) : (
        <FoldRiseIn animate={animate} index={1} fromY={11}>
          <View style={styles.expenseHintBox}>
            <Text style={[styles.expenseHintTitle, { color: ff.muted }]}>资金去向</Text>
            <Text style={[styles.expenseHintBody, { color: ff.ink2 }]}>
              用下方标签选择：资产投入 / 负债偿还 / 必要与非必要支出
            </Text>
          </View>
        </FoldRiseIn>
      )}

      <FoldPopIn animate={animate} delayMs={80} duration={380}>
        <View style={styles.amountBlock}>
          <View style={styles.amountRow}>
            <Text style={[styles.amountCur, { fontFamily: mono, color: ff.amberInk }]}>¥</Text>
            <TextInput
              value={amount}
              onChangeText={setAmountDigits}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={ff.faint}
              style={[styles.amountNum, { fontFamily: mono, color: ff.pine }]}
            />
          </View>
        </View>
      </FoldPopIn>

      <FoldRiseIn animate={animate} index={2} fromY={8}>
        <View style={styles.cashTags}>
          {CASH_TAGS.map((tag) => {
            const on = activeCashTag === tag.id;
            return (
              <Pressable
                key={tag.id}
                onPress={() => onSelectCashTag(tag)}
                style={[
                  styles.cashTag,
                  {
                    borderColor: on ? ff.sage : ff.line,
                    backgroundColor: on ? tagOnBg : tagIdleBg,
                  },
                ]}>
                <Text style={{ fontSize: 11, color: on ? ff.pine : ff.muted, fontWeight: on ? '700' : '500' }}>
                  {tag.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </FoldRiseIn>

      {entryType === 'expense' && expenseType === 'asset' ? (
        <View style={[styles.card, { backgroundColor: ff.card, borderColor: ff.line }]}>
          <View style={styles.formRow}>
            <Text style={[styles.fl, { color: ff.ink2 }]}>月均回报</Text>
            <TextInput
              value={assetReturnAmount}
              onChangeText={setAssetReturnAmount}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={ff.faint}
              style={[styles.frInput, { color: ff.ink, fontFamily: mono }]}
            />
          </View>
        </View>
      ) : null}
      {entryType === 'expense' && expenseType === 'liability' ? (
        <View style={[styles.card, { backgroundColor: ff.card, borderColor: ff.line }]}>
          <View style={styles.formRow}>
            <Text style={[styles.fl, { color: ff.ink2 }]}>剩余还款月份</Text>
            <TextInput
              value={liabilityRepayMonths}
              onChangeText={setLiabilityRepayMonths}
              keyboardType="number-pad"
              placeholder="如 24"
              placeholderTextColor={ff.faint}
              style={[styles.frInput, { color: ff.ink, fontFamily: mono }]}
            />
          </View>
        </View>
      ) : null}

      <FoldRiseIn animate={animate} index={3} fromY={11}>
        <View style={[styles.card, { backgroundColor: ff.card, borderColor: ff.line }]}>
          <View style={[styles.formRow, { borderBottomColor: ff.line }]}>
            <Text style={[styles.fl, { color: ff.ink2 }]}>备注</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={entryType === 'income' ? '10 月工资 · 税后' : '如：房租 / 基金定投'}
              placeholderTextColor={ff.faint}
              style={[styles.frInput, { color: ff.ink }]}
            />
          </View>
          <View style={[styles.formRow, styles.formRowLast]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.fl, { color: ff.ink2 }]}>关联真实账户</Text>
              <Text style={{ fontSize: 11, color: ff.muted, marginTop: 2 }}>
                仅作模型标记，不自动写入日常流水
              </Text>
            </View>
            <Switch
              value={linkRealAccount}
              onValueChange={setLinkRealAccount}
              trackColor={{ false: ff.line2, true: ff.sage }}
              thumbColor={linkRealAccount ? ff.pine : ff.card}
            />
          </View>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={4} fromY={11}>
        <View style={[styles.impact, { backgroundColor: impactBg, borderColor: impactBorder }]}>
          <View style={[styles.impactIcon, { backgroundColor: isDark ? 'rgba(134,167,149,0.28)' : '#DCE9DF' }]}>
            <MaterialIcons name="waterfall-chart" size={16} color={ff.income} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.impactTitle, { color: ff.ink2 }]}>记入后：自由现金流</Text>
            <Text style={[styles.impactSub, { color: ff.muted }]}>
              本月被动收入覆盖率预计{' '}
              {projected.deltaCover >= 0 ? '+' : ''}
              {projected.deltaCover.toFixed(1)}%
            </Text>
          </View>
          <FoldCountUpText
            value={amountNum > 0 ? projected.metrics.freeCashFlow : metrics.freeCashFlow}
            animate={animate}
            duration={600}
            textStyle={[styles.impactVal, { fontFamily: mono, color: ff.income }]}
            formatter={(n) => formatSignedMoney(n)}
          />
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={5} fromY={11}>
        <View style={[styles.card, { backgroundColor: ff.card, borderColor: ff.line, padding: 12 }]}>
          <View style={styles.previewHead}>
            <Text style={[styles.previewTitle, { color: ff.ink }]}>模型预览</Text>
            <View style={[styles.liveTag, { backgroundColor: isDark ? ff.sage2 : 'rgba(134,167,149,0.18)' }]}>
              <Text style={[styles.liveTagText, { color: ff.income }]}>实时</Text>
            </View>
          </View>
          <View style={styles.statsGrid}>
            <View style={[styles.statCell, { backgroundColor: ff.paper2 }]}>
              <Text style={[styles.statLab, { color: ff.muted }]}>建议资产投入</Text>
              <Text style={[styles.statVal, { color: ff.pine, fontFamily: mono }]}>{suggestAssetDisplay}</Text>
            </View>
            <View style={[styles.statCell, { backgroundColor: ff.paper2 }]}>
              <Text style={[styles.statLab, { color: ff.muted }]}>覆盖率</Text>
              <Text style={[styles.statVal, { color: ff.pine, fontFamily: mono }]}>
                {projected.metrics.freedomProgress.toFixed(1)}%
              </Text>
            </View>
            <View style={[styles.statCell, { backgroundColor: ff.paper2 }]}>
              <Text style={[styles.statLab, { color: ff.muted }]}>健康分</Text>
              <Text style={[styles.statVal, { color: ff.pine, fontFamily: mono }]}>{healthScore}</Text>
            </View>
          </View>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={6} fromY={11}>
        <View style={[styles.aiInsight, { backgroundColor: aiBg, borderColor: aiBorder }]}>
          <MaterialIcons name="auto-awesome" size={15} color={ff.amberInk} style={{ marginTop: 2 }} />
          <Text style={[styles.aiBody, { color: ff.ink2 }]}>
            <Text style={[styles.aiBold, { color: ff.ink }]}>模型提示：</Text>
            {projected.tip}
          </Text>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={7} fromY={11}>
        <Pressable
          onPress={() => void submit()}
          disabled={submitting}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: ff.pine, opacity: submitting ? 0.55 : pressed ? 0.9 : 1 },
          ]}>
          <Text style={styles.primaryBtnText}>{submitting ? '保存中…' : '确认记入现金流'}</Text>
        </Pressable>
      </FoldRiseIn>
    </View>
  );
}
