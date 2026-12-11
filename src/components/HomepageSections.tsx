import { ArrowUpRight, Bookmark, Eye, Heart, PenSquare } from 'lucide-react';
import type { Article, HomepageSectionConfig, NewsCategory } from '../types/news';
import { formatRelativeBengaliTime, toBengaliDigits } from '../utils/bengali';
import { EditorialImage } from './EditorialImage';

interface HomepageSectionsProps {
  sectionsConfig: HomepageSectionConfig[];
  articles: Article[];
  mostReadArticles: Article[];
  bookmarkedIds: Set<string>;
  onSelectArticle: (articleId: string) => void;
  onSelectCategory: (cat: NewsCategory) => void;
  onToggleBookmark: (article: Article) => Promise<void>;
  onOpenNewsroom: (tab: 'publish' | 'manage' | 'sections' | 'bookmarks') => void;
}

export function HomepageSections({
  sectionsConfig,
  articles,
  mostReadArticles,
  bookmarkedIds,
  onSelectArticle,
  onSelectCategory,
  onToggleBookmark,
  onOpenNewsroom,
}: HomepageSectionsProps) {
  const leadArticle = articles.find((a) => a.isFeatured) ?? articles[0];
  const secondaryFeatures = articles.filter((a) => a.id !== leadArticle?.id).slice(0, 3);
  const archiveDispatches = articles.filter((a) => a.id !== leadArticle?.id).slice(3);

  const byCategory = (cat: NewsCategory) =>
    articles.filter((a) => a.category === cat);

  const renderSectionHeader = (
    section: HomepageSectionConfig,
    categoryJump?: NewsCategory
  ) => (
    <div className="flex flex-wrap items-baseline justify-between gap-4 pb-3 border-b border-stone-200 dark:border-stone-800">
      <div className="space-y-0.5">
        <h2 className="text-xl sm:text-2xl font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
          {section.title}
        </h2>
        {section.subtitle && (
          <p className="text-xs text-stone-500 dark:text-stone-400">{section.subtitle}</p>
        )}
      </div>
      {categoryJump && (
        <button
          type="button"
          onClick={() => {
            onSelectCategory(categoryJump);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#991B1B] dark:text-[#FB923C] hover:underline whitespace-nowrap shrink-0"
        >
          <span>সব {categoryJump} সংবাদ</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  const renderCategoryDesk = (
    section: HomepageSectionConfig,
    category: NewsCategory,
    variant: 'spotlight' | 'grid' | 'surface' | 'opinion'
  ) => {
    const items = byCategory(category);
    if (items.length === 0) return null;

    if (variant === 'opinion') {
      return (
        <section key={section.id} aria-label={section.title} className="space-y-6">
          {renderSectionHeader(section, category)}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.slice(0, 3).map((article) => (
              <article
                key={article.id}
                className="p-6 rounded-lg border border-stone-200 dark:border-stone-800 bg-[#F3EFE7]/70 dark:bg-[#1A1816] flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                    <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                      {article.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {toBengaliDigits(article.readTimeMinutes)} মিনিট পাঠ
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectArticle(article.id)}
                    className="block text-left group"
                  >
                    <h3 className="text-xl font-bold font-editorial italic leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                      &ldquo;{article.title}&rdquo;
                    </h3>
                  </button>
                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
                    {article.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-medium text-stone-700 dark:text-stone-300">
                    {article.authorName}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onToggleBookmark(article)}
                    aria-label="সংরক্ষণ করুন"
                    className={`p-1.5 rounded ${
                      bookmarkedIds.has(article.id)
                        ? 'text-[#991B1B] dark:text-[#FB923C]'
                        : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                    }`}
                  >
                    <Bookmark
                      className={`w-4 h-4 ${bookmarkedIds.has(article.id) ? 'fill-current' : ''}`}
                    />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      );
    }

    if (variant === 'spotlight') {
      const [primary, ...rest] = items;
      return (
        <section key={section.id} aria-label={section.title} className="space-y-6">
          {renderSectionHeader(section, category)}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <article className="lg:col-span-7 group flex flex-col justify-between gap-4">
              <div className="space-y-3.5">
                <button
                  type="button"
                  onClick={() => onSelectArticle(primary.id)}
                  className="block w-full text-left"
                >
                  <EditorialImage
                    src={primary.imageUrl}
                    alt={primary.title}
                    category={primary.category}
                    aspectClass="aspect-[16/9]"
                    className="rounded-md"
                  />
                </button>
                <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                    {primary.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{primary.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatRelativeBengaliTime(primary.createdAt)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectArticle(primary.id)}
                  className="block text-left"
                >
                  <h3 className="text-2xl font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                    {primary.title}
                  </h3>
                </button>
                <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-2">
                  {primary.summary}
                </p>
              </div>
            </article>

            <div className="lg:col-span-5 divide-y divide-stone-200 dark:divide-stone-800 border-t lg:border-t-0 lg:border-l border-stone-200 dark:border-stone-800 lg:pl-8 flex flex-col justify-between">
              {(rest.length > 0 ? rest : items).slice(0, 3).map((item) => (
                <article key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2 group">
                  <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                      {item.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeBengaliTime(item.createdAt)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectArticle(item.id)}
                    className="block text-left"
                  >
                    <h4 className="text-base sm:text-lg font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors">
                      {item.title}
                    </h4>
                  </button>
                  <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                    {item.summary}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (variant === 'surface') {
      return (
        <section
          key={section.id}
          aria-label={section.title}
          className="p-6 sm:p-8 rounded-lg border border-stone-200 dark:border-stone-800 bg-[#F3EFE7] dark:bg-[#1A1816] space-y-6"
        >
          {renderSectionHeader(section, category)}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.slice(0, 3).map((article) => (
              <article key={article.id} className="group flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => onSelectArticle(article.id)}
                    className="block w-full text-left"
                  >
                    <EditorialImage
                      src={article.imageUrl}
                      alt={article.title}
                      category={article.category}
                      aspectClass="aspect-[4/3]"
                      className="rounded-md"
                    />
                  </button>
                  <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    <span>{article.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeBengaliTime(article.createdAt)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectArticle(article.id)}
                    className="block text-left"
                  >
                    <h3 className="text-lg font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                      {article.title}
                    </h3>
                  </button>
                </div>
                <div className="pt-2 border-t border-stone-200/80 dark:border-stone-800 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                  <span>{toBengaliDigits(article.readTimeMinutes)} মিনিট পাঠ</span>
                  <button
                    type="button"
                    onClick={() => void onToggleBookmark(article)}
                    aria-label="সংরক্ষণ করুন"
                    className={`p-1 rounded ${
                      bookmarkedIds.has(article.id)
                        ? 'text-[#991B1B] dark:text-[#FB923C]'
                        : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                    }`}
                  >
                    <Bookmark
                      className={`w-4 h-4 ${bookmarkedIds.has(article.id) ? 'fill-current' : ''}`}
                    />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      );
    }

    // variant === 'grid'
    return (
      <section key={section.id} aria-label={section.title} className="space-y-6">
        {renderSectionHeader(section, category)}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {items.slice(0, 2).map((article) => (
            <article
              key={article.id}
              className="group grid grid-cols-1 sm:grid-cols-12 gap-5 items-start"
            >
              <button
                type="button"
                onClick={() => onSelectArticle(article.id)}
                className="sm:col-span-5 block w-full text-left"
              >
                <EditorialImage
                  src={article.imageUrl}
                  alt={article.title}
                  category={article.category}
                  aspectClass="aspect-[4/3]"
                  className="rounded-md"
                />
              </button>
              <div className="sm:col-span-7 space-y-2.5">
                <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                  <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                    {article.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeBengaliTime(article.createdAt)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectArticle(article.id)}
                  className="block text-left"
                >
                  <h3 className="text-lg font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                    {article.title}
                  </h3>
                </button>
                <p className="text-sm text-stone-600 dark:text-stone-300 line-clamp-2 leading-relaxed">
                  {article.summary}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  };

  const renderSection = (section: HomepageSectionConfig) => {
    switch (section.id) {
      case 'lead_hero': {
        if (!leadArticle) return null;
        return (
          <section
            key={section.id}
            aria-label={section.title}
            className="pb-10 border-b border-stone-200 dark:border-stone-800"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <button
                type="button"
                onClick={() => onSelectArticle(leadArticle.id)}
                className="lg:col-span-7 group block text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B]"
              >
                <EditorialImage
                  src={leadArticle.imageUrl}
                  alt={leadArticle.title}
                  category={leadArticle.category}
                  aspectClass="aspect-[16/9] lg:h-full"
                  className="rounded-md"
                />
              </button>

              <div className="lg:col-span-5 flex flex-col justify-between gap-6 py-1">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                    <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                      {leadArticle.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatRelativeBengaliTime(leadArticle.createdAt)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {toBengaliDigits(leadArticle.readTimeMinutes)} মিনিট পাঠ
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectArticle(leadArticle.id)}
                    className="text-left group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B]"
                  >
                    <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold font-editorial leading-[1.28] text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                      {leadArticle.title}
                    </h1>
                  </button>

                  <p className="text-base text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-4">
                    {leadArticle.summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-4">
                  <div className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-3 tabular-nums">
                    <span>{leadArticle.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      {toBengaliDigits(leadArticle.viewsCount)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5" />
                      {toBengaliDigits(leadArticle.likesCount)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onToggleBookmark(leadArticle)}
                      aria-label="সংবাদ সংরক্ষণ করুন"
                      className={`p-2 rounded-md border transition-colors ${
                        bookmarkedIds.has(leadArticle.id)
                          ? 'border-[#1C1917] bg-[#1C1917] text-white dark:border-[#F5F2EB] dark:bg-[#F5F2EB] dark:text-[#11100F]'
                          : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectArticle(leadArticle.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F] hover:opacity-90 whitespace-nowrap"
                    >
                      <span>বিস্তারিত পড়ুন</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'top_highlights': {
        if (secondaryFeatures.length === 0) return null;
        return (
          <section
            key={section.id}
            aria-label={section.title}
            className="pb-10 border-b border-stone-200 dark:border-stone-800 space-y-6"
          >
            {renderSectionHeader(section)}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {secondaryFeatures.map((article) => (
                <article key={article.id} className="group flex flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    <button
                      type="button"
                      onClick={() => onSelectArticle(article.id)}
                      className="block w-full text-left"
                    >
                      <EditorialImage
                        src={article.imageUrl}
                        alt={article.title}
                        category={article.category}
                        aspectClass="aspect-[4/3]"
                        className="rounded-md"
                      />
                    </button>

                    <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                      <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                        {article.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatRelativeBengaliTime(article.createdAt)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectArticle(article.id)}
                      className="block text-left"
                    >
                      <h3 className="text-xl font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                        {article.title}
                      </h3>
                    </button>

                    <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
                      {article.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-stone-200/80 dark:border-stone-800/80 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                    <span>
                      {article.authorName} · {toBengaliDigits(article.readTimeMinutes)} মি.
                    </span>
                    <button
                      type="button"
                      onClick={() => void onToggleBookmark(article)}
                      aria-label="সংরক্ষণ করুন"
                      className={`p-1.5 rounded transition-colors ${
                        bookmarkedIds.has(article.id)
                          ? 'text-[#991B1B] dark:text-[#FB923C]'
                          : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                      }`}
                    >
                      <Bookmark
                        className={`w-4 h-4 ${bookmarkedIds.has(article.id) ? 'fill-current' : ''}`}
                      />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      }

      case 'national_desk':
        return renderCategoryDesk(section, 'জাতীয়', 'spotlight');
      case 'economy_trade':
        return renderCategoryDesk(section, 'অর্থনীতি', 'grid');
      case 'tech_science':
        return renderCategoryDesk(section, 'প্রযুক্তি', 'surface');
      case 'international_world':
        return renderCategoryDesk(section, 'আন্তর্জাতিক', 'grid');
      case 'sports_arena':
        return renderCategoryDesk(section, 'খেলাধুলা', 'grid');
      case 'culture_literature':
        return renderCategoryDesk(section, 'সংস্কৃতি', 'spotlight');
      case 'environment_climate':
        return renderCategoryDesk(section, 'পরিবেশ', 'surface');
      case 'opinion_editorial':
        return renderCategoryDesk(section, 'মতামত', 'opinion');

      case 'dispatch_archive':
        return (
          <section key={section.id} aria-label={section.title} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 space-y-6">
              {renderSectionHeader(section)}

              {archiveDispatches.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400 py-4">
                  নতুন প্রতিবেদন যুক্ত করতে &ldquo;বার্তাকক্ষ&rdquo; ব্যবহার করুন।
                </p>
              ) : (
                <div className="divide-y divide-stone-200 dark:divide-stone-800">
                  {archiveDispatches.map((article) => (
                    <article
                      key={article.id}
                      className="py-6 first:pt-2 grid grid-cols-1 sm:grid-cols-12 gap-5 items-start group"
                    >
                      <div className="sm:col-span-8 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                          <span className="font-semibold text-[#991B1B] dark:text-[#FB923C]">
                            {article.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatRelativeBengaliTime(article.createdAt)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {toBengaliDigits(article.readTimeMinutes)} মিনিট পাঠ
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectArticle(article.id)}
                          className="block text-left"
                        >
                          <h3 className="text-lg sm:text-xl font-bold font-editorial leading-snug text-[#1C1917] dark:text-[#F5F2EB] group-hover:text-[#991B1B] dark:group-hover:text-[#FB923C] transition-colors [text-wrap:balance]">
                            {article.title}
                          </h3>
                        </button>

                        <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-2">
                          {article.summary}
                        </p>

                        <div className="flex items-center gap-4 pt-1 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                          <span>{article.authorName}</span>
                          <span className="inline-flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5" />
                            {toBengaliDigits(article.viewsCount)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5" />
                            {toBengaliDigits(article.likesCount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void onToggleBookmark(article)}
                            className="inline-flex items-center gap-1 hover:text-[#1C1917] dark:hover:text-white"
                          >
                            <Bookmark
                              className={`w-3.5 h-3.5 ${
                                bookmarkedIds.has(article.id)
                                  ? 'fill-current text-[#991B1B] dark:text-[#FB923C]'
                                  : ''
                              }`}
                            />
                            <span>{bookmarkedIds.has(article.id) ? 'সংরক্ষিত' : 'সংরক্ষণ'}</span>
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectArticle(article.id)}
                        className="sm:col-span-4 w-full block text-left"
                      >
                        <EditorialImage
                          src={article.imageUrl}
                          alt={article.title}
                          category={article.category}
                          aspectClass="aspect-[4/3]"
                          className="rounded-md"
                        />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Sidebar: Most Read & Newsroom CTA */}
            <aside className="lg:col-span-4 space-y-8">
              <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-white dark:bg-[#1A1816] p-6 space-y-5">
                <h3 className="text-lg font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB] pb-3 border-b border-stone-200 dark:border-stone-800">
                  সর্বাধিক পঠিত
                </h3>
                <ol className="divide-y divide-stone-200/80 dark:divide-stone-800/80">
                  {mostReadArticles.map((item, idx) => (
                    <li
                      key={item.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3.5"
                    >
                      <span className="font-mono-num text-lg font-semibold text-stone-400 dark:text-stone-500 tabular-nums shrink-0 leading-tight">
                        {toBengaliDigits(String(idx + 1).padStart(2, '0'))}
                      </span>
                      <div className="space-y-1 min-w-0">
                        <span className="text-xs font-medium text-[#991B1B] dark:text-[#FB923C]">
                          {item.category}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectArticle(item.id)}
                          className="block text-left text-sm font-semibold font-editorial text-[#1C1917] dark:text-[#F5F2EB] hover:text-[#991B1B] dark:hover:text-[#FB923C] leading-snug"
                        >
                          {item.title}
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="border border-stone-200 dark:border-stone-800 rounded-lg bg-[#F3EFE7] dark:bg-[#1A1816] p-6 space-y-3">
                <h3 className="text-base font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
                  স্বাধীন সাংবাদিকতা ও নাগরিক সংবাদ
                </h3>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  আপনার এলাকার গুরুত্বপূর্ণ খবর, প্রতিবেদন কিংবা মতামত সরাসরি দৈনিক দিগন্তের ডিজিটাল বার্তাকক্ষে প্রকাশ করুন।
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenNewsroom('publish')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[#1C1917] text-white dark:bg-[#F5F2EB] dark:text-[#11100F] hover:opacity-90 whitespace-nowrap"
                  >
                    <PenSquare className="w-3.5 h-3.5" />
                    <span>প্রতিবেদন জমা দিন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenNewsroom('sections')}
                    className="px-3.5 py-2 text-xs font-medium rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800 whitespace-nowrap"
                  >
                    সেকশন সাজান
                  </button>
                </div>
              </div>
            </aside>
          </section>
        );
    }
  };

  const enabledSections = sectionsConfig.filter((sec) => sec.enabled);

  if (enabledSections.length === 0) {
    return (
      <section className="py-16 text-center space-y-4 border-y border-stone-200 dark:border-stone-800">
        <h2 className="text-2xl font-bold font-editorial text-[#1C1917] dark:text-[#F5F2EB]">
          সবগুলো প্রচ্ছদ সেকশন বর্তমানে বন্ধ রয়েছে
        </h2>
        <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md mx-auto">
          অ্যাডমিন প্যানেল থেকে যেকোনো সেকশন পুনরায় চালু করুন।
        </p>
        <button
          type="button"
          onClick={() => onOpenNewsroom('sections')}
          className="px-5 py-2 text-xs font-medium rounded-md bg-[#991B1B] text-white dark:bg-[#EA580C] hover:opacity-90"
        >
          সেকশন ব্যবস্থাপনা খুলুন
        </button>
      </section>
    );
  }

  return <div className="space-y-12">{enabledSections.map((sec) => renderSection(sec))}</div>;
}
