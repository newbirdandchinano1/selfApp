/** 复盘模板设置路由入口（1.F.3）：业务在 useReviewTemplateSettings，展示在 ReviewTemplateSettingsView。 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';

import { useReviewTemplateSettings } from '@/hooks/review/use-review-template-settings';
import { ReviewTemplateSettingsView } from '@/screens/review/review-template-settings-view';

export default function ReviewTemplateSettingsScreen() {
  const router = useRouter();
  const { scope: scopeParam } = useLocalSearchParams<{ scope?: string }>();
  const model = useReviewTemplateSettings(scopeParam, router);
  return <ReviewTemplateSettingsView model={model} />;
}
