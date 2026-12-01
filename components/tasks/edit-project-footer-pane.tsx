/**
 * 编辑项目 · 页脚（1.G.2b）：继承提示 + 删除入口。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type EditProjectFooterPaneProps = {
  animate: boolean;
  formBusy: boolean;
  isDark: boolean;
  onDelete: () => void;
  faint: string;
  rose: string;
};

export function EditProjectFooterPane({
  animate,
  formBusy,
  isDark,
  onDelete,
  faint,
  rose,
}: EditProjectFooterPaneProps) {
  return (
    <>
      <FoldRiseIn animate={animate} index={8} duration={520} staggerMs={42} fromY={8} holdHidden={animate}>
        <View style={styles.hintline}>
          <MaterialIcons name="lightbulb-outline" size={13} color={faint} />
          <Text style={{ flex: 1, fontSize: 11, color: faint, lineHeight: 15 }}>
            下属任务继承项目日程。
          </Text>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={9} duration={520} staggerMs={42} fromY={8} holdHidden={animate}>
        <View style={styles.deleteRow}>
          <Pressable
            onPress={onDelete}
            disabled={formBusy}
            style={({ pressed }) => [
              styles.deleteGhost,
              {
                borderColor: isDark ? 'rgba(224,139,109,0.45)' : '#E2C5B9',
                backgroundColor: isDark ? 'rgba(247,230,222,0.12)' : 'rgba(247,230,222,0.45)',
                opacity: formBusy ? 0.5 : pressed ? 0.85 : 1,
              },
            ]}>
            <MaterialIcons name="delete-outline" size={16} color={rose} />
            <Text style={{ fontSize: 13, fontWeight: '600', color: rose }}>删除项目</Text>
          </Pressable>
          <Text style={{ fontSize: 10, color: faint, textAlign: 'right', lineHeight: 14 }}>
            同步失败时{'\n'}仅本机保存
          </Text>
        </View>
      </FoldRiseIn>
    </>
  );
}

const styles = StyleSheet.create({
  hintline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    paddingHorizontal: 4,
  },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 2,
  },
  deleteGhost: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
