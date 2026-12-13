import React from 'react';
import { NewsPost, Language, AdsterraAdsConfig } from '../types';
import { t, translateCategory, formatBilingualLocation } from '../data/translations';
import { MapPin, Clock, Eye } from 'lucide-react';
import { AdBanner } from './ads/AdBanner';

interface LatestNewsGridProps {
  posts: NewsPost[];
  lang: Language;
  ads?: AdsterraAdsConfig;
  onPostClick: (post: NewsPost) => void;
  onOpenAdvertise?: () => void;
  title?: string;
}

export const LatestNewsGrid: React.FC<LatestNewsGridProps> = ({
  posts,
  lang,
  ads,
  onPostClick,
  onOpenAdvertise,
  title
}) => {
  const safePosts = posts || [];
  const getTitle = (p: NewsPost) => (lang === 'bn' ? p.title_bn : (p.title_en || p.title_bn));
  const getExcerpt = (p: NewsPost) => (lang === 'bn' ? p.excerpt_bn : (p.excerpt_en || p.excerpt_bn));
  const showMiddleAfterIdx = safePosts.length > 3 ? 2 : safePosts.length - 1;

  return (
    <section id="latest-news-grid-section" className="py-6">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-6 bg-red-700 rounded-xs"></span>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
            {title || t('sections.latest_news', lang)}
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          {safePosts.length} articles
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {safePosts.map((post, idx) => (
          <React.Fragment key={post.id}>
            <article
              id={`news-card-${post.id}`}
              onClick={() => onPostClick(post)}
              className="group cursor-pointer bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                {/* Image & Badges */}
                <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={post.image}
                    alt={post.image_alt_en || post.title_en || post.title_bn}
                    className="w-full h-full object-cover group-hover:scale-103 transition duration-300"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?w=600&auto=format&fit=crop&q=80';
                    }}
                  />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="bg-slate-900/90 text-white text-[11px] font-bold px-2 py-0.5 rounded shadow-xs">
                      {translateCategory(post.category, lang)}
                    </span>
                    {post.is_sample && (
                      <span className="bg-amber-600/95 text-white text-[10px] font-medium px-1.5 py-0.5 rounded">
                        {t('sections.sample_notice', lang)}
                      </span>
                    )}
                  </div>

                  {formatBilingualLocation(post.location, lang) && (
                    <div className="absolute bottom-2 left-2 bg-black/65 backdrop-blur-xs text-white text-[11px] px-2 py-0.5 rounded flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-red-400" />
                      <span>{formatBilingualLocation(post.location, lang)}</span>
                    </div>
                  )}
                </div>

                {/* Text content */}
                <div className="p-4 sm:p-5">
                  <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-red-700 dark:group-hover:text-red-400 transition leading-snug line-clamp-2 mb-2">
                    {getTitle(post)}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm line-clamp-3 leading-relaxed">
                    {getExcerpt(post)}
                  </p>
                </div>
              </div>

              {/* Card Footer */}
              <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[130px]">
                  {lang === 'bn' ? post.author.name_bn : (post.author.name_en || post.author.name_bn)}
                </span>
                <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {post.reading_time_min} {t('article.reading_time', lang)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye className="w-3 h-3" />
                    {post.views}
                  </span>
                </div>
              </div>
            </article>

            {/* In-Feed Ad Slot 1 (Right in the middle of news cards) */}
            {idx === showMiddleAfterIdx && ads?.news_grid_middle?.enabled && (
              <div className="col-span-full my-1">
                <AdBanner
                  slot={ads.news_grid_middle}
                  googleConfig={ads.google_adsense}
                  placementName="In-Feed News Banner"
                  size="leaderboard"
                  lang={lang}
                  onOpenAdvertise={onOpenAdvertise}
                />
              </div>
            )}

            {/* In-Feed Native / Secondary Ad Slot after 6th card if many posts */}
            {idx === 5 && ads?.native_banner?.enabled && (
              <div className="col-span-full my-1">
                <AdBanner
                  slot={{ ...ads.native_banner, ad_provider: ads.native_banner.ad_provider || 'adsterra' }}
                  googleConfig={ads.google_adsense}
                  placementName="Native In-Feed Banner"
                  size="fluid"
                  lang={lang}
                  onOpenAdvertise={onOpenAdvertise}
                />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      {posts.length === 0 && (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500 dark:text-slate-400 text-base">
'No articles match your selected filter.'
          </p>
        </div>
      )}
    </section>
  );
};
