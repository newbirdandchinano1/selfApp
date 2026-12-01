/** 周复盘表单：模板维度文字栏目（1.F.2b 字段区块）。 */
import { FoldCard, useFoldTheme } from '@/components/review/fold-ui';
import { MaterialIcons } from '@expo/vector-icons';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';
import { styles } from '@/screens/review/weekly-review-form.styles';
import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

export type WeeklyReviewFieldsProps = {
  weeklyTemplate: ReviewDimensionTemplate[];
  fieldsOpen: boolean;
  onToggleFields: () => void;
  filledFieldCount: number;
  weeklyColumnIds: string[];
  detailDimensions: ReviewDimensionTemplate[];
  weeklyFields: ReviewFieldValues;
  onFieldChange: (columnId: string, text: string) => void;
  canEdit: boolean;
  onOpenTemplateSettings: () => void;
};

export function WeeklyReviewFields({
  weeklyTemplate,
  fieldsOpen,
  onToggleFields,
  filledFieldCount,
  weeklyColumnIds,
  detailDimensions,
  weeklyFields,
  onFieldChange,
  canEdit,
  onOpenTemplateSettings,
}: WeeklyReviewFieldsProps) {
  const { fold } = useFoldTheme();

  return (
    <FoldCard padded={false} style={styles.fieldsCard}>
      <Pressable
        onPress={onToggleFields}
        accessibilityRole="button"
        accessibilityState={{ expanded: fieldsOpen }}
        style={({ pressed }) => [styles.fieldsHead, { opacity: pressed ? 0.8 : 1 }]}>
        <View style={[styles.fieldsIcon, { backgroundColor: fold.paper2 }]}>
          <MaterialIcons name="edit-note" size={16} color={fold.ink2} />
        </View>
        <View style={styles.fieldsCopy}>
          <Text style={[styles.toggleTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
            本周文字复盘
          </Text>
          <Text style={[styles.toggleDesc, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
            {weeklyTemplate.length === 0
              ? '尚未配置周复盘维度'
              : `${filledFieldCount} / ${weeklyColumnIds.length} 个栏目有内容`}
          </Text>
        </View>
        <Pressable
          onPress={onOpenTemplateSettings}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="编辑周复盘模板"
          style={({ pressed }) => [styles.tuneBtn, { opacity: pressed ? 0.6 : 1 }]}>
          <MaterialIcons name="tune" size={18} color={fold.muted} />
        </Pressable>
        <MaterialIcons name={fieldsOpen ? 'expand-less' : 'expand-more'} size={22} color={fold.muted} />
      </Pressable>

      {fieldsOpen ? (
        <View style={[styles.fieldsBody, { borderTopColor: fold.line }]}>
          {weeklyTemplate.length === 0 ? (
            <Text style={[styles.emptyText, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
              请点右上角齿轮管理模板，或前往复盘模板设置为周复盘添加维度。
            </Text>
          ) : (
            detailDimensions.map((dim) => (
              <View key={dim.id} style={styles.fieldDim}>
                <Text style={[styles.fieldDimTitle, { color: fold.pine }]} maxFontSizeMultiplier={1.3}>
                  {dim.title}
                </Text>
                {dim.columns.map((col) => (
                  <View key={col.id} style={styles.fieldBlock}>
                    <Text style={[styles.fieldLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
                      {col.title}
                    </Text>
                    <TextInput
                      value={weeklyFields[col.id] ?? ''}
                      onChangeText={(text) => onFieldChange(col.id, text)}
                      editable={canEdit}
                      multiline
                      textAlignVertical="top"
                      placeholder={col.placeholder || '…'}
                      placeholderTextColor={fold.muted}
                      style={[
                        styles.fieldInput,
                        {
                          backgroundColor: fold.paper2,
                          borderColor: fold.line,
                          color: fold.ink,
                          opacity: canEdit ? 1 : 0.72,
                        },
                      ]}
                      maxFontSizeMultiplier={1.4}
                    />
                  </View>
                ))}
              </View>
            ))
          )}
        </View>
      ) : null}
    </FoldCard>
  );
}
