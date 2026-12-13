import React from 'react';
import { Language, SiteSettings } from '../types';
import { Mail, ShieldCheck, ArrowUp } from 'lucide-react';

interface FooterProps {
  lang: Language;
  onOpenPage: (pageId: string) => void;
  onSelectCategory: (cat: string) => void;
  settings: SiteSettings;
}

const SECTIONS = ['World', 'AI', 'Technology', 'Gaming', 'US News'];

export const Footer: React.FC<FooterProps> = ({
  onOpenPage,
  onSelectCategory,
  settings
}) => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer id="main-site-footer" className="bg-[#0b1220] text-slate-400 text-xs border-t-4 border-red-600">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand & About */}
          <div className="lg:col-span-2 space-y-4">
            <img
              src="/assets/logo.svg"
              alt="Terra News 24"
              className="h-14 sm:h-16 w-auto object-contain"
            />
            <p className="text-slate-300 font-semibold text-sm">
              {settings.tagline_en || 'World • AI • Technology • Gaming'}
            </p>
            <p className="text-slate-400 text-xs leading-relaxed max-w-md">
              Terra News 24 is an English-language international news portal covering
              world affairs, artificial intelligence, technology, gaming and the
              biggest viral stories from the United States — updated around the clock.
            </p>
            {settings.contact_email && (
              <div className="flex items-center gap-2 text-slate-300">
                <Mail className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>{settings.contact_email}</span>
              </div>
            )}
          </div>

          {/* Sections */}
          <div>
            <h4 className="font-extrabold text-white text-sm uppercase tracking-wider mb-4 border-b border-slate-800 pb-2">
              News Sections
            </h4>
            <ul className="space-y-2">
              {SECTIONS.map((cat) => (
                <li key={cat}>
                  <button
                    onClick={() => onSelectCategory(cat)}
                    className="hover:text-red-400 transition cursor-pointer text-left font-medium"
                  >
                    {cat}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Pages & Policies */}
          <div>
            <h4 className="font-extrabold text-white text-sm uppercase tracking-wider mb-4 border-b border-slate-800 pb-2">
              Pages &amp; Policies
            </h4>
            <ul className="space-y-2">
              <li>
                <button onClick={() => onOpenPage('about')} className="hover:text-white transition cursor-pointer">
                  About Us
                </button>
              </li>
              <li>
                <button onClick={() => onOpenPage('contact')} className="hover:text-white transition cursor-pointer">
                  Contact &amp; Feedback
                </button>
              </li>
              <li>
                <button onClick={() => onOpenPage('advertise')} className="hover:text-amber-400 font-semibold transition cursor-pointer">
                  Advertise with Us
                </button>
              </li>
              <li>
                <button onClick={() => onOpenPage('privacy')} className="hover:text-white transition cursor-pointer">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button onClick={() => onOpenPage('terms')} className="hover:text-white transition cursor-pointer">
                  Terms &amp; Conditions
                </button>
              </li>
              <li>
                <button onClick={() => onOpenPage('disclaimer')} className="hover:text-white transition cursor-pointer">
                  Disclaimer
                </button>
              </li>
              <li>
                <button onClick={() => onOpenPage('editorial')} className="hover:text-white transition cursor-pointer">
                  Editorial Policy
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-900 bg-slate-950 py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-500 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>
              © {new Date().getFullYear()} Terra News 24. All rights reserved.
            </span>
          </div>
          <button
            onClick={scrollToTop}
            className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
            title="Back to Top"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </div>
    </footer>
  );
};
