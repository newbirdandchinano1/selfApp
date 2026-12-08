/** 新建项目 · Hero（1.G.5）：图标/名称；分类跟随入口 Tab，不可选手选。纯展示。 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { EntityIconPickerField } from '@/components/tasks/EntityIconPickerField';
import {
  addProjectFormStyles as styles,
} from '@/components/tasks/add-project-form.styles';
import { DEFAULT_PROJECT_ICON } from '@/lib/constants/entity-icon-choices';
import type { Animated } from 'react-native';
import React from 'react';
import {
  Animated as RNAnimated,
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
  faint: string;
  pond: string;
  onPond: string;
  titleFontFamily: string;
  /** 当前自动归属分类名（来自入口 Tab）；无则「未分类」 */
  categoryLabel: string;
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
  faint,
  pond,
  onPond,
  titleFontFamily,
  categoryLabel,
}: AddProjectHeroPaneProps) {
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
          <View style={[styles.fchip, { backgroundColor: pond, borderColor: pond }]}>
            <Text style={[styles.fchipText, { color: onPond }]}>{categoryLabel}</Text>
          </View>
          <Text style={{ marginLeft: 'auto', fontSize: 10, color: faint, alignSelf: 'center' }}>
            跟随当前分类 · 名称不可重复
          </Text>
        </View>
      </RNAnimated.View>
    </FoldRiseIn>
  );
}
