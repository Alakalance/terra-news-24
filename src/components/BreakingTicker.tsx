import React, { useState } from 'react';
import { NewsPost, Language } from '../types';
import { t, translateCategory } from '../data/translations';
import { Flame } from 'lucide-react';

interface BreakingTickerProps {
  posts: NewsPost[];
  lang: Language;
  onPostClick: (post: NewsPost) => void;
}

export const BreakingTicker: React.FC<BreakingTickerProps> = ({
  posts,
  lang,
  onPostClick
}) => {
  const [isPaused, setIsPaused] = useState(false);

  const breakingPosts = (posts || [])
    .filter((p) => p.is_breaking && p.status === 'published' && !p.is_sample)
    .sort((a, b) => +new Date(b.published_at) - +new Date(a.published_at))
    .slice(0, 4);

  if (!breakingPosts || breakingPosts.length === 0) return null;

  // Duplicate items to ensure a seamless, gapless infinite marquee loop
  const displayList = [...breakingPosts, ...breakingPosts];

  return (
    <div id="breaking-news-ticker-bar" className="bg-red-700 text-white border-b border-red-800 shadow-xs select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center h-10 overflow-hidden">
        {/* Label Badge */}
        <div className="flex items-center gap-1.5 bg-red-950/90 text-white px-3 py-1 rounded text-xs font-black uppercase tracking-wider shrink-0 z-10 shadow-xs">
          <Flame className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
          <span>{t('sections.breaking_news', lang)}</span>
          <span className="bg-red-800 text-[10px] px-1.5 py-0.2 rounded-full font-bold ml-1 text-amber-200">
            {breakingPosts.length}
          </span>
        </div>

        {/* Marquee Content */}
        <div
          className="flex-1 overflow-hidden ml-3 relative whitespace-nowrap"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
          onTouchCancel={() => setIsPaused(false)}
        >
          <div
            className="inline-flex items-center gap-8 animate-marquee-medium"
            style={{ animationPlayState: isPaused ? 'paused' : 'running' }}
          >
            {displayList.map((post, index) => {
              const title = lang === 'bn' ? post.title_bn : (post.title_en || post.title_bn);
              return (
                <button
                  key={`${post.id}-${index}`}
                  onClick={() => onPostClick(post)}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold hover:text-amber-200 transition text-left cursor-pointer"
                >
                  <span className="text-amber-300 font-bold">●</span>
                  <span className="underline decoration-red-400 decoration-1 underline-offset-2">
                    {title}
                  </span>
                  <span className="text-[10px] bg-red-900/80 text-amber-200 px-1.5 py-0.5 rounded font-medium">
                    {translateCategory(post.category, lang)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
