/**
 * 单象限达标清单编辑纯展示：顶栏 + 专用任务树列表（非四象限框体）。
 */
import { AcceptancePriorityListEditor } from '@/components/life-road/AcceptancePriorityListEditor';
import { lifeRoadEditNodeStyles as styles } from '@/components/life-road/life-road-edit-node.styles';
import { AppIcon } from '@/components/ui/app-icon';
import type { EditLifeRoadAcceptanceScreenModel } from '@/hooks/life-road/use-edit-life-road-acceptance-screen';
import { lifeRoadType } from '@/constants/life-road-theme';
import { Stack } from 'expo-router';
import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function EditLifeRoadAcceptanceScreenView({
  lr,
  insetsTop,
  insetsBottom,
  ready,
  priority,
  priorityLabel,
  quadrantLabel,
  items,
  itemNoun,
  parentLinkMode,
  parentItems,
  lineageLayers,
  allowChildren,
  onChangeItems,
  onBack,
  onDone,
}: EditLifeRoadAcceptanceScreenModel) {
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: lr.paper }]} edges={['left', 'right']}>
      <Stack.Screen
        options={{ headerShown: false, contentStyle: { backgroundColor: lr.paper } }}
      />

      <View
        style={[
          styles.appBar,
          {
            paddingTop: insetsTop + 6,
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
            编辑 · {priorityLabel}
          </Text>
          <Text style={{ fontSize: 10, fontWeight: '500', color: lr.amber, marginTop: 2 }}>
            {quadrantLabel} · {itemNoun}
          </Text>
        </View>
        <Pressable
          onPress={onDone}
          accessibilityRole="button"
          accessibilityLabel="完成"
          hitSlop={8}
          style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: lr.pine }}>完成</Text>
        </Pressable>
      </View>

      {!ready ? (
        <View style={[styles.loadingWrap, { backgroundColor: lr.paper }]}>
          <Text style={{ fontSize: 13, color: lr.muted }}>会话已失效，请返回重试</Text>
          <Pressable onPress={onBack} style={{ marginTop: 12 }}>
            <Text style={{ fontSize: 13, color: lr.pine, fontWeight: '600' }}>返回</Text>
          </Pressable>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: lr.paper }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.scroll,
              { paddingBottom: Math.max(insetsBottom, 16) + 24 },
            ]}
            showsVerticalScrollIndicator={false}>
            <AcceptancePriorityListEditor
              priority={priority}
              items={items}
              onChange={onChangeItems}
              itemNoun={itemNoun}
              parentLinkMode={parentLinkMode}
              parentItems={parentItems}
              lineageLayers={lineageLayers}
              allowChildren={allowChildren}
              ink={lr.ink}
              ink3={lr.ink3}
              muted={lr.muted}
              muted2={lr.muted2}
              faint={lr.muted2}
              line={lr.line}
              pine={lr.pine}
              onRoad={lr.onRoad}
              clay2={lr.clay2}
              card={lr.card}
              checkEmpty={lr.checkEmpty}
              chipIdle={lr.chipSoft}
              chipOn={lr.sage2}
              inputBg={lr.softPanel}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
