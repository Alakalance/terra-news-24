import React, { useState, useEffect } from 'react';
import { Language, SiteSettings, ThemeMode } from '../types';
import { Sun, Moon } from 'lucide-react';

interface TopBarProps {
  lang: Language;
  theme: ThemeMode;
  onThemeToggle: () => void;
  onOpenPage: (page: string) => void;
  settings: SiteSettings;
}

export const TopBar: React.FC<TopBarProps> = ({
  theme,
  onThemeToggle,
  onOpenPage,
  settings
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Default: the viewer's own local time, wherever they are reading from.
  const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka';
  const dateStr = now.toLocaleDateString('en-US', {
    timeZone: localTimeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
  const timeStr = now.toLocaleTimeString('en-US', {
    timeZone: localTimeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
  const tzCity = (localTimeZone.split('/').pop() || localTimeZone).replace(/_/g, ' ');
  const tzAbbr =
    new Intl.DateTimeFormat('en-US', { timeZone: localTimeZone, timeZoneName: 'short' })
      .formatToParts(now)
      .find((p) => p.type === 'timeZoneName')?.value || '';

  void settings;

  return (
    <div
      id="terra-top-bar"
      className="bg-slate-950 text-slate-300 text-[11.5px] border-b border-slate-800 py-1.5"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-4 gap-y-1.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="inline-flex items-center gap-1 bg-red-600 text-white font-bold px-2 py-0.5 rounded text-[10px] uppercase tracking-wider animate-pulse shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
            <span>LIVE</span>
          </div>
          <span className="font-semibold text-white whitespace-nowrap">{dateStr}</span>
          <span className="text-slate-600 hidden sm:inline">|</span>
          <span className="font-semibold tabular-nums whitespace-nowrap">{timeStr}</span>
          <span className="text-slate-400 whitespace-nowrap" title={`Showing your local time (${localTimeZone})`}>
            {tzCity} time{tzAbbr ? ` (${tzAbbr})` : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 whitespace-nowrap ml-auto">
          <div className="hidden lg:flex items-center gap-3 font-medium">
            <button
              onClick={() => onOpenPage('about')}
              className="hidden xl:inline hover:text-white transition cursor-pointer"
            >
              About Us
            </button>
            <button
              onClick={() => onOpenPage('advertise')}
              className="hover:text-white transition cursor-pointer"
            >
              Advertise
            </button>
            <button
              onClick={() => onOpenPage('contact')}
              className="hidden xl:inline hover:text-white transition cursor-pointer"
            >
              Contact
            </button>
            <span className="h-3.5 w-px bg-slate-700"></span>
          </div>

          <button
            id="theme-switcher-top-btn"
            onClick={onThemeToggle}
            className="inline-flex items-center gap-1 hover:text-white hover:bg-slate-800 px-2 py-1 rounded-md font-medium cursor-pointer transition"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="hidden md:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
