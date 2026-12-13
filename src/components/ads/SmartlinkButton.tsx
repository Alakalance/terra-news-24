import React from 'react';
import { Language } from '../../types';

interface SmartlinkButtonProps {
  smartlink?: { enabled: boolean; url: string };
  lang: Language;
  className?: string;
}

/**
 * Adsterra Smartlink as a clearly labeled sponsored-offer button.
 * Never disguised as read-more / download / details — label stays visible.
 */
export const SmartlinkButton: React.FC<SmartlinkButtonProps> = ({ smartlink, lang, className = '' }) => {
  if (!smartlink?.enabled || !smartlink.url) return null;
  return (
    <div className={`text-center ${className}`}>
      <a
        href={smartlink.url}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white text-sm font-bold transition shadow-xs"
      >
        {lang === 'bn' ? 'স্পন্সর অফার দেখুন' : 'View Sponsored Offer'}
      </a>
      <div className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-slate-500 mt-1">
        {lang === 'bn' ? 'বিজ্ঞাপন' : 'Advertisement'}
      </div>
    </div>
  );
};
