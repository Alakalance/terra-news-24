import React, { useRef } from 'react';
import { Language } from '../types';
import { ChevronLeft, ChevronRight, Home } from 'lucide-react';

interface CategoryNavProps {
  lang: Language;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
}

/**
 * Terra News 24 sections — exactly these five plus All.
 * The id is the value stored in news_posts.category.
 */
export const CATEGORIES_LIST = [
  { id: 'all', key: 'categories.all', label: 'All' },
  { id: 'World', key: 'categories.world', label: 'World' },
  { id: 'AI', key: 'categories.ai', label: 'AI' },
  { id: 'Technology', key: 'categories.technology', label: 'Technology' },
  { id: 'Gaming', key: 'categories.gaming', label: 'Gaming' },
  { id: 'US News', key: 'categories.us_news', label: 'US News' }
];

export const CategoryNav: React.FC<CategoryNavProps> = ({
  selectedCategory,
  onSelectCategory
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const handleScroll = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = direction === 'left' ? -250 : 250;
      scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <nav
      id="category-navigation-bar"
      className="sticky top-0 z-30 bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm border-b border-slate-200 dark:border-slate-800 select-none"
    >
      <div className="max-w-7xl mx-auto px-2 sm:px-4 flex items-center">
        <button
          onClick={() => handleScroll('left')}
          aria-label="Scroll Categories Left"
          className="hidden md:flex items-center justify-center p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={scrollContainerRef}
          className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none scroll-smooth w-full"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {CATEGORIES_LIST.map((item) => {
            const isSelected = selectedCategory === item.id;
            return (
              <button
                key={item.id}
                id={`cat-nav-${item.id}`}
                onClick={() => onSelectCategory(item.id)}
                className={`whitespace-nowrap px-4 py-2.5 text-sm font-extrabold uppercase tracking-wide transition-all flex items-center gap-1.5 cursor-pointer border-b-[3px] ${
                  isSelected
                    ? 'border-red-600 text-red-600 dark:text-red-400'
                    : 'border-transparent text-slate-700 dark:text-slate-200 hover:text-red-600 dark:hover:text-red-400'
                }`}
              >
                {item.id === 'all' && <Home className="w-3.5 h-3.5" />}
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => handleScroll('right')}
          aria-label="Scroll Categories Right"
          className="hidden md:flex items-center justify-center p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </nav>
  );
};
