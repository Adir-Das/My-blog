import { Bookmark, Moon, PenSquare, Search, Sun, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { NEWS_CATEGORIES, type NewsCategory, type SortMode } from '../types/news';
import { formatBengaliDate, toBengaliDigits } from '../utils/bengali';

interface HeaderProps {
  activeCategory: NewsCategory | 'সবগুলো';
  onSelectCategory: (cat: NewsCategory | 'সবগুলো') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortMode: SortMode;
  onSortChange: (mode: SortMode) => void;
  user: User | null;
  bookmarkCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenNewsroom: (initialTab?: 'publish' | 'manage' | 'sections' | 'bookmarks') => void;
}

const TOP_NAV_CATEGORIES: Array<{ label: string; value: NewsCategory | 'সবগুলো' }> = [
  { label: 'প্রচ্ছদ', value: 'সবগুলো' },
  { label: 'জাতীয়', value: 'জাতীয়' },
  { label: 'অর্থনীতি', value: 'অর্থনীতি' },
  { label: 'প্রযুক্তি', value: 'প্রযুক্তি' },
  { label: 'মতামত', value: 'মতামত' },
];

export function Header({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  sortMode,
  onSortChange,
  user,
  bookmarkCount,
  isDark,
  onToggleTheme,
  onOpenNewsroom,
}: HeaderProps) {
  const todayLabel = formatBengaliDate(new Date(), true);

  return (
    <div className="bg-[#FBF9F5] dark:bg-[#11100F] border-b border-stone-200 dark:border-stone-800">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8 border-b border-stone-200/80 dark:border-stone-800/80">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => {
            onSelectCategory('সবগুলো');
            onSearchChange('');
          }}
          className="text-2xl sm:text-[26px] font-bold font-editorial tracking-tight text-[#1C1917] dark:text-[#F5F2EB] whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B]"
        >
          দৈনিক দিগন্ত
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav aria-label="প্রধান বিভাগ" className="hidden md:flex items-center gap-6">
          {TOP_NAV_CATEGORIES.map((item) => {
            const isActive = activeCategory === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onSelectCategory(item.value)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B] ${
                  isActive
                    ? 'border-[#991B1B] text-[#991B1B] dark:border-[#EA580C] dark:text-[#FB923C]'
                    : 'border-transparent text-stone-600 dark:text-stone-300 hover:text-[#1C1917] dark:hover:text-white hover:border-stone-300 dark:hover:border-stone-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => onOpenNewsroom('publish')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-[#991B1B] text-white dark:bg-[#EA580C] dark:text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
          >
            <PenSquare className="w-4 h-4 shrink-0" />
            <span>{user ? 'সংবাদ লিখুন' : 'বার্তাকক্ষ'}</span>
          </button>
        </div>
      </header>

      {/* Editorial Utility, Date, Category Tabs & Search Toolbar (below header) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Edition Date & Quick Categories */}
          <div className="flex items-center gap-3 overflow-x-auto pb-1 lg:pb-0">
            <span className="text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap shrink-0 tabular-nums">
              {todayLabel}
            </span>
            <span aria-hidden="true" className="text-stone-300 dark:text-stone-700 shrink-0">
              |
            </span>
            <div className="flex items-center gap-1.5" role="tablist" aria-label="সব বিভাগ">
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'সবগুলো'}
                onClick={() => onSelectCategory('সবগুলো')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  activeCategory === 'সবগুলো'
                    ? 'bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F]'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
                }`}
              >
                সবগুলো
              </button>
              {NEWS_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat}
                  onClick={() => onSelectCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    activeCategory === cat
                      ? 'bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F]'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Search, Sort, Saved, Sections & Theme Controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="সংবাদ খুঁজুন..."
                aria-label="সংবাদ খুঁজুন"
                className="w-full pl-9 pr-8 py-1.5 text-sm rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] text-[#1C1917] dark:text-[#F5F2EB] placeholder:text-stone-400 focus:outline-none focus:border-[#991B1B] dark:focus:border-[#EA580C]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="অনুসন্ধান মুছুন"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={sortMode}
              onChange={(e) => onSortChange(e.target.value as SortMode)}
              aria-label="সংবাদ সাজান"
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] text-stone-700 dark:text-stone-200 focus:outline-none focus:border-[#991B1B] dark:focus:border-[#EA580C] shrink-0"
            >
              <option value="latest">সর্বশেষ</option>
              <option value="most_read">সর্বাধিক পঠিত</option>
              <option value="most_liked">সর্বাধিক পছন্দ</option>
            </select>

            <button
              type="button"
              onClick={() => onOpenNewsroom('sections')}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] text-stone-700 dark:text-stone-200 hover:border-stone-300 dark:hover:border-stone-700 whitespace-nowrap shrink-0"
            >
              সেকশন সাজান
            </button>

            <button
              type="button"
              onClick={() => onOpenNewsroom('bookmarks')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] text-stone-700 dark:text-stone-200 hover:border-stone-300 dark:hover:border-stone-700 whitespace-nowrap shrink-0 tabular-nums"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>সংরক্ষিত ({toBengaliDigits(bookmarkCount)})</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'দিনের আলো থিম চালু করুন' : 'রাতের ডার্ক থিম চালু করুন'}
              className="p-2 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] text-stone-700 dark:text-stone-200 hover:border-stone-300 dark:hover:border-stone-700 shrink-0"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
