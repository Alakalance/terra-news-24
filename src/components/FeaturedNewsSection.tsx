import React from 'react';
import { NewsPost, Language } from '../types';
import { t, translateCategory, formatBilingualLocation } from '../data/translations';
import { MapPin, Clock, Eye, Sparkles } from 'lucide-react';

interface FeaturedNewsSectionProps {
  posts: NewsPost[];
  lang: Language;
  onPostClick: (post: NewsPost) => void;
}

export const FeaturedNewsSection: React.FC<FeaturedNewsSectionProps> = ({
  posts,
  lang,
  onPostClick
}) => {
  const safePosts = posts || [];
  if (safePosts.length === 0) return null;

  const leadPost = safePosts[0];
  const sidePosts = safePosts.slice(1, 4);

  const getTitle = (p: NewsPost) => (lang === 'bn' ? p.title_bn : (p.title_en || p.title_bn));
  const getExcerpt = (p: NewsPost) => (lang === 'bn' ? p.excerpt_bn : (p.excerpt_en || p.excerpt_bn));

  return (
    <section id="featured-top-news-section" className="py-6 border-b border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-6 bg-red-700 rounded-xs"></span>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
            {t('sections.featured_news', lang)}
          </h2>
        </div>
        <span className="text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/70 px-2.5 py-1 rounded-full border border-sky-200 dark:border-sky-800">
          ⭐ 'Curated Stories'
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Lead Story (7 cols) */}
        {leadPost && (
          <div
            id={`lead-post-${leadPost.id}`}
            onClick={() => onPostClick(leadPost)}
            className="lg:col-span-7 group cursor-pointer bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img
                src={leadPost.image}
                alt={leadPost.image_alt_en || leadPost.title_en || leadPost.title_bn}
                className="w-full h-full object-cover group-hover:scale-102 transition duration-300"
                loading="eager"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?w=1000&auto=format&fit=crop&q=80';
                }}
              />
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded shadow-sm">
                  {translateCategory(leadPost.category, lang)}
                </span>
                {leadPost.is_sample && (
                  <span className="bg-amber-600/90 text-white text-[11px] font-semibold px-2 py-0.5 rounded">
                    {t('sections.sample_notice', lang)}
                  </span>
                )}
              </div>
              {formatBilingualLocation(leadPost.location, lang) && (
                <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-xs text-white text-xs px-2.5 py-1 rounded flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-red-400" />
                  <span>{formatBilingualLocation(leadPost.location, lang)}</span>
                </div>
              )}
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white group-hover:text-red-700 dark:group-hover:text-red-400 transition leading-snug mb-2.5">
                  {getTitle(leadPost)}
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base leading-relaxed line-clamp-3 mb-4">
                  {getExcerpt(leadPost)}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                  <span>✍️ {leadPost.author.name_en || leadPost.author.name_bn}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {leadPost.reading_time_min} {t('article.reading_time', lang)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" />
                    {leadPost.views}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Side Stories (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {sidePosts.map((post) => (
            <div
              key={post.id}
              id={`side-post-${post.id}`}
              onClick={() => onPostClick(post)}
              className="group cursor-pointer bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex gap-4 hover:shadow-xs hover:border-sky-300 dark:hover:border-sky-500 transition"
            >
              <div className="relative w-32 sm:w-36 h-24 sm:h-26 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                <img
                  src={post.image}
                  alt={post.image_alt_en || post.title_en || post.title_bn}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?w=600&auto=format&fit=crop&q=80';
                  }}
                />
                <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[10px] px-1.5 py-0.5 rounded font-medium">
                  {translateCategory(post.category, lang)}
                </span>
              </div>

              <div className="flex-1 flex flex-col justify-between">
                <div>
                  {formatBilingualLocation(post.location, lang) && (
                    <div className="flex items-center gap-1 text-[11px] text-red-600 dark:text-red-400 font-semibold mb-1">
                      <MapPin className="w-3 h-3" />
                      <span>{formatBilingualLocation(post.location, lang)}</span>
                    </div>
                  )}
                  <h4 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-red-700 dark:group-hover:text-red-400 transition line-clamp-2 leading-snug">
                    {getTitle(post)}
                  </h4>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  <span>{lang === 'bn' ? post.author.name_bn : (post.author.name_en || post.author.name_bn)}</span>
                  <span className="flex items-center gap-1">
                    <Eye className="w-3 h-3" /> {post.views}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
