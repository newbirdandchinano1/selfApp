/**
 * 完成热力卡：每一天的完成密度 + 本周完成次数 + 16 周热力网格 + 选中日头部。
 * 纯展示：读取计数、受热力单元格点击、暴露 selectedYmd / onSelectYmd。
 * 由页面统一提供 SafeAreaView / ScrollView / 入场动效包裹。
 */
import { HeatBloomCell } from '@/components/tasks/heat-bloom-cell';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { addDays, formatYmd } from '@/lib/date';
import {
  computeMonthlyAverageMap,
  heatmapLevelFromMonthlyAverage,
} from '@/lib/tasks/tasks-global-heatmap';
import React from 'react';
import { type LayoutChangeEvent, Text, View } from 'react-native';
import { completionHeatmapStyles } from './completion-heatmap-styles';

const HEAT_WEEKS = 16;
/** 设计稿 `.hmap-lg` 基准 12px；按卡片可用宽度放大铺满，高度随格等比 */
const CELL_MIN = 12;
const CELL_MAX = 20;
const CELL_GAP = 3;

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addLocalDays(d: Date, n: number): Date {
  return addDays(startOfLocalDay(d), n);
}

function mondayOfWeekContaining(d: Date): Date {
  const sod = startOfLocalDay(d);
  const dow = sod.getDay();
  const deltaMon = dow === 0 ? -6 : 1 - dow;
  return addLocalDays(sod, deltaMon);
}

type HeatCell = { level: number | null; ymd: string | null; count: number };

export type CompletionHeatmapCardProps = {
  /** 已选日期（null 表示未选中） */
  selectedYmd: string | null;
  /** 更改选中日期 */
  onSelectYmd: (ymd: string | null) => void;
  /** 各类目完成数合并映射 */
  combined: Map<string, number>;
  /** 当前逻辑日 ymd，用于判断今天/未来格 */
  logicalTodayYmd: string;
  /** 选中日期的各计数 */
  frogCount: number;
  todoCount: number;
  habitCount: number;
  /** 选中日期短显示（如 11月27日） */
  dateDisplay?: string;
  /** 星期显示（如 周五） */
  weekdayDisplay?: string;
  /** 封存提示文案（逻辑日已封存 / 逻辑日进行中 / ''） */
  sealedLabel?: string;
  /** 热力色板，共 6 层 */
  heatColors?: string[];
  /** 是否开启完整动效 */
  fullMotion?: boolean;
  /** 是否允许格点入场动效 */
  pageEnterAnimate?: boolean;
  /** 主题色 */
  ink2?: string;
  faint?: string;
  pond?: string;
  sun?: string;
  paper?: string;
  line2?: string;
  /** 卡片背景（随暗色主题变化） */
  cardBackgroundColor?: string;
  isDark?: boolean;
};

export function CompletionHeatmapCard(props: CompletionHeatmapCardProps) {
  const {
    selectedYmd,
    onSelectYmd,
    combined,
    logicalTodayYmd,
    frogCount,
    todoCount,
    habitCount,
    dateDisplay = '',
    weekdayDisplay = '',
    sealedLabel = '',
    heatColors = [],
    fullMotion = true,
    pageEnterAnimate = false,
    ink2 = '#1F2937',
    faint = '#6B7280',
    pond = '#2F6F4F',
    sun = '#E8A33D',
    paper = '#FFFFFF',
    line2 = '#E5DECF',
    cardBackgroundColor = 'rgba(255,252,245,0.92)',
    isDark = false,
  } = props;
  const { fonts } = useTaskFoldTheme();
  const styles = completionHeatmapStyles;

  const [mapWidth, setMapWidth] = React.useState(0);
  const cellSize = React.useMemo(() => {
    if (mapWidth <= 0) return CELL_MIN;
    const gaps = (HEAT_WEEKS - 1) * CELL_GAP;
    const raw = (mapWidth - gaps) / HEAT_WEEKS;
    return Math.min(CELL_MAX, Math.max(CELL_MIN, Math.floor(raw * 10) / 10));
  }, [mapWidth]);
  const onMapLayout = React.useCallback((e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    setMapWidth((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
  }, []);

  const weekTotal = React.useMemo(() => {
    let n = 0;
    const thisMonday = mondayOfWeekContaining(startOfLocalDay(new Date()));
    const startYmd = formatYmd(thisMonday);
    for (const [ymd, c] of combined) {
      if (ymd >= startYmd && ymd <= logicalTodayYmd) n += c;
    }
    return n;
  }, [combined, logicalTodayYmd]);

  const weekColumns = React.useMemo(() => {
    const thisMonday = mondayOfWeekContaining(startOfLocalDay(new Date()));
    const gridStartMonday = addLocalDays(thisMonday, -(HEAT_WEEKS - 1) * 7);
    const cols: { cells: HeatCell[] }[] = [];
    const validDayYmds: string[] = [];
    for (let c = 0; c < HEAT_WEEKS; c++) {
      const monday = addLocalDays(gridStartMonday, c * 7);
      const cells: HeatCell[] = [];
      for (let r = 0; r < 7; r++) {
        const day = addLocalDays(monday, r);
        const ymd = formatYmd(day);
        if (ymd > logicalTodayYmd) {
          cells.push({ level: null, ymd: null, count: 0 });
        } else {
          validDayYmds.push(ymd);
          cells.push({ level: 0, ymd, count: combined.get(ymd) ?? 0 });
        }
      }
      cols.push({ cells });
    }
    const monthAvgMap = computeMonthlyAverageMap(validDayYmds, combined);
    for (const col of cols) {
      for (const cell of col.cells) {
        if (!cell.ymd) continue;
        cell.level = heatmapLevelFromMonthlyAverage(
          cell.count,
          cell.ymd.slice(0, 7),
          monthAvgMap,
        );
      }
    }
    return cols;
  }, [combined, logicalTodayYmd]);

  return (
    <View style={[styles.card, { backgroundColor: cardBackgroundColor, borderColor: line2 }]}>
      <View style={styles.htop}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.htopTitle, { color: ink2 }]}>每一天的完成密度</Text>
          <Text style={[styles.htopSub, { color: faint }]}>
            颜色越深 = 完成越多 · 点击格子展开
          </Text>
        </View>
        <View style={styles.super}>
          <Text style={[styles.superNum, { color: pond, fontFamily: fonts.mono }]}>
            {weekTotal}
          </Text>
          <Text style={[styles.superLabel, { color: faint }]}>本周完成次数</Text>
        </View>
      </View>

      <View
        style={[
          styles.hmap,
          {
            gap: CELL_GAP,
            minHeight: cellSize * 7 + CELL_GAP * 6,
            paddingVertical: 4,
          },
        ]}
        onLayout={onMapLayout}>
        {weekColumns.map((col, c) => (
          <View key={`w-${c}`} style={{ gap: CELL_GAP }}>
            {col.cells.map((cell, r) => {
              const isFuture = cell.level === null || !cell.ymd;
              const selected = !isFuture && cell.ymd === selectedYmd;
              const isToday = !isFuture && cell.ymd === logicalTodayYmd;
              const level = isFuture ? 0 : Math.min(5, Math.max(0, cell.level ?? 0));
              const color = isFuture
                ? isDark
                  ? 'transparent'
                  : 'rgba(228,222,209,0.45)'
                : heatColors[level] ?? '#E5DECF';
              // 设计稿 buildHeat：--i = c*7+r（按列错峰，视觉斜向扫过）
              const bloomIndex = c * 7 + r;
              return (
                <HeatBloomCell
                  key={`c-${c}-r-${r}`}
                  index={bloomIndex}
                  color={color}
                  selected={!!selected}
                  isToday={!!isToday}
                  disabled={isFuture}
                  onPress={() => {
                    if (!cell.ymd) return;
                    onSelectYmd(selectedYmd === cell.ymd ? null : cell.ymd);
                  }}
                  animate={pageEnterAnimate && !isFuture}
                  fullMotion={fullMotion}
                  paper={paper}
                  pond={pond}
                  sun={sun}
                  cellSize={cellSize}
                  hitPadding={cellSize >= 16 ? 0 : 2}
                />
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.hlegend}>
        <Text style={[styles.legendText, { color: faint }]}>少</Text>
        {heatColors.map((c, i) => (
          <View key={i} style={[styles.swatch, { backgroundColor: c }]} />
        ))}
        <Text style={[styles.legendText, { color: faint }]}>多</Text>
        <Text style={[styles.legendText, { color: faint, marginLeft: 'auto' }]}>
          周一 → 周日 · 共 {HEAT_WEEKS} 周
        </Text>
      </View>

      {selectedYmd ? (
        <View style={[styles.selectedday, { borderTopColor: 'rgba(216,205,187,0.6)' }]}>
          <Text style={[styles.selDate, { color: pond, fontFamily: fonts.serif }]}>
            {dateDisplay}
          </Text>
          <Text style={[styles.selMeta, { color: faint }]}>
            {weekdayDisplay}
            {sealedLabel ? ` · ${sealedLabel}` : ''}
          </Text>
          <View style={styles.chips}>
            <Text style={[styles.chip, { backgroundColor: '#E8F3E8', color: '#5D7559' }]}>
              青蛙 {frogCount}
            </Text>
            <Text style={[styles.chip, { backgroundColor: '#E8F3E8', color: '#5D7559' }]}>
              待办 {todoCount}
            </Text>
            <Text style={[styles.chip, { backgroundColor: '#E8F3E8', color: '#5D7559' }]}>
              习惯 {habitCount}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
