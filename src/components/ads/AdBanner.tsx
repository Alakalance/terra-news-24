import React, { useEffect, useRef } from 'react';
import { ExternalLink, Megaphone, Sparkles, Zap } from 'lucide-react';
import { AdsterraAdSlot, GoogleAdSenseGlobalConfig, Language } from '../../types';

export const hasExecutableAdCode = (raw?: string): boolean => {
  if (!raw) return false;
  const withoutComments = raw.replace(/<!--[\s\S]*?-->/g, '').trim();
  // Require real markup (script/div/ins/iframe...). Plain pasted labels such
  // as "Popunder:" or "Banner code" must never render as visible page text.
  return /<[a-z][\s\S]*>/i.test(withoutComments);
};

/**
 * Strip stray text outside tags (e.g. a "Popunder:" label pasted along with
 * the code) so only the ad markup itself can ever reach the page.
 */
export const stripStrayAdText = (raw: string): string => {
  const noComments = raw.replace(/<!--[\s\S]*?-->/g, '');
  const firstTag = noComments.indexOf('<');
  const lastTagEnd = noComments.lastIndexOf('>');
  if (firstTag === -1 || lastTagEnd === -1) return '';
  return noComments.slice(firstTag, lastTagEnd + 1);
};

interface AdScriptRunnerProps {
  htmlCode: string;
  className?: string;
}

/**
 * Safely mounts HTML + executes embedded <script> tags (required for Adsterra / Ezoic / JS tags)
 */
export const AdScriptRunner: React.FC<AdScriptRunnerProps> = ({ htmlCode, className = '' }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = '';

    if (!hasExecutableAdCode(htmlCode)) return;

    try {
      const temp = document.createElement('div');
      temp.innerHTML = stripStrayAdText(htmlCode);

      const appendNode = (node: ChildNode) => {
        // Drop bare text nodes: pasted labels like "Popunder:" must not show.
        if (node.nodeType !== 1) return;
        if (node.nodeName === 'SCRIPT') {
          const orig = node as HTMLScriptElement;
          const script = document.createElement('script');
          Array.from(orig.attributes).forEach((attr) => {
            script.setAttribute(attr.name, attr.value);
          });
          if (orig.textContent) {
            script.textContent = orig.textContent;
          }
          container.appendChild(script);
        } else {
          container.appendChild(node.cloneNode(true));
        }
      };

      Array.from(temp.childNodes).forEach(appendNode);
    } catch (err) {
      // Fail gracefully if malformed snippet
    }

    return () => {
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [htmlCode]);

  return <div ref={containerRef} className={className} />;
};

/**
 * Adsterra banner units set a global `atOptions`, so several units on one
 * page overwrite each other. Render those inside an isolated srcdoc iframe.
 */
export const AdIframeRunner: React.FC<{ htmlCode: string; format?: string }> = ({ htmlCode, format }) => {
  const m = /(\d+)x(\d+)/.exec(format || '');
  const width = m ? Number(m[1]) : 728;
  const height = m ? Number(m[2]) : 90;
  const srcDoc =
    '<!doctype html><html><head><meta charset="utf-8">' +
    '<style>html,body{margin:0;padding:0;overflow:hidden}body{display:flex;justify-content:center}</style>' +
    `</head><body>${stripStrayAdText(htmlCode)}</body></html>`;
  return (
    <iframe
      title="Advertisement"
      srcDoc={srcDoc}
      width={width}
      height={height}
      scrolling="no"
      style={{ border: 0, maxWidth: '100%', display: 'block', margin: '0 auto' }}
    />
  );
};

interface AdBannerProps {
  slot?: AdsterraAdSlot;
  googleConfig?: GoogleAdSenseGlobalConfig;
  placementName?: string;
  size?: 'leaderboard' | 'rectangle' | 'billboard' | 'in_article' | 'skyscraper' | 'sticky_bottom' | 'fluid';
  className?: string;
  lang?: Language;
  onOpenAdvertise?: () => void;
}

declare global {
  interface Window {
    adsbygoogle?: any[];
  }
}

export const AdBanner: React.FC<AdBannerProps> = ({
  slot,
  googleConfig,
  placementName,
  size = 'leaderboard',
  className = '',
  lang = 'bn',
  onOpenAdvertise
}) => {
  const adRef = useRef<HTMLModElement | null>(null);

  const isEnabled = Boolean(slot && slot.enabled);
  const provider = slot?.ad_provider || (slot?.google_slot_id ? 'google_adsense' : 'local');
  const isGoogleAd = isEnabled && provider === 'google_adsense';
  const isAdsterra = isEnabled && provider === 'adsterra';
  const isCustomCode = isEnabled && provider === 'custom_script';
  const isLocalSponsor = isEnabled && provider === 'local';

  // Inject Google AdSense master script if client ID is set
  useEffect(() => {
    if (!googleConfig?.enabled || !googleConfig.client_id) return;

    const scriptId = 'google-adsense-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        googleConfig.client_id
      )}`;
      script.async = true;
      script.crossOrigin = 'anonymous';
      document.head.appendChild(script);
    }
  }, [googleConfig?.enabled, googleConfig?.client_id]);

  // Trigger Google Ad push when component mounts
  useEffect(() => {
    if (isGoogleAd && adRef.current) {
      try {
        if (typeof window !== 'undefined') {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        }
      } catch (err) {
        // Suppress expected adsbygoogle push error in non-prod or when ad blocker is active
      }
    }
  }, [isGoogleAd, slot?.google_slot_id]);

  // If slot is explicitly disabled or not provided, return nothing
  if (!slot || !slot.enabled) {
    return null;
  }

  // Enabled but empty Adsterra/custom slot: show nothing at all rather than
  // a placeholder box with admin instructions on the public page.
  if (
    (isAdsterra && !hasExecutableAdCode(slot.code) && !slot.adsterra_direct_link) ||
    (isCustomCode && !hasExecutableAdCode(slot.code))
  ) {
    return null;
  }

  // Size styling map
  const getSizeStyles = () => {
    switch (size) {
      case 'rectangle':
        return 'min-h-[220px] max-w-[320px] w-full mx-auto';
      case 'skyscraper':
        return 'min-h-[420px] w-full';
      case 'sticky_bottom':
        return 'w-full';
      case 'billboard':
        return 'min-h-[85px] w-full max-w-5xl mx-auto';
      case 'in_article':
        return 'min-h-[90px] w-full my-5';
      case 'fluid':
        return 'w-full';
      case 'leaderboard':
      default:
        return 'min-h-[75px] w-full';
    }
  };

  const getImageHeightClass = () => {
    switch (size) {
      case 'rectangle':
        return 'h-[220px]';
      case 'skyscraper':
        return 'h-[480px]';
      case 'sticky_bottom':
        return 'h-[56px] sm:h-[68px]';
      case 'billboard':
        return 'h-[90px] sm:h-[110px]';
      case 'in_article':
        return 'h-[100px] sm:h-[125px]';
      default:
        return 'h-[75px] sm:h-[88px]';
    }
  };

  return (
    <div
      className={`ad-container relative rounded-xl overflow-hidden transition-all duration-200 ${getSizeStyles()} ${className}`}
    >
      {/* 1. GOOGLE ADSENSE PROVIDER */}
      {isGoogleAd && (
        <div className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 sm:p-3 flex flex-col items-center justify-center text-center shadow-xs">
          <div className="w-full flex items-center justify-between text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 pb-1 border-b border-slate-100 dark:border-slate-800/80 mb-1.5">
            <span className="flex items-center gap-1 text-sky-600 dark:text-sky-400">
              <Sparkles className="w-3 h-3" />
              <span>Google Ads</span>
            </span>
            <span>{lang === 'bn' ? 'বিজ্ঞাপন' : 'ADVERTISEMENT'}</span>
          </div>

          {googleConfig?.client_id && slot.google_slot_id && (
            <ins
              ref={adRef}
              className="adsbygoogle block w-full text-center"
              style={{ display: 'block' }}
              data-ad-client={googleConfig.client_id}
              data-ad-slot={slot.google_slot_id}
              data-ad-format={slot.google_ad_format || 'auto'}
              data-full-width-responsive="true"
            />
          )}

          {(!googleConfig?.client_id || !slot.google_slot_id || googleConfig?.test_mode) && (
            <div
              className={`w-full py-3 px-3 bg-gradient-to-r from-sky-50 via-white to-sky-50 dark:from-slate-850 dark:via-slate-800 dark:to-slate-850 rounded-lg border border-dashed border-sky-300 dark:border-sky-800/60 flex ${
                size === 'skyscraper' ? 'flex-col text-center py-8' : 'flex-col sm:flex-row'
              } items-center justify-between gap-2.5`}
            >
              <div className={`flex items-center gap-2.5 ${size === 'skyscraper' ? 'flex-col text-center' : 'text-left'}`}>
                <div className="w-8 h-8 rounded-lg bg-sky-500/10 dark:bg-sky-400/10 flex items-center justify-center text-sky-600 dark:text-sky-400 font-extrabold text-sm shrink-0">
                  G
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                    <span>Google AdSense</span>
                    <span className="text-[10px] font-normal bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 px-1.5 py-0.5 rounded">
                      {placementName || size}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {googleConfig?.client_id
                      ? `Client: ${googleConfig.client_id.slice(0, 10)}... | Slot: ${slot.google_slot_id || 'Auto'}`
                      : lang === 'bn'
                      ? 'অ্যাডমিন প্যানেল থেকে Google AdSense ID বসান'
                      : 'Configure Google AdSense ID in Admin Panel'}
                  </div>
                </div>
              </div>

              {onOpenAdvertise && size !== 'sticky_bottom' && (
                <button
                  onClick={onOpenAdvertise}
                  className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-700 hover:bg-sky-50 dark:hover:bg-slate-650 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 rounded-lg transition shrink-0 cursor-pointer shadow-2xs"
                >
                  {lang === 'bn' ? 'বিজ্ঞাপন পলিসি' : 'Ad Policy'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. ADSTERRA PROVIDER */}
      {isAdsterra && (
        <div className="w-full bg-slate-50 dark:bg-slate-900 border border-purple-200/80 dark:border-purple-800/60 rounded-xl p-2 sm:p-2.5 shadow-xs">
          <div className="flex items-center justify-between text-[10px] uppercase font-bold text-purple-600 dark:text-purple-400 mb-1 px-1">
            <span className="text-slate-400 dark:text-slate-500">
              ADVERTISEMENT
            </span>
          </div>

          {hasExecutableAdCode(slot.code) ? (
            slot.code!.includes('atOptions') ? (
              <AdIframeRunner htmlCode={slot.code!} format={slot.adsterra_format} />
            ) : (
              <AdScriptRunner
                htmlCode={slot.code}
                className="w-full overflow-hidden flex justify-center items-center"
              />
            )
          ) : slot.adsterra_direct_link ? (
            <a
              href={slot.adsterra_direct_link}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-lg bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:opacity-95 text-white flex items-center justify-between gap-3 transition shadow-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Zap className="w-4 h-4 text-amber-300 shrink-0" />
                <div className="truncate">
                  <div className="text-xs font-bold truncate">
                    {slot.local_sponsor?.title || (lang === 'bn' ? 'বিশেষ স্পন্সর অফার দেখুন' : 'Sponsored Partner Offer')}
                  </div>
                  <div className="text-[10px] text-purple-100 truncate">
                    {lang === 'bn' ? 'স্পন্সর অফার' : 'Sponsored Offer'}
                  </div>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 text-amber-200" />
            </a>
          ) : null}
        </div>
      )}

      {/* 3. CUSTOM SCRIPT PROVIDER */}
      {isCustomCode && (
        <div className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 shadow-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 text-center mb-1">
            — {lang === 'bn' ? 'বিজ্ঞাপন নেটওয়ার্ক' : 'Sponsored Network'} —
          </div>
          {hasExecutableAdCode(slot.code) ? (
            <AdScriptRunner
              htmlCode={slot.code}
              className="w-full overflow-hidden flex justify-center items-center"
            />
          ) : (
            <div className="py-5 px-4 text-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold block text-slate-700 dark:text-slate-300">
                Custom Ad Code Slot
              </span>
              <span className="text-[11px] mt-0.5 block">
                {lang === 'bn'
                  ? 'অ্যাডমিন থেকে HTML/JS স্ক্রিপ্ট কোড পেস্ট করুন'
                  : 'Paste your HTML/JS code in Admin Panel'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* 4. LOCAL SPONSOR BANNER PROVIDER */}
      {isLocalSponsor && (
        <>
          {slot.local_sponsor?.image_url ? (
            <a
              href={slot.local_sponsor.link || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="group block relative w-full h-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 transition shadow-xs"
            >
              <img
                src={slot.local_sponsor.image_url}
                alt={slot.local_sponsor.title || 'Sponsor Banner'}
                className={`w-full object-cover transition duration-300 group-hover:scale-[1.02] ${getImageHeightClass()}`}
                loading="lazy"
                referrerPolicy="no-referrer"
              />

              {/* Banner Overlay Details */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex items-end justify-between p-2 sm:p-2.5">
                <div className={`flex ${size === 'skyscraper' ? 'flex-col items-start gap-1' : 'items-center gap-2 max-w-[88%]'}`}>
                  <span className="bg-amber-500 text-black text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded font-black tracking-wider uppercase shrink-0">
                    {lang === 'bn' ? 'স্পন্সর' : 'SPONSOR'}
                  </span>
                  <span className={`text-white text-xs sm:text-sm font-bold drop-shadow-xs ${size === 'skyscraper' ? 'line-clamp-3' : 'truncate'}`}>
                    {slot.local_sponsor.title}
                  </span>
                </div>
                {size !== 'skyscraper' && (
                  <ExternalLink className="w-3.5 h-3.5 text-amber-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition shrink-0" />
                )}
              </div>
            </a>
          ) : (
            <div
              onClick={onOpenAdvertise}
              className="group w-full p-3 sm:p-4 rounded-xl border border-dashed border-sky-300 dark:border-sky-800/80 bg-gradient-to-r from-sky-50/80 via-indigo-50/50 to-white dark:from-slate-900 dark:via-slate-850 dark:to-slate-900 flex flex-col sm:flex-row items-center justify-between gap-2.5 cursor-pointer hover:border-sky-500 dark:hover:border-sky-400 transition shadow-2xs"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition">
                    {lang === 'bn'
                      ? 'আপনার ব্যবসা প্রচার করুন এলাকালেন্সে'
                      : 'Advertise on Terra News 24'}
                  </div>
                  {size !== 'sticky_bottom' && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'bn'
                        ? 'প্রতিদিন হাজারো স্থানীয় পাঠকের কাছে আপনার পণ্য বা সেবার তথ্য পৌঁছে দিন'
                        : 'Reach an international audience across World, AI, Tech and Gaming'}
                    </div>
                  )}
                </div>
              </div>

              <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 group-hover:bg-sky-700 text-white transition shadow-xs shrink-0">
                {lang === 'bn' ? 'বিজ্ঞাপন দিন' : 'Advertise'}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
};
