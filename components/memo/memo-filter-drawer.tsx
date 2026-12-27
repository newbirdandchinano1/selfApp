import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { MotionPressable } from '@/components/ui';
import { Layout, Spacing } from '@/constants/design-tokens';
import { MemoText } from '@/constants/memo-ui';
import type { TagRow } from '@/lib/repositories/tags/tag.types';

type Props = {
  search: string;
  onSearchChange: (value: string) => void;
  tagFilter: string;
  filterAll: string;
  filterNone: string;
  onTagFilter: (next: string) => void;
  usedTags: TagRow[];
  onManageTags: () => void;
  onSort: () => void;
  paper: string;
  cavity: string;
  searchBg: string;
  chipBg: string;
  ink: string;
  muted: string;
  line: string;
  primary: string;
  renderList: () => React.ReactNode;
};

/**
 * 页顶筛选条：搜索 + 排序 + 标签常显；列表区走 FlatList RefreshControl。
 */
export function MemoFilterDrawer(props: Props) {
  const { paper, line, renderList } = props;

  return (
    <View style={styles.column}>
      <View style={[styles.shell, { backgroundColor: paper, borderBottomColor: line }]}>
        <SearchFace {...props} />
        <TagStrip {...props} />
      </View>
      {renderList()}
    </View>
  );
}

function SearchFace({
  search,
  onSearchChange,
  onSort,
  paper,
  searchBg,
  ink,
  muted,
  line,
  primary,
  chipBg,
}: Props) {
  const [searchFocused, setSearchFocused] = useState(false);

  return (
    <View style={[styles.face, { backgroundColor: paper }]}>
      <View style={styles.faceRow}>
        <View
          style={[
            styles.searchWrap,
            { backgroundColor: searchBg, borderColor: searchFocused ? primary : line },
          ]}>
          <MaterialIcons name="search" size={18} color={muted} />
          <TextInput
            value={search}
            onChangeText={onSearchChange}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="搜索标题或正文"
            placeholderTextColor={muted}
            style={[styles.searchInput, { color: ink }]}
            returnKeyType="search"
          />
          {search ? (
            <MotionPressable onPress={() => onSearchChange('')} hitSlop={8} accessibilityLabel="清除搜索">
              <MaterialIcons name="close" size={18} color={muted} />
            </MotionPressable>
          ) : null}
        </View>
        <MotionPressable
          onPress={onSort}
          accessibilityLabel="排序"
          hitSlop={6}
          style={[styles.sortBtn, { borderColor: line, backgroundColor: chipBg }]}>
          <MaterialIcons name="sort" size={18} color={primary} />
        </MotionPressable>
      </View>
    </View>
  );
}

function TagStrip({
  tagFilter,
  filterAll,
  filterNone,
  onTagFilter,
  usedTags,
  onManageTags,
  cavity,
  chipBg,
  ink,
  muted,
  line,
  primary,
}: Props) {
  return (
    <View style={[styles.tagStrip, { backgroundColor: cavity }]}>
      <Text style={[styles.kicker, { color: muted }]}>标签</Text>
      <View style={styles.tagWrap}>
        <TagChip
          label="全部"
          active={tagFilter === filterAll}
          activeColor={primary}
          ink={ink}
          line={line}
          chipBg={chipBg}
          onPress={() => onTagFilter(filterAll)}
        />
        <TagChip
          label="无标签"
          active={tagFilter === filterNone}
          activeColor={primary}
          ink={ink}
          line={line}
          chipBg={chipBg}
          onPress={() => onTagFilter(filterNone)}
        />
        {usedTags.map(tag => (
          <TagChip
            key={tag.id}
            label={tag.name}
            dot={tag.color}
            active={tagFilter === tag.id}
            activeColor={tag.color}
            ink={ink}
            line={line}
            chipBg={chipBg}
            onPress={() => onTagFilter(tag.id)}
          />
        ))}
        <MotionPressable
          onPress={onManageTags}
          style={[styles.chip, { borderColor: line, backgroundColor: chipBg }]}>
          <MaterialIcons name="local-offer" size={14} color={primary} />
          <Text style={[styles.chipText, { color: primary }]}>管理标签</Text>
        </MotionPressable>
      </View>
    </View>
  );
}

function TagChip({
  label,
  dot,
  active,
  activeColor,
  ink,
  line,
  chipBg,
  onPress,
}: {
  label: string;
  dot?: string;
  active: boolean;
  activeColor: string;
  ink: string;
  line: string;
  chipBg: string;
  onPress: () => void;
}) {
  return (
    <MotionPressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: active ? activeColor : line,
          backgroundColor: active ? `${activeColor}22` : chipBg,
        },
      ]}>
      {dot ? <View style={[styles.chipDot, { backgroundColor: dot }]} /> : null}
      <Text style={[styles.chipText, { color: active ? activeColor : ink }]} numberOfLines={1}>
        {label}
      </Text>
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1 },
  shell: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  face: {
    paddingTop: Spacing.md,
    paddingBottom: 4,
  },
  faceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: Spacing['5xl'],
    paddingRight: Spacing.md,
  },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  searchInput: { flex: 1, ...MemoText.preview, paddingVertical: 8 },
  sortBtn: {
    width: Layout.minTouchTarget,
    height: Layout.minTouchTarget,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagStrip: {
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing['5xl'],
  },
  kicker: { ...MemoText.kicker, marginBottom: 8 },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: Spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    maxWidth: 180,
  },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  chipText: MemoText.chip,
});
