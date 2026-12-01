import { INBOX_PROJECT_CATEGORY_ID } from '@/hooks/bridges/repositories/projects/constants';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export type TasksProjectListEmptyProps = {
  projectTab: string;
  inboxInnerFilterNotAll: boolean;
  inboxSearchActive: boolean;
  hasProjectsInActiveTab: boolean;
  soft: string;
  outline: string;
  textSecondary: string;
};

/** 项目列表空态（含收集箱空态文案）。 */
export function TasksProjectListEmpty({
  projectTab,
  inboxInnerFilterNotAll,
  inboxSearchActive,
  hasProjectsInActiveTab,
  soft,
  outline,
  textSecondary,
}: TasksProjectListEmptyProps) {
  const isInbox = projectTab === INBOX_PROJECT_CATEGORY_ID;
  const filteredEmpty = isInbox
    ? inboxInnerFilterNotAll || inboxSearchActive
    : hasProjectsInActiveTab;

  const iconName = isInbox
    ? filteredEmpty
      ? 'filter-list-off'
      : 'inventory-2'
    : filteredEmpty
      ? 'filter-list-off'
      : 'folder-open';

  const title = isInbox
    ? filteredEmpty
      ? '没有匹配的归档'
      : '收集箱是空的'
    : filteredEmpty
      ? '没有匹配的项目'
      : '暂无项目';

  const subtitle = isInbox
    ? filteredEmpty
      ? '试试切换筛选，或清除搜索'
      : '完成或放弃的项目会先在这里停留'
    : filteredEmpty
      ? '试试换个日期或紧急程度，或清除筛选'
      : '可点击右上角“新建项目”添加';

  return (
    <View style={styles.projectSwipeWrap}>
      <View style={[styles.projectCard, { backgroundColor: soft, opacity: 0.86 }]}>
        <View style={[styles.projectHead, { borderLeftColor: outline }]}>
          <View style={styles.projectHeadLeft}>
            <MaterialIcons name={iconName} size={22} color={outline} />
            <View style={styles.projectHeadMainColumn}>
              <Text style={[styles.projectTitle, { color: textSecondary }]}>{title}</Text>
              <Text style={[styles.projectSub, { color: outline }]}>{subtitle}</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  projectSwipeWrap: { marginBottom: 0 },
  projectCard: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  projectHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderLeftWidth: 3,
    gap: 10,
  },
  projectHeadLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  projectHeadMainColumn: { flex: 1, minWidth: 0, gap: 2 },
  projectTitle: { fontSize: 15, fontWeight: '800' },
  projectSub: { fontSize: 12, fontWeight: '600' },
});
