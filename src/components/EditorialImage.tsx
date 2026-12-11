import { useState } from 'react';
import { Newspaper } from 'lucide-react';
import type { NewsCategory } from '../types/news';

interface EditorialImageProps {
  src: string;
  alt: string;
  category: NewsCategory;
  className?: string;
  aspectClass?: string;
}

export function EditorialImage({
  src,
  alt,
  category,
  className = '',
  aspectClass = 'aspect-[4/3]',
}: EditorialImageProps) {
  const [hasError, setHasError] = useState(false);

  const showFallback = !src || src.trim() === '' || hasError;

  if (showFallback) {
    return (
      <div
        className={`relative overflow-hidden bg-[#EFEAE0] dark:bg-[#1E1C19] border border-stone-200 dark:border-stone-800 flex flex-col justify-between p-6 ${aspectClass} ${className}`}
        aria-label={alt}
      >
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.07] dark:opacity-[0.08] pointer-events-none"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 400 300"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern id="editorial-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="400" height="300" fill="url(#editorial-grid)" />
          <circle cx="320" cy="60" r="90" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <line x1="0" y1="240" x2="400" y2="180" stroke="currentColor" strokeWidth="1" />
        </svg>

        <div className="relative z-10 flex items-center justify-between text-xs text-stone-600 dark:text-stone-400">
          <span className="font-medium tracking-wide">{category}</span>
          <Newspaper className="w-4 h-4 opacity-70" />
        </div>

        <div className="relative z-10 pt-6 border-t border-stone-300/70 dark:border-stone-700/70">
          <p className="font-editorial text-lg font-semibold text-stone-800 dark:text-stone-200 line-clamp-2 [text-wrap:balance]">
            {alt}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-stone-200 dark:bg-stone-900 ${aspectClass} ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
      />
    </div>
  );
}
