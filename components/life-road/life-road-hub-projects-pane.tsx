/**
 * Hub：「本月项目」区块（列表 / 空态 / CTA）+ 未归入道路横幅。
 */
import { lifeRoadHubStyles as styles } from '@/components/life-road/life-road-hub.styles';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui/app-icon';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import type { RoadProjectRef } from '@/lib/life-road/life-road-tree';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

function weekKeyShort(weekKey?: string | null): string {
  if (!weekKey?.trim()) return '本月';
  const t = weekKey.trim();
  const m = /W(\d+)$/i.exec(t) ?? /[-_](\d+)$/.exec(t);
  if (m) return `W${m[1]}`;
  return t.slice(-2);
}

function projectStatusLabel(status: string): string {
  switch (status) {
    case 'active':
    case 'doing':
    case 'todo':
      return '进行中';
    case 'paused':
    case 'shelved':
    case 'blocked':
      return '暂搁';
    case 'done':
    case 'completed':
      return '已完成';
    default:
      return status || '项目';
  }
}

export type LifeRoadHubProjectsPaneProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  hasMonthNode: boolean;
  monthProjects: RoadProjectRef[];
  unplannedCount: number;
  onCreateProject: () => void;
  onOpenWeekSchedule: () => void;
  onPressProject: (projectId: string) => void;
  onManageUnplanned: () => void;
};

export function LifeRoadHubProjectsPane({
  lr,
  motionOn,
  hasMonthNode,
  monthProjects,
  unplannedCount,
  onCreateProject,
  onOpenWeekSchedule,
  onPressProject,
  onManageUnplanned,
}: LifeRoadHubProjectsPaneProps) {
  return (
    <>
      <FoldRiseIn animate={motionOn} index={4} fromY={10}>
        <View style={styles.hubSection}>
          <View style={styles.projSectionHead}>
            <Text style={[lifeRoadType.kickerTiny, { color: lr.sage }]}>
              本月项目 · {monthProjects.length}
            </Text>
            {hasMonthNode ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Pressable onPress={onCreateProject} hitSlop={8}>
                  <Text style={{ fontSize: 11, fontWeight: '500', color: lr.sage }}>+ 新建</Text>
                </Pressable>
                {monthProjects.length > 0 ? (
                  <Pressable onPress={onOpenWeekSchedule} hitSlop={8}>
                    <Text style={{ fontSize: 11, fontWeight: '500', color: lr.amber }}>周次排期</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
          {!hasMonthNode ? (
            <View
              style={[
                styles.emptySurface,
                { borderColor: lr.line, backgroundColor: lr.card },
              ]}>
              <Text style={{ fontSize: 12, color: lr.muted, textAlign: 'center' }}>
                创建本月目标后，即可挂载项目
              </Text>
            </View>
          ) : monthProjects.length === 0 ? (
            <View
              style={[
                styles.emptySurface,
                { borderColor: lr.line, backgroundColor: lr.card },
              ]}>
              <Text style={{ fontSize: 12, color: lr.sage, textAlign: 'center' }}>
                本月尚未挂载项目
              </Text>
              <Pressable
                onPress={onCreateProject}
                style={[styles.pineCta, { backgroundColor: lr.ink, marginTop: 12 }]}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: lr.onRoad }}>+ 新建项目</Text>
              </Pressable>
            </View>
          ) : (
            <View
              style={[
                styles.projList,
                { borderColor: lr.line, backgroundColor: lr.card },
              ]}>
              {monthProjects.map((p, idx) => (
                <Pressable
                  key={p.id}
                  onPress={() => onPressProject(p.id)}
                  style={[
                    styles.projListRow,
                    idx < monthProjects.length - 1
                      ? {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: lr.line,
                        }
                      : null,
                  ]}>
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <Text
                      style={{ fontSize: 14, fontWeight: '600', color: lr.ink, lineHeight: 20 }}
                      numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={{ fontSize: 11, color: lr.muted }} numberOfLines={1}>
                      {weekKeyShort(p.weekKey)} · {projectStatusLabel(p.status)}
                    </Text>
                  </View>
                  <AppIcon name="chevron-right" size={16} color={lr.muted} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </FoldRiseIn>

      {unplannedCount > 0 ? (
        <Pressable
          onPress={onManageUnplanned}
          style={[
            styles.unplannedBanner,
            { borderColor: lr.line, backgroundColor: lr.card },
          ]}>
          <Text style={{ flex: 1, fontSize: 12, color: lr.ink }}>
            有 <Text style={{ fontWeight: '600' }}>{unplannedCount}</Text> 个项目未归入道路
          </Text>
          <Text style={{ fontSize: 11, fontWeight: '500', color: lr.amber }}>在全景中管理 →</Text>
        </Pressable>
      ) : null}
    </>
  );
}
