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

export type HomepageSectionId =
  | 'lead_hero'
  | 'top_highlights'
  | 'national_desk'
  | 'economy_trade'
  | 'tech_science'
  | 'international_world'
  | 'sports_arena'
  | 'culture_literature'
  | 'environment_climate'
  | 'opinion_editorial'
  | 'dispatch_archive';

export interface HomepageSectionConfig {
  id: HomepageSectionId;
  title: string;
  subtitle: string;
  enabled: boolean;
}

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  {
    id: 'lead_hero',
    title: 'প্রধান সংবাদ',
    subtitle: 'দিনের সবচেয়ে গুরুত্বপূর্ণ ও শীর্ষ প্রতিবেদন',
    enabled: true,
  },
  {
    id: 'top_highlights',
    title: 'শীর্ষ প্রতিবেদন',
    subtitle: 'সম্পাদকীয় বাছাইয়ের প্রধান সংবাদসমূহ',
    enabled: true,
  },
  {
    id: 'national_desk',
    title: 'জাতীয় ও রাজনীতি',
    subtitle: 'দেশের প্রশাসন, নগর ও জনগুরুত্বপূর্ণ খবর',
    enabled: true,
  },
  {
    id: 'economy_trade',
    title: 'অর্থনীতি ও বাণিজ্য',
    subtitle: 'ব্যাংকিং, শিল্প, বন্দর ও বাজার বিশ্লেষণ',
    enabled: true,
  },
  {
    id: 'tech_science',
    title: 'প্রযুক্তি ও বিজ্ঞান',
    subtitle: 'উদ্ভাবন, ডিজিটাল অবকাঠামো ও গবেষণা',
    enabled: true,
  },
  {
    id: 'international_world',
    title: 'আন্তর্জাতিক বিশ্ব',
    subtitle: 'বৈশ্বিক রাজনীতি, কূটনীতি ও বিশ্ব সংবাদ',
    enabled: true,
  },
  {
    id: 'sports_arena',
    title: 'খেলাধুলা',
    subtitle: 'ক্রিকেট, ফুটবল ও ক্রীড়াঙ্গনের খবরাখবর',
    enabled: true,
  },
  {
    id: 'culture_literature',
    title: 'সংস্কৃতি ও সাহিত্য',
    subtitle: 'বইমেলা, শিল্পকলা, চলচ্চিত্র ও ঐতিহ্য',
    enabled: true,
  },
  {
    id: 'environment_climate',
    title: 'পরিবেশ ও জলবায়ু',
    subtitle: 'প্রকৃতি, নদী, উপকূল ও জলবায়ু পরিবর্তন',
    enabled: true,
  },
  {
    id: 'opinion_editorial',
    title: 'মতামত ও সম্পাদকীয়',
    subtitle: 'চিন্তাশীল কলাম, বিশ্লেষণ ও পাঠক অভিমত',
    enabled: true,
  },
  {
    id: 'dispatch_archive',
    title: 'আরও সংবাদ ও সর্বাধিক পঠিত',
    subtitle: 'সাম্প্রতিক সব সংবাদ ও পাঠকপ্রিয় তালিকা',
    enabled: true,
  },
];
