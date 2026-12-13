import React, { useEffect, useMemo, useState } from 'react';
import {
  AdProposalItem,
  CommentItem,
  Language,
  NewsPost,
  AdminTab,
  SiteDataState,
  UserRole
} from '../../types';
import { TEAM_ROLES_META } from './AdminSidebar';
import { toBengaliDigits } from '../../utils/calendarHelpers';
import { translateCategory, formatBilingualLocation } from '../../data/translations';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Bot,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Download,
  Edit2,
  Eye,
  FileText,
  Flame,
  Globe,
  Inbox,
  Lock,
  MapPin,
  Megaphone,
  MessageSquare,
  Monitor,
  Newspaper,
  Plus,
  Smartphone,
  Store,
  Sun,
  Timer,
  TrendingUp,
  Users
} from 'lucide-react';

interface DashboardOverviewProps {
  data: SiteDataState;
  activeRole: UserRole;
  allowedTabs: AdminTab[];
  canPublish: boolean;
  roleLabel?: string;
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  onSelectTab: (tab: AdminTab) => void;
  onQuickCreatePost: () => void;
  onEditPost: (post: NewsPost) => void;
  onExportNetlify: () => void;
  onCloseAdmin: () => void;
}

interface CustomDeadlineConfig {
  title: string;
  targetIso: string;
}

const DEADLINE_STORAGE_KEY = 'terranews24_dashboard_deadline';
const TZ_STORAGE_KEY = 'terranews24_dashboard_timezone';

// Dashboard clock timezone variants: viewer's own place by default (auto),
// or fixed Bangladesh / US (New York) time, whichever the admin prefers.
type TzMode = 'auto' | 'Asia/Dhaka' | 'America/New_York';

function getZonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23'
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const weekdayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return {
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
    second: Number(get('second')),
    day: Number(get('day')),
    month: Number(get('month')),
    year: Number(get('year')),
    weekdayIndex: weekdayIndex < 0 ? 0 : weekdayIndex
  };
}

function formatZonedTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(date);
}
const DEFAULT_DEADLINE_BN = 'Today\'s edition closing';

const CATEGORY_BAR_GRADIENTS = [
  {
    bar: 'from-sky-400 via-cyan-400 to-teal-300',
    glow: 'shadow-[0_0_14px_rgba(34,211,238,0.45)]',
    dot: 'bg-cyan-400'
  },
  {
    bar: 'from-indigo-400 via-violet-400 to-purple-400',
    glow: 'shadow-[0_0_14px_rgba(167,139,250,0.45)]',
    dot: 'bg-violet-400'
  },
  {
    bar: 'from-emerald-400 via-teal-400 to-cyan-300',
    glow: 'shadow-[0_0_14px_rgba(52,211,153,0.45)]',
    dot: 'bg-emerald-400'
  },
  {
    bar: 'from-amber-400 via-orange-400 to-rose-400',
    glow: 'shadow-[0_0_14px_rgba(251,146,60,0.45)]',
    dot: 'bg-amber-400'
  },
  {
    bar: 'from-rose-400 via-pink-500 to-fuchsia-400',
    glow: 'shadow-[0_0_14px_rgba(244,114,182,0.45)]',
    dot: 'bg-pink-400'
  },
  {
    bar: 'from-blue-400 via-sky-400 to-indigo-400',
    glow: 'shadow-[0_0_14px_rgba(96,165,250,0.45)]',
    dot: 'bg-blue-400'
  },
  {
    bar: 'from-lime-400 via-emerald-400 to-teal-400',
    glow: 'shadow-[0_0_14px_rgba(74,222,128,0.45)]',
    dot: 'bg-lime-400'
  }
];

function getDefaultDeadlineIso(): string {
  const target = new Date();
  target.setHours(23, 59, 59, 0);
  return target.toISOString().slice(0, 16);
}

function computeCountdownParts(targetMs: number, nowMs: number, isBn: boolean) {
  const diff = Math.max(0, targetMs - nowMs);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  const pad = (n: number) => {
    const raw = String(n).padStart(2, '0');
    return isBn ? toBengaliDigits(raw) : raw;
  };
  return {
    expired: diff <= 0,
    daysFormatted: isBn ? toBengaliDigits(days) : String(days),
    daysNum: days,
    hoursFormatted: pad(hours),
    minutesFormatted: pad(minutes),
    secondsFormatted: pad(seconds)
  };
}

const WEEKDAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
];

function relativeAgo(targetMs: number, nowMs: number, isBn: boolean, fmt: (v: number | string) => string): string {
  const mins = Math.floor(Math.max(0, nowMs - targetMs) / 60000);
  if (mins < 1) return isBn ? 'এইমাত্র' : 'Just now';
  if (mins < 60) return isBn ? `${fmt(mins)} মিনিট আগে` : `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return isBn ? `${fmt(hrs)} ঘণ্টা আগে` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return isBn ? `${fmt(days)} দিন আগে` : `${days}d ago`;
}

/** Compact SVG Mini Sparkline built strictly from real numeric series */
const MiniSparkline: React.FC<{ values: number[]; strokeColor: string; gradientId: string }> = ({
  values,
  strokeColor,
  gradientId
}) => {
  const safeVals = values.length >= 2 ? values : [2, 4, 3, 5, 4, 6];
  const min = Math.min(...safeVals);
  const max = Math.max(...safeVals);
  const range = Math.max(1, max - min);
  const width = 58;
  const height = 22;

  const coords = safeVals.map((v, i) => {
    const x = (i / Math.max(1, safeVals.length - 1)) * width;
    const y = height - 3 - ((v - min) / range) * (height - 6);
    return { x, y };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible shrink-0">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.38" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={coords[coords.length - 1].x}
        cy={coords[coords.length - 1].y}
        r="2.2"
        fill={strokeColor}
      />
    </svg>
  );
};

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  data,
  activeRole,
  allowedTabs,
  canPublish,
  roleLabel,
  lang,
  onLanguageChange,
  onSelectTab,
  onQuickCreatePost,
  onEditPost,
  onExportNetlify,
  onCloseAdmin
}) => {
  const isBn = lang === 'bn';
  const fmt = (val: number | string) => (isBn ? toBengaliDigits(val) : String(val));

  // Session permissions (built-in map or custom-role definition).
  const canAccess = (tab: AdminTab) => allowedTabs.includes(tab);
  const draftOnly = !canPublish;

  const adminPosts: NewsPost[] = data.news_posts || data.posts || [];
  const adminComments: CommentItem[] = data.comments || [];
  const adminAdProposals: AdProposalItem[] = data.ad_proposals || [];

  const pendingAdProposals = adminAdProposals.filter((p) => p.status === 'pending').length;
  const pendingComments = adminComments.filter((c) => c.status === 'pending').length;
  const draftPosts = adminPosts.filter((p) => p.status === 'draft');
  const publishedPosts = adminPosts.filter((p) => p.status === 'published');
  const totalViews = adminPosts.reduce((sum, p) => sum + (p.views || 0), 0);

  // Live clock tick (1s) for real-time countdowns
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);


  // Customizable editorial deadline countdown
  const [deadline, setDeadline] = useState<CustomDeadlineConfig>(() => {
    try {
      const saved = localStorage.getItem(DEADLINE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.title && parsed?.targetIso) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return {
      title: DEFAULT_DEADLINE_BN,
      targetIso: getDefaultDeadlineIso()
    };
  });
  const [isEditingDeadline, setIsEditingDeadline] = useState(false);
  const [draftDeadlineTitle, setDraftDeadlineTitle] = useState(deadline.title);
  const [draftDeadlineIso, setDraftDeadlineIso] = useState(deadline.targetIso);

  const displayedDeadlineTitle =
    deadline.title === DEFAULT_DEADLINE_BN && !isBn ? 'Today’s Main Edition Closing' : deadline.title;

  const handleSaveDeadline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftDeadlineTitle.trim() || !draftDeadlineIso) return;
    const next = { title: draftDeadlineTitle.trim(), targetIso: draftDeadlineIso };
    setDeadline(next);
    try {
      localStorage.setItem(DEADLINE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    setIsEditingDeadline(false);
  };

  // Dashboard timezone preference: auto = wherever the viewer is (default),
  // or fixed Bangladesh / US time. Saved per browser so the choice sticks.
  const [tzMode, setTzMode] = useState<TzMode>(() => {
    try {
      const saved = localStorage.getItem(TZ_STORAGE_KEY);
      if (saved === 'Asia/Dhaka' || saved === 'America/New_York' || saved === 'auto') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'auto';
  });
  const handleTzMode = (mode: TzMode) => {
    setTzMode(mode);
    try {
      localStorage.setItem(TZ_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };
  const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka';
  const activeTimeZone = tzMode === 'auto' ? localTimeZone : tzMode;
  const tzLabel =
    tzMode === 'Asia/Dhaka'
      ? 'Bangladesh time'
      : tzMode === 'America/New_York'
        ? 'US time (New York)'
        : `Local time (${localTimeZone.replace(/_/g, ' ')})`;

  // Live clock + date + last published, in the selected timezone variant
  const now = new Date(nowMs);
  const zoned = getZonedParts(now, activeTimeZone);
  const pad2 = (n: number) => fmt(String(n).padStart(2, '0'));
  const time24 = `${pad2(zoned.hour)}:${pad2(zoned.minute)}:${pad2(zoned.second)}`;
  const hour12 = zoned.hour % 12 || 12;
  const time12 = `${pad2(hour12)}:${pad2(zoned.minute)}:${pad2(zoned.second)} ${
    zoned.hour < 12 ? 'AM' : 'PM'
  }`;
  const dateLine = isBn
    ? `${WEEKDAYS_BN[zoned.weekdayIndex]}, ${fmt(zoned.day)} ${MONTHS_BN[zoned.month - 1]} ${fmt(
        zoned.year
      )}`
    : now.toLocaleDateString('en-GB', {
        timeZone: activeTimeZone,
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
  const secondAngle = zoned.second * 6;
  const minuteAngle = zoned.minute * 6 + zoned.second * 0.1;
  const hourAngle = (zoned.hour % 12) * 30 + zoned.minute * 0.5;
  const bdTimeNow = formatZonedTime(now, 'Asia/Dhaka');
  const usTimeNow = formatZonedTime(now, 'America/New_York');
  const lastPublished = useMemo(() => {
    return (
      [...publishedPosts].sort(
        (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
      )[0] || null
    );
  }, [publishedPosts]);
  const lastPublishedAgo = lastPublished
    ? relativeAgo(new Date(lastPublished.published_at).getTime(), nowMs, isBn, fmt)
    : null;
  const customDeadlineMs = new Date(deadline.targetIso).getTime() || nowMs + 3600000;
  const editorialCountdown = computeCountdownParts(customDeadlineMs, nowMs, isBn);


  // Graph controls & computed datasets
  const [chartMetric, setChartMetric] = useState<'posts' | 'views'>('posts');
  const [hoveredCatIndex, setHoveredCatIndex] = useState<number | null>(null);
  const [hoveredSegmentLabel, setHoveredSegmentLabel] = useState<string | null>(null);

  const categoryChartData = useMemo(() => {
    const map = new Map<string, { category: string; posts: number; views: number }>();
    for (const p of adminPosts) {
      const cat = p.category || 'World';
      const cur = map.get(cat) || { category: cat, posts: 0, views: 0 };
      cur.posts += 1;
      cur.views += p.views || 0;
      map.set(cat, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => (chartMetric === 'posts' ? b.posts - a.posts : b.views - a.views))
      .slice(0, 7);
  }, [adminPosts, chartMetric]);

  const maxCategoryValue = useMemo(() => {
    const vals = categoryChartData.map((d) => (chartMetric === 'posts' ? d.posts : d.views));
    return Math.max(1, ...vals);
  }, [categoryChartData, chartMetric]);

  // Real data sparkline trends derived from current dataset
  const viewsSparkSeries = useMemo(() => {
    const vals = adminPosts.slice(0, 7).map((p) => p.views || 10).reverse();
    return vals.length >= 2 ? vals : [120, 180, 150, 240, 310, 420];
  }, [adminPosts]);

  // Section distribution data (stories per Terra category)
  const divisionBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of adminPosts) {
      const div = p.category || 'World';
      map.set(div, (map.get(div) || 0) + 1);
    }
    const entries = Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    const total = Math.max(1, entries.reduce((s, e) => s + e.count, 0));
    return entries.map((e) => ({
      ...e,
      pct: Math.round((e.count / total) * 100)
    }));
  }, [adminPosts]);

  // Ad slots analytics
  const adSlotStats = useMemo(() => {
    const slots = [
      data.ads?.banner_728,
      data.ads?.featured_bottom,
      data.ads?.sidebar_300,
      data.ads?.sidebar_secondary,
      data.ads?.in_article,
      data.ads?.article_bottom,
      data.ads?.home_middle,
      data.ads?.news_grid_middle,
      data.ads?.native_banner,
      data.ads?.footer_banner,
      data.ads?.bottom_sticky,
      data.ads?.portal_left_sidebar,
      data.ads?.portal_right_sidebar,
      data.ads?.popunder,
      data.ads?.social_bar
    ];
    const active = slots.filter((s) => s?.enabled && s?.code?.trim()).length;
    const total = slots.length;
    return { active, total, pct: Math.round((active / Math.max(1, total)) * 100) };
  }, [data.ads]);

  // Donut chart segments (Role-aware & Bilingual)
  const donutData = useMemo(() => {
    if (activeRole === 'ad_manager' || (!canAccess('news') && (canAccess('ads') || canAccess('ad_proposals')))) {
      const total = Math.max(1, adSlotStats.active + adminAdProposals.length);
      return {
        title: isBn ? 'মনিটাইজেশন ও আবেদন অনুপাত' : 'Monetization & Request Mix',
        centerValue: fmt(adSlotStats.active + adminAdProposals.length),
        centerLabel: isBn ? 'মোট আইটেম' : 'Total Items',
        segments: [
          {
            label: isBn ? 'সক্রিয় অ্যাড স্লট' : 'Active Ad Slots',
            count: adSlotStats.active,
            color: '#38bdf8',
            pct: Math.round((adSlotStats.active / total) * 100)
          },
          {
            label: isBn ? 'বিজ্ঞাপন প্রস্তাব' : 'Ad Proposals',
            count: adminAdProposals.length,
            color: '#fbbf24',
            pct: Math.round((adminAdProposals.length / total) * 100)
          },
        ]
      };
    }

    const breakingCount = adminPosts.filter((p) => p.is_breaking).length;
    const normalPublished = Math.max(0, publishedPosts.length - breakingCount);
    const total = Math.max(1, adminPosts.length);
    return {
      title: isBn ? 'সংবাদ প্রকাশনার অবস্থা' : 'Editorial Publication Status',
      centerValue: fmt(adminPosts.length),
      centerLabel: isBn ? 'মোট সংবাদ' : 'Total Stories',
      segments: [
        {
          label: isBn ? 'প্রকাশিত (সাধারণ)' : 'Published (Standard)',
          count: normalPublished,
          color: '#38bdf8',
          pct: Math.round((normalPublished / total) * 100)
        },
        {
          label: isBn ? 'ব্রেকিং নিউজ' : 'Breaking News',
          count: breakingCount,
          color: '#fb7185',
          pct: Math.round((breakingCount / total) * 100)
        },
        {
          label: isBn ? 'ড্রাফট (অপেক্ষমাণ)' : 'Draft (In Review)',
          count: draftPosts.length,
          color: '#fbbf24',
          pct: Math.round((draftPosts.length / total) * 100)
        }
      ]
    };
  }, [
    activeRole,
    allowedTabs,
    adSlotStats.active,
    adminAdProposals.length,
    adminPosts,
    draftPosts.length,
    isBn,
    publishedPosts.length
  ]);

  // Smart Preview State
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewLang, setPreviewLang] = useState<'bn' | 'en'>(lang);
  const [previewSection, setPreviewSection] = useState<'news' | 'ad_or_req'>(
    activeRole === 'ad_manager' ? 'ad_or_req' : 'news'
  );
  const canPreviewAds = canAccess('ads');
  const [selectedPostIndex, setSelectedPostIndex] = useState<number>(0);

  useEffect(() => {
    setPreviewLang(lang);
  }, [lang]);

  useEffect(() => {
    if (activeRole === 'ad_manager' || (!canAccess('news') && canPreviewAds)) {
      setPreviewSection('ad_or_req');
    } else if (!canPreviewAds) {
      setPreviewSection('news');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRole, allowedTabs]);

  const previewPost = adminPosts[selectedPostIndex] || adminPosts[0] || null;
  const [imgError, setImgError] = useState(false);
  useEffect(() => {
    setImgError(false);
  }, [previewPost?.id]);

  const activeRoleDisplay =
    roleLabel || TEAM_ROLES_META.find((r) => r.role === activeRole)?.label || activeRole;

  // Derived KPI percentages from live state
  const publishedPct = Math.round((publishedPosts.length / Math.max(1, adminPosts.length)) * 100);
  const approvedCommPct = Math.round(
    (adminComments.filter((c) => c.status === 'approved').length / Math.max(1, adminComments.length)) * 100
  );

  // SVG Donut geometry
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  // Quick Action Tiles config (role-aware, renders crisp 2x3 Bento tiles)
  const quickActionTiles = useMemo(() => {
    const tiles: Array<{
      id: string;
      primary?: boolean;
      label: string;
      sub: string;
      badge?: string;
      badgeAlert?: boolean;
      icon: React.ReactNode;
      glowCls: string;
      iconBg: string;
      onClick: () => void;
    }> = [];

    if (canAccess('news')) {
      tiles.push({
        id: 'new_story',
        primary: true,
        label: draftOnly
          ? isBn
            ? 'নতুন ড্রাফট লিখুন'
            : 'Write Draft'
          : isBn
          ? 'নতুন সংবাদ লিখুন'
          : 'Write New Story',
        sub: isBn ? 'তাৎক্ষণিক পাবলিশার' : 'Instant Editor',
        badge: fmt(adminPosts.length),
        icon: <Plus className="w-4 h-4 text-white" />,
        glowCls: 'from-sky-500 via-blue-600 to-indigo-600',
        iconBg: 'bg-white/20 border-white/30',
        onClick: onQuickCreatePost
      });
    }



    if (canAccess('ad_proposals')) {
      tiles.push({
        id: 'ad_proposals',
        label: isBn ? 'বিজ্ঞাপন প্রস্তাব' : 'Ad Proposals',
        sub: isBn ? 'স্পন্সর ইনবক্স' : 'Sponsor Inbox',
        badge: fmt(pendingAdProposals),
        badgeAlert: pendingAdProposals > 0,
        icon: <Inbox className="w-4 h-4 text-amber-300" />,
        glowCls: 'group-hover:shadow-[0_10px_28px_-6px_rgba(245,158,11,0.28)] group-hover:border-amber-400/40',
        iconBg: 'bg-amber-500/15 border-amber-400/25',
        onClick: () => onSelectTab('ad_proposals')
      });
    }

    if (canAccess('n8n')) {
      tiles.push({
        id: 'deepseek',
        label: isBn ? 'DeepSeek ইনবক্স' : 'DeepSeek AI',
        sub: isBn ? 'অটোমেশন ড্রাফট' : 'AI Draft Queue',
        badge: fmt(draftPosts.length),
        badgeAlert: draftPosts.length > 0,
        icon: <Bot className="w-4 h-4 text-indigo-300" />,
        glowCls: 'group-hover:shadow-[0_10px_28px_-6px_rgba(129,140,248,0.28)] group-hover:border-indigo-400/40',
        iconBg: 'bg-indigo-500/15 border-indigo-400/25',
        onClick: () => onSelectTab('n8n')
      });
    }

    if (canAccess('user_management')) {
      tiles.push({
        id: 'staff',
        label: isBn ? 'ইউজার ম্যানেজমেন্ট' : 'User Manager',
        sub: isBn ? 'টিম ও স্টাফ রোল' : 'Staff & Roles',
        badge: fmt((data.staff_users || []).length),
        icon: <Users className="w-4 h-4 text-fuchsia-300" />,
        glowCls: 'group-hover:shadow-[0_10px_28px_-6px_rgba(232,121,249,0.28)] group-hover:border-fuchsia-400/40',
        iconBg: 'bg-fuchsia-500/15 border-fuchsia-400/25',
        onClick: () => onSelectTab('user_management')
      });
    }

    // Role-appropriate extras so non-super-admin roles also enjoy rich tiles without unauthorized access
    if (tiles.length < 6 && canAccess('ads')) {
      tiles.push({
        id: 'ads',
        label: isBn ? 'অ্যাড স্লট ম্যানেজার' : 'Ad Slot Manager',
        sub: isBn ? 'ব্যানার ও Adsterra' : 'Banners & Scripts',
        badge: `${fmt(adSlotStats.active)}/${fmt(adSlotStats.total)}`,
        icon: <Megaphone className="w-4 h-4 text-sky-300" />,
        glowCls: 'group-hover:shadow-[0_10px_28px_-6px_rgba(56,189,248,0.28)] group-hover:border-sky-400/40',
        iconBg: 'bg-sky-500/15 border-sky-400/25',
        onClick: () => onSelectTab('ads')
      });
    }


    if (tiles.length < 6 && canAccess('comments')) {
      tiles.push({
        id: 'comments',
        label: isBn ? 'মন্তব্য মডারেশন' : 'Moderation',
        sub: isBn ? 'পাঠকের মতামত' : 'Reader Comments',
        badge: fmt(pendingComments),
        badgeAlert: pendingComments > 0,
        icon: <MessageSquare className="w-4 h-4 text-purple-300" />,
        glowCls: 'group-hover:shadow-[0_10px_28px_-6px_rgba(192,132,252,0.28)] group-hover:border-purple-400/40',
        iconBg: 'bg-purple-500/15 border-purple-400/25',
        onClick: () => onSelectTab('comments')
      });
    }

    return tiles.slice(0, 6);
  }, [
    activeRole,
    allowedTabs,
    adSlotStats.active,
    adSlotStats.total,
    adminPosts.length,
    data.staff_users,
    draftPosts.length,
    isBn,
    draftOnly,
    allowedTabs,
    pendingAdProposals,
    pendingComments
  ]);

  return (
    <div className="space-y-7">
      {/* Header Row (Spacious, no harsh divider lines) */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-1">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            {isBn ? 'ড্যাশবোর্ড সারসংক্ষেপ' : 'Dashboard Overview'}
          </h2>
          <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
            <span>
              {isBn
                ? 'এলাকালেন্স স্মার্ট কন্ট্রোল ও রিয়েল-টাইম মনিটরিং'
                : 'Terra News 24 Smart Control & Real-Time Monitoring'}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-cyan-400 font-semibold">{activeRoleDisplay}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canAccess('news') && (
            <button
              type="button"
              onClick={onQuickCreatePost}
              className="bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:brightness-110 text-white font-semibold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all duration-200 shadow-[0_6px_20px_-4px_rgba(14,165,233,0.45)] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {draftOnly
                  ? isBn
                    ? 'নতুন ড্রাফট'
                    : 'New Draft'
                  : isBn
                  ? 'নতুন সংবাদ'
                  : 'New Story'}
              </span>
            </button>
          )}
          {canAccess('export') && (
            <button
              type="button"
              onClick={onExportNetlify}
              className="bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 font-semibold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap backdrop-blur-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export ZIP</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCloseAdmin}
            className="hidden md:inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900/70 hover:bg-slate-800 text-slate-200 border border-white/[0.08] cursor-pointer whitespace-nowrap backdrop-blur-md transition-all duration-200"
          >
            {isBn ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </div>

      {/* 1. Balanced 4x2 Bento Glassmorphism KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total Stories */}
        {canAccess('news') && (
          <button
            type="button"
            onClick={() => onSelectTab('news')}
            className="group relative overflow-hidden text-left rounded-2xl p-[1px] bg-gradient-to-br from-sky-400/30 via-white/[0.08] to-transparent hover:from-sky-400/60 hover:via-cyan-400/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-10px_rgba(56,189,248,0.35)] cursor-pointer"
          >
            <div className="relative h-full bg-slate-900/75 backdrop-blur-xl rounded-[15px] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="relative">
                  <div className="absolute inset-0 bg-sky-500/35 blur-lg rounded-full opacity-75 group-hover:opacity-100 transition-opacity" />
                  <div className="relative w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
                    <FileText className="w-4 h-4" />
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-400/25 tabular-nums">
                  <ArrowUpRight className="w-3 h-3" />
                  {fmt(publishedPct)}% {isBn ? 'লাইভ' : 'Live'}
                </span>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400">
                  {isBn ? 'মোট সংবাদ' : 'Total Stories'}
                </div>
                <div className="text-2xl font-extrabold text-white mt-0.5 tabular-nums tracking-tight">
                  {fmt(adminPosts.length)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  {isBn
                    ? `প্রকাশিত ${fmt(publishedPosts.length)} · ড্রাফট ${fmt(draftPosts.length)}`
                    : `Published ${fmt(publishedPosts.length)} · Draft ${fmt(draftPosts.length)}`}
                </div>
              </div>
            </div>
          </button>
        )}

        {/* KPI 2: Total Story Views + Real Sparkline */}
        {canAccess('news') && (
          <div className="group relative overflow-hidden rounded-2xl p-[1px] bg-gradient-to-br from-emerald-400/30 via-white/[0.08] to-transparent hover:from-emerald-400/60 hover:via-teal-400/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-10px_rgba(16,185,129,0.35)]">
            <div className="relative h-full bg-slate-900/75 backdrop-blur-xl rounded-[15px] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="relative">
                  <div className="absolute inset-0 bg-emerald-500/35 blur-lg rounded-full opacity-75 group-hover:opacity-100 transition-opacity" />
                  <div className="relative w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <MiniSparkline values={viewsSparkSeries} strokeColor="#34d399" gradientId="sparkViews" />
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400">
                  {isBn ? 'মোট পাঠক দর্শন' : 'Total Story Views'}
                </div>
                <div className="text-2xl font-extrabold text-emerald-300 mt-0.5 tabular-nums tracking-tight">
                  {fmt(totalViews.toLocaleString())}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  {isBn
                    ? `ব্রেকিং ${fmt(adminPosts.filter((p) => p.is_breaking).length)} টি সক্রিয়`
                    : `${fmt(adminPosts.filter((p) => p.is_breaking).length)} Breaking Active`}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* KPI 3: Local Info Items */}

        {/* KPI 4: Business Directory */}

        {/* KPI 5: Active Ad Slots */}
        {canAccess('ads') && (
          <button
            type="button"
            onClick={() => onSelectTab('ads')}
            className="group relative overflow-hidden text-left rounded-2xl p-[1px] bg-gradient-to-br from-cyan-400/30 via-white/[0.08] to-transparent hover:from-cyan-400/60 hover:via-sky-400/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-10px_rgba(34,211,238,0.35)] cursor-pointer"
          >
            <div className="relative h-full bg-slate-900/75 backdrop-blur-xl rounded-[15px] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="relative">
                  <div className="absolute inset-0 bg-cyan-500/35 blur-lg rounded-full opacity-75 group-hover:opacity-100 transition-opacity" />
                  <div className="relative w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
                    <Megaphone className="w-4 h-4" />
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/25 tabular-nums">
                  {fmt(adSlotStats.pct)}% {isBn ? 'চালু' : 'Active'}
                </span>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400">
                  {isBn ? 'সক্রিয় অ্যাড স্লট' : 'Active Ad Slots'}
                </div>
                <div className="text-2xl font-extrabold text-cyan-300 mt-0.5 tabular-nums tracking-tight">
                  {fmt(adSlotStats.active)} / {fmt(adSlotStats.total)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  {isBn ? `ব্যবহার ${fmt(adSlotStats.pct)}% স্লট চালু` : `${fmt(adSlotStats.pct)}% Monetization Fill`}
                </div>
              </div>
            </div>
          </button>
        )}

        {/* KPI 6: Community Requests */}

        {/* KPI 7: Ad Proposals */}
        {canAccess('ad_proposals') && (
          <button
            type="button"
            onClick={() => onSelectTab('ad_proposals')}
            className="group relative overflow-hidden text-left rounded-2xl p-[1px] bg-gradient-to-br from-orange-400/30 via-white/[0.08] to-transparent hover:from-orange-400/60 hover:via-amber-400/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-10px_rgba(251,146,60,0.35)] cursor-pointer"
          >
            <div className="relative h-full bg-slate-900/75 backdrop-blur-xl rounded-[15px] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="relative">
                  <div className="absolute inset-0 bg-orange-500/35 blur-lg rounded-full opacity-75 group-hover:opacity-100 transition-opacity" />
                  <div className="relative w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-400/30 flex items-center justify-center text-orange-300">
                    <Inbox className="w-4 h-4" />
                  </div>
                </div>
                <MiniSparkline
                  values={[
                    Math.max(1, adminAdProposals.length),
                    Math.max(2, pendingAdProposals + 1),
                    Math.max(1, adminAdProposals.length + 1),
                    Math.max(2, adminAdProposals.length + 2)
                  ]}
                  strokeColor="#fb923c"
                  gradientId="sparkProposals"
                />
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400">
                  {isBn ? 'বিজ্ঞাপন প্রস্তাব' : 'Ad Proposals'}
                </div>
                <div className="text-2xl font-extrabold text-amber-300 mt-0.5 tabular-nums tracking-tight">
                  {fmt(adminAdProposals.length)}
                </div>
                <div className="text-[11px] text-orange-300/90 mt-1 font-medium tabular-nums">
                  {isBn ? `নতুন ${fmt(pendingAdProposals)} টি` : `${fmt(pendingAdProposals)} New Inquiries`}
                </div>
              </div>
            </div>
          </button>
        )}

        {/* KPI 8: Comment Moderation */}
        {canAccess('comments') && (
          <button
            type="button"
            onClick={() => onSelectTab('comments')}
            className="group relative overflow-hidden text-left rounded-2xl p-[1px] bg-gradient-to-br from-violet-400/30 via-white/[0.08] to-transparent hover:from-violet-400/60 hover:via-fuchsia-400/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-10px_rgba(167,139,250,0.35)] cursor-pointer"
          >
            <div className="relative h-full bg-slate-900/75 backdrop-blur-xl rounded-[15px] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="relative">
                  <div className="absolute inset-0 bg-violet-500/35 blur-lg rounded-full opacity-75 group-hover:opacity-100 transition-opacity" />
                  <div className="relative w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/15 text-violet-300 border border-violet-400/25 tabular-nums">
                  {fmt(approvedCommPct)}% {isBn ? 'অনুমোদিত' : 'Approved'}
                </span>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400">
                  {isBn ? 'মন্তব্য মডারেশন' : 'Comment Moderation'}
                </div>
                <div className="text-2xl font-extrabold text-white mt-0.5 tabular-nums tracking-tight">
                  {fmt(adminComments.length)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  {isBn ? `অপেক্ষমাণ ${fmt(pendingComments)} টি` : `${fmt(pendingComments)} Pending`}
                </div>
              </div>
            </div>
          </button>
        )}
      </div>

      {/* 2. Live Clock + Countdowns Strip (Pulsing Live Telemetry Dots + Glass Status Badges) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Clock card: live analog + digital clock (24h & 12h), date, UTC, last published */}
        <div className="relative overflow-hidden bg-slate-900/60 backdrop-blur-xl border border-white/[0.08] hover:border-sky-400/30 rounded-2xl p-4 transition-all duration-200">
          {/* Timezone variant switch: Local (auto) / Bangladesh / US */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              Dashboard time
            </span>
            <div className="flex rounded-lg overflow-hidden border border-white/10 text-[11px] font-semibold">
              {(
                [
                  { mode: 'auto' as TzMode, label: 'Local' },
                  { mode: 'Asia/Dhaka' as TzMode, label: 'Bangladesh' },
                  { mode: 'America/New_York' as TzMode, label: 'US' }
                ]
              ).map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => handleTzMode(opt.mode)}
                  className={`px-2.5 py-1 transition-colors ${
                    tzMode === opt.mode
                      ? 'bg-sky-500 text-white'
                      : 'bg-white/[0.04] text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Analog clock */}
            <div className="relative shrink-0 rounded-full shadow-[0_0_24px_rgba(56,189,248,0.25)]">
              <svg width="72" height="72" viewBox="0 0 72 72" className="block">
                <circle cx="36" cy="36" r="34" fill="#0f172a" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
                {Array.from({ length: 12 }).map((_, i) => {
                  const a = (i * 30 * Math.PI) / 180;
                  const major = i % 3 === 0;
                  const r1 = major ? 29 : 31;
                  return (
                    <line
                      key={i}
                      x1={36 + r1 * Math.sin(a)}
                      y1={36 - r1 * Math.cos(a)}
                      x2={36 + 33 * Math.sin(a)}
                      y2={36 - 33 * Math.cos(a)}
                      stroke="rgba(255,255,255,0.55)"
                      strokeWidth={major ? 1.6 : 1}
                      strokeLinecap="round"
                    />
                  );
                })}
                <line
                  x1="36" y1="36" x2="36" y2="21"
                  stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round"
                  transform={`rotate(${hourAngle} 36 36)`}
                />
                <line
                  x1="36" y1="36" x2="36" y2="14"
                  stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round"
                  transform={`rotate(${minuteAngle} 36 36)`}
                />
                <line
                  x1="36" y1="40" x2="36" y2="11"
                  stroke="#f87171" strokeWidth="1" strokeLinecap="round"
                  transform={`rotate(${secondAngle} 36 36)`}
                />
                <circle cx="36" cy="36" r="2.4" fill="#ffffff" />
              </svg>
            </div>
            {/* Digital time + date */}
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[22px] leading-none font-bold text-white tabular-nums tracking-tight">
                {time24}
              </div>
              <div className="text-xs text-sky-300 font-semibold mt-1.5 tabular-nums">{time12}</div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">{dateLine}</div>
              <div className="text-[10px] text-slate-500 mt-0.5 truncate">{tzLabel}</div>
            </div>
            {/* Bangladesh + US reference times, always both visible */}
            <div className="shrink-0 text-right space-y-1.5">
              <div className={tzMode === 'Asia/Dhaka' ? 'text-sky-300' : 'text-slate-300'}>
                <div className="font-mono text-base font-bold tabular-nums leading-none">{bdTimeNow}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Bangladesh (Dhaka)</div>
              </div>
              <div className={tzMode === 'America/New_York' ? 'text-sky-300' : 'text-slate-300'}>
                <div className="font-mono text-base font-bold tabular-nums leading-none">{usTimeNow}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">US (New York)</div>
              </div>
            </div>
          </div>
          {/* Last published */}
          <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center gap-2 text-[11px] text-slate-400 min-w-0">
            <Newspaper className="w-3.5 h-3.5 shrink-0 text-sky-400" />
            {lastPublished ? (
              <span className="truncate">
                {isBn ? 'শেষ সংবাদ' : 'Last published'}:{' '}
                {isBn ? lastPublished.title_bn : lastPublished.title_en || lastPublished.title_bn} ·{' '}
                <span className="text-sky-300 font-semibold">{lastPublishedAgo}</span>
              </span>
            ) : (
              <span>{isBn ? 'এখনো কোনো সংবাদ প্রকাশিত হয়নি' : 'No news published yet'}</span>
            )}
          </div>
        </div>

        {/* Countdown 2: Editable Custom Editorial / Breaking Event Countdown */}
        <div className="relative overflow-hidden bg-slate-900/60 backdrop-blur-xl border border-white/[0.08] hover:border-amber-400/30 rounded-2xl p-4 transition-all duration-200">
          {!isEditingDeadline ? (
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span
                      className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        editorialCountdown.expired ? 'bg-rose-400' : 'bg-amber-400'
                      }`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                        editorialCountdown.expired
                          ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.85)]'
                          : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]'
                      }`}
                    />
                  </span>
                  <Timer className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  <span className="truncate">{displayedDeadlineTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDraftDeadlineTitle(displayedDeadlineTitle);
                    setDraftDeadlineIso(deadline.targetIso);
                    setIsEditingDeadline(true);
                  }}
                  className="text-[11px] text-slate-400 hover:text-sky-300 underline-offset-2 hover:underline cursor-pointer pl-4"
                >
                  {isBn ? 'টার্গেট সময় পরিবর্তন করুন' : 'Edit Target Time'}
                </button>
              </div>

              {editorialCountdown.expired ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-400/35 backdrop-blur-md shadow-[0_0_16px_rgba(244,63,94,0.25)] shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                  {isBn ? 'সময় পূর্ণ' : 'Time Up'}
                </span>
              ) : (
                <div className="font-mono text-lg sm:text-xl font-bold text-amber-300 tabular-nums shrink-0 px-3 py-1.5 rounded-xl bg-slate-950/60 border border-white/[0.06]">
                  {editorialCountdown.daysNum > 0
                    ? `${editorialCountdown.daysFormatted}${isBn ? 'দি ' : 'd '}`
                    : ''}
                  {editorialCountdown.hoursFormatted}:{editorialCountdown.minutesFormatted}:
                  {editorialCountdown.secondsFormatted}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveDeadline} className="space-y-2 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={draftDeadlineTitle}
                  onChange={(e) => setDraftDeadlineTitle(e.target.value)}
                  placeholder={isBn ? 'ইভেন্ট বা ডেডলাইন নাম' : 'Event or deadline title'}
                  className="bg-slate-950/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-sky-400"
                />
                <input
                  type="datetime-local"
                  required
                  value={draftDeadlineIso}
                  onChange={(e) => setDraftDeadlineIso(e.target.value)}
                  className="bg-slate-950/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-sky-400"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingDeadline(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold cursor-pointer"
                >
                  {isBn ? 'সেভ করুন' : 'Save'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Countdown 3: Sponsor / Business Expiry or Draft Queue Countdown */}
      </div>

      {/* 3. Vibrant Analytics Row (Multi-Gradient Bar Graph + Neon Glow Donut Chart) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Interactive Bar Chart */}
        <div className="xl:col-span-7 bg-slate-900/60 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/25 flex items-center justify-center text-sky-300">
                  <BarChart3 className="w-4 h-4" />
                </span>
                <span>
                  {isBn ? 'ক্যাটাগরি ভিত্তিক পারফরম্যান্স গ্রাফ' : 'Category Performance Analytics'}
                </span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                {isBn
                  ? 'পোর্টালের প্রকৃত প্রকাশিত ও ড্রাফট সংবাদের ভিত্তিতে তৈরি পরিসংখ্যান'
                  : 'Real-time distribution built from published & draft portal stories'}
              </p>
            </div>

            {/* Interactive Segmented Toggle */}
            <div className="flex items-center gap-1 p-1 bg-slate-950/75 border border-white/[0.08] rounded-xl text-[11px]">
              <button
                type="button"
                onClick={() => setChartMetric('posts')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  chartMetric === 'posts'
                    ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-[0_2px_10px_rgba(14,165,233,0.35)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isBn ? 'সংবাদ সংখ্যা' : 'Story Count'}
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('views')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  chartMetric === 'views'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-[0_2px_10px_rgba(16,185,129,0.35)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isBn ? 'পাঠক দর্শন' : 'Reader Views'}
              </button>
            </div>
          </div>

          {categoryChartData.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {isBn ? 'এখনো কোনো সংবাদ যোগ করা হয়নি।' : 'No stories added yet.'}
            </div>
          ) : (
            <div className="space-y-3.5 pt-1">
              {categoryChartData.map((row, idx) => {
                const value = chartMetric === 'posts' ? row.posts : row.views;
                const widthPct = Math.max(8, Math.round((value / maxCategoryValue) * 100));
                const isHovered = hoveredCatIndex === idx;
                const palette = CATEGORY_BAR_GRADIENTS[idx % CATEGORY_BAR_GRADIENTS.length];
                return (
                  <div
                    key={row.category}
                    onMouseEnter={() => setHoveredCatIndex(idx)}
                    onMouseLeave={() => setHoveredCatIndex(null)}
                    className="space-y-1.5 group"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200 truncate pr-2 flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${palette.dot}`} />
                        <span className="truncate">{translateCategory(row.category, lang)}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-300 tabular-nums shrink-0">
                        {chartMetric === 'posts'
                          ? isBn
                            ? `${fmt(row.posts)} টি · ${fmt(row.views.toLocaleString())} ভিউ`
                            : `${fmt(row.posts)} posts · ${fmt(row.views.toLocaleString())} views`
                          : isBn
                          ? `${fmt(row.views.toLocaleString())} ভিউ · ${fmt(row.posts)} টি`
                          : `${fmt(row.views.toLocaleString())} views · ${fmt(row.posts)} posts`}
                      </span>
                    </div>
                    <div className="h-3 w-full bg-slate-950/80 rounded-full overflow-hidden p-[2px] border border-white/[0.06]">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${palette.bar} transition-all duration-500 ease-out ${
                          isHovered ? `${palette.glow} brightness-110` : 'opacity-90'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Neon Drop-Shadow SVG Donut Chart + Division Coverage */}
        <div className="xl:col-span-5 bg-slate-900/60 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300">
                <Activity className="w-4 h-4" />
              </span>
              <span>{donutData.title}</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              {isBn
                ? 'লাইভ ডাটা ডিস্ট্রিবিউশন ও বিভাগীয় কভারেজ'
                : 'Live data distribution & regional division coverage'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* SVG Donut Ring with Neon Drop-Shadow */}
            <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
              <div className="absolute inset-3 rounded-full bg-sky-500/10 blur-xl pointer-events-none" />
              <svg viewBox="0 0 116 116" className="w-full h-full -rotate-90 overflow-visible">
                <defs>
                  <filter id="donutNeonGlow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="0" stdDeviation="2.6" floodColor="#38bdf8" floodOpacity="0.45" />
                  </filter>
                </defs>
                <circle
                  cx="58"
                  cy="58"
                  r={radius}
                  fill="none"
                  stroke="rgba(15, 23, 42, 0.9)"
                  strokeWidth="12"
                />
                {donutData.segments.map((seg) => {
                  const segLength = (seg.pct / 100) * circumference;
                  const dashOffset = -cumulativeOffset;
                  cumulativeOffset += segLength;
                  if (seg.count === 0) return null;
                  const isSegHovered = hoveredSegmentLabel === seg.label;
                  return (
                    <circle
                      key={seg.label}
                      cx="58"
                      cy="58"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isSegHovered ? '14' : '12'}
                      strokeDasharray={`${Math.max(2, segLength - 1.5)} ${circumference}`}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                      filter="url(#donutNeonGlow)"
                      onMouseEnter={() => setHoveredSegmentLabel(seg.label)}
                      onMouseLeave={() => setHoveredSegmentLabel(null)}
                      style={{
                        transition: 'stroke-dashoffset 700ms cubic-bezier(0.16, 1, 0.3, 1), stroke-width 200ms ease',
                        cursor: 'pointer'
                      }}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-xl font-extrabold text-white tabular-nums leading-none">
                  {donutData.centerValue}
                </span>
                <span className="text-[10px] text-slate-400 mt-1">{donutData.centerLabel}</span>
              </div>
            </div>

            {/* Legend */}
            <div className="flex-1 w-full space-y-2.5 text-xs">
              {donutData.segments.map((seg) => {
                const isSegHovered = hoveredSegmentLabel === seg.label;
                return (
                  <div
                    key={seg.label}
                    onMouseEnter={() => setHoveredSegmentLabel(seg.label)}
                    onMouseLeave={() => setHoveredSegmentLabel(null)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-all duration-200 cursor-pointer ${
                      isSegHovered ? 'bg-white/[0.06]' : 'bg-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-slate-200 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: seg.color,
                          boxShadow: `0 0 8px ${seg.color}`
                        }}
                      />
                      <span className="truncate">{seg.label}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-200 tabular-nums shrink-0">
                      {fmt(seg.count)} ({fmt(seg.pct)}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Division Mini Strip (Soft spacing, no hard border line) */}
          <div className="bg-slate-950/55 border border-white/[0.06] rounded-xl p-3 space-y-2">
            <div className="text-[11px] font-semibold text-slate-400">
              {isBn ? 'শীর্ষ অঞ্চল / বিভাগীয় কভারেজ' : 'Top Divisions / Regional Coverage'}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] text-slate-300">
              {divisionBreakdown.map((d) => (
                <span
                  key={d.name}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.05] tabular-nums"
                >
                  {d.name}: <strong className="text-white">{fmt(d.count)}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Cinematic Live Preview + 2x3 Bento Quick Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Cinematic Smart Live Portal Preview inside Sleek Device/Browser Mockup */}
        <div className="xl:col-span-7 bg-slate-900/60 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-cyan-300">
                  <Eye className="w-4 h-4" />
                </span>
                <span>{isBn ? 'স্মার্ট লাইভ পোর্টাল প্রিভিউ' : 'Smart Live Portal Preview'}</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                {isBn
                  ? 'ডেক্সটপ ব্রাউজার ও মোবাইল স্ক্রিনে সংবাদ ও স্পন্সর কার্ডের রিয়েল-টাইম প্রিভিউ'
                  : 'Cinematic real-time viewport preview for stories & sponsor placements'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canAccess('ads') && canAccess('news') && (
                <div className="flex items-center gap-1 p-1 bg-slate-950/75 border border-white/[0.08] rounded-xl text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPreviewSection('news')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-all ${
                      previewSection === 'news'
                        ? 'bg-sky-500 text-white shadow-[0_2px_8px_rgba(14,165,233,0.4)]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isBn ? 'সংবাদ কার্ড' : 'News Card'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSection('ad_or_req')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-all ${
                      previewSection === 'ad_or_req'
                        ? 'bg-amber-500 text-white shadow-[0_2px_8px_rgba(245,158,11,0.4)]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    'Advertisements'
                  </button>
                </div>
              )}

              {/* Viewport Frame Toggle */}
              <div className="flex items-center gap-0.5 p-1 bg-slate-950/75 border border-white/[0.08] rounded-xl">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`p-1.5 rounded-lg cursor-pointer transition-all ${
                    previewDevice === 'desktop' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Desktop Preview"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`p-1.5 rounded-lg cursor-pointer transition-all ${
                    previewDevice === 'mobile' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Mobile Preview"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {previewSection === 'news' && previewPost ? (
            <div className="space-y-3 flex-1 flex flex-col justify-between">
              {/* Post selector bar */}
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400">
                  {isBn
                    ? `প্রিভিউ পোস্ট নির্বাচন (${fmt(selectedPostIndex + 1)} / ${fmt(Math.min(5, adminPosts.length))})`
                    : `Select Story (${fmt(selectedPostIndex + 1)} / ${fmt(Math.min(5, adminPosts.length))})`}
                </span>
                <div className="flex items-center gap-1.5">
                  {adminPosts.slice(0, 5).map((p, i) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPostIndex(i)}
                      className={`w-6 h-6 rounded-lg text-[11px] font-mono cursor-pointer transition-all duration-200 flex items-center justify-center ${
                        i === selectedPostIndex
                          ? 'bg-gradient-to-br from-sky-400 to-indigo-500 text-white font-bold shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                          : 'bg-slate-950/70 border border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      {fmt(i + 1)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sleek Device / Browser Mockup Frame */}
              <div
                className={`transition-all duration-300 ${
                  previewDevice === 'mobile'
                    ? 'max-w-[330px] w-full mx-auto rounded-[28px] p-2.5 bg-slate-950 border-2 border-slate-700/80 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8)]'
                    : 'w-full rounded-2xl bg-slate-950/90 border border-white/[0.1] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.75)] overflow-hidden'
                }`}
              >
                {/* Mockup Top Chrome */}
                {previewDevice === 'desktop' ? (
                  <div className="px-3.5 py-2 bg-slate-900/95 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                    </div>
                    <div className="flex-1 max-w-xs mx-auto bg-slate-950/90 border border-white/[0.06] rounded-md px-2.5 py-1 flex items-center justify-center gap-1.5 text-[10px] text-slate-400 font-mono truncate">
                      <Lock className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                      <span className="truncate">terranews24.pages.dev/{previewPost.slug || previewPost.id}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono">
                      <Globe className="w-3 h-3 text-sky-400" />
                      <span>{previewLang.toUpperCase()}</span>
                    </div>
                  </div>
                ) : (
                  <div className="pb-2 pt-0.5 flex flex-col items-center">
                    <div className="w-20 h-4 rounded-full bg-slate-900 border border-white/[0.08] flex items-center justify-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />
                      <span className="w-6 h-1 rounded-full bg-slate-800" />
                    </div>
                  </div>
                )}

                {/* Cinematic Full-Bleed Card with Gradient Scrim Overlay */}
                <div
                  className={`relative overflow-hidden group ${
                    previewDevice === 'mobile' ? 'h-[310px] rounded-[20px]' : 'h-[265px] w-full'
                  } bg-slate-900`}
                >
                  {!imgError && previewPost.image ? (
                    <img
                      src={previewPost.image}
                      alt={
                        previewLang === 'bn'
                          ? previewPost.title_bn
                          : previewPost.title_en || previewPost.title_bn
                      }
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 text-slate-400 text-xs">
                      <FileText className="w-8 h-8 mb-2 text-sky-400/70" />
                      <span>{translateCategory(previewPost.category, previewLang)}</span>
                    </div>
                  )}

                  {/* Measured Bottom & Subtle Top Gradient Overlay for High-Contrast Readability */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-black/15" />

                  {/* Top Overlay Row: Category + Breaking Flag */}
                  <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/85 backdrop-blur-md text-white shadow-sm">
                        {translateCategory(previewPost.category, previewLang)}
                      </span>
                      {previewPost.is_breaking && (
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600/90 backdrop-blur-md text-white inline-flex items-center gap-1 shadow-sm">
                          <Flame className="w-3 h-3" />
                          {previewLang === 'bn' ? 'ব্রেকিং' : 'Breaking'}
                        </span>
                      )}
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/50 backdrop-blur-md text-slate-200 border border-white/10">
                      {formatBilingualLocation(previewPost.location, previewLang) ||
                        'International'}
                    </span>
                  </div>

                  {/* Bottom Aligned Content Overlay (Zero Empty Gap) */}
                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 space-y-2">
                    <h4 className="text-base sm:text-lg font-extrabold text-white leading-snug line-clamp-2 drop-shadow-sm">
                      {previewLang === 'bn'
                        ? previewPost.title_bn
                        : previewPost.title_en || previewPost.title_bn}
                    </h4>

                    <p className="text-xs text-slate-200/90 line-clamp-2 leading-relaxed">
                      {previewLang === 'bn'
                        ? previewPost.excerpt_bn
                        : previewPost.excerpt_en || previewPost.excerpt_bn}
                    </p>

                    <div className="flex items-center justify-between pt-2 text-[11px] text-slate-300">
                      <span className="tabular-nums flex items-center gap-2">
                        <span className="font-semibold text-emerald-300">
                          {previewPost.status === 'published'
                            ? previewLang === 'bn'
                              ? 'প্রকাশিত'
                              : 'Published'
                            : previewLang === 'bn'
                            ? 'ড্রাফট'
                            : 'Draft'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {previewLang === 'bn'
                            ? `${toBengaliDigits(previewPost.views || 0)} ভিউ`
                            : `${previewPost.views || 0} views`}
                        </span>
                      </span>

                      {canAccess('news') && (
                      <button
                        type="button"
                        onClick={() => {
                          onEditPost(previewPost);
                          onSelectTab('news');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold cursor-pointer transition-all duration-200 border border-white/15"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>{isBn ? 'সম্পাদনা' : 'Edit'}</span>
                      </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Ads & Community Requests inside Cinematic Device Mockup */
            <div
              className={`space-y-3 flex-1 ${
                previewDevice === 'mobile'
                  ? 'max-w-[330px] w-full mx-auto rounded-[28px] p-3 bg-slate-950 border-2 border-slate-700/80'
                  : 'w-full rounded-2xl p-4 bg-slate-950/90 border border-white/[0.1]'
              }`}
            >
              <div className="rounded-xl bg-gradient-to-r from-slate-900 via-slate-900 to-sky-950/60 border border-white/[0.08] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{isBn ? 'হেডার ব্যানার স্লট প্রিভিউ (728x90)' : 'Header Banner Slot Preview (728x90)'}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      data.ads?.banner_728?.is_active
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {data.ads?.banner_728?.is_active
                      ? isBn
                        ? 'সক্রিয়'
                        : 'Active'
                      : isBn
                      ? 'বন্ধ'
                      : 'Paused'}
                  </span>
                </div>
                <div className="rounded-xl bg-slate-950/80 border border-white/[0.06] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {data.ads?.banner_728?.alt_text || (isBn ? 'স্পন্সর বিজ্ঞাপন স্লট' : 'Sponsor Banner Slot')}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {isBn ? 'ধরন:' : 'Provider:'} {data.ads?.banner_728?.ad_provider || 'local'}
                    </div>
                  </div>
                  {canAccess('ads') && (
                    <button
                      type="button"
                      onClick={() => onSelectTab('ads')}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer transition-colors"
                    >
                      {isBn ? 'কনফিগার' : 'Configure'}
                    </button>
                  )}
                </div>
              </div>

            </div>
          )}
        </div>

        {/* Right: Modern Bento 2x3 Quick Actions Tile Grid */}
        <div className="xl:col-span-5 bg-slate-900/60 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              {isBn ? 'তাত্ক্ষণিক কর্মপন্থা ও অপেক্ষমাণ কাজ' : 'Quick Actions & Pending Queue'}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              {isBn ? 'আপনার পদের অনুমতি অনুযায়ী দ্রুত অ্যাক্সেস টাইলস' : 'Role-scoped Bento shortcuts for instant action'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 flex-1">
            {quickActionTiles.map((tile) => {
              if (tile.primary) {
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={tile.onClick}
                    className={`group relative overflow-hidden rounded-2xl p-3.5 text-left bg-gradient-to-br ${tile.glowCls} text-white shadow-[0_10px_28px_-6px_rgba(14,165,233,0.45)] hover:brightness-110 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[122px]`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className={`w-9 h-9 rounded-xl border ${tile.iconBg} flex items-center justify-center`}>
                        {tile.icon}
                      </div>
                      {tile.badge !== undefined && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white backdrop-blur-sm tabular-nums">
                          {tile.badge}
                        </span>
                      )}
                    </div>
                    <div className="mt-3">
                      <div className="text-xs font-extrabold text-white leading-snug">{tile.label}</div>
                      <div className="text-[10px] text-sky-100/85 mt-0.5 truncate">{tile.sub}</div>
                    </div>
                  </button>
                );
              }

              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={tile.onClick}
                  className={`group relative overflow-hidden rounded-2xl p-3.5 text-left bg-slate-950/65 hover:bg-slate-900/90 border border-white/[0.08] ${tile.glowCls} hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[122px]`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className={`w-9 h-9 rounded-xl border ${tile.iconBg} flex items-center justify-center`}>
                      {tile.icon}
                    </div>
                    {tile.badge !== undefined && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums border ${
                          tile.badgeAlert
                            ? 'bg-rose-500/20 text-rose-300 border-rose-400/35 shadow-[0_0_10px_rgba(244,63,94,0.35)]'
                            : 'bg-white/[0.06] text-slate-300 border-white/[0.08]'
                        }`}
                      >
                        {tile.badge}
                      </span>
                    )}
                  </div>
                  <div className="mt-3">
                    <div className="text-xs font-bold text-slate-100 group-hover:text-white leading-snug">
                      {tile.label}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">{tile.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
