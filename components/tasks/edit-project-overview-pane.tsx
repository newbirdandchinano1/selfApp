/**
 * 编辑项目 · 本周与动态卡（1.G.2b）：本周安排 + 项目活动。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { editProjectFormStyles as cardStyles } from '@/components/tasks/edit-project-form.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type EditProjectWeekPlanItem = {
  id: string;
  title: string;
  ymd: string;
  dayLabel: string;
  timeLabel: string;
  inGrid: boolean;
};

export type EditProjectActivityFeedRow = {
  key: string;
  title: string;
  detail: string;
  when: string;
  tone: 'frog' | 'amber';
};

export type EditProjectOverviewPaneProps = {
  animate: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  overviewOpen: boolean;
  onToggleOverview: () => void;
  overviewSummary: string;
  weekPlanItems: EditProjectWeekPlanItem[];
  activityFeed: EditProjectActivityFeedRow[];
  onOpenCalendar: () => void;
  onOpenOverviewAll: () => void;
  onOpenTask: (taskId: string) => void;
  isDark: boolean;
  ink2: string;
  faint: string;
  frog: string;
  amber: string;
  mist: string;
};

export function EditProjectOverviewPane({
  animate,
  foldCardBg,
  foldCardBorder,
  overviewOpen,
  onToggleOverview,
  overviewSummary,
  weekPlanItems,
  activityFeed,
  onOpenCalendar,
  onOpenOverviewAll,
  onOpenTask,
  isDark,
  ink2,
  faint,
  frog,
  amber,
  mist,
}: EditProjectOverviewPaneProps) {
  return (
    <FoldRiseIn animate={animate} index={7} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View
        style={[
          cardStyles.fcard,
          styles.extraCard,
          { backgroundColor: foldCardBg, borderColor: foldCardBorder },
        ]}>
        <Pressable
          onPress={onToggleOverview}
          accessibilityRole="button"
          accessibilityState={{ expanded: overviewOpen }}
          style={({ pressed }) => [styles.collapseHead, { opacity: pressed ? 0.85 : 1 }]}>
          <Text style={{ fontSize: 13, fontWeight: '800', color: ink2 }}>本周与动态</Text>
          <Text style={{ fontSize: 10, color: faint, flex: 1 }} numberOfLines={1}>
            {overviewSummary}
          </Text>
          <MaterialIcons
            name={overviewOpen ? 'expand-less' : 'expand-more'}
            size={20}
            color="#8C998E"
          />
        </Pressable>

        {overviewOpen ? (
          <View style={{ marginTop: 4 }}>
            <View style={[styles.sectionHead, { marginTop: 6 }]}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#5B6A5D' }}>本周安排</Text>
              <Text style={{ fontSize: 10, color: faint, flex: 1 }}>
                {weekPlanItems.length > 0
                  ? `${weekPlanItems.length} 个叶子待推进`
                  : '暂无叶子'}
              </Text>
              <Pressable onPress={onOpenCalendar} hitSlop={8} style={{ marginLeft: 'auto' }}>
                <Text style={{ fontSize: 11, color: '#6F856B', fontWeight: '600' }}>日程 ›</Text>
              </Pressable>
            </View>
            {weekPlanItems.length === 0 ? (
              <Text style={{ fontSize: 12, color: faint, paddingVertical: 4 }}>
                本周尚无入格或到期的叶子任务
              </Text>
            ) : (
              weekPlanItems.map((item, i) => (
                <Pressable
                  key={item.id}
                  onPress={() => onOpenTask(item.id)}
                  style={[styles.histrow, i === 0 ? { borderTopWidth: 0 } : null]}>
                  <View
                    style={[
                      styles.hiBox,
                      {
                        backgroundColor: item.inGrid
                          ? 'rgba(79,124,81,0.12)'
                          : isDark
                            ? mist
                            : '#F1EDE1',
                      },
                    ]}>
                    {item.inGrid ? (
                      <MaterialIcons name="eco" size={12} color={frog} />
                    ) : (
                      <Text style={{ fontSize: 11 }}>·</Text>
                    )}
                  </View>
                  <View style={styles.hc2}>
                    <Text style={[styles.hcTitle, { color: ink2 }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={{ fontSize: 10, color: faint, marginTop: 1 }} numberOfLines={1}>
                      {[item.dayLabel, item.timeLabel].filter(Boolean).join(' · ')}
                      {' · '}
                      {item.inGrid ? '已入格' : '尚未入格'}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11, color: '#9DA69D', fontWeight: '600' }}>
                    {item.dayLabel}
                  </Text>
                </Pressable>
              ))
            )}

            <View style={[styles.sectionHead, { marginTop: 12 }]}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#5B6A5D' }}>项目活动</Text>
              <Pressable onPress={onOpenOverviewAll} hitSlop={8} style={{ marginLeft: 'auto' }}>
                <Text style={{ fontSize: 11, color: '#6F856B', fontWeight: '600' }}>全部 ›</Text>
              </Pressable>
            </View>
            {activityFeed.length === 0 ? (
              <Text style={{ fontSize: 12, color: faint, paddingVertical: 4 }}>
                入格、完成或恢复任务后会出现在这里
              </Text>
            ) : (
              activityFeed.map((row, i) => (
                <View
                  key={row.key}
                  style={[styles.actrow, i === 0 ? { borderTopWidth: 0, paddingTop: 2 } : null]}>
                  <View
                    style={[
                      styles.ad,
                      { backgroundColor: row.tone === 'frog' ? frog : amber },
                    ]}
                  />
                  <Text style={[styles.at, { color: ink2 }]} numberOfLines={2}>
                    <Text style={{ fontWeight: '700' }}>{row.title}</Text>
                    {row.detail}
                  </Text>
                  <Text style={[styles.aw, { color: faint }]}>{row.when}</Text>
                </View>
              ))
            )}
          </View>
        ) : null}
      </View>
    </FoldRiseIn>
  );
}

const styles = StyleSheet.create({
  extraCard: { paddingVertical: 9 },
  collapseHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  histrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(232,224,210,0.55)',
  },
  hiBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hc2: { flex: 1, minWidth: 0 },
  hcTitle: { fontSize: 13, fontWeight: '700' },
  actrow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(232,224,210,0.55)',
  },
  ad: { width: 6, height: 6, borderRadius: 3, marginTop: 5 },
  at: { flex: 1, fontSize: 12, lineHeight: 17 },
  aw: { fontSize: 10, marginTop: 2 },
});
