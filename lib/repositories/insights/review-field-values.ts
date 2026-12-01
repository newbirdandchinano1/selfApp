/** 复盘格子取值（打断 journal-body ↔ weekly.types 环） */

export type ReviewFieldValues = Record<string, string>;

export type ReviewJournalMeta = {
  weather?: string;
  mood?: string;
  /** AI 分析正文（日/月复盘） */
  ai_analysis?: string;
};
