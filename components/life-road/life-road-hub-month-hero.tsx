/**
 * Hub：月目标 Hero（有目标 / 空态）+ 本月达标清单 + 上下文抽屉（Q / 年）。
 */
import {
  ChevronDownIcon,
  EditorialStatus,
  HeroGradientFill,
  HorizonBeacon,
} from '@/components/life-road/life-road-hub-widgets';
import { lifeRoadHubStyles as styles } from '@/components/life-road/life-road-hub.styles';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui/app-icon';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import {
  acceptanceProgress,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import type { MonthProjectProgress } from '@/lib/life-road/month-project-progress';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const MONTH_ABBR = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

export type LifeRoadHubMonthHeroProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  monthNow: number;
  quarterNow: number;
  yearNow: number;
  monthNode: LifeRoadNodeRow | null;
  monthTitle: string;
  monthNote: string;
  monthAcceptance: LifeRoadAcceptanceItem[];
  /** 绑定项目任务综合进度；total=0 时不展示条 */
  monthProjectProgress?: MonthProjectProgress;
  hubContextDrawerOpen: boolean;
  qPreviewTitle: string;
  qPreviewShort: string;
  quarterTitle: string;
  yearTitle: string;
  onEditMonth: () => void;
  onCreateMonth: () => void;
  onToggleContextDrawer: () => void;
  onPressQuarter: () => void;
  onPressYear: () => void;
};

function CheckMark({ color }: { color: string }) {
  return (
    <Svg width={9} height={9} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12.5l4.5 4.5L19 7"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function AcceptanceRow({
  item,
  depth,
}: {
  item: LifeRoadAcceptanceItem;
  depth: number;
}) {
  const children = item.children ?? [];
  return (
    <View>
      <View style={[styles.acceptRow, { paddingLeft: depth * 12 }]}>
        <View
          style={[
            styles.acceptCheck,
            item.done
              ? { borderColor: '#A9C7B9', backgroundColor: '#A9C7B9' }
              : { borderColor: 'rgba(233,242,237,0.35)', backgroundColor: 'transparent' },
          ]}>
          {item.done ? <CheckMark color="#1A2E24" /> : null}
        </View>
        <Text
          style={[
            styles.acceptText,
            {
              color: item.done ? 'rgba(233,242,237,0.45)' : '#E9F2ED',
              textDecorationLine: item.done ? 'line-through' : 'none',
            },
          ]}
          numberOfLines={2}>
          {item.text.trim() || '未命名'}
        </Text>
      </View>
      {children.map((ch) => (
        <AcceptanceRow key={ch.id} item={ch} depth={depth + 1} />
      ))}
    </View>
  );
}

export function LifeRoadHubMonthHero({
  lr,
  motionOn,
  monthNow,
  quarterNow,
  yearNow,
  monthNode,
  monthTitle,
  monthNote,
  monthAcceptance,
  monthProjectProgress,
  hubContextDrawerOpen,
  qPreviewTitle,
  qPreviewShort,
  quarterTitle,
  yearTitle,
  onEditMonth,
  onCreateMonth,
  onToggleContextDrawer,
  onPressQuarter,
  onPressYear,
}: LifeRoadHubMonthHeroProps) {
  const acceptProgress = useMemo(
    () => acceptanceProgress(monthAcceptance),
    [monthAcceptance],
  );

  return (
    <>
      <FoldRiseIn animate={motionOn} index={2} fromY={10}>
        {monthNode && monthTitle ? (
          <View style={[styles.monthHeroDark, { backgroundColor: lr.roadDeep }]}>
            <HeroGradientFill from={lr.roadDeep} to={lr.roadDeepMid} />
            <HorizonBeacon />
            <View style={[styles.monthHeroTop, styles.heroFg]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
                <Text style={[lifeRoadType.kickerTiny, { color: '#E0B072' }]}>
                  {MONTH_ABBR[monthNow - 1]} · {monthNow}月焦点
                </Text>
                <EditorialStatus status={monthNode.status} onDark lr={lr} />
              </View>
              <Pressable onPress={onEditMonth} style={styles.ghostEditBtn}>
                <Text style={{ fontSize: 11, fontWeight: '500', color: '#E9F2ED' }}>编辑</Text>
              </Pressable>
            </View>
            <Pressable onPress={onEditMonth} style={styles.heroFg}>
              <Text style={[styles.monthHeroTitle, { color: '#FFFFFF' }]}>{monthTitle}</Text>
              {monthNote ? (
                <Text
                  style={{ marginTop: 8, fontSize: 12, lineHeight: 20, color: '#A9C7B9' }}
                  numberOfLines={3}>
                  {monthNote}
                </Text>
              ) : null}
            </Pressable>

            <Pressable onPress={onEditMonth} style={[styles.heroFg, styles.acceptBlock]}>
              <View style={styles.acceptHead}>
                <Text style={{ fontSize: 11, color: 'rgba(233,242,237,0.75)' }}>
                  本月达标清单
                </Text>
                {acceptProgress.total > 0 ? (
                  <Text style={{ fontSize: 11, fontWeight: '600', color: '#E9F2ED' }}>
                    {acceptProgress.done}/{acceptProgress.total}
                  </Text>
                ) : null}
              </View>
              {monthAcceptance.length > 0 ? (
                <View style={styles.acceptList}>
                  {monthAcceptance.map((item) => (
                    <AcceptanceRow key={item.id} item={item} depth={0} />
                  ))}
                </View>
              ) : (
                <Text style={styles.acceptEmpty}>暂无达标项 · 点此编辑添加</Text>
              )}
            </Pressable>

            {monthProjectProgress && monthProjectProgress.total > 0 ? (
              <View style={[styles.heroFg, { marginTop: 12 }]}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                  }}>
                  <Text style={{ fontSize: 11, color: 'rgba(233,242,237,0.75)' }}>
                    本月绑定 · {monthProjectProgress.total} 个项目
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: '#E9F2ED' }}>
                    {monthProjectProgress.percent}%
                  </Text>
                </View>
                <View
                  style={[
                    styles.progressTrack,
                    { backgroundColor: 'rgba(255,255,255,0.12)', marginBottom: 0 },
                  ]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${monthProjectProgress.percent}%`,
                        backgroundColor:
                          monthProjectProgress.percent >= 100 ? '#E0B35A' : '#A9C7B9',
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}
            <View
              style={[
                styles.heroFoot,
                styles.heroFg,
                { borderTopColor: 'rgba(255,255,255,0.1)' },
              ]}>
              <Pressable
                onPress={onToggleContextDrawer}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                <Text style={{ fontSize: 11, color: 'rgba(233,242,237,0.9)' }} numberOfLines={1}>
                  {qPreviewTitle
                    ? `Q${quarterNow} · ${qPreviewShort}`
                    : `Q${quarterNow} 尚未落子`}
                </Text>
                <ChevronDownIcon open={hubContextDrawerOpen} color="rgba(233,242,237,0.85)" />
              </Pressable>
            </View>
          </View>
        ) : (
          <View
            style={[
              styles.monthHeroEmpty,
              { borderColor: lr.line, backgroundColor: lr.card },
            ]}>
            <Text style={[lifeRoadType.kickerTiny, { color: lr.sage }]}>
              {MONTH_ABBR[monthNow - 1]} · {monthNow}月
            </Text>
            <Text style={[lifeRoadType.serifEmpty, { color: lr.ink, marginTop: 10 }]}>
              写下这个月要推进的方向
            </Text>
            <Text style={{ marginTop: 6, fontSize: 12, color: lr.sage, textAlign: 'center' }}>
              确立本月目标后，即可挂载执行项目。
            </Text>
            <Pressable
              onPress={onCreateMonth}
              style={[styles.pineCta, { backgroundColor: lr.ink, marginTop: 14 }]}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: lr.onRoad }}>创建本月目标</Text>
            </Pressable>
          </View>
        )}
      </FoldRiseIn>

      {hubContextDrawerOpen ? (
        <FoldRiseIn animate={motionOn} index={2} fromY={6}>
          <View
            style={[
              styles.contextDrawer,
              { borderColor: lr.line, backgroundColor: lr.card },
            ]}>
            <Pressable
              onPress={onPressQuarter}
              style={[styles.drawerRow, { borderBottomColor: lr.line }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[lifeRoadType.kickerTiny, { color: lr.sage }]}>
                  当前季度 · Q{quarterNow}
                </Text>
                <Text
                  style={{ marginTop: 3, fontSize: 12, fontWeight: '500', color: lr.ink }}
                  numberOfLines={1}>
                  {quarterTitle || '尚未落子 · 点击创建'}
                </Text>
              </View>
              <AppIcon name="chevron-right" size={14} color={lr.muted} />
            </Pressable>
            <Pressable onPress={onPressYear} style={styles.drawerRowLast}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[lifeRoadType.kickerTiny, { color: lr.sage }]}>
                  {yearNow} 年度目标
                </Text>
                <Text
                  style={{ marginTop: 3, fontSize: 12, fontWeight: '500', color: lr.ink }}
                  numberOfLines={1}>
                  {yearTitle || '尚未写下年目标'}
                </Text>
              </View>
              <AppIcon name="chevron-right" size={14} color={lr.muted} />
            </Pressable>
          </View>
        </FoldRiseIn>
      ) : null}
    </>
  );
}
