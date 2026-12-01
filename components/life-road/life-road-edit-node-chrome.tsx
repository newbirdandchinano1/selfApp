/**
 * 道路节点编辑：顶栏 / 底栏 / FormCard 壳（纯展示）。
 */
import { lifeRoadEditNodeStyles as styles } from '@/components/life-road/life-road-edit-node.styles';
import { AppIcon } from '@/components/ui/app-icon';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export function LifeRoadEditNodeFormCard({
  lr,
  children,
}: {
  lr: LifeRoadPalette;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.formCard, { borderColor: lr.line, backgroundColor: lr.card2 }]}>
      {children}
    </View>
  );
}

export type LifeRoadEditNodeAppBarProps = {
  lr: LifeRoadPalette;
  paddingTop: number;
  isNew: boolean;
  slotLabel: string;
  onBack: () => void;
  onDelete: () => void;
};

export function LifeRoadEditNodeAppBar({
  lr,
  paddingTop,
  isNew,
  slotLabel,
  onBack,
  onDelete,
}: LifeRoadEditNodeAppBarProps) {
  return (
    <View
      style={[
        styles.appBar,
        {
          paddingTop,
          borderBottomColor: lr.line,
          backgroundColor: lr.paper,
        },
      ]}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="返回"
        hitSlop={10}
        style={({ pressed }) => [styles.backTextBtn, { opacity: pressed ? 0.7 : 1 }]}>
        <AppIcon name="chevron-left" size={16} color={lr.sage} />
        <Text style={{ fontSize: 12, fontWeight: '500', color: lr.sage }}>返回</Text>
      </Pressable>
      <View style={styles.appBarTitleWrap}>
        <Text style={[lifeRoadType.appTitle, { color: lr.ink, fontSize: 13 }]} numberOfLines={1}>
          {isNew ? '新建节点' : '编辑节点'}
        </Text>
        <Text style={{ fontSize: 10, fontWeight: '500', color: lr.amber, marginTop: 2 }}>
          {slotLabel}
        </Text>
      </View>
      {!isNew ? (
        <Pressable
          onPress={onDelete}
          accessibilityRole="button"
          accessibilityLabel="删除"
          hitSlop={8}
          style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
          <Text style={{ fontSize: 12, fontWeight: '500', color: '#F43F5E' }}>删除</Text>
        </Pressable>
      ) : (
        <View style={{ width: 28 }} />
      )}
    </View>
  );
}

export type LifeRoadEditNodeFooterProps = {
  lr: LifeRoadPalette;
  paddingBottom: number;
  footerHint: string;
  canSave: boolean;
  saving: boolean;
  isNew: boolean;
  onSave: () => void;
};

export function LifeRoadEditNodeFooter({
  lr,
  paddingBottom,
  footerHint,
  canSave,
  saving,
  isNew,
  onSave,
}: LifeRoadEditNodeFooterProps) {
  return (
    <View
      style={[
        styles.formFooter,
        {
          paddingBottom,
          backgroundColor: lr.card,
          borderTopColor: lr.line,
        },
      ]}>
      <Text style={[styles.footerHint, { color: lr.sage }]} numberOfLines={2}>
        {footerHint}
      </Text>
      <Pressable
        onPress={onSave}
        disabled={!canSave}
        style={({ pressed }) => [
          styles.btnSave,
          {
            backgroundColor: canSave ? lr.ink : lr.paper2,
            opacity: pressed && canSave ? 0.92 : 1,
          },
        ]}>
        <Text
          style={{
            fontSize: 12,
            fontWeight: '600',
            color: canSave ? lr.onRoad : lr.muted,
          }}>
          {saving ? '保存中…' : isNew ? '创建节点' : '保存节点'}
        </Text>
      </Pressable>
    </View>
  );
}
