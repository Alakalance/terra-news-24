import React, { useEffect, useState } from 'react';
import { AdsterraAdsConfig, Language } from '../../types';
import { AdBanner, AdScriptRunner, hasExecutableAdCode } from './AdBanner';
import { X, ChevronUp } from 'lucide-react';

interface FloatingAdsLayerProps {
  ads: AdsterraAdsConfig;
  lang: Language;
  onOpenAdvertise: () => void;
}

export const FloatingAdsLayer: React.FC<FloatingAdsLayerProps> = ({
  ads,
  lang,
  onOpenAdvertise
}) => {
  const [bottomDismissed, setBottomDismissed] = useState(false);
  const [bottomVisible, setBottomVisible] = useState(false);
  const [leftRailDismissed, setLeftRailDismissed] = useState(false);
  const [rightRailDismissed, setRightRailDismissed] = useState(false);

  // Animate Bottom Slide-Up Ad cleanly from the bottom after initial render
  useEffect(() => {
    if (!ads?.bottom_sticky?.enabled) {
      setBottomVisible(false);
      return;
    }
    const timer = setTimeout(() => {
      setBottomVisible(true);
    }, 900);
    return () => clearTimeout(timer);
  }, [ads?.bottom_sticky?.enabled]);

  return (
    <>
      {/* 1. PORTAL LEFT FLOATING SIDEBAR RAIL (Desktop Wide Screens 160x600) */}
      {ads?.portal_left_sidebar?.enabled && !leftRailDismissed && (
        <aside
          id="portal-left-sidebar-ad"
          aria-label="Portal Left Sidebar Advertisement"
          className="hidden min-[1560px]:block fixed left-2.5 top-28 w-[132px] min-[1720px]:w-[160px] z-30"
        >
          <div className="relative bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-800 p-1.5 shadow-lg">
            <div className="flex items-center justify-between px-1 pb-1 mb-1 border-b border-slate-100 dark:border-slate-800 text-[9px] font-bold text-slate-400">
              <span>{lang === 'bn' ? 'বাম সাইডবার অ্যাড' : 'LEFT AD'}</span>
              <button
                type="button"
                onClick={() => setLeftRailDismissed(true)}
                title={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <AdBanner
              slot={ads.portal_left_sidebar}
              googleConfig={ads.google_adsense}
              placementName={lang === 'bn' ? 'পোর্টাল বাম সাইডবার' : 'Portal Left Sidebar'}
              size="skyscraper"
              lang={lang}
              onOpenAdvertise={onOpenAdvertise}
            />
          </div>
        </aside>
      )}

      {/* 2. PORTAL RIGHT FLOATING SIDEBAR RAIL (Desktop Wide Screens 160x600) */}
      {ads?.portal_right_sidebar?.enabled && !rightRailDismissed && (
        <aside
          id="portal-right-sidebar-ad"
          aria-label="Portal Right Sidebar Advertisement"
          className="hidden min-[1560px]:block fixed right-2.5 top-28 w-[132px] min-[1720px]:w-[160px] z-30"
        >
          <div className="relative bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-800 p-1.5 shadow-lg">
            <div className="flex items-center justify-between px-1 pb-1 mb-1 border-b border-slate-100 dark:border-slate-800 text-[9px] font-bold text-slate-400">
              <span>{lang === 'bn' ? 'ডান সাইডবার অ্যাড' : 'RIGHT AD'}</span>
              <button
                type="button"
                onClick={() => setRightRailDismissed(true)}
                title={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <AdBanner
              slot={ads.portal_right_sidebar}
              googleConfig={ads.google_adsense}
              placementName={lang === 'bn' ? 'পোর্টাল ডান সাইডবার' : 'Portal Right Sidebar'}
              size="skyscraper"
              lang={lang}
              onOpenAdvertise={onOpenAdvertise}
            />
          </div>
        </aside>
      )}

      {/* 3. BOTTOM SLIDE-UP STICKY AD (নিচে থেকে আপ হয় এমন অ্যাড) */}
      {ads?.bottom_sticky?.enabled && (
        <div
          id="bottom-slide-up-ad"
          className={`fixed bottom-0 left-0 right-0 z-40 pointer-events-none flex justify-center px-2 sm:px-4 transition-transform duration-500 ease-out ${
            bottomVisible && !bottomDismissed ? 'translate-y-0' : 'translate-y-full'
          }`}
        >
          <div className="pointer-events-auto relative w-full max-w-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-b-0 border-slate-300 dark:border-slate-700 rounded-t-2xl shadow-[0_-8px_30px_rgba(0,0,0,0.2)] p-2 sm:p-2.5">
            {/* Close / Minimize Tab sitting cleanly on top-right edge */}
            <button
              type="button"
              onClick={() => setBottomDismissed(true)}
              aria-label="Close Bottom Ad"
              title={lang === 'bn' ? 'বিজ্ঞাপনটি নামিয়ে দিন' : 'Close Ad'}
              className="absolute -top-7 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-t-lg bg-slate-900 dark:bg-slate-800 text-slate-200 hover:text-white border border-b-0 border-slate-700 text-[10px] font-bold shadow-md cursor-pointer transition"
            >
              <span>{lang === 'bn' ? 'বন্ধ করুন' : 'Close'}</span>
              <X className="w-3 h-3 text-red-400" />
            </button>

            <AdBanner
              slot={ads.bottom_sticky}
              googleConfig={ads.google_adsense}
              placementName={lang === 'bn' ? 'বটম স্লাইড-আপ অ্যাড' : 'Bottom Slide-Up Ad'}
              size="sticky_bottom"
              lang={lang}
              onOpenAdvertise={onOpenAdvertise}
            />
          </div>
        </div>
      )}

      {/* Re-open pill if user dismissed the bottom sticky ad (optional subtle button) */}
      {ads?.bottom_sticky?.enabled && bottomDismissed && (
        <button
          type="button"
          onClick={() => setBottomDismissed(false)}
          title={lang === 'bn' ? 'বটম বিজ্ঞাপন দেখুন' : 'Show Bottom Ad'}
          className="fixed bottom-2 right-3 z-30 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/85 hover:bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-semibold shadow-md cursor-pointer transition"
        >
          <ChevronUp className="w-3 h-3 text-sky-400" />
          <span>'Advertisement'</span>
        </button>
      )}

      {/* 4. GLOBAL ADSTERRA POPUNDER & SOCIAL BAR SCRIPTS */}
      {ads?.popunder?.enabled && hasExecutableAdCode(ads.popunder.code) && (
        <AdScriptRunner htmlCode={ads.popunder.code} className="hidden" />
      )}
      {ads?.social_bar?.enabled && hasExecutableAdCode(ads.social_bar.code) && (
        <AdScriptRunner htmlCode={ads.social_bar.code} />
      )}
    </>
  );
};
