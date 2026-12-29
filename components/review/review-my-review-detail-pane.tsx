/**
 * 「我的复盘」详情导读区：对齐设计稿
 * · 深色 hero
 * · 周/月全景 mini-stats
 * · 各维度复盘源笔记（只读汇总）
 * · AI 综合分析（跨维度）
 * · 周期引导题
 * 手写编辑区仍由外层 fieldList 负责。
 */
import { foldFonts, useFoldTheme } from '@/components/review/fold-ui';
import { buildMyReviewCrossObservation } from '@/hooks/review/review-builtin-observation';
import {
  countFactItemProgress,
  isReviewFactModuleKey,
  resolveReviewBuiltinModuleKey,
} from '@/hooks/review/review-dimension-card-preview';
import type { ReviewDayFacts, ReviewFactsScope } from '@/hooks/bridges/review-day-facts';
import { emptyReviewLifeRoadFacts } from '@/hooks/bridges/review-day-facts';
import { reviewContentToPlainDisplay } from '@/lib/review/review-journal-format';
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import type { ReviewBuiltinModuleKey } from '@/lib/repositories/insights/review-template-defaults';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type PromptItem = { title: string; hint: string };

const PROMPTS: Record<ReviewFactsScope, PromptItem[]> = {
  daily: [
    { title: '今天最重要的一件事', hint: '今天真正推动了什么？写具体事实。' },
    { title: '今天的状态与阻碍', hint: '什么让事情变容易？什么打断了节奏？' },
    { title: '一个值得保留 / 调整的地方', hint: '明天继续什么？只改哪一个点？' },
  ],
  weekly: [
    { title: '① 本周最有价值的进展', hint: '哪个维度出现了真实变化？它对整体生活有什么影响？' },
    { title: '② 时间与精力流向', hint: '时间是否花在真正重要的事情上？有没有明显失衡？' },
    { title: '③ 重复出现的问题', hint: '多个维度是否出现同一个底层问题，例如计划过满、睡眠不足或频繁中断？' },
    { title: '④ 下周的取舍', hint: '保留一个重点，降低一个负担，明确一个行动。' },
  ],
  monthly: [
    { title: '① 本月的主线是什么？', hint: '如果只用一句话概括，这个月主要在经历或建设什么？' },
    { title: '② 目标与现实的差距', hint: '哪些目标推进了？哪些没有？差距来自判断错误还是执行条件变化？' },
    { title: '③ 我的模式发生了什么变化？', hint: '哪些习惯、选择或反应方式正在重复？哪些已经改变？' },
    { title: '④ 下个月如何重新分配资源？', hint: '时间、精力、金钱分别要向哪里倾斜？什么事情应该停止？' },
  ],
};

const HERO: Record<
  ReviewFactsScope,
  { eyebrow: string; title: string; body: string }
> = {
  daily: {
    eyebrow: 'DAILY REFLECTION',
    title: '今天，什么值得记住？',
    body: '日复盘不需要写长篇。保留关键事实、一个判断和明天的一个动作即可。',
  },
  weekly: {
    eyebrow: 'WEEKLY REFLECTION',
    title: '这一周，我的生活整体朝哪里移动？',
    body: '周复盘需要跨维度观察：时间花在哪里、目标是否推进、状态是否可持续。',
  },
  monthly: {
    eyebrow: 'MONTHLY REFLECTION',
    title: '这个月，哪些东西正在慢慢改变？',
    body: '月复盘是一次阶段性校准：重新审视方向、资源分配和长期目标，而不是把每日记录简单相加。',
  },
};

/** 周/月汇总含道路；日复盘与首页一致，不展示「我的道路」 */
const FACT_ORDER_BY_SCOPE: Record<ReviewFactsScope, ReviewBuiltinModuleKey[]> = {
  daily: ['health', 'tasks', 'finance'],
  weekly: ['health', 'tasks', 'finance', 'life_road'],
  monthly: ['health', 'tasks', 'finance', 'life_road'],
};
const FACT_LABEL: Record<ReviewBuiltinModuleKey, string> = {
  health: '健康',
  tasks: '任务',
  finance: '财务',
  life_road: '我的道路',
  my_review: '我的复盘',
};

function hasHealth(facts: ReviewDayFacts | null): boolean {
  if (!facts) return false;
  const h = facts.health;
  return (
    h.weightKg != null ||
    h.hydration > 0 ||
    h.protein > 0 ||
    h.carbohydrate > 0 ||
    h.calories > 0 ||
    (h.daysWithData ?? 0) > 0
  );
}

function hasTasks(facts: ReviewDayFacts | null): boolean {
  if (!facts) return false;
  return facts.frogs.length > 0 || facts.todos.length > 0 || facts.habits.length > 0;
}

function hasFinance(facts: ReviewDayFacts | null): boolean {
  if (!facts) return false;
  const f = facts.finance;
  return f.txns.length > 0 || f.income > 0 || f.expense > 0 || (f.daysWithData ?? 0) > 0;
}

function hasLifeRoad(facts: ReviewDayFacts | null): boolean {
  const road = facts?.lifeRoad ?? emptyReviewLifeRoadFacts();
  return Boolean(
    road.monthTitle || road.weekTotal > 0 || road.monthProjectCount > 0 || road.monthTotal > 0,
  );
}

function activeDimensionCount(facts: ReviewDayFacts | null): number {
  let n = 0;
  if (hasHealth(facts)) n += 1;
  if (hasTasks(facts)) n += 1;
  if (hasFinance(facts)) n += 1;
  if (hasLifeRoad(facts)) n += 1;
  return n;
}

function daysRecordedLabel(facts: ReviewDayFacts | null, scope: ReviewFactsScope): string {
  const days = facts?.health.daysWithData ?? facts?.finance.daysWithData ?? 0;
  const period = facts?.health.periodDays ?? facts?.finance.periodDays ?? (scope === 'weekly' ? 7 : 0);
  if (scope === 'weekly' && period > 0) return `${days} / ${period}`;
  if (days > 0) return `${days}`;
  return '—';
}

function keyProgressLabel(facts: ReviewDayFacts | null, scope: ReviewFactsScope): string {
  const road = facts?.lifeRoad;
  if (road) {
    const done = scope === 'monthly' ? road.monthDone : road.weekDone;
    const total = scope === 'monthly' ? road.monthTotal : road.weekTotal;
    if (total > 0) return `${done} 项`;
  }
  if (facts) {
    const frogs = countFactItemProgress(facts.frogs, scope);
    const todos = countFactItemProgress(facts.todos, scope);
    const habits = countFactItemProgress(facts.habits, scope);
    const done = frogs.done + todos.done + habits.done;
    if (done > 0) return `${done} 项`;
  }
  return '—';
}

function MiniStat({ value, label }: { value: string; label: string }) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.miniStat, { backgroundColor: fold.paper2 }]}>
      <Text style={[styles.miniValue, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
        {value}
      </Text>
      <Text style={[styles.miniLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </View>
  );
}

function SourceNote({
  name,
  html,
}: {
  name: string;
  html: string;
}) {
  const { fold } = useFoldTheme();
  const plain = reviewContentToPlainDisplay(html).replace(/\s+/g, ' ').trim();
  return (
    <View style={[styles.sourceNote, { backgroundColor: fold.paper2 }]}>
      <View style={styles.sourceHead}>
        <Text style={[styles.sourceName, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
          {name}
        </Text>
        <Text style={[styles.sourceStatus, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
          {plain ? '已填写' : '暂无复盘'}
        </Text>
      </View>
      {plain ? (
        <Text style={[styles.sourceBody, { color: fold.ink2 }]} numberOfLines={4} maxFontSizeMultiplier={1.25}>
          {plain}
        </Text>
      ) : (
        <Text style={[styles.sourceEmpty, { color: fold.faint }]} maxFontSizeMultiplier={1.2}>
          尚未在该维度详情页填写复盘内容
        </Text>
      )}
    </View>
  );
}

export function ReviewMyReviewDetailPane({
  scope,
  facts = null,
  fields,
  template,
}: {
  scope: ReviewFactsScope;
  facts?: ReviewDayFacts | null;
  fields: ReviewFieldValues;
  template: ReviewDimensionTemplate[];
}) {
  const { fold } = useFoldTheme();
  const heroEyebrow = HERO[scope].eyebrow;
  const prompts = PROMPTS[scope];
  const periodName = scope === 'daily' ? '今日' : scope === 'weekly' ? '本周' : '本月';

  const factOrder = FACT_ORDER_BY_SCOPE[scope];
  const factTotal = factOrder.length;

  const sourceNotes = useMemo(() => {
    const byKey = new Map<ReviewBuiltinModuleKey, string>();
    for (const dim of template) {
      const key = resolveReviewBuiltinModuleKey(scope, dim.id, dim.title);
      if (!key || !isReviewFactModuleKey(key)) continue;
      if (!factOrder.includes(key)) continue;
      const text = dim.columns
        .map(c => reviewContentToPlainDisplay(fields[c.id] ?? '').trim())
        .filter(Boolean)
        .join('\n\n');
      if (text) byKey.set(key, text);
      else if (!byKey.has(key)) byKey.set(key, '');
    }
    return factOrder.map(key => ({
      key,
      name: FACT_LABEL[key],
      html: byKey.get(key) ?? '',
    }));
  }, [template, fields, scope, factOrder]);

  const filledNotes = sourceNotes.filter(n => n.html.trim()).length;
  const activeDims = activeDimensionCount(facts);
  const [crossTick, setCrossTick] = useState(0);
  const cross = useMemo(
    () => buildMyReviewCrossObservation(filledNotes),
    // crossTick：点「更新综合分析」时重算同一规则文案，提示已按当前源笔记刷新
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional refresh bump
    [filledNotes, crossTick],
  );
  const crossOverview =
    crossTick > 0 && filledNotes > 0
      ? `${cross.overview} 已根据当前保存的维度复盘重新整理分析范围。请结合上方各维度原文判断，不要把相关性直接当作因果关系。`
      : cross.overview;

  const summaryInsight =
    filledNotes === 0
      ? scope === 'daily'
        ? '目前还没有收到各维度的复盘内容。可先在健康、财务或任务详情中留下判断；这里会自动汇总。'
        : '目前还没有收到各维度的复盘内容。可先在健康、财务、任务或我的道路详情中留下判断；这里会自动汇总。'
      : filledNotes < factTotal
        ? `目前已有 ${filledNotes} 个维度填写复盘。当前总结只基于已填写内容，未填写的维度不会被推断或补全。`
        : scope === 'daily'
          ? '三个内置维度均已填写复盘，可以从生活状态、资源分配和执行情况几个角度进行综合回看。'
          : '四个内置维度均已填写复盘，可以从生活状态、资源分配、执行情况和长期方向几个角度进行综合回看。';

  return (
    <View style={styles.root}>
      <View style={[styles.hero, { backgroundColor: fold.ink }]}>
        <Text style={styles.heroEyebrow} maxFontSizeMultiplier={1.15}>
          {heroEyebrow}
        </Text>
        <Text style={[styles.heroTitle, { fontFamily: foldFonts.serif }]} maxFontSizeMultiplier={1.3}>
          {periodName}的复盘，不只是{scope === 'daily' ? '三' : '四'}份记录的拼接。
        </Text>
        <Text style={styles.heroBody} maxFontSizeMultiplier={1.25}>
          {summaryInsight}
        </Text>
      </View>

      {scope !== 'daily' ? (
        <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
          <View style={styles.panelHead}>
            <Text style={[styles.panelTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
              {scope === 'weekly' ? '一周全景' : '月度全景'}
            </Text>
            <Text style={[styles.panelRight, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
              {scope === 'weekly' ? '先看事实，再下结论' : '阶段性信号'}
            </Text>
          </View>
          <View style={styles.miniRow}>
            <MiniStat
              value={daysRecordedLabel(facts, scope)}
              label={scope === 'weekly' ? '有记录天数' : '留下记录'}
            />
            <MiniStat value={`${activeDims} / ${factTotal}`} label={scope === 'weekly' ? '有活动维度' : '关注维度'} />
            <MiniStat
              value={keyProgressLabel(facts, scope)}
              label={scope === 'weekly' ? '本周关键进展' : '关键成果'}
            />
          </View>
        </View>
      ) : null}

      <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.panelHead}>
          <Text style={[styles.panelTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
            {periodName}各维度复盘汇总
          </Text>
          <Text style={[styles.panelRight, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
            {filledNotes} / {factTotal} 已填写
          </Text>
        </View>
        <View style={styles.miniRow}>
          <MiniStat value={`${filledNotes} / ${factTotal}`} label="已完成复盘" />
          <MiniStat value={`${factTotal - filledNotes}`} label="待补充维度" />
          <MiniStat
            value={scope === 'daily' ? '日' : scope === 'weekly' ? '周' : '月'}
            label="当前周期"
          />
        </View>
        <View style={styles.sourceList}>
          {sourceNotes.map(n => (
            <SourceNote key={n.key} name={n.name} html={n.html} />
          ))}
        </View>
      </View>

      <View style={[styles.aiPanel, { backgroundColor: fold.sage2, borderColor: fold.heat1 }]}>
        <View style={styles.aiTop}>
          <View style={styles.aiLabelRow}>
            <View style={[styles.aiSpark, { backgroundColor: fold.heat1 }]}>
              <MaterialIcons name="auto-awesome" size={14} color={fold.pine} />
            </View>
            <Text style={[styles.aiTitle, { color: fold.pine }]} maxFontSizeMultiplier={1.25}>
              AI 综合分析
            </Text>
          </View>
          <View style={[styles.aiChip, { backgroundColor: fold.heat1 }]}>
            <Text style={[styles.aiChipText, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
              跨维度观察
            </Text>
          </View>
        </View>
        <Text style={[styles.aiSubhead, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
          整体观察
        </Text>
        <Text style={[styles.aiBody, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
          {crossOverview}
        </Text>
        <Text style={[styles.aiSubhead, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
          建议重点思考
        </Text>
        <View style={styles.aiPromptList}>
          {cross.prompts.map(line => (
            <Text key={line} style={[styles.aiPromptItem, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
              · {line}
            </Text>
          ))}
        </View>
        <View style={[styles.aiActions, { borderTopColor: fold.heat1 }]}>
          <Text style={[styles.aiDisclaimer, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
            仅基于已填写的维度复盘生成参考
          </Text>
          <Pressable
            onPress={() => setCrossTick(t => t + 1)}
            accessibilityRole="button"
            accessibilityLabel="更新综合分析"
            style={({ pressed }) => [
              styles.refreshBtn,
              { backgroundColor: fold.pineButton, opacity: pressed ? 0.88 : 1 },
            ]}>
            <Text style={[styles.refreshBtnText, { color: fold.onPineButton }]} maxFontSizeMultiplier={1.2}>
              更新综合分析
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.panelHead}>
          <Text style={[styles.panelTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
            {scope === 'daily' ? '今日复盘卡' : scope === 'weekly' ? '跨维度回看' : '本月复盘地图'}
          </Text>
          <Text style={[styles.panelRight, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
            {scope === 'daily' ? '建议 3—5 分钟' : scope === 'weekly' ? '从局部到整体' : '由用户填写'}
          </Text>
        </View>
        <View style={styles.promptList}>
          {prompts.map(p => (
            <View key={p.title} style={[styles.prompt, { backgroundColor: fold.paper2 }]}>
              <Text style={[styles.promptTitle, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
                {p.title}
              </Text>
              <Text style={[styles.promptHint, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
                {p.hint}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 11 },
  hero: {
    borderRadius: 17,
    padding: 16,
  },
  heroEyebrow: {
    fontSize: 9,
    letterSpacing: 1.4,
    color: '#C4D2C3',
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 18,
    lineHeight: 26,
    color: '#F8F5E9',
    marginTop: 8,
    marginBottom: 6,
  },
  heroBody: {
    fontSize: 10,
    lineHeight: 17,
    color: '#D3DDD1',
  },
  panel: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 15,
    gap: 10,
  },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  panelTitle: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  panelRight: { fontSize: 9, flexShrink: 0 },
  miniRow: {
    flexDirection: 'row',
    gap: 7,
  },
  miniStat: {
    flex: 1,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  miniValue: { fontSize: 15, fontWeight: '700', marginBottom: 3 },
  miniLabel: { fontSize: 9 },
  insight: {
    fontSize: 10,
    lineHeight: 16,
  },
  sourceList: { gap: 8 },
  sourceNote: {
    borderRadius: 12,
    padding: 11,
  },
  sourceHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sourceName: { fontSize: 10, fontWeight: '700' },
  sourceStatus: { fontSize: 8 },
  sourceBody: { fontSize: 10, lineHeight: 17 },
  sourceEmpty: { fontSize: 9, fontStyle: 'italic' },
  promptList: { gap: 8 },
  prompt: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  promptTitle: { fontSize: 10, fontWeight: '700', marginBottom: 5 },
  promptHint: { fontSize: 10, lineHeight: 16 },
  aiPanel: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 6,
  },
  aiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  aiLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
    minWidth: 0,
  },
  aiSpark: {
    width: 23,
    height: 23,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiTitle: { fontSize: 12, fontWeight: '700' },
  aiChip: { borderRadius: 20, paddingHorizontal: 7, paddingVertical: 4 },
  aiChipText: { fontSize: 9, fontWeight: '600' },
  aiSubhead: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  aiBody: { fontSize: 11, lineHeight: 18 },
  aiPromptList: { gap: 4, marginTop: 2 },
  aiPromptItem: { fontSize: 11, lineHeight: 18 },
  aiActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  aiDisclaimer: { flex: 1, fontSize: 9, lineHeight: 14 },
  refreshBtn: {
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  refreshBtnText: { fontSize: 11, fontWeight: '700' },
});
