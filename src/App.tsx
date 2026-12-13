import React, { useState, useEffect, useMemo } from 'react';
import {
  SiteDataState,
  NewsPost,
  Language,
  CommentItem,
  AdProposalItem,
  ThemeMode
} from './types';
import { loadSiteData, saveSiteData, loadSiteDataFromSupabase, saveSiteDataToSupabase } from './data/store';
import { isSupabaseConfigured } from './lib/supabase';
import { TopBar } from './components/TopBar';
import { Header } from './components/Header';
import { CategoryNav } from './components/CategoryNav';
import { BreakingTicker } from './components/BreakingTicker';
import { FeaturedNewsSection } from './components/FeaturedNewsSection';
import { LatestNewsGrid } from './components/LatestNewsGrid';
import { CategorySections } from './components/CategorySections';
import { Sidebar } from './components/Sidebar';
import { Footer } from './components/Footer';
import { NewsDetailModal } from './components/NewsDetailModal';
import { ExtraPagesModal } from './components/ExtraPagesModal';
import { AdminPanel } from './components/admin/AdminPanel';
import { AdBanner } from './components/ads/AdBanner';
import { SmartlinkButton } from './components/ads/SmartlinkButton';
import { FloatingAdsLayer } from './components/ads/FloatingAdsLayer';

// Terra News 24 is English-only; components keep the inherited `lang` prop
// but it is always 'en' and there is no language toggle anywhere.
const LANG: Language = 'en';

export default function App() {
  const [data, setData] = useState<SiteDataState>(() => loadSiteData());

  // Supabase backend (when configured): load shared site data once on
  // mount; otherwise the localStorage copy stays in use.
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    loadSiteDataFromSupabase()
      .then((remote) => {
        if (!cancelled && remote) setData(remote);
      })
      .catch((err) => console.error('Supabase load failed, using local data:', err));
    return () => {
      cancelled = true;
    };
  }, []);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('terranews24_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch (e) {}
    return 'light';
  });

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    try {
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
        document.body.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
        document.body.classList.remove('dark');
      }
      localStorage.setItem('terranews24_theme', theme);
    } catch (e) {}
  }, [theme]);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeNewsPost, setActiveNewsPost] = useState<NewsPost | null>(null);
  const [activeExtraPage, setActiveExtraPage] = useState<string | null>(null);

  const updateData = (updater: (prev: SiteDataState) => SiteDataState) => {
    setData((prev) => {
      const updated = updater(prev);
      saveSiteData(updated);
      if (isSupabaseConfigured()) {
        void saveSiteDataToSupabase(updated).catch((err) =>
          console.error('Supabase sync failed, local data kept:', err)
        );
      }
      return updated;
    });
  };

  const handleAddComment = (postId: string, authorName: string, commentText: string) => {
    const newComment: CommentItem = {
      id: `comm-${Date.now()}`,
      post_id: postId,
      author_name: authorName,
      comment: commentText,
      created_at: new Date().toISOString(),
      status: 'pending'
    };
    updateData((prev) => ({
      ...prev,
      comments: [newComment, ...prev.comments]
    }));
  };

  const handleAddAdProposal = (proposal: {
    advertiser_name: string;
    phone: string;
    ad_type: string;
    notes?: string;
  }) => {
    const newProposal: AdProposalItem = {
      id: `adprop-${Date.now()}`,
      advertiser_name: proposal.advertiser_name,
      phone: proposal.phone,
      ad_type: proposal.ad_type,
      notes: proposal.notes,
      status: 'pending',
      created_at: new Date().toISOString()
    };
    updateData((prev) => ({
      ...prev,
      ad_proposals: [newProposal, ...(prev.ad_proposals || [])]
    }));
  };

  const allNewsPosts = data.posts || data.news_posts || [];

  const filteredNews = useMemo(() => {
    return allNewsPosts.filter((post) => {
      if (post.status !== 'published') return false;
      if (selectedCategory !== 'all') {
        if ((post.category || '').normalize('NFC') !== selectedCategory.normalize('NFC')) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const title = (post.title_en || post.title_bn || '').toLowerCase();
        const excerpt = (post.excerpt_en || post.excerpt_bn || '').toLowerCase();
        const place = (post.location?.district || '').toLowerCase();
        const tags = (post.tags || []).join(' ').toLowerCase();
        return (
          title.includes(q) ||
          excerpt.includes(q) ||
          place.includes(q) ||
          tags.includes(q)
        );
      }
      return true;
    });
  }, [allNewsPosts, selectedCategory, searchQuery]);

  const featuredPosts = useMemo(() => {
    return filteredNews.filter((p) => p.is_featured);
  }, [filteredNews]);

  const popularPosts = useMemo(() => {
    return [...allNewsPosts]
      .filter((p) => p.status === 'published')
      .sort((a, b) => b.views - a.views);
  }, [allNewsPosts]);

  const handleOpenNewsPost = (post: NewsPost) => {
    setActiveNewsPost(post);
    updateData((prev) => {
      const currentList = prev.posts || prev.news_posts || [];
      const updated = currentList.map((p) =>
        p.id === post.id ? { ...p, views: p.views + 1 } : p
      );
      return {
        ...prev,
        posts: updated,
        news_posts: updated
      };
    });
  };

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
  };

  // Dedicated admin address: /admin shows only the admin login/dashboard.
  const isAdminRoute =
    typeof window !== 'undefined' &&
    window.location.pathname.replace(/\/+$/, '') === '/admin';

  if (isAdminRoute) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <AdminPanel
          data={data}
          onUpdateData={updateData}
          onClose={() => {
            window.location.href = '/';
          }}
          lang={LANG}
        />
      </div>
    );
  }

  const hasAnyNews = allNewsPosts.some((p) => p.status === 'published');

  return (
    <div className="min-h-screen site-bg text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased selection:bg-red-100 dark:selection:bg-red-900 selection:text-red-900 dark:selection:text-red-100 transition-colors duration-200">
      <TopBar
        lang={LANG}
        theme={theme}
        onThemeToggle={handleToggleTheme}
        onOpenPage={(page) => setActiveExtraPage(page)}
        settings={data.settings}
      />

      <Header
        lang={LANG}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        ads={data.ads}
        onHomeClick={handleResetFilters}
        onOpenAdvertise={() => setActiveExtraPage('advertise')}
      />

      <CategoryNav
        lang={LANG}
        selectedCategory={selectedCategory}
        onSelectCategory={(cat) => setSelectedCategory(cat)}
      />

      <BreakingTicker
        posts={allNewsPosts}
        lang={LANG}
        onPostClick={handleOpenNewsPost}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4">
        {(selectedCategory !== 'all' || searchQuery) && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl flex items-center justify-between text-xs sm:text-sm">
            <span className="text-red-950 dark:text-red-200 font-semibold">
              {searchQuery ? `Search: "${searchQuery}"` : `Section: ${selectedCategory}`}
              {' • '}
              <span className="text-slate-600 dark:text-slate-400 font-normal">
                {filteredNews.length} {filteredNews.length === 1 ? 'article' : 'articles'}
              </span>
            </span>
            <button
              onClick={handleResetFilters}
              className="text-red-700 dark:text-red-400 font-bold hover:underline cursor-pointer"
            >
              Back to all news ✕
            </button>
          </div>
        )}

        {!hasAnyNews && (
          <div className="my-10 text-center py-16 px-6 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <img src="/assets/logo.svg" alt="Terra News 24" className="h-14 w-auto mx-auto mb-5 bg-[#0b1220] rounded-xl px-4 py-2" />
            <h1 className="font-display text-2xl sm:text-3xl font-black text-slate-950 dark:text-white mb-2">
              Terra News 24 is launching soon
            </h1>
            <p className="text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
              World affairs, artificial intelligence, technology, gaming and the
              biggest viral US stories — our first reports are being prepared.
              Please check back shortly.
            </p>
          </div>
        )}

        {selectedCategory === 'all' && !searchQuery && featuredPosts.length > 0 && (
          <>
            <FeaturedNewsSection
              posts={featuredPosts}
              lang={LANG}
              onPostClick={handleOpenNewsPost}
            />
            {data.ads?.featured_bottom?.enabled && (
              <div className="my-5">
                <AdBanner
                  slot={data.ads.featured_bottom}
                  googleConfig={data.ads.google_adsense}
                  placementName="Below Featured News Banner"
                  size="billboard"
                  lang={LANG}
                  onOpenAdvertise={() => setActiveExtraPage('advertise')}
                />
              </div>
            )}
          </>
        )}

        {hasAnyNews && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 my-8 items-start">
            <div className="lg:col-span-8">
              <LatestNewsGrid
                posts={filteredNews}
                lang={LANG}
                ads={data.ads}
                onPostClick={handleOpenNewsPost}
                onOpenAdvertise={() => setActiveExtraPage('advertise')}
                title={
                  selectedCategory !== 'all'
                    ? `${selectedCategory} News`
                    : 'Latest World, AI, Tech & Gaming News'
                }
              />
            </div>
            <div className="lg:col-span-4">
              <Sidebar
                popularPosts={popularPosts}
                lang={LANG}
                ads={data.ads}
                settings={data.settings}
                onPostClick={handleOpenNewsPost}
                onOpenPage={(page) => setActiveExtraPage(page)}
              />
            </div>
          </div>
        )}

        {selectedCategory !== 'all' && (
          <SmartlinkButton smartlink={data.ads?.smartlink} lang={LANG} className="my-6" />
        )}

        {selectedCategory === 'all' && !searchQuery && (
          <CategorySections
            posts={allNewsPosts}
            lang={LANG}
            onPostClick={handleOpenNewsPost}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {data.ads?.home_middle?.enabled && (
          <div className="my-8">
            <AdBanner
              slot={data.ads.home_middle}
              googleConfig={data.ads.google_adsense}
              placementName="Homepage Middle Banner"
              size="billboard"
              lang={LANG}
              onOpenAdvertise={() => setActiveExtraPage('advertise')}
            />
          </div>
        )}

        {data.ads?.native_banner?.enabled && (
          <div className="my-5">
            <AdBanner
              slot={{ ...data.ads.native_banner, ad_provider: data.ads.native_banner.ad_provider || 'adsterra' }}
              googleConfig={data.ads.google_adsense}
              placementName="Native Banner"
              size="fluid"
              lang={LANG}
              onOpenAdvertise={() => setActiveExtraPage('advertise')}
            />
          </div>
        )}

        {data.ads?.footer_banner?.enabled && (
          <div className="mt-10 mb-4">
            <AdBanner
              slot={data.ads.footer_banner}
              googleConfig={data.ads.google_adsense}
              placementName="Footer Banner"
              size="billboard"
              lang={LANG}
              onOpenAdvertise={() => setActiveExtraPage('advertise')}
            />
          </div>
        )}
      </main>

      <Footer
        lang={LANG}
        onOpenPage={(pageId) => setActiveExtraPage(pageId)}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        settings={data.settings}
      />

      {activeNewsPost && (
        <NewsDetailModal
          post={activeNewsPost}
          allPosts={allNewsPosts}
          comments={data.comments}
          lang={LANG}
          ads={data.ads}
          onClose={() => setActiveNewsPost(null)}
          onSelectRelated={(p) => setActiveNewsPost(p)}
          onAddComment={handleAddComment}
          onOpenAdvertise={() => {
            setActiveNewsPost(null);
            setActiveExtraPage('advertise');
          }}
        />
      )}

      {activeExtraPage && (
        <ExtraPagesModal
          pageId={activeExtraPage}
          lang={LANG}
          onClose={() => setActiveExtraPage(null)}
          settings={data.settings}
          onSubmitAdProposal={handleAddAdProposal}
        />
      )}

      <FloatingAdsLayer
        ads={data.ads}
        lang={LANG}
        onOpenAdvertise={() => setActiveExtraPage('advertise')}
      />
    </div>
  );
}
