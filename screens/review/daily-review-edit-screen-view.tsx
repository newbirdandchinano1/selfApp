/** 日复盘编辑页纯展示（1.F.2a）。数据与回调来自 useDailyReviewEditScreen。 */
import { DailyReviewGridView } from '@/components/review/daily-review-grid-view';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import type { DailyReviewEditScreenModel } from '@/hooks/review/use-daily-review-edit-screen';
import { reviewContentMaxWidth } from '@/lib/review/review-layout';
import { styles } from '@/screens/review/daily-review-edit-screen.styles';
import React, { useMemo } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const PAGE_API_KEY = 'daily-review-edit';

export type DailyReviewEditScreenViewProps = DailyReviewEditScreenModel;

export function DailyReviewEditScreenView({
  ymd,
  focusEmpty,
  onYmdChange,
  goBack,
}: DailyReviewEditScreenViewProps) {
  const { palette } = useFoldTheme();
  const { width } = useWindowDimensions();
  const contentMaxWidth = useMemo(() => reviewContentMaxWidth(width), [width]);

  if (!ymd) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.paper }]}>
        <View style={styles.centered}>
          <Text onPress={goBack} accessibilityRole="button" style={{ color: palette.muted }}>
            日期无效，点此返回
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.paper }]} edges={['left', 'right']}>
      <View style={[styles.content, contentMaxWidth != null ? { maxWidth: contentMaxWidth } : null]}>
        <DailyReviewGridView
          ymd={ymd}
          onYmdChange={onYmdChange}
          pageApiKey={PAGE_API_KEY}
          focusEmpty={focusEmpty}
        />
      </View>
    </SafeAreaView>
  );
}