/**
 * 全景：单年地铁图（年头 / Q Tab / 月站 / 项目 chip）。
 */
import { EditorialStatus } from '@/components/life-road/life-road-hub-chrome';
import { LifeRoadPanoramaAcceptanceList } from '@/components/life-road/life-road-panorama-acceptance-list';
import { lifeRoadPanoramaStyles as styles } from '@/components/life-road/life-road-panorama.styles';
import { AppIcon } from '@/components/ui/app-icon';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import type { MonthProjectProgress } from '@/lib/life-road/month-project-progress';
import type { RoadYearBranch } from '@/lib/life-road/life-road-tree';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type MeasurableStationHost = {
  measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void;
};

export type LifeRoadPanoramaYearMetroProps = {
  lr: LifeRoadPalette;
  yearBranch: RoadYearBranch;
  selectedQuarterTab: number;
  quarterNow: number;
  monthNow: number;
  revealEmptySeason: boolean;
  focusPulseId: string | null;
  /** 月节点 id → 绑定项目综合进度 */
  monthProjectProgressById?: Record<string, MonthProjectProgress>;
  onSelectQuarterTab: (q: 1 | 2 | 3 | 4) => void;
  onToggleRevealEmptySeason: () => void;
  onPressYear: (yearBranch: RoadYearBranch) => void;
  onPressQuarter: (args: {
    year: number;
    quarter: number;
    yearNodeId: string | null;
    quarterNode: LifeRoadNodeRow | null;
  }) => void;
  onPressMonth: (args: {
    year: number;
    quarter: number;
    month: number;
    quarterNodeId: string | null;
    monthNode: LifeRoadNodeRow | null;
  }) => void;
  onPressProject: (projectId: string) => void;
  onStationRef: (stationId: string, host: MeasurableStationHost | null) => void;
};

export function LifeRoadPanoramaYearMetro({
  lr,
  yearBranch,
  selectedQuarterTab,
  quarterNow,
  monthNow,
  revealEmptySeason,
  focusPulseId,
  monthProjectProgressById,
  onSelectQuarterTab,
  onToggleRevealEmptySeason,
  onPressYear,
  onPressQuarter,
  onPressMonth,
  onPressProject,
  onStationRef,
}: LifeRoadPanoramaYearMetroProps) {
  const year = yearBranch.year;
  const isNow = yearBranch.isCurrent;
  const activeQ = selectedQuarterTab;
  const qSlot =
    yearBranch.quarters.find((q) => q.quarter === activeQ) ??
    yearBranch.quarters[0] ??
    null;
  const emptyQuarters = yearBranch.quarters
    .filter((q) => !q.hasContent && !(isNow && q.quarter === quarterNow))
    .map((q) => q.quarter);

  return (
    <View
      style={[styles.metroCard, { borderColor: lr.line, backgroundColor: lr.card }]}>
      <Pressable onPress={() => onPressYear(yearBranch)} style={styles.metroYearHead}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[lifeRoadType.appTitle, { color: lr.ink, fontSize: 16 }]}>{year}</Text>
            {isNow ? (
              <View style={[styles.nowBadge, { backgroundColor: lr.amber }]}>
                <Text
                  style={{
                    fontSize: 9,
                    fontWeight: '700',
                    color: '#121A16',
                    letterSpacing: 0.8,
                  }}>
                  NOW
                </Text>
              </View>
            ) : null}
            <EditorialStatus status={yearBranch.node?.status} lr={lr} />
          </View>
          <Text
            style={[
              yearBranch.node?.title?.trim()
                ? styles.metroGoalTitle
                : styles.metroGoalTitleEmpty,
              { color: yearBranch.node?.title?.trim() ? lr.ink : lr.muted },
            ]}
            numberOfLines={2}>
            {yearBranch.node?.title?.trim() || `点击写下 ${year} 年度目标`}
          </Text>
        </View>
        <AppIcon name="chevron-right" size={16} color={lr.muted} />
      </Pressable>
      <LifeRoadPanoramaAcceptanceList
        lr={lr}
        extraData={yearBranch.node?.extra_data}
        label={`${year} 年达标清单`}
        defaultExpanded
      />

      <View style={[styles.qTabs, { backgroundColor: lr.paper2 }]}>
        {([1, 2, 3, 4] as const).map((q) => {
          const isEmpty = emptyQuarters.includes(q);
          if (isNow && isEmpty && !revealEmptySeason) {
            return (
              <View key={q} style={styles.qTabGhost}>
                <Text style={{ fontSize: 10, color: lr.muted }}>Q{q}</Text>
              </View>
            );
          }
          const sel = activeQ === q;
          return (
            <Pressable
              key={q}
              onPress={() => onSelectQuarterTab(q)}
              style={[styles.qTab, sel ? { backgroundColor: lr.card } : null]}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: sel ? lr.ink : lr.sage,
                }}>
                Q{q}
                {isNow && q === quarterNow ? ' ·' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {isNow && emptyQuarters.length > 0 ? (
        <Pressable onPress={onToggleRevealEmptySeason} style={{ paddingVertical: 6 }}>
          <Text style={{ fontSize: 10, color: lr.muted, textAlign: 'center' }}>
            {revealEmptySeason ? '收起空白季' : '空白季已自动收起 · 显示'}
          </Text>
        </Pressable>
      ) : null}

      <Pressable
        onPress={() =>
          onPressQuarter({
            year,
            quarter: activeQ,
            yearNodeId: yearBranch.node?.id ?? null,
            quarterNode: qSlot?.node ?? null,
          })
        }
        style={[styles.metroQHead, { borderBottomColor: lr.line }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[lifeRoadType.kickerTiny, { color: lr.sage }]}>
            Q{activeQ} 季度目标
          </Text>
          <Text
            style={[
              qSlot?.node?.title?.trim()
                ? styles.metroQGoalTitle
                : styles.metroQGoalTitleEmpty,
              { color: qSlot?.node?.title?.trim() ? lr.ink : lr.muted },
            ]}
            numberOfLines={2}>
            {qSlot?.node?.title?.trim() || '空白季 · 点此新建'}
          </Text>
        </View>
        <Text style={{ fontSize: 11, color: lr.muted }}>编辑</Text>
      </Pressable>
      <LifeRoadPanoramaAcceptanceList
        lr={lr}
        extraData={qSlot?.node?.extra_data}
        label={`Q${activeQ} 达标清单`}
        defaultExpanded
      />

      <View style={styles.metroTrack}>
        <View style={[styles.metroRail, { backgroundColor: lr.line }]} />
        {(qSlot?.months ?? []).map((m) => {
          const isCurr = isNow && m.month === monthNow;
          const hasNode = !!m.node;
          const stationId = m.node?.id ?? null;
          const pulsing = stationId != null && focusPulseId === stationId;
          const monthProgress =
            stationId && monthProjectProgressById
              ? monthProjectProgressById[stationId]
              : undefined;
          return (
            <View
              key={m.month}
              ref={(r) => {
                if (stationId) {
                  onStationRef(stationId, r as unknown as MeasurableStationHost | null);
                }
              }}
              collapsable={false}
              style={[styles.metroStation, pulsing ? styles.sonarFocus : null]}>
              <View
                style={[
                  styles.metroDot,
                  {
                    backgroundColor: isCurr ? lr.amber : hasNode ? '#5F8A6E' : lr.muted,
                    borderColor: lr.card,
                  },
                ]}
              />
              <Pressable
                onPress={() =>
                  onPressMonth({
                    year,
                    quarter: activeQ,
                    month: m.month,
                    quarterNodeId: qSlot?.node?.id ?? null,
                    monthNode: m.node ?? null,
                  })
                }>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: isCurr ? lr.amber : lr.ink,
                    }}>
                    {m.month} 月
                  </Text>
                  <EditorialStatus status={m.node?.status} lr={lr} />
                  {monthProgress && monthProgress.total > 0 ? (
                    <Text style={{ fontSize: 10, fontWeight: '600', color: lr.muted }}>
                      {monthProgress.percent}%
                    </Text>
                  ) : null}
                </View>
                <Text
                  style={[
                    m.node?.title?.trim()
                      ? styles.metroMonthGoalTitle
                      : styles.metroMonthGoalTitleEmpty,
                    { color: m.node?.title?.trim() ? lr.ink : lr.muted },
                  ]}
                  numberOfLines={2}>
                  {m.node?.title?.trim() || '尚未落子'}
                </Text>
                {monthProgress && monthProgress.total > 0 ? (
                  <View
                    style={{
                      marginTop: 8,
                      height: 2,
                      borderRadius: 999,
                      overflow: 'hidden',
                      backgroundColor: lr.paper2,
                    }}>
                    <View
                      style={{
                        height: '100%',
                        width: `${monthProgress.percent}%`,
                        borderRadius: 999,
                        backgroundColor:
                          monthProgress.percent >= 100 ? '#E0B35A' : '#5F8A6E',
                      }}
                    />
                  </View>
                ) : null}
              </Pressable>
              <LifeRoadPanoramaAcceptanceList
                lr={lr}
                extraData={m.node?.extra_data}
                label={`${m.month} 月达标清单`}
                defaultExpanded={false}
                style={{ marginTop: 8 }}
              />
              {m.projects.length > 0 ? (
                <View style={styles.metroChips}>
                  {m.projects.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => onPressProject(p.id)}
                      style={[styles.metroChip, { backgroundColor: lr.paper2 }]}>
                      <Text
                        style={{ fontSize: 10, fontWeight: '500', color: lr.ink }}
                        numberOfLines={1}>
                        {p.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}
