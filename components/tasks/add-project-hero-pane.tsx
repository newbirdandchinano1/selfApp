/** 新建项目 · Hero 与分类卡（1.G.5）：图标/名称/名称重复提示/分类芯片。纯展示。 */
import type { TaskPriorityKey } from '@/components/composer';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { EntityIconPickerField } from '@/components/tasks/EntityIconPickerField';
import {
  addProjectFormStyles as styles,
  ADD_PROJECT_FROW_BORDER,
} from '@/components/tasks/add-project-form.styles';
import { DEFAULT_PROJECT_ICON } from '@/lib/constants/entity-icon-choices';
import { INBOX_PROJECT_CATEGORY_ID } from '@/hooks/bridges/repositories/projects/constants';
import type { Animated } from 'react-native';
import React from 'react';
import {
  Animated as RNAnimated,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';

export type AddProjectHeroPaneProps = {
  animate: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  titleShakeX: Animated.AnimatedInterpolation<number> | Animated.Value;
  titleInputRef: React.RefObject<React.ElementRef<typeof TextInput>> | null;
  entityIcon: string;
  onChangeIcon: (value: string) => void;
  title: string;
  onChangeTitle: (value: string) => void;
  titleMax: number;
  creating: boolean;
  ink: string;
  ink2: string;
  faint: string;
  pond: string;
  onPond: string;
  line2: string;
  titleFontFamily: string;
  categories: ProjectCategoryRow[];
  selectedCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  onOpenCategory: () => void;
};

export function AddProjectHeroPane({
  animate,
  foldCardBg,
  foldCardBorder,
  titleShakeX,
  titleInputRef,
  entityIcon,
  onChangeIcon,
  title,
  onChangeTitle,
  titleMax,
  creating,
  ink,
  ink2,
  faint,
  pond,
  onPond,
  line2,
  titleFontFamily,
  categories,
  selectedCategoryId,
  onSelectCategory,
  onOpenCategory,
}: AddProjectHeroPaneProps) {
  const frowBorder = ADD_PROJECT_FROW_BORDER;

  return (
    <FoldRiseIn animate={animate} index={0} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <RNAnimated.View
        style={[
          styles.fcard,
          {
            backgroundColor: foldCardBg,
            borderColor: foldCardBorder,
            transform: [{ translateX: titleShakeX }],
          },
        ]}>
        <View style={styles.titleRow}>
          <EntityIconPickerField
            compact
            value={entityIcon}
            onChange={onChangeIcon}
            fallback={DEFAULT_PROJECT_ICON}
            disabled={creating}
            accessibilityLabel="选择项目图标"
          />
          <View style={{ flex: 1 }}>
            <TextInput
              ref={titleInputRef as React.RefObject<React.ElementRef<typeof TextInput>>}
              value={title}
              onChangeText={onChangeTitle}
              placeholder="写下项目名称…"
              placeholderTextColor={faint}
              multiline
              maxLength={titleMax}
              style={[styles.foldTitleInput, { color: ink, fontFamily: titleFontFamily }]}
            />
          </View>
        </View>
        <View style={styles.foldChipRow}>
          {categories
            .filter((cat) => cat.id !== INBOX_PROJECT_CATEGORY_ID)
            .slice(0, 4)
            .map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => onSelectCategory(cat.id)}
                  disabled={creating}
                  style={[
                    styles.fchip,
                    active && { backgroundColor: pond, borderColor: pond },
                  ]}>
                  <Text style={[styles.fchipText, { color: active ? onPond : '#7C897E' }]}>
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          <Pressable
            onPress={onOpenCategory}
            disabled={creating}
            style={[styles.fchip, styles.fchipOut, { borderColor: line2 }]}>
            <Text style={[styles.fchipText, { color: '#8C988E' }]}>＋ 分类</Text>
          </Pressable>
          <Text style={{ marginLeft: 'auto', fontSize: 10, color: faint, alignSelf: 'center' }}>
            名称不可重复
          </Text>
        </View>
      </RNAnimated.View>
    </FoldRiseIn>
  );
}
