import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Article } from '../types/news';

interface BreakingTickerProps {
  articles: Article[];
  onSelectArticle: (article: Article) => void;
}

export function BreakingTicker({ articles, onSelectArticle }: BreakingTickerProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex = articles.length > 0 ? index % articles.length : 0;

  useEffect(() => {
    if (articles.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % articles.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [articles.length, paused]);

  if (articles.length === 0) return null;

  const current = articles[safeIndex];

  return (
    <div
      className="bg-[#F3EFE7] dark:bg-[#1A1816] border-b border-stone-200 dark:border-stone-800"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className="text-xs font-bold tracking-wide text-[#991B1B] dark:text-[#FB923C] whitespace-nowrap shrink-0">
            সদ্যপ্রাপ্ত
          </span>
          <span aria-hidden="true" className="text-stone-300 dark:text-stone-700 shrink-0">
            /
          </span>
          <button
            type="button"
            key={current.id}
            onClick={() => onSelectArticle(current)}
            className="animate-ticker-item text-sm font-medium text-[#1C1917] dark:text-[#F5F2EB] hover:text-[#991B1B] dark:hover:text-[#FB923C] transition-colors truncate text-left"
          >
            {current.title}
          </button>
        </div>

        {articles.length > 1 && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + articles.length) % articles.length)}
              aria-label="পূর্ববর্তী ব্রেকিং সংবাদ"
              className="p-1.5 rounded text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % articles.length)}
              aria-label="পরবর্তী ব্রেকিং সংবাদ"
              className="p-1.5 rounded text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
