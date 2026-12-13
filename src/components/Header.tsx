import React from 'react';
import { Language, AdsterraAdsConfig } from '../types';
import { Search } from 'lucide-react';
import { AdBanner } from './ads/AdBanner';

interface HeaderProps {
  lang: Language;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  ads: AdsterraAdsConfig;
  onHomeClick: () => void;
  onOpenAdvertise?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  searchQuery,
  onSearchChange,
  ads,
  onHomeClick,
  onOpenAdvertise
}) => {
  const bannerAd = ads?.banner_728;

  return (
    <header
      id="main-site-header"
      className="bg-[#0b1220] border-b-4 border-red-600 py-4 sm:py-5"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          {/* Logo */}
          <div className="w-full lg:w-auto flex items-center justify-between">
            <div
              id="brand-logo-container"
              onClick={onHomeClick}
              className="cursor-pointer flex items-center select-none text-left"
            >
              <img
                src="/assets/logo.svg"
                alt="Terra News 24"
                className="h-14 sm:h-16 w-auto max-w-[300px] sm:max-w-[360px] object-contain hover:opacity-95 transition"
              />
            </div>
          </div>

          {/* Search Box */}
          <div className="w-full lg:max-w-md flex items-center gap-2">
            <div className="relative flex-1">
              <input
                id="header-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search world, AI, technology and gaming news..."
                className="w-full bg-slate-900 hover:bg-slate-800/80 focus:bg-slate-900 text-white placeholder-slate-400 text-sm rounded-full pl-10 pr-10 py-2.5 border border-slate-700 focus:border-red-500 focus:ring-2 focus:ring-red-900/60 outline-none transition"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              {searchQuery && (
                <button
                  id="clear-search-btn"
                  onClick={() => onSearchChange('')}
                  className="absolute right-3 top-2.5 text-slate-300 hover:text-white text-xs bg-slate-700 hover:bg-slate-600 rounded-full w-5 h-5 flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Top Banner Ad Slot 728x90 */}
          {bannerAd?.enabled && (
            <div id="top-banner-ad-slot" className="hidden xl:block w-[430px] 2xl:w-[490px]">
              <AdBanner
                slot={bannerAd}
                googleConfig={ads?.google_adsense}
                placementName="Header Top Banner (728x90)"
                size="leaderboard"
                lang={lang}
                onOpenAdvertise={onOpenAdvertise}
              />
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
