import type { TaskFoldPalette } from '@/constants/task-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
import { candidateKey } from './helpers';
import { styles } from './styles';
import type { DisplayCandidate, ProjectPlaceGroup, SegKey } from './types';
import { CandRow, PlaceProjectTreeList, SheetSeg } from './ui-parts';

export type SchedulePlaceListStepProps = {
  tf: TaskFoldPalette;
  fonts: ReturnType<typeof useTaskFoldTheme>['fonts'];
  isDark: boolean;
  animate: boolean;
  winH: number;
  seg: SegKey;
  setSeg: React.Dispatch<React.SetStateAction<SegKey>>;
  query: string;
  setQuery: React.Dispatch<React.SetStateAction<string>>;
  onlyEligible: boolean;
  setOnlyEligible: React.Dispatch<React.SetStateAction<boolean>>;
  loading: boolean;
  batchMode: boolean;
  setBatchMode: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedByKey: React.Dispatch<React.SetStateAction<Map<string, DisplayCandidate>>>;
  selectedKeys: Set<string>;
  selectedCount: number;
  eligible: DisplayCandidate[];
  blocked: DisplayCandidate[];
  filteredEligible: DisplayCandidate[];
  filteredBlocked: DisplayCandidate[];
  blockedOpen: boolean;
  setBlockedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  projectPlaceGroups: ProjectPlaceGroup[];
  collapsedProjectIds: Record<string, boolean>;
  collapsedTaskIds: Record<string, boolean>;
  toggleProjectCollapsed: (id: string) => void;
  toggleTaskCollapsed: (id: string) => void;
  handlePickCandidate: (item: DisplayCandidate) => void;
  enterSpanFromBatch: () => void;
};

export function SchedulePlaceListStep(props: SchedulePlaceListStepProps) {
  const {
    tf,
    fonts,
    isDark,
    animate,
    winH,
    seg,
    setSeg,
    query,
    setQuery,
    onlyEligible,
    setOnlyEligible,
    loading,
    batchMode,
    setBatchMode,
    setSelectedByKey,
    selectedKeys,
    selectedCount,
    eligible,
    blocked,
    filteredEligible,
    filteredBlocked,
    blockedOpen,
    setBlockedOpen,
    projectPlaceGroups,
    collapsedProjectIds,
    collapsedTaskIds,
    toggleProjectCollapsed,
    toggleTaskCollapsed,
    handlePickCandidate,
    enterSpanFromBatch,
  } = props;

  return (
            <View style={{ flexGrow: 1, minHeight: 120 }}>
              <SheetSeg tf={tf} value={seg} onChange={setSeg} />

              <View
                style={[
                  styles.searchRow,
                  {
                    backgroundColor: isDark ? tf.paper3 : 'rgba(255,252,245,0.7)',
                    borderColor: isDark ? tf.line : 'rgba(216,205,187,0.8)',
                  },
                ]}>
                <MaterialIcons name="search" size={16} color={tf.faint} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="搜索任务或项目…"
                  placeholderTextColor={tf.faint}
                  style={[styles.searchInput, { color: tf.ink }]}
                  returnKeyType="search"
                />
                <Pressable
                  onPress={() => setOnlyEligible((v) => !v)}
                  hitSlop={6}
                  style={styles.onlyEligible}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: onlyEligible ? '700' : '500',
                      color: onlyEligible ? tf.pond : tf.faint,
                    }}>
                    仅可入格
                  </Text>
                </Pressable>
              </View>

              {loading ? (
                <ActivityIndicator color={tf.pond} style={{ marginVertical: 28 }} />
              ) : (
                <ScrollView
                  style={{ maxHeight: Math.round(winH * 0.52) }}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}>
                  <View style={styles.capRow}>
                    <Text style={[styles.capTitle, { color: tf.muted }]}>
                      {seg === 'projectTask' ? '项目树' : '最佳空档'}
                    </Text>
                    <Text style={[styles.capHint, { color: tf.faint }]}>
                      {seg === 'projectTask'
                        ? '按项目折叠 · 叶子可入格'
                        : '按优先级与截止时间排序'}
                    </Text>
                    <Pressable
                      onPress={() => {
                        setBatchMode((v) => {
                          if (v) setSelectedByKey(new Map());
                          return !v;
                        });
                      }}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityState={{ selected: batchMode }}
                      accessibilityLabel={batchMode ? '退出多选' : '开启多选批量指派'}
                      style={[
                        styles.batchToggle,
                        {
                          borderColor: batchMode ? tf.pond : tf.line2,
                          backgroundColor: batchMode ? tf.lily2 : 'transparent',
                        },
                      ]}>
                      <MaterialIcons
                        name={batchMode ? 'checklist' : 'library-add-check'}
                        size={13}
                        color={batchMode ? tf.pond : tf.muted}
                      />
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: batchMode ? tf.pond : tf.muted,
                        }}>
                        {batchMode ? '多选中' : '多选'}
                      </Text>
                    </Pressable>
                  </View>

                  {seg === 'projectTask' ? (
                    projectPlaceGroups.length === 0 ? (
                      <Text style={[styles.emptyText, { color: tf.muted }]}>
                        {eligible.length === 0 && blocked.length === 0
                          ? '当日暂无可指派项。'
                          : '当前筛选下暂无项目 / 任务。'}
                      </Text>
                    ) : (
                      <PlaceProjectTreeList
                        tf={tf}
                        fonts={fonts}
                        groups={projectPlaceGroups}
                        collapsedProjectIds={collapsedProjectIds}
                        collapsedTaskIds={collapsedTaskIds}
                        animate={animate}
                        batchMode={batchMode}
                        selectedKeys={selectedKeys}
                        onToggleProject={toggleProjectCollapsed}
                        onToggleTask={toggleTaskCollapsed}
                        onPick={handlePickCandidate}
                      />
                    )
                  ) : filteredEligible.length === 0 ? (
                    <Text style={[styles.emptyText, { color: tf.muted }]}>
                      {eligible.length === 0
                        ? '当日暂无可指派项。'
                        : '当前筛选下暂无可入格项。'}
                    </Text>
                  ) : (
                    filteredEligible.map((c, i) => (
                      <CandRow
                        key={`${c.kind}-${c.id}`}
                        tf={tf}
                        fonts={fonts}
                        item={c}
                        index={i}
                        animate={animate}
                        batchMode={batchMode}
                        checked={selectedKeys.has(candidateKey(c))}
                        onPress={() => handlePickCandidate(c)}
                      />
                    ))
                  )}

                  {seg !== 'projectTask' && !onlyEligible && blocked.length > 0 ? (
                    <>
                      <Pressable
                        onPress={() => setBlockedOpen((v) => !v)}
                        style={[styles.capRow, { marginTop: 8 }]}>
                        <Text style={[styles.capTitle, { color: tf.muted }]}>暂不可入格</Text>
                        <Text style={[styles.capHint, { color: tf.faint }]}>
                          {blockedOpen
                            ? `${filteredBlocked.length} 项`
                            : '点开查看原因'}
                        </Text>
                        <MaterialIcons
                          name={blockedOpen ? 'expand-less' : 'expand-more'}
                          size={16}
                          color={tf.faint}
                        />
                      </Pressable>
                      {blockedOpen
                        ? filteredBlocked.map((c, i) => (
                            <CandRow
                              key={`blocked-${c.kind}-${c.id}`}
                              tf={tf}
                              fonts={fonts}
                              item={c}
                              index={i}
                              animate={animate}
                              disabled
                            />
                          ))
                        : null}
                    </>
                  ) : null}

                  <View style={styles.candNote}>
                    <MaterialIcons name="lightbulb-outline" size={13} color={tf.faint} />
                    <Text style={[styles.candNoteText, { color: tf.faint, flex: 1 }]}>
                      {batchMode
                        ? '勾选多项后点下一步；同日顺排时段，也可改全天。'
                        : '点「多选」可一次指派多项；长按主屏待办 / 项目可预选单条。'}
                    </Text>
                    {!onlyEligible ? (
                      <Text style={{ color: tf.amberInk, fontWeight: '700', fontSize: 11 }}>
                        不可入格
                      </Text>
                    ) : null}
                  </View>
                </ScrollView>
              )}
              {batchMode ? (
                <View style={styles.foot2}>
                  <Pressable
                    onPress={() => {
                      setBatchMode(false);
                      setSelectedByKey(new Map());
                    }}
                    style={({ pressed }) => [
                      styles.ghostBtn,
                      {
                        borderColor: tf.line2,
                        backgroundColor: isDark ? tf.paper3 : 'rgba(255,252,245,0.55)',
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}>
                    <Text style={[styles.ghostBtnText, { color: tf.ink2 }]}>取消多选</Text>
                  </Pressable>
                  <Pressable
                    onPress={enterSpanFromBatch}
                    disabled={selectedCount === 0}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      {
                        backgroundColor: selectedCount > 0 ? tf.pond : tf.faint,
                        opacity: pressed && selectedCount > 0 ? 0.92 : 1,
                        shadowColor: tf.shadow,
                      },
                    ]}>
                    <MaterialIcons name="arrow-forward" size={18} color={tf.onPond} />
                    <Text style={[styles.primaryBtnText, { color: tf.onPond }]}>
                      {selectedCount > 0 ? `下一步 · ${selectedCount}` : '请先勾选'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
  );
}
