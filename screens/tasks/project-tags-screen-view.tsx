/**
 * project-tags 纯展示（2.G.8）。
 */
// @ts-nocheck
import { FoldRiseIn, FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import type { ProjectTagsScreenModel } from '@/hooks/tasks/use-project-tags-screen';
import {
  DEFAULT_PROJECT_TAG_COLOR,
  PROJECT_TAG_COLOR_PRESETS,
} from '@/hooks/bridges/repositories/projects/project-tag.types';
import type { ProjectTagRow } from '@/hooks/bridges/repositories/projects/project-tag.types';
import { projectTagsScreenStyles as styles } from '@/screens/tasks/project-tags-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

function TagWeightBar({
  color,
  weight,
  maxWeight,
  animate,
}: {
  color: string;
  weight: number;
  maxWeight: number;
  animate: boolean;
}) {
  const { tf } = useTaskFoldTheme();
  const progress = React.useRef(new Animated.Value(0)).current;
  const ratio = maxWeight > 0 ? Math.max(0, Math.min(1, weight / maxWeight)) : 0;

  React.useEffect(() => {
    if (!animate) {
      progress.setValue(ratio);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: ratio,
      duration: TaskFoldMotion.tagWeightBar,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, progress, ratio]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={[styles.tagweight, { backgroundColor: tf.track }]}>
      <Animated.View style={[styles.tagweightFill, { backgroundColor: color || tf.sage, width }]} />
    </View>
  );
}

function TagRowCard({
  tag,
  maxWeight,
  confirmingDelete,
  onEdit,
  onAskDelete,
  onConfirmDelete,
  onCancelDelete,
  animate,
  holdHidden,
  index,
}: {
  tag: ProjectTagRow;
  maxWeight: number;
  confirmingDelete: boolean;
  onEdit: () => void;
  onAskDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  animate: boolean;
  holdHidden: boolean;
  index: number;
}) {
  const { tf, isDark } = useTaskFoldTheme();
  const color = tag.color || DEFAULT_PROJECT_TAG_COLOR;
  const metaBits = [
    tag.description?.trim() || null,
    `权重 ${tag.weight}`,
  ].filter(Boolean);

  return (
    <FoldRiseIn
      animate={animate}
      index={index}
      duration={480}
      staggerMs={36}
      fromY={8}
      holdHidden={holdHidden}>
      <View
        style={[
          styles.tagrow,
          {
            backgroundColor: isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.8)',
            borderColor: tf.line2,
          },
        ]}>
        <View style={[styles.tagcol, { backgroundColor: color }]} />
        <View style={styles.tgc}>
          <Text style={[styles.tgcTitle, { color: tf.ink2 }]} numberOfLines={1}>
            {tag.name}
          </Text>
          <Text style={[styles.tgcMeta, { color: tf.faint }]} numberOfLines={1}>
            {metaBits.join(' · ')}
          </Text>
        </View>
        <TagWeightBar color={color} weight={tag.weight} maxWeight={maxWeight} animate={animate} />
        {confirmingDelete ? (
          <View style={styles.delRow}>
            <Pressable
              onPress={onConfirmDelete}
              style={({ pressed }) => [
                styles.tagdel,
                { backgroundColor: isDark ? tf.rose2 : '#F7E6DE', opacity: pressed ? 0.85 : 1 },
              ]}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#B06A50' }}>删除?</Text>
            </Pressable>
            <Pressable
              onPress={onCancelDelete}
              style={({ pressed }) => [
                styles.tagdel,
                { backgroundColor: isDark ? tf.paper2 : '#EFEBDF', opacity: pressed ? 0.85 : 1 },
              ]}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: tf.muted }}>取消</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.rowActions}>
            <Pressable onPress={onEdit} hitSlop={6} style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
              <Text style={{ fontSize: 11, color: tf.faint, fontWeight: '600' }}>编辑</Text>
            </Pressable>
            <Pressable onPress={onAskDelete} hitSlop={6} style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
              <MaterialIcons name="delete-outline" size={16} color={tf.clay} />
            </Pressable>
          </View>
        )}
      </View>
    </FoldRiseIn>
  );
}

export function ProjectTagsScreenView(model: ProjectTagsScreenModel) {
  const {
    closeEditor,
    color,
    deleteScopeHint,
    description,
    editingId,
    editorVisible,
    enterAnimate,
    fonts,
    foldCardBg,
    foldCardBorder,
    footPad,
    hintText,
    holdEntrance,
    insets,
    isDark,
    isMemoDomain,
    maxWeight,
    name,
    nameDup,
    openCreate,
    openEdit,
    pendingDeleteId,
    refreshControl,
    router,
    runDelete,
    saveTag,
    saving,
    setColor,
    setDescription,
    setName,
    setPendingDeleteId,
    setWeightText,
    showContent,
    subtitleText,
    tags,
    tf,
    titleText,
    topWeightTag,
    weightText,
  } = model;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
      <View style={[styles.appbar, { paddingTop: Math.max(insets.top, 8) }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={({ pressed }) => [styles.iconbtn, pressed && { opacity: 0.75 }]}>
          <MaterialIcons name="arrow-back" size={20} color={tf.ink2} />
        </Pressable>
        <View style={styles.appbarCenter}>
          <Text style={[styles.appbarTitle, { color: tf.ink }]}>{titleText}</Text>
          <Text style={[styles.appbarSub, { color: tf.muted }]} numberOfLines={1}>
            {subtitleText}
          </Text>
        </View>
        <Pressable
          onPress={openCreate}
          style={({ pressed }) => [
            styles.pillbtn,
            {
              borderColor: tf.line2,
              backgroundColor: isDark ? 'rgba(255,252,245,0.08)' : 'rgba(255,252,245,0.66)',
              opacity: pressed ? 0.85 : 1,
            },
          ]}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: tf.ink2 }}>＋ 新建</Text>
        </Pressable>
      </View>

      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={[styles.content, { paddingBottom: 28 + footPad }]}
        alwaysBounceVertical
        showsVerticalScrollIndicator={false}>
        {!showContent ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={tf.frog} />
          </View>
        ) : (
          <>
            <FoldRiseIn
              animate={enterAnimate}
              index={0}
              duration={460}
              staggerMs={36}
              fromY={8}
              holdHidden={holdEntrance}>
              <Text style={[styles.hint, { color: tf.muted }]}>{hintText}</Text>
            </FoldRiseIn>

            {tags.length === 0 ? (
              <FoldRiseIn
                animate={enterAnimate}
                index={1}
                duration={460}
                staggerMs={36}
                fromY={10}
                holdHidden={holdEntrance}>
                <View style={[styles.emptyCard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
                  <MaterialIcons name="local-offer" size={28} color={tf.faint} />
                  <Text style={[styles.emptyTitle, { color: tf.ink }]}>还没有标签</Text>
                  <Text style={[styles.emptyDesc, { color: tf.muted }]}>点击右上角「＋ 新建」创建第一个标签</Text>
                </View>
              </FoldRiseIn>
            ) : (
              tags.map((tag, index) => (
                <TagRowCard
                  key={tag.id}
                  tag={tag}
                  maxWeight={maxWeight}
                  confirmingDelete={pendingDeleteId === tag.id}
                  onEdit={() => openEdit(tag)}
                  onAskDelete={() => setPendingDeleteId(tag.id)}
                  onConfirmDelete={() => void runDelete(tag)}
                  onCancelDelete={() => setPendingDeleteId(null)}
                  animate={enterAnimate}
                  holdHidden={holdEntrance}
                  index={index + 1}
                />
              ))
            )}

            {tags.length > 0 ? (
              <FoldRiseIn
                animate={enterAnimate}
                index={tags.length + 2}
                duration={460}
                staggerMs={36}
                fromY={8}
                holdHidden={holdEntrance}>
                <View style={[styles.distCard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
                  <View style={styles.distHead}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: tf.ink2 }}>标签权重</Text>
                    <Text style={{ fontSize: 10, color: tf.faint }}>自动分组与建议排序</Text>
                  </View>
                  {topWeightTag ? (
                    <View style={styles.distRow}>
                      <Text style={{ fontFamily: fonts.mono, fontSize: 16, fontWeight: '700', color: '#4F7450' }}>
                        {topWeightTag.weight}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <TagWeightBar
                          color={topWeightTag.color || tf.sage}
                          weight={topWeightTag.weight}
                          maxWeight={maxWeight}
                          animate={enterAnimate}
                        />
                      </View>
                      <Text style={{ flex: 1.2, fontSize: 10, color: tf.faint }} numberOfLines={2}>
                        {topWeightTag.name} 优先级最高
                      </Text>
                    </View>
                  ) : null}
                </View>
              </FoldRiseIn>
            ) : null}

            <FoldRiseIn
              animate={enterAnimate}
              index={tags.length + 3}
              duration={460}
              staggerMs={36}
              fromY={8}
              holdHidden={holdEntrance}>
              <Pressable
                onPress={openCreate}
                style={({ pressed }) => [
                  styles.tagadd,
                  { borderColor: tf.line2, opacity: pressed ? 0.85 : 1 },
                ]}>
                <MaterialIcons name="add" size={14} color={tf.muted} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: tf.muted }}>新建标签</Text>
              </Pressable>
            </FoldRiseIn>

            <FoldRiseIn
              animate={enterAnimate}
              index={tags.length + 4}
              duration={460}
              staggerMs={36}
              fromY={6}
              holdHidden={holdEntrance}>
              <View style={styles.hintline}>
                <MaterialIcons name="lightbulb-outline" size={14} color={tf.faint} />
                <Text style={{ flex: 1, fontSize: 11, color: tf.faint, lineHeight: 16 }}>{deleteScopeHint}</Text>
              </View>
            </FoldRiseIn>
          </>
        )}
      </ScrollView>

      <Modal visible={editorVisible} transparent animationType="fade" onRequestClose={closeEditor}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={closeEditor} />
          <View style={[styles.editorCard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
            <Text style={[styles.editorTitle, { color: tf.ink }]}>
              {editingId ? '编辑标签' : '新建标签'}
            </Text>

            <Text style={[styles.fieldLabel, { color: tf.muted }]}>名称</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={isMemoDomain ? '例如：灵感 / 待查' : '例如：品牌 / 网站'}
              placeholderTextColor={tf.faint}
              maxLength={40}
              style={[
                styles.input,
                {
                  color: tf.ink,
                  backgroundColor: isDark ? tf.paper2 : '#F1EDE1',
                  borderColor: nameDup ? tf.clay : tf.line,
                },
              ]}
            />
            {nameDup ? (
              <Text style={{ fontSize: 11, color: tf.clay, marginTop: -2 }}>同域内名称已存在</Text>
            ) : null}

            <Text style={[styles.fieldLabel, { color: tf.muted }]}>颜色</Text>
            <View style={styles.colorRow}>
              {PROJECT_TAG_COLOR_PRESETS.map((c) => {
                const selected = color.toUpperCase() === c.toUpperCase();
                return (
                  <Pressable
                    key={c}
                    onPress={() => setColor(c)}
                    style={[
                      styles.colorSwatch,
                      {
                        backgroundColor: c,
                        borderColor: selected ? tf.ink : 'transparent',
                      },
                    ]}
                  />
                );
              })}
            </View>

            <Text style={[styles.fieldLabel, { color: tf.muted }]}>简介（可选）</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="一句话说明这个标签"
              placeholderTextColor={tf.faint}
              maxLength={120}
              multiline
              style={[
                styles.input,
                styles.descInput,
                { color: tf.ink, backgroundColor: isDark ? tf.paper2 : '#F1EDE1', borderColor: tf.line },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: tf.muted }]}>权重</Text>
            <TextInput
              value={weightText}
              onChangeText={setWeightText}
              placeholder="0"
              placeholderTextColor={tf.faint}
              keyboardType="number-pad"
              style={[
                styles.input,
                { color: tf.ink, backgroundColor: isDark ? tf.paper2 : '#F1EDE1', borderColor: tf.line },
              ]}
            />
            <Text style={{ fontSize: 11, color: tf.faint }}>数值越大越靠前；可为负数</Text>

            <View style={styles.editorActions}>
              <Pressable onPress={closeEditor} disabled={saving} style={({ pressed }) => [pressed && { opacity: 0.8 }]}>
                <Text style={{ fontSize: 14, color: tf.muted }}>取消</Text>
              </Pressable>
              <Pressable
                onPress={() => void saveTag()}
                disabled={saving || nameDup}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: tf.pond,
                    opacity: saving || nameDup ? 0.55 : pressed ? 0.9 : 1,
                  },
                ]}>
                <Text style={{ color: tf.onPond, fontSize: 14, fontWeight: '700' }}>
                  {saving ? '保存中' : '确认'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
