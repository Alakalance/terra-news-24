import React, { useMemo } from 'react';
import { NewsPost, Language } from '../types';
import { t, translateCategory } from '../data/translations';
import { ArrowRight, Clock, Eye } from 'lucide-react';

interface CategorySectionsProps {
  posts: NewsPost[];
  lang: Language;
  onPostClick: (post: NewsPost) => void;
  onSelectCategory: (cat: string) => void;
}

// Newspaper-style order: the main sections first, then any other
// category that actually has news, in the order it first appears.
const PREFERRED_ORDER = ['World', 'AI', 'Technology', 'Gaming', 'US News'];

const norm = (s: string) => (s || '').normalize('NFC');

export const CategorySections: React.FC<CategorySectionsProps> = ({
  posts,
  lang,
  onPostClick,
  onSelectCategory,
}) => {
  const sections = useMemo(() => {
    const published = (posts || []).filter((p) => p.status === 'published');
    const byCategory = new Map<string, NewsPost[]>();
    for (const post of published) {
      const cat = post.category || '';
      const list = byCategory.get(norm(cat)) || [];
      list.push(post);
      byCategory.set(norm(cat), list);
    }
    const ordered: { category: string; posts: NewsPost[] }[] = [];
    for (const preferred of PREFERRED_ORDER) {
      const list = byCategory.get(norm(preferred));
      if (list && list.length > 0) {
        ordered.push({ category: preferred, posts: list });
        byCategory.delete(norm(preferred));
      }
    }
    // Any remaining categories, most stories first.
    const rest = [...byCategory.entries()]
      .map(([category, list]) => ({ category, posts: list }))
      .sort((a, b) => b.posts.length - a.posts.length);
    return [...ordered, ...rest];
  }, [posts]);

  if (sections.length === 0) return null;

  const getTitle = (p: NewsPost) =>
    lang === 'bn' ? p.title_bn : p.title_en || p.title_bn;
  const getExcerpt = (p: NewsPost) =>
    lang === 'bn' ? p.excerpt_bn : p.excerpt_en || p.excerpt_bn;

  return (
    <div id="category-sections" className="my-8 space-y-10">
      {sections.map(({ category, posts: catPosts }) => {
        const lead = catPosts[0];
        const rest = catPosts.slice(1, 4);
        return (
          <section key={category} aria-label={translateCategory(category, lang)}>
            {/* Section header, newspaper style */}
            <div className="flex items-center justify-between border-b-2 border-slate-900 dark:border-slate-100 pb-2 mb-5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-6 bg-red-700 rounded-xs"></span>
                <h2 className="font-display text-xl sm:text-2xl font-black text-slate-950 dark:text-white">
                  {translateCategory(category, lang)}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {catPosts.length} {lang === 'bn' ? 'টি সংবাদ' : 'articles'}
                </span>
              </div>
              <button
                onClick={() => onSelectCategory(category)}
                className="flex items-center gap-1 text-xs sm:text-sm font-bold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer shrink-0"
              >
                {lang === 'bn' ? 'সব দেখুন' : 'See all'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Lead story */}
              <article
                onClick={() => onPostClick(lead)}
                className="group cursor-pointer bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md transition-all"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={lead.image}
                    alt={lead.image_alt_en || lead.title_en || lead.title_bn}
                    className="w-full h-full object-cover group-hover:scale-103 transition duration-300"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src =
                        'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?w=600&auto=format&fit=crop&q=80';
                    }}
                  />
                  {lead.is_breaking && (
                    <span className="absolute top-2.5 left-2.5 bg-red-700 text-white text-[11px] font-bold px-2 py-0.5 rounded shadow-xs">
                      {t('sections.breaking_news', lang)}
                    </span>
                  )}
                </div>
                <div className="p-4 sm:p-5">
                  <h3 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white group-hover:text-red-700 dark:group-hover:text-red-400 transition leading-snug mb-2">
                    {getTitle(lead)}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm line-clamp-3 leading-relaxed">
                    {getExcerpt(lead)}
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {lead.reading_time_min} {t('article.reading_time', lang)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {lead.views}
                    </span>
                  </div>
                </div>
              </article>

              {/* More stories in this category */}
              <div className="flex flex-col divide-y divide-slate-200 dark:divide-slate-800">
                {rest.length === 0 && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
                    {lang === 'bn'
                      ? 'এই বিভাগে আরও সংবাদ শীঘ্রই আসছে।'
                      : 'More stories in this section coming soon.'}
                  </p>
                )}
                {rest.map((post) => (
                  <article
                    key={post.id}
                    onClick={() => onPostClick(post)}
                    className="group cursor-pointer flex gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="w-24 h-20 sm:w-28 sm:h-24 shrink-0 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <img
                        src={post.image}
                        alt={post.image_alt_en || post.title_en || post.title_bn}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src =
                            'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?w=600&auto=format&fit=crop&q=80';
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-red-700 dark:group-hover:text-red-400 transition leading-snug line-clamp-2">
                        {getTitle(post)}
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm line-clamp-2 leading-relaxed mt-1">
                        {getExcerpt(post)}
                      </p>
                      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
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
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};
