import type { Timestamp } from 'firebase/firestore';

export const NEWS_CATEGORIES = [
  'জাতীয়',
  'আন্তর্জাতিক',
  'অর্থনীতি',
  'প্রযুক্তি',
  'খেলাধুলা',
  'সংস্কৃতি',
  'পরিবেশ',
  'মতামত',
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export type ArticleStatus = 'published' | 'draft';

/**
 * Validation constants synced verbatim with firebase-blueprint.json
 */
export const ARTICLE_CONSTRAINTS = {
  TITLE_MIN: 3,
  TITLE_MAX: 180,
  SUBTITLE_MAX: 300,
  SUMMARY_MIN: 10,
  SUMMARY_MAX: 500,
  CONTENT_MIN: 20,
  CONTENT_MAX: 15000,
  IMAGE_URL_MAX: 500,
  IMAGE_CAPTION_MAX: 250,
  AUTHOR_NAME_MIN: 2,
  AUTHOR_NAME_MAX: 100,
  TAG_MAX_COUNT: 8,
  TAG_MAX_LEN: 40,
  COMMENT_MIN: 2,
  COMMENT_MAX: 1000,
} as const;

export interface Article {
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  content: string;
  category: NewsCategory;
  imageUrl: string;
  imageCaption: string;
  authorId: string;
  authorName: string;
  status: ArticleStatus;
  isFeatured: boolean;
  isBreaking: boolean;
  readTimeMinutes: number;
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
  tags: string[];
  createdAt: Timestamp | Date | string;
  updatedAt: Timestamp | Date | string;
  isInauguralPreview?: boolean;
}

export interface ArticleComment {
  id: string;
  articleId: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  body: string;
  createdAt: Timestamp | Date | string;
}

export interface BookmarkRecord {
  userId: string;
  articleId: string;
  title: string;
  category: NewsCategory;
  createdAt: Timestamp | Date | string;
}

export type SortMode = 'latest' | 'most_read' | 'most_liked';
