import React from 'react';
import { NewsPost, Language, AdsterraAdsConfig, SiteSettings } from '../types';
import { t, translateCategory } from '../data/translations';
import { TrendingUp, ThumbsUp, Eye } from 'lucide-react';
import { AdBanner } from './ads/AdBanner';
import { SmartlinkButton } from './ads/SmartlinkButton';

interface SidebarProps {
  popularPosts: NewsPost[];
  lang: Language;
  ads: AdsterraAdsConfig;
  settings?: SiteSettings;
  onPostClick: (post: NewsPost) => void;
  onOpenPage: (page: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  popularPosts,
  lang,
  ads,
  settings,
  onPostClick,
  onOpenPage
}) => {
  const sidebarAd = ads?.sidebar_300;

  return (
    <aside id="main-sidebar-container" className="space-y-6">
      {/* 1. Popular / Most Read News */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
          <span className="w-2 h-5 bg-red-600 rounded-xs"></span>
          <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-red-600" />
            <span>{t('sections.popular_news', lang)}</span>
          </h3>
        </div>

        <div className="space-y-3.5">
          {(popularPosts || []).slice(0, 5).map((post, idx) => {
            const title = lang === 'bn' ? post.title_bn : (post.title_en || post.title_bn);
            return (
              <div
                key={post.id}
                onClick={() => onPostClick(post)}
                className="group cursor-pointer flex items-start gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80 last:border-0 last:pb-0"
              >
                <span className="text-xl font-black text-slate-300 dark:text-slate-700 group-hover:text-red-600 dark:group-hover:text-red-400 transition w-5 shrink-0 text-center">
                  0{idx + 1}
                </span>
                <div className="flex-1">
                  <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/70 px-1.5 py-0.5 rounded">
                    {translateCategory(post.category, lang)}
                  </span>
                  <h4 className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition leading-snug line-clamp-2 mt-1">
                    {title}
                  </h4>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                    <span>{new Date(post.published_at).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US')}</span>
                    <span>•</span>
                    <span className="flex items-center gap-0.5">
                      <Eye className="w-3 h-3" /> {post.views}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Sidebar Ad Slot 1 (Local Sponsor / Google AdSense / Adsterra) */}
      {sidebarAd?.enabled && (
        <div id="sidebar-300-ad-slot" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-xs">
          <AdBanner
            slot={sidebarAd}
            googleConfig={ads?.google_adsense}
            placementName="Sidebar Banner 1 (300x250)"
            size="rectangle"
            lang={lang}
            onOpenAdvertise={() => onOpenPage('advertise')}
          />
        </div>
      )}

      {/* 3. Facebook Page Box Placeholder */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
            f
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              'Terra News 24 on Facebook'
            </h4>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              'Official Page'
            </span>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-800/80 rounded-lg p-3 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-2 mb-3">
          <p>
'Follow our Facebook page for breaking world, AI, technology and gaming updates throughout the day.'
          </p>
        </div>

        <a
          href={settings?.social?.facebook || 'https://www.facebook.com/'}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 bg-[#1877F2] hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg text-xs transition"
        >
          <ThumbsUp className="w-3.5 h-3.5" />
          <span>'Follow on Facebook'</span>
        </a>
      </div>

      {/* Smartlink button in sidebar, below the Facebook box */}
      <SmartlinkButton smartlink={ads?.smartlink} lang={lang} />

      {/* 4. Sidebar Ad Slot 2 (Second Sidebar Ad) */}
      {ads?.sidebar_secondary?.enabled && (
        <div id="sidebar-secondary-ad-slot" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-xs">
          <AdBanner
            slot={ads.sidebar_secondary}
            googleConfig={ads?.google_adsense}
            placementName="Sidebar Banner 2 (300x250)"
            size="rectangle"
            lang={lang}
            onOpenAdvertise={() => onOpenPage('advertise')}
          />
        </div>
      )}
    </aside>
  );
};
