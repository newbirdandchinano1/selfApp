/**
 * tasks-overview · 完成热力图（1.G.5.tasks-overview.1）：布局计算、GlobalHeatmap 与图例卡片，纯展示。
 */
import type { HeatmapCell } from '@/lib/tasks/tasks-global-heatmap';
import { tasksOverviewStyles as styles, type TasksOverviewPalette } from '@/components/tasks/tasks-overview-styles';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const DOW = ['一', '二', '三', '四', '五', '六', '日'];
const ROW_LABEL = 26;
const GAP = 6;
const MIN_CELL = 15;
const MAX_CELL = 24;

/** 根据容器宽度计算周数与格子边长，使热力图横向铺满且格子足够大 */
export function computeHeatLayout(containerWidth: number) {
  const inner = Math.max(100, containerWidth - ROW_LABEL);
  let weeks = Math.floor((inner + GAP) / (MIN_CELL + GAP));
  weeks = Math.max(8, Math.min(20, weeks));
  let cell = (inner - (weeks - 1) * GAP) / weeks;
  while (cell > MAX_CELL + 0.5 && weeks > 8) {
    weeks -= 1;
    cell = (inner - (weeks - 1) * GAP) / weeks;
  }
  while (cell < MIN_CELL - 0.01 && weeks < 20) {
    weeks += 1;
    cell = (inner - (weeks - 1) * GAP) / weeks;
  }
  cell = Math.max(MIN_CELL, Math.min(MAX_CELL, cell));
  return { weeks, cell, gap: GAP, rowLabel: ROW_LABEL };
}

function GlobalHeatmap({
  grid,
  maxCount,
  cell,
  gap,
  rowLabelWidth,
  emptyBg,
  fillLow,
  fillMid,
  fillHigh,
  border,
  muted,
  selectedYmd,
  accentColor,
  onCellPress,
}: {
  grid: HeatmapCell[][];
  maxCount: number;
  cell: number;
  gap: number;
  rowLabelWidth: number;
  emptyBg: string;
  fillLow: string;
  fillMid: string;
  fillHigh: string;
  border: string;
  muted: string;
  selectedYmd: string | null;
  accentColor: string;
  onCellPress: (cellData: HeatmapCell) => void;
}) {
  const levelFor = (c: number) => {
    if (c <= 0) return 0;
    const cap = Math.max(maxCount, 1);
    const r = c / cap;
    if (r <= 0.34) return 1;
    if (r <= 0.67) return 2;
    return 3;
  };
  const colHeight = 7 * cell + 6 * gap;
  const radius = Math.max(4, Math.min(8, cell * 0.22));

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      <View style={{ width: rowLabelWidth, height: colHeight, marginRight: 4 }}>
        {DOW.map((d, i) => (
          <View key={d} style={{ height: cell, marginBottom: i < 6 ? gap : 0, justifyContent: 'center' }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: muted }}>{d}</Text>
          </View>
        ))}
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap, height: colHeight }}>
        {grid.map((col, wi) => (
          <View key={wi} style={{ flex: 1, gap }}>
            {col.map((cellData) => {
              const lvl = cellData.inRange ? levelFor(cellData.count) : 0;
              const bg = !cellData.inRange ? emptyBg : lvl === 0 ? emptyBg : lvl === 1 ? fillLow : lvl === 2 ? fillMid : fillHigh;
              const borderColor = cellData.inRange ? border : `${border}44`;
              const selected = selectedYmd === cellData.ymd;
              return (
                <Pressable
                  key={cellData.ymd}
                  onPress={() => onCellPress(cellData)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${cellData.ymd}，完成 ${cellData.count} 次`}
                  style={({ pressed }) => [
                    {
                      width: '100%',
                      height: cell,
                      borderRadius: radius,
                      backgroundColor: bg,
                      borderWidth: selected ? 2.5 : StyleSheet.hairlineWidth,
                      borderColor: selected ? accentColor : borderColor,
                      opacity: pressed ? 0.82 : 1,
                      shadowColor: selected ? accentColor : 'transparent',
                      shadowOffset: { width: 0, height: 0 },
                      shadowOpacity: selected ? 0.45 : 0,
                      shadowRadius: selected ? 4 : 0,
                      elevation: selected ? 3 : 0,
                    },
                  ]}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

export type TasksOverviewHeatmapProps = {
  palette: TasksOverviewPalette;
  heatmapGrid: HeatmapCell[][];
  heatMax: number;
  cell: number;
  gap: number;
  rowLabelWidth: number;
  selectedHeatYmd: string | null;
  onCellPress: (cellData: HeatmapCell) => void;
  heatWeeks: number;
  minDataYmd: string | null;
  onLayoutWidth?: (width: number) => void;
};

export function TasksOverviewHeatmap({
  palette,
  heatmapGrid,
  heatMax,
  cell,
  gap,
  rowLabelWidth,
  selectedHeatYmd,
  onCellPress,
  heatWeeks,
  minDataYmd,
  onLayoutWidth,
}: TasksOverviewHeatmapProps) {
  const { isDark, surface, border, outline, primary, secondary } = palette;
  const emptyBg = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(194,198,214,0.35)';
  const fillLow = isDark ? 'rgba(52,211,153,0.28)' : 'rgba(0,108,73,0.22)';
  const fillMid = isDark ? 'rgba(52,211,153,0.48)' : 'rgba(0,108,73,0.45)';
  const fillHigh = isDark ? 'rgba(52,211,153,0.78)' : 'rgba(0,108,73,0.72)';

  return (
    <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
      <Text style={[styles.sectionLabel, { color: outline }]}>完成热力图</Text>
      <Text style={[styles.subHint, { color: outline }]}>
        近 {heatWeeks} 周 · 每日「标记完成」次数（格子宽度随屏幕铺满）{minDataYmd ? ` · 最早记录 ${minDataYmd}` : ''}
      </Text>
      <View
        style={{ width: '100%' }}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 40) onLayoutWidth?.(w);
        }}>
        {heatmapGrid.length > 0 ? (
          <GlobalHeatmap
            grid={heatmapGrid}
            maxCount={heatMax}
            cell={cell}
            gap={gap}
            rowLabelWidth={rowLabelWidth}
            emptyBg={emptyBg}
            fillLow={fillLow}
            fillMid={fillMid}
            fillHigh={fillHigh}
            border={border}
            muted={outline}
            selectedYmd={selectedHeatYmd}
            accentColor={primary}
            onCellPress={onCellPress}
          />
        ) : null}
      </View>
      <View style={styles.legendRow}>
        <Text style={[styles.legendText, { color: outline }]}>较少</Text>
        <View style={[styles.legendDot, { backgroundColor: fillLow, borderColor: border }]} />
        <View style={[styles.legendDot, { backgroundColor: fillMid, borderColor: border }]} />
        <View style={[styles.legendDot, { backgroundColor: fillHigh, borderColor: border }]} />
        <Text style={[styles.legendText, { color: outline }]}>较多</Text>
      </View>
    </View>
  );
}
