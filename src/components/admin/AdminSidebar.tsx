import React from 'react';
import { AdminTab, Language, UserRole } from '../../types';
import { canAccessAdminTab } from '../../utils/adminPermissions';
import { toBengaliDigits } from '../../utils/calendarHelpers';
import {
  X,
  LayoutDashboard,
  FileText,
  Building,
  Store,
  Megaphone,
  Bot,
  MessageSquare,
  Settings,
  LogOut,
  ShieldCheck,
  Inbox,
  ClipboardList,
  Users,
  Package,
  ArrowLeft,
  Languages
} from 'lucide-react';

export type { AdminTab };
export { ROLE_ALLOWED_TABS, canAccessAdminTab } from '../../utils/adminPermissions';

export interface RoleMeta {
  role: UserRole;
  defaultName: string;
  label: string;
  icon: string;
  badgeClass: string;
  pillClass: string;
}

export const TEAM_ROLES_META: RoleMeta[] = [
  {
    role: 'super_admin',
    defaultName: 'Super Admin',
    label: 'Super Admin',
    icon: '👑',
    badgeClass: 'bg-sky-500/15 border-sky-500/40 text-sky-300 hover:bg-sky-500/25',
    pillClass: 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
  },
  {
    role: 'agent_admin',
    defaultName: 'Agent Admin',
    label: 'Agent Admin',
    icon: '🤖',
    badgeClass: 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25',
    pillClass: 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
  },
  {
    role: 'editor',
    defaultName: 'Editor',
    label: 'Editor',
    icon: '✍️',
    badgeClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25',
    pillClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
  },
  {
    role: 'reporter',
    defaultName: 'Reporter',
    label: 'Reporter',
    icon: '📹',
    badgeClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25',
    pillClass: 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
  },
  {
    role: 'ad_manager',
    defaultName: 'Ad Manager',
    label: 'Ad Manager',
    icon: '📢',
    badgeClass: 'bg-purple-500/15 border-purple-500/40 text-purple-300 hover:bg-purple-500/25',
    pillClass: 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
  }
];

interface AdminSidebarProps {
  currentUser: {
    name: string;
    email?: string;
    role: UserRole;
    roleLabel?: string;
    allowedTabs?: AdminTab[];
    isCustomRole?: boolean;
  } | null;
  activeTab: AdminTab;
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  onSelectTab: (tab: AdminTab) => void;
  onLogout: () => void;
  onClose: () => void;
  counts: {
    posts: number;
    adProposals: number;
    pendingAdProposals: number;
    pendingComments: number;
    staffUsers: number;
  };
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  currentUser,
  activeTab,
  lang,
  onLanguageChange,
  onSelectTab,
  onLogout,
  onClose,
  counts
}) => {
  const isBn = lang === 'bn';
  const fmt = (n: number) => (isBn ? toBengaliDigits(n) : String(n));

  const role: UserRole = currentUser?.role || 'reporter';
  const builtInMeta = TEAM_ROLES_META.find((r) => r.role === role) || TEAM_ROLES_META[0];
  const activeMeta = currentUser?.isCustomRole
    ? {
        ...builtInMeta,
        pillClass: 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40'
      }
    : builtInMeta;
  const displayRoleLabel = currentUser?.roleLabel || activeMeta.label;

  // Session permissions win (custom roles carry their own tab list);
  // built-in roles fall back to the static role map.
  const allowed = (tab: AdminTab) =>
    currentUser?.allowedTabs ? currentUser.allowedTabs.includes(tab) : canAccessAdminTab(role, tab);

  return (
    <div className="w-full md:w-64 bg-slate-950 border-r border-slate-800 flex flex-col shrink-0">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-sky-400" />
            <div>
              <h2 className="font-bold text-sm text-white">
                'Terra News 24 CMS'
              </h2>
              <div className="text-[10px] text-slate-400">
                {isBn ? 'অ্যাডমিন ও কন্ট্রোল প্যানেল' : 'Admin & Control Panel'}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="md:hidden p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            aria-label={isBn ? 'অ্যাডমিন প্যানেল বন্ধ করুন' : 'Close admin panel'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

      </div>

      {/* Logged-in User Section (Strictly Role-Isolated RBAC UI) */}
      <div className="p-3 bg-slate-900/80 border-b border-slate-800 text-xs">
        <div className="text-[10px] text-slate-400">
          {isBn ? 'লগইন ব্যবহারকারী:' : 'Logged-in User:'}
        </div>
        <div className="font-bold text-white mt-0.5 flex items-center justify-between gap-2">
          <span className="truncate">{currentUser?.name || activeMeta.defaultName}</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase shrink-0 ${activeMeta.pillClass}`}>
            {displayRoleLabel}
          </span>
        </div>
        {currentUser?.email && (
          <div className="text-[10px] text-slate-400 truncate mt-0.5">{currentUser.email}</div>
        )}
      </div>

      {/* Navigation Links Filtered by Role */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1 text-xs">
        {allowed('overview') && (
          <button
            onClick={() => onSelectTab('overview')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition font-medium cursor-pointer ${
              activeTab === 'overview' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span>{isBn ? 'ড্যাশবোর্ড ওভারভিউ' : 'Dashboard Overview'}</span>
          </button>
        )}

        {allowed('news') && (
          <button
            onClick={() => onSelectTab('news')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition font-medium cursor-pointer ${
              activeTab === 'news' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">
              {isBn ? `সংবাদ ও প্রতিবেদন (${fmt(counts.posts)})` : `News & Reports (${fmt(counts.posts)})`}
            </span>
          </button>
        )}



        {allowed('ads') && (
          <button
            onClick={() => onSelectTab('ads')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition font-medium cursor-pointer ${
              activeTab === 'ads' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Megaphone className="w-4 h-4 shrink-0" />
            <span>{isBn ? 'Adsterra ও স্পন্সর বিজ্ঞাপন' : 'Adsterra & Sponsor Ads'}</span>
          </button>
        )}

        {allowed('ad_proposals') && (
          <button
            onClick={() => onSelectTab('ad_proposals')}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg transition font-medium cursor-pointer ${
              activeTab === 'ad_proposals' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Inbox className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate tabular-nums">
                {isBn ? `বিজ্ঞাপন প্রস্তাব (${fmt(counts.adProposals)})` : `Ad Proposals (${fmt(counts.adProposals)})`}
              </span>
            </span>
            {counts.pendingAdProposals > 0 && (
              <span className="bg-amber-500 text-slate-950 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full shrink-0 tabular-nums">
                {fmt(counts.pendingAdProposals)} {isBn ? 'নতুন' : 'New'}
              </span>
            )}
          </button>
        )}


        {allowed('n8n') && (
          <button
            onClick={() => onSelectTab('n8n')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition font-medium cursor-pointer ${
              activeTab === 'n8n' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Bot className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{isBn ? 'DeepSeek এআই ইনবক্স' : 'DeepSeek AI Inbox'}</span>
          </button>
        )}

        {allowed('comments') && (
          <button
            onClick={() => onSelectTab('comments')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition font-medium cursor-pointer ${
              activeTab === 'comments' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">
              {isBn
                ? `মন্তব্য মডারেশন (${fmt(counts.pendingComments)} অপেক্ষমাণ)`
                : `Comments (${fmt(counts.pendingComments)} Pending)`}
            </span>
          </button>
        )}

        {allowed('user_management') && (
          <button
            onClick={() => onSelectTab('user_management')}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg transition font-medium cursor-pointer ${
              activeTab === 'user_management' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Users className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="truncate tabular-nums">
                {isBn
                  ? `ইউজার ম্যানেজমেন্ট (${fmt(counts.staffUsers)})`
                  : `User Management (${fmt(counts.staffUsers)})`}
              </span>
            </span>
            <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded font-bold shrink-0">
              Admin
            </span>
          </button>
        )}

        {allowed('settings') && (
          <button
            onClick={() => onSelectTab('settings')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition font-medium cursor-pointer ${
              activeTab === 'settings' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>{isBn ? 'সাইট ও এসইও সেটিংস' : 'Site & SEO Settings'}</span>
          </button>
        )}

        {allowed('export') && (
          <button
            onClick={() => onSelectTab('export')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition font-medium cursor-pointer ${
              activeTab === 'export' ? 'bg-emerald-700 text-white' : 'text-emerald-400 hover:bg-slate-900'
            }`}
          >
            <Package className="w-4 h-4 shrink-0" />
            <span>{isBn ? 'Netlify ZIP এক্সপোর্ট ও ব্যাকআপ' : 'Netlify ZIP Export & Backup'}</span>
          </button>
        )}
      </nav>

      {/* Footer Actions: Sign Out & Return to Portal */}
      <div className="p-3 border-t border-slate-800 space-y-2">
        <button
          type="button"
          onClick={onLogout}
          className="w-full py-2 bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/30 font-semibold rounded-lg text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{isBn ? 'লগআউট (অ্যাকাউন্ট পরিবর্তন)' : 'Sign Out (Switch Account)'}</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-lg text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isBn ? 'পোর্টাল ভিউতে ফিরে যান' : 'Back to Portal View'}</span>
        </button>
      </div>
    </div>
  );
};
