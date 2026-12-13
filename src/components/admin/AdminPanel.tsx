import React, { useEffect, useRef, useState } from 'react';
import {
  SiteDataState,
  UserRole,
  NewsPost,
  AdsterraAdsConfig,
  AdProposalItem,
  StaffUser,
  NewStaffInput,
  SiteSettings,
  CommentItem,
  Language
} from '../../types';
import { formatBilingualLocation, translateCategory } from '../../data/translations';
import { toBengaliDigits } from '../../utils/calendarHelpers';
import { UserManagementPage } from './UserManagementPage';
import { AdminSidebar } from './AdminSidebar';
import { AdminTab } from '../../types';
import {
  getBuiltInPermissions,
  isReservedCustomRoleName,
  resolveStaffPermissions,
  sanitizeCustomRoleDef,
  sanitizeCustomRoles,
  upsertCustomRoleDef
} from '../../utils/adminPermissions';
import { DashboardOverview } from './DashboardOverview';
import { CATEGORIES_LIST } from '../CategoryNav';
import { exportNetlifyZip } from '../../utils/zipExporter';
import { supabase, SUPER_ADMIN_EMAIL, createStaffAuthAccount } from '../../lib/supabase';
import { fetchStaffActivity, loadSiteDataFromSupabase, recordStaffActivity } from '../../data/store';
import {
  STAFF_ACTIVITY_HEARTBEAT_MS,
  StaffActivityMap,
  mergeStaffActivity,
  sanitizeStaffActivity
} from '../../utils/staffActivity';
import {
  X,
  FileText,
  Building,
  Store,
  Megaphone,
  Bot,
  MessageSquare,
  Settings,
  Download,
  Upload,
  RefreshCw,
  Plus,
  Edit2,
  Trash2,
  CheckCircle,
  Clock,
  Eye,
  Flame,
  Star,
  ExternalLink,
  Save,
  Package,
  Sparkles,
  Code,
  Info,
  Check,
  Zap,
  Phone,
  Inbox,
  ClipboardList,
  MapPin,
  XCircle,
  Users,
  Mail,
  Lock,
  EyeOff
} from 'lucide-react';

interface AdminPanelProps {
  data: SiteDataState;
  onUpdateData: (updater: (prev: SiteDataState) => SiteDataState) => void;
  onClose: () => void;
  lang: Language;
  onLanguageChange?: (lang: Language) => void;
}

interface ActiveAdminSession {
  id?: string;
  name: string;
  email?: string;
  role: UserRole;
  roleLabel?: string;
  // Effective permissions: built-in roles derive these from the role map;
  // custom roles carry the owner's definition (tabs + publish power).
  allowedTabs: AdminTab[];
  canPublish: boolean;
  isCustomRole: boolean;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  data,
  onUpdateData,
  onClose,
  lang,
  onLanguageChange
}) => {
  // Terra News 24 is English-only: the admin panel never switches language.
  const adminLang: Language = 'en';
  const handleAdminLangChange = (_nextLang: Language) => {};
  void lang;
  void onLanguageChange;

  const isBn: boolean = (adminLang as Language) === 'bn';
  const fmt = (n: number | string) => (isBn ? toBengaliDigits(n) : String(n));
  // Supabase Auth session — no auto-login and no passwords in code.
  // supabase-js persists the session itself after sign-in.
  const [currentUser, setCurrentUser] = useState<ActiveAdminSession | null>(null);

  // Staff last-seen activity (settings.staffActivity). Heartbeat writes go
  // straight to the settings row (targeted, see recordStaffActivity), so
  // fresher values are kept here and merged over app state for display.
  const [activityOverrides, setActivityOverrides] = useState<StaffActivityMap>({});
  const lastActivityWriteRef = useRef<{ email: string; at: number } | null>(null);

  // Resolve a Supabase Auth user to an admin session: a staff row wins,
  // otherwise the configured Super Admin email is Super Admin.
  // staffList/customRoles default to app state, but callers that just
  // authenticated pass freshly fetched data (see refreshDataAfterAuth):
  // the initial page load runs as anon, and staff_users RLS allows
  // authenticated reads only, so app state has an empty staff list at
  // login time and no staff member would ever match.
  const resolveAuthSession = (
    authEmail: string | undefined,
    staffList: StaffUser[] = data.staff_users || [],
    customRoles = data.settings.customRoles
  ): ActiveAdminSession | null => {
    if (!authEmail) return null;
    const normalizedEmail = authEmail.trim().toLowerCase();
    const matchedStaff = staffList.find(
      (u) => u.email.trim().toLowerCase() === normalizedEmail
    );
    if (matchedStaff) {
      if (matchedStaff.status !== 'active') return null;
      const resolved = resolveStaffPermissions(matchedStaff, customRoles);
      return {
        id: matchedStaff.id,
        name: matchedStaff.name,
        email: matchedStaff.email,
        role: resolved.role,
        roleLabel: resolved.roleLabel,
        allowedTabs: resolved.allowedTabs,
        canPublish: resolved.canPublish,
        isCustomRole: resolved.isCustomRole
      };
    }
    if (normalizedEmail === SUPER_ADMIN_EMAIL) {
      return {
        name: 'Super Admin',
        email: SUPER_ADMIN_EMAIL,
        role: 'super_admin',
        roleLabel: 'Super Admin',
        ...getBuiltInPermissions('super_admin'),
        isCustomRole: false
      };
    }
    return null;
  };

  // After authentication, refetch the whole site state: tables that RLS
  // hides from anon (staff_users, comments, ad_proposals,
  // community_requests, n8n_inbox) only become readable now. Merging the
  // fresh state also keeps later saves safe — saving with the anon-loaded
  // empty lists would prune those rows from Supabase. Runs once per
  // signed-in email; concurrent callers share the in-flight promise.
  const authRefreshRef = useRef<{ email: string; promise: Promise<SiteDataState | null> } | null>(null);
  const refreshDataAfterAuth = (authEmail: string): Promise<SiteDataState | null> => {
    const normalizedEmail = authEmail.trim().toLowerCase();
    if (authRefreshRef.current?.email === normalizedEmail) {
      return authRefreshRef.current.promise;
    }
    const promise = (async () => {
      const fresh = await loadSiteDataFromSupabase();
      if (fresh) {
        onUpdateData(() => fresh);
      }
      return fresh;
    })();
    authRefreshRef.current = { email: normalizedEmail, promise };
    return promise;
  };

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    const applySession = async (authEmail: string | undefined) => {
      if (!authEmail) {
        authRefreshRef.current = null;
        if (mounted) setCurrentUser(null);
        return;
      }
      // Fast path: staff data already in state (or Super Admin fallback).
      const immediate = resolveAuthSession(authEmail);
      if (immediate && mounted) setCurrentUser(immediate);
      // Authenticated now — pull the rows anon could not read, then
      // re-resolve against them (this is what lets staff log in at all).
      // Only the first refresh for this email resolves from the fetched
      // snapshot; later effect runs (staff/role edits) must resolve from
      // current app state, not the stale snapshot.
      const alreadyRefreshed =
        authRefreshRef.current?.email === authEmail.trim().toLowerCase();
      const fresh = await refreshDataAfterAuth(authEmail);
      if (!mounted) return;
      if (fresh && !alreadyRefreshed) {
        setCurrentUser(
          resolveAuthSession(authEmail, fresh.staff_users || [], fresh.settings.customRoles)
        );
      } else if (!immediate && !fresh) {
        setCurrentUser(null);
      }
    };
    supabase.auth.getSession().then(({ data: { session } }) => {
      void applySession(session?.user?.email);
    });
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session?.user?.email);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
    // Re-resolve when staff data or custom-role definitions load/change.
    // The refresh guard above prevents refetch loops when the merge
    // itself changes data.staff_users.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.staff_users, data.settings.customRoles]);

  // Login Form State (shown after Logout)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginInfo, setLoginInfo] = useState<string | null>(null);

  // Current active tab in Admin
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [adProposalFilter, setAdProposalFilter] = useState<
    'all' | 'pending' | 'contacted' | 'approved' | 'rejected'
  >('all');


  // Status message / toast
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  // Editing modals state
  const [editingPost, setEditingPost] = useState<Partial<NewsPost> | null>(null);

  // n8n JSON input box state
  const [n8nJsonInput, setN8nJsonInput] = useState<string>('');

  // Role-Based Access Control helpers. The session carries effective
  // permissions (built-in map or custom-role definition), so every guard
  // below honors the owner's chosen responsibilities.
  const activeRole: UserRole = currentUser?.role || 'reporter';
  const allowedTabs: AdminTab[] = currentUser?.allowedTabs || [];
  const canPublishPosts = currentUser?.canPublish ?? false;
  const draftOnly = !canPublishPosts;
  const canAccess = (tab: AdminTab) => allowedTabs.includes(tab);

  // If permissions change (or a custom role has no overview), land on the
  // first section this account may actually open.
  useEffect(() => {
    if (currentUser && allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, activeTab]);

  // Record last-seen activity for whoever is logged in (Super Admin
  // included): once when the session appears (login / restore), then a
  // heartbeat every 5 minutes while the panel stays open, plus a ping
  // when the tab becomes visible again. Writes are throttled to at most
  // one per heartbeat interval per session and failures are silent.
  const currentUserEmail = currentUser?.email;
  useEffect(() => {
    if (!currentUserEmail) return;
    const email = currentUserEmail.trim().toLowerCase();
    let cancelled = false;

    const ping = () => {
      const now = Date.now();
      const last = lastActivityWriteRef.current;
      if (last?.email === email && now - last.at < STAFF_ACTIVITY_HEARTBEAT_MS) return;
      lastActivityWriteRef.current = { email, at: now };
      void recordStaffActivity(email).then((map) => {
        if (cancelled) return;
        // Show our own freshness immediately even if the write failed
        // (e.g. Supabase not configured — display-only then).
        setActivityOverrides((prev) =>
          mergeStaffActivity(prev, map ?? { [email]: new Date(now).toISOString() })
        );
      });
    };

    ping();
    const timer = window.setInterval(ping, STAFF_ACTIVITY_HEARTBEAT_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') ping();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [currentUserEmail]);

  // While Super Admin looks at User Management, refresh everyone's
  // last-seen times from the settings row every minute so the online
  // dots / relative times stay current without a page reload.
  useEffect(() => {
    if (!currentUser || activeTab !== 'user_management') return;
    let cancelled = false;
    const refresh = () => {
      void fetchStaffActivity().then((map) => {
        if (!cancelled && map) {
          setActivityOverrides((prev) => mergeStaffActivity(prev, map));
        }
      });
    };
    refresh();
    const timer = window.setInterval(refresh, 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [currentUser, activeTab]);

  const staffActivity = mergeStaffActivity(data.settings.staffActivity, activityOverrides);

  const handleLogout = async () => {
    try {
      if (supabase) await supabase.auth.signOut();
    } catch {
      // Ignore sign-out errors
    }
    authRefreshRef.current = null;
    lastActivityWriteRef.current = null;
    setCurrentUser(null);
    setActiveTab('overview');
    setLoginEmail('');
    setLoginPassword('');
    setLoginError(null);
  };

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginInfo(null);

    if (!supabase) {
      setLoginError(
        isBn
          ? 'Supabase সংযোগ করা হয়নি, তাই লগইন করা যাচ্ছে না।'
          : 'Supabase is not connected, so sign-in is unavailable.'
      );
      return;
    }

    const normalizedEmail = loginEmail.trim().toLowerCase();
    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: loginPassword
    });

    if (error || !authData?.user) {
      setLoginError(
        isBn
          ? 'ইমেইল বা পাসওয়ার্ড সঠিক নয়! এখনো অ্যাকাউন্ট না বানিয়ে থাকলে, নিচের "সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি করুন" বোতামে আগে অ্যাকাউন্ট বানান, তারপর লগইন করুন।'
          : 'Incorrect email or password! If you have not created the account yet, use the "Create the Super Admin account" button below first, then sign in.'
      );
      return;
    }

    // Authenticated now: staff_users was unreadable as anon, so fetch the
    // real staff list (and custom-role definitions) before resolving —
    // resolving against the anon-loaded empty list rejected every staff
    // login. Falls back to current app state if the fetch fails (Super
    // Admin fallback still applies).
    const fresh = await refreshDataAfterAuth(authData.user.email || normalizedEmail);
    const session = fresh
      ? resolveAuthSession(
          authData.user.email,
          fresh.staff_users || [],
          fresh.settings.customRoles
        )
      : resolveAuthSession(authData.user.email);
    if (!session) {
      authRefreshRef.current = null;
      await supabase.auth.signOut();
      setLoginError(
        isBn
          ? 'এই ইমেইল ঠিকানায় কোনো অ্যাডমিন বা স্টাফ অ্যাকাউন্ট পাওয়া যায়নি।'
          : 'No admin or staff account was found with this email.'
      );
      return;
    }

    setCurrentUser(session);
    setActiveTab(session.allowedTabs[0] || 'overview');
    setLoginPassword('');
    showToast(
      isBn ? `স্বাগতম ${session.name} (${session.roleLabel || session.role})` : `Welcome ${session.name} (${session.roleLabel || session.role})`
    );
  };

  // First-time setup: create the Super Admin account in Supabase Auth.
  // Only the configured Super Admin email can use this.
  const handleSuperAdminSignup = async () => {
    setLoginError(null);
    setLoginInfo(null);

    if (!supabase) {
      setLoginError(
        isBn
          ? 'Supabase সংযোগ করা হয়নি, তাই অ্যাকাউন্ট তৈরি করা যাচ্ছে না।'
          : 'Supabase is not connected, so the account cannot be created.'
      );
      return;
    }

    const normalizedEmail = loginEmail.trim().toLowerCase();
    if (normalizedEmail !== SUPER_ADMIN_EMAIL) {
      setLoginError(
        isBn
          ? `শুধুমাত্র ${SUPER_ADMIN_EMAIL} দিয়ে সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি করা যাবে।`
          : `Only ${SUPER_ADMIN_EMAIL} can create the Super Admin account.`
      );
      return;
    }
    if (loginPassword.length < 8) {
      setLoginError(
        isBn
          ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।'
          : 'Password must be at least 8 characters.'
      );
      return;
    }

    const { data: authData, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: loginPassword
    });

    if (error) {
      setLoginError(error.message);
      return;
    }

    if (authData?.session) {
      const session = resolveAuthSession(authData.session.user?.email);
      if (session) setCurrentUser(session);
      setActiveTab('overview');
      setLoginPassword('');
      showToast(isBn ? 'সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি হয়েছে!' : 'Super Admin account created!');
    } else {
      setLoginInfo(
        isBn
          ? 'অ্যাকাউন্ট তৈরি হয়েছে! আপনার ইমেইলে পাঠানো কনফার্মেশন লিংকে ক্লিক করুন, তারপর এখানে লগইন করুন।'
          : 'Account created! Click the confirmation link sent to your email, then sign in here.'
      );
      setLoginPassword('');
    }
  };

  // Safe data arrays to prevent any undefined length errors
  const adminPosts = data.news_posts || data.posts || [];
  const adminComments = data.comments || [];
  const adminAdProposals = data.ad_proposals || [];
  const pendingAdProposals = adminAdProposals.filter((p) => p.status === 'pending').length;
  const adminStaffUsers = data.staff_users || [];

  /* ----------------- News Post Operations ----------------- */
  const handleSavePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;

    if (!editingPost.source_name) {
      alert(
        isBn
          ? 'সংবাদের সুনির্দিষ্ট উৎস (Source Name) উল্লেখ বাধ্যতামূলক!'
          : 'A specific news source (Source Name) is mandatory!'
      );
      return;
    }

    // Accounts without publish power are restricted to drafts only
    const enforcedStatus: 'published' | 'draft' = draftOnly
      ? 'draft'
      : editingPost.status === 'draft'
      ? 'draft'
      : 'published';

    onUpdateData((prev) => {
      const now = new Date().toISOString();
      const currentPosts = prev.news_posts || prev.posts || [];
      let updatedPosts: NewsPost[];
      if (editingPost.id) {
        // Edit existing
        updatedPosts = currentPosts.map((p) =>
          p.id === editingPost.id
            ? ({
                ...p,
                ...editingPost,
                status: draftOnly ? 'draft' : enforcedStatus,
                updated_at: now
              } as NewsPost)
            : p
        );
      } else {
        // Create new
        const newPost: NewsPost = {
          id: `news-${Date.now()}`,
          slug: editingPost.slug || `news-${Date.now()}`,
          title_bn: editingPost.title_en || editingPost.title_bn || 'Untitled story',
          title_en: editingPost.title_en || editingPost.title_bn || 'Untitled story',
          excerpt_bn: editingPost.excerpt_en || editingPost.excerpt_bn || '',
          excerpt_en: editingPost.excerpt_en || editingPost.excerpt_bn || '',
          body_bn: editingPost.body_en || editingPost.body_bn || '',
          body_en: editingPost.body_en || editingPost.body_bn || '',
          image: editingPost.image || 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=1000',
          image_alt_bn: editingPost.image_alt_bn || '',
          image_alt_en: editingPost.image_alt_en || '',
          category: editingPost.category || 'World',
          location: editingPost.location || { division: '', district: '' },
          author: {
            name_bn: currentUser?.name || 'Staff Reporter',
            name_en: currentUser?.name || 'Staff Reporter',
            role: currentUser?.roleLabel || currentUser?.role || 'reporter'
          },
          source_name: editingPost.source_name || 'Terra News 24',
          reading_time_min: editingPost.reading_time_min || 3,
          published_at: now,
          updated_at: now,
          views: 0,
          shares: 0,
          status: enforcedStatus,
          is_breaking: Boolean(editingPost.is_breaking),
          is_featured: Boolean(editingPost.is_featured),
          is_sponsored: Boolean(editingPost.is_sponsored),
          is_sample: false,
          tags: editingPost.tags || []
        };
        updatedPosts = [newPost, ...currentPosts];
      }
      return { ...prev, posts: updatedPosts, news_posts: updatedPosts };
    });

    setEditingPost(null);
    showToast(
      enforcedStatus === 'draft'
        ? isBn
          ? 'সংবাদটি ড্রাফট (Draft) হিসেবে সংরক্ষণ করা হয়েছে!'
          : 'Story saved as Draft!'
        : isBn
        ? 'সংবাদ সফলভাবে পাবলিশ ও সংরক্ষণ করা হয়েছে!'
        : 'Story published & saved successfully!'
    );
  };

  const handlePublishPost = (id: string) => {
    if (!canPublishPosts) return;
    onUpdateData((prev) => {
      const current = prev.news_posts || prev.posts || [];
      const updated = current.map((p) =>
        p.id === id ? { ...p, status: 'published' as const, updated_at: new Date().toISOString() } : p
      );
      return { ...prev, posts: updated, news_posts: updated };
    });
    showToast(
      isBn
        ? 'ড্রাফট সংবাদটি লাইভ পোর্টালে পাবলিশ করা হয়েছে!'
        : 'Draft story published to live portal!'
    );
  };

  const handleDeletePost = (id: string) => {
    if (
      !confirm(
        isBn
          ? 'আপনি কি নিশ্চিতভাবে এই সংবাদটি মুছে ফেলতে চান?'
          : 'Are you sure you want to delete this story?'
      )
    )
      return;
    onUpdateData((prev) => {
      const current = prev.news_posts || prev.posts || [];
      const updated = current.filter((p) => p.id !== id);
      return {
        ...prev,
        posts: updated,
        news_posts: updated
      };
    });
    showToast(isBn ? 'সংবাদ মুছে ফেলা হয়েছে' : 'Story deleted');
  };

  /* ----------------- n8n Automation Import ----------------- */
  const handleProcessN8nInbox = () => {
    try {
      const parsed = JSON.parse(n8nJsonInput);
      const items = Array.isArray(parsed) ? parsed : [parsed];

      let addedCount = 0;
      onUpdateData((prev) => {
        const newPosts: NewsPost[] = items.map((item, idx) => ({
          id: `n8n-${Date.now()}-${idx}`,
          slug: item.slug || `auto-news-${Date.now()}-${idx}`,
          title_bn: item.title_en || item.title || item.title_bn || 'Automated news headline',
          title_en: item.title_en || item.title || item.title_bn || 'Automated news headline',
          excerpt_bn: item.excerpt_en || item.summary || item.excerpt_bn || '',
          excerpt_en: item.excerpt_en || item.summary || item.excerpt_bn || '',
          body_bn: item.body_en || item.content || item.body_bn || '',
          body_en: item.body_en || item.content || item.body_bn || '',
          image: item.image || 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1000',
          category: item.category || 'World',
          location: item.location || { division: '', district: '' },
          author: {
            name_bn: 'DeepSeek AI Bot (Pending Review)',
            name_en: 'DeepSeek AI Bot (Pending Review)',
            role: 'reporter'
          },
          source_name: item.source_name || item.source || 'AI / Automation',
          reading_time_min: 2,
          published_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          views: 0,
          shares: 0,
          status: 'draft', // MUST default to draft for human editor approval
          is_breaking: false,
          is_featured: false,
          is_sponsored: false,
          is_sample: false
        }));

        addedCount = newPosts.length;
        const currentPosts = prev.news_posts || prev.posts || [];
        const combined = [...newPosts, ...currentPosts];
        return { ...prev, posts: combined, news_posts: combined };
      });

      setN8nJsonInput('');
      showToast(
        isBn
          ? `${addedCount} টি অটোমেটেড সংবাদ ড্রাফটে যোগ হয়েছে! অনুগ্রহ করে রিভিউ করুন।`
          : `${addedCount} automated stories added to drafts! Please review them.`
      );
    } catch (err: any) {
      alert(
        isBn
          ? 'ভুল JSON ফরম্যাট! সঠিক JSON পেস্ট করুন। Error: ' + err.message
          : 'Invalid JSON format! Please paste valid JSON. Error: ' + err.message
      );
    }
  };

  /* ----------------- Comments Moderation ----------------- */
  const handleApproveComment = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      comments: prev.comments.map((c) => (c.id === id ? { ...c, status: 'approved' } : c))
    }));
    showToast(isBn ? 'মন্তব্য অনুমোদিত হয়েছে' : 'Comment approved');
  };

  const handleRejectComment = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      comments: prev.comments.map((c) => (c.id === id ? { ...c, status: 'rejected' } : c))
    }));
    showToast(isBn ? 'মন্তব্য প্রত্যাখ্যাত হয়েছে' : 'Comment rejected');
  };

  const handleDeleteComment = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      comments: prev.comments.filter((c) => c.id !== id)
    }));
    showToast(isBn ? 'মন্তব্য মুছে ফেলা হয়েছে' : 'Comment deleted');
  };

  /* ----------------- Ad Proposals Management ----------------- */
  const handleUpdateAdProposalStatus = (id: string, status: AdProposalItem['status']) => {
    onUpdateData((prev) => ({
      ...prev,
      ad_proposals: (prev.ad_proposals || []).map((p) =>
        p.id === id ? { ...p, status } : p
      )
    }));
    const statusLabels: Record<AdProposalItem['status'], string> = isBn
      ? {
          pending: 'অপেক্ষমাণ',
          contacted: 'যোগাযোগ হয়েছে',
          approved: 'অনুমোদিত',
          rejected: 'বাতিল'
        }
      : {
          pending: 'Pending',
          contacted: 'Contacted',
          approved: 'Approved',
          rejected: 'Rejected'
        };
    showToast(
      isBn
        ? `বিজ্ঞাপন প্রস্তাবের স্ট্যাটাস "${statusLabels[status]}" করা হয়েছে`
        : `Ad proposal status updated to "${statusLabels[status]}"`
    );
  };

  const handleDeleteAdProposal = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      ad_proposals: (prev.ad_proposals || []).filter((p) => p.id !== id)
    }));
    showToast(isBn ? 'বিজ্ঞাপন প্রস্তাব মুছে ফেলা হয়েছে' : 'Ad proposal deleted');
  };

  const getAdTypeLabel = (adType: string) => {
    switch (adType) {
      case 'banner_728':
        return isBn ? 'হেডার ব্যানার (728x90)' : 'Header Banner (728x90)';
      case 'sidebar_300':
        return isBn ? 'সাইডবার স্কয়ার ব্যানার (300x250)' : 'Sidebar Square Banner (300x250)';
      case 'portal_sidebar':
        return isBn ? 'পোর্টাল বাম/ডান সাইডবার ব্যানার (160x600)' : 'Portal Left/Right Rail (160x600)';
      case 'in_article':
        return isBn ? 'খবরের মাঝখানে ইন-আর্টিকেল ব্যানার' : 'In-Article Banner';
      case 'bottom_sticky':
        return isBn ? 'নিচ থেকে আপ হওয়া স্লাইড-আপ ব্যানার' : 'Bottom Slide-Up Sticky Banner';
      case 'directory':
        return isBn ? 'বিজনেস ডিরেক্টরি স্পন্সর প্যাকেজ' : 'Business Directory Sponsor Package';
      case 'custom':
        return isBn ? 'কাস্টম প্রমোশন ও স্পন্সরড নিউজ' : 'Custom Promotion & Sponsored Story';
      default:
        return adType;
    }
  };

  /* ----------------- Staff User Management (Super Admin Only) ----------------- */
  // Adding staff creates a REAL login account in Supabase Auth (email +
  // password the Super Admin sets) and a staff_users row (name, email, role).
  // The password lives only in Auth, hashed — never in the staff table.
  // The staff member can then sign in at /admin with that email/password,
  // and the same row shows up in Supabase automatically (two-way sync:
  // rows added in Supabase Table Editor appear on the site on next load).
  const handleAddStaff = async (
    newStaff: NewStaffInput
  ): Promise<{ ok: boolean; error?: string }> => {
    // Validate the custom-role definition before creating any account.
    const customRoleDef = newStaff.is_custom_role
      ? sanitizeCustomRoleDef(newStaff.customRoleDef)
      : null;
    if (newStaff.is_custom_role) {
      if (!customRoleDef || customRoleDef.tabs.length === 0) {
        return {
          ok: false,
          error: isBn
            ? 'কাস্টম রোলের জন্য কমপক্ষে একটি বিভাগের দায়িত্ব নির্বাচন করুন।'
            : 'Select at least one section for the custom role.'
        };
      }
      if (isReservedCustomRoleName(customRoleDef.name)) {
        return {
          ok: false,
          error: isBn
            ? 'এই নামটি বিল্ট-ইন রোলের জন্য সংরক্ষিত — অন্য নাম দিন।'
            : 'That name is reserved for a built-in role — please choose another name.'
        };
      }
    }
    const authResult = await createStaffAuthAccount(
      newStaff.email.trim().toLowerCase(),
      newStaff.password || ''
    );
    if (!authResult.ok) {
      return { ok: false, error: authResult.error };
    }

    const created: StaffUser = {
      name: newStaff.name,
      email: newStaff.email.trim().toLowerCase(),
      role: newStaff.role,
      is_custom_role: newStaff.is_custom_role,
      id: `staff-${Date.now()}`,
      status: 'active',
      created_at: new Date().toISOString()
    };
    onUpdateData((prev) => ({
      ...prev,
      staff_users: [...(prev.staff_users || []), created],
      // Save/update the custom-role definition in site settings so the
      // panel enforces these responsibilities for everyone with the role.
      settings: customRoleDef
        ? {
            ...prev.settings,
            customRoles: upsertCustomRoleDef(prev.settings.customRoles, customRoleDef)
          }
        : prev.settings
    }));
    showToast(
      isBn
        ? `নতুন স্টাফ "${created.name}" (${created.role}) সফলভাবে যুক্ত হয়েছে! তিনি এখন /admin-এ লগইন করতে পারবেন।`
        : `New staff "${created.name}" (${created.role}) added! They can now sign in at /admin.`
    );
    return { ok: true };
  };

  const handleToggleStaffStatus = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      staff_users: (prev.staff_users || []).map((u) =>
        u.id === id ? { ...u, status: u.status === 'active' ? 'inactive' : 'active' } : u
      )
    }));
    showToast(isBn ? 'স্টাফ অ্যাকাউন্টের স্ট্যাটাস আপডেট করা হয়েছে' : 'Staff account status updated');
  };

  const handleDeleteStaff = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      staff_users: (prev.staff_users || []).filter((u) => u.id !== id)
    }));
    showToast(isBn ? 'স্টাফ অ্যাকাউন্ট মুছে ফেলা হয়েছে' : 'Staff account deleted');
  };

  /* ----------------- Export & Backup ----------------- */
  const handleExportNetlify = async () => {
    try {
      showToast(isBn ? 'Netlify ZIP প্যাকেজ তৈরি হচ্ছে...' : 'Building Netlify ZIP package...');
      await exportNetlifyZip(data);
      showToast(isBn ? 'Netlify ZIP সফলভাবে ডাউনলোড হয়েছে!' : 'Netlify ZIP downloaded!');
    } catch (err: any) {
      alert((isBn ? 'ZIP তৈরি করতে ব্যর্থ: ' : 'ZIP export failed: ') + err.message);
    }
  };

  const handleDownloadBackup = () => {
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `terranews24-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(isBn ? 'JSON ব্যাকআপ ডাউনলোড হয়েছে' : 'JSON backup downloaded');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        const importedPosts = imported.news_posts || imported.posts;
        if (!importedPosts || !imported.settings) {
          throw new Error(isBn ? 'অবৈধ ব্যাকআপ ফাইল' : 'Invalid backup file');
        }
        onUpdateData(() => ({
          ...imported,
          posts: importedPosts,
          news_posts: importedPosts,
          settings: {
            ...imported.settings,
            customRoles: sanitizeCustomRoles(imported.settings?.customRoles),
            staffActivity: sanitizeStaffActivity(imported.settings?.staffActivity)
          }
        }));
        showToast(isBn ? 'ব্যাকআপ সফলভাবে রিস্টোর করা হয়েছে!' : 'Backup restored successfully!');
      } catch (err: any) {
        alert((isBn ? 'ব্যাকআপ রিস্টোর ব্যর্থ: ' : 'Backup restore failed: ') + err.message);
      }
    };
    reader.readAsText(file);
  };

  // Secure Staff & Admin Login Screen when logged out
  if (!currentUser) {
    return (
      <div
        id="admin-panel-overlay"
        className="fixed inset-0 z-50 overflow-y-auto bg-slate-950 flex items-center justify-center p-4"
      >
        {/* Warm background: soft sky + emerald glows over a faint dot texture */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.16),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(99,102,241,0.14),transparent_55%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(rgba(148,163,184,0.14)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl" />
          <div className="absolute -bottom-28 -right-10 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />
        </div>

        <div className="relative w-full max-w-md bg-slate-900/85 backdrop-blur-xl border border-white/10 rounded-3xl shadow-[0_30px_70px_-20px_rgba(0,0,0,0.8)] p-6 sm:p-8 text-slate-100 space-y-5 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 via-blue-500 to-emerald-400" />
          <div className="absolute top-5 right-5 flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
              aria-label="Close login"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col items-center text-center gap-3 pt-3">
            <img
              src="/assets/logo.svg"
              alt="Terra News 24"
              className="h-14 w-auto"
            />
            <div>
              <h2 className="text-xl font-bold text-white">
                {isBn ? 'অ্যাডমিন লগইন' : 'Admin Sign In'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {isBn
                  ? 'আপনার ইমেইল ও পাসওয়ার্ড দিয়ে ড্যাশবোর্ডে প্রবেশ করুন'
                  : 'Sign in with your email and password to access the dashboard'}
              </p>
            </div>
          </div>

          {loginError && (
            <div className="p-3.5 rounded-2xl bg-red-950/60 border border-red-500/40 text-red-200 text-xs font-medium leading-relaxed">
              ⚠️ {loginError}
            </div>
          )}

          {loginInfo && (
            <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-medium leading-relaxed">
              ✅ {loginInfo}
            </div>
          )}

          <form onSubmit={handleCredentialLogin} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-semibold text-slate-300 block">
                {isBn ? 'ইমেইল ঠিকানা (Email)' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  autoFocus
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="222nexoramedia@gmail.com"
                  className="w-full bg-white/5 border border-white/10 focus:border-sky-400 focus:ring-2 focus:ring-sky-500/30 rounded-2xl pl-10 pr-3 py-3 text-white placeholder-slate-500 outline-none transition"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-slate-300 block">
                {isBn ? 'পাসওয়ার্ড (Password)' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder={isBn ? 'আপনার পাসওয়ার্ড লিখুন' : 'Enter your password'}
                  className="w-full bg-white/5 border border-white/10 focus:border-sky-400 focus:ring-2 focus:ring-sky-500/30 rounded-2xl pl-10 pr-10 py-3 text-white placeholder-slate-500 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 cursor-pointer"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold py-3 px-4 rounded-2xl transition cursor-pointer shadow-lg shadow-sky-500/25"
            >
              {isBn ? 'লগইন করুন (Sign In)' : 'Sign In'}
            </button>

            <button
              type="button"
              onClick={handleSuperAdminSignup}
              className="w-full bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 font-semibold py-3 px-4 rounded-2xl transition cursor-pointer border border-sky-500/40"
            >
              {isBn
                ? 'প্রথমবার? সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি করুন'
                : 'First time? Create the Super Admin account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div id="admin-panel-overlay" className="fixed inset-0 z-50 overflow-hidden bg-slate-950/80 backdrop-blur-sm flex">
      {/* Toast popup */}
      {statusMessage && (
        <div className="fixed top-4 right-4 z-60 bg-emerald-600 text-white px-4 py-2 rounded-xl shadow-xl text-xs font-bold animate-fade-in flex items-center gap-2">
          <CheckCircle className="w-4 h-4" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Main Admin Window */}
      <div className="w-full h-full bg-slate-900 text-slate-100 flex flex-col md:flex-row overflow-hidden">
        {/* Left Sidebar Navigation (RBAC Powered) */}
        <AdminSidebar
          currentUser={currentUser}
          activeTab={activeTab}
          lang={adminLang}
          onLanguageChange={handleAdminLangChange}
          onSelectTab={(tab) => {
            if (canAccess(tab)) {
              setActiveTab(tab);
            }
          }}
          onLogout={handleLogout}
          onClose={onClose}
          counts={{
            posts: adminPosts.length,
            adProposals: adminAdProposals.length,
            pendingAdProposals,
            pendingComments: adminComments.filter((c) => c.status === 'pending').length,
            staffUsers: adminStaffUsers.length
          }}
        />

        {/* Right Main Content Panel */}
        <div className="flex-1 bg-slate-900 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {/* 1. OVERVIEW DASHBOARD */}
          {canAccess('overview') && activeTab === 'overview' && (
            <DashboardOverview
              data={data}
              activeRole={activeRole}
              allowedTabs={allowedTabs}
              canPublish={canPublishPosts}
              roleLabel={currentUser.roleLabel}
              lang={adminLang}
              onLanguageChange={handleAdminLangChange}
              onSelectTab={(tab) => {
                if (canAccess(tab)) {
                  setActiveTab(tab);
                }
              }}
              onQuickCreatePost={() => {
                setEditingPost(draftOnly ? { status: 'draft' } : { status: 'published' });
                setActiveTab('news');
              }}
              onEditPost={(post) => setEditingPost(post)}
              onExportNetlify={handleExportNetlify}
              onCloseAdmin={onClose}
            />
          )}

          {allowedTabs.length === 0 && (
            <div className="bg-slate-800/80 border border-amber-500/40 rounded-2xl p-8 text-center space-y-2 max-w-xl mx-auto my-10">
              <h2 className="text-lg font-bold text-white">
                {isBn ? 'কোনো বিভাগের অনুমতি নেই' : 'No section access'}
              </h2>
              <p className="text-xs text-slate-300">
                {isBn
                  ? 'আপনার রোলের জন্য এখনো কোনো বিভাগের দায়িত্ব নির্ধারণ করা হয়নি। Super Admin-এর সাথে যোগাযোগ করুন।'
                  : 'No sections have been assigned to your role yet. Please contact the Super Admin.'}
              </p>
            </div>
          )}

          {/* 2. NEWS POST MANAGER */}
          {canAccess('news') && activeTab === 'news' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    {isBn ? 'সংবাদ ও প্রতিবেদন ব্যবস্থাপনা' : 'News & Editorial Management'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {isBn
                      ? 'দ্বিভাষিক (বাংলা/ইংরেজি) সংবাদ রচনা, উৎস বাধ্যতামূলক ও এডিট'
                      : 'Bilingual (Bangla/English) news authoring, mandatory source & editing'}
                  </p>
                </div>
                <button
                  onClick={() => setEditingPost(draftOnly ? { status: 'draft' } : { status: 'published' })}
                  className="bg-sky-600 hover:bg-sky-500 text-white font-bold px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {draftOnly
                      ? isBn
                        ? 'নতুন ড্রাফট লিখুন'
                        : 'Write New Draft'
                      : isBn
                      ? 'নতুন সংবাদ লিখুন'
                      : 'Write New Story'}
                  </span>
                </button>
              </div>

              {draftOnly && (
                <div className="bg-amber-950/60 border border-amber-500/40 rounded-xl px-4 py-3 text-xs text-amber-200 flex items-center gap-2.5">
                  <Info className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {isBn ? (
                      <>
                        <strong className="text-amber-300">ড্রাফট মোড (Draft Only):</strong> আপনার রোলে সরাসরি পাবলিশের অনুমতি নেই, তাই প্রতিবেদন শুধুমাত্র{' '}
                        <strong>ড্রাফট (Draft)</strong> হিসেবে সেভ হবে।
                      </>
                    ) : (
                      <>
                        <strong className="text-amber-300">Draft Mode:</strong> Your role has no direct-publish
                        permission, so articles save only as <strong>Drafts</strong>.
                      </>
                    )}
                  </span>
                </div>
              )}

              {/* News Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900 text-slate-400 font-bold border-b border-slate-800">
                    <tr>
                      <th className="p-3">{isBn ? 'শিরোনাম' : 'Headline'}</th>
                      <th className="p-3">{isBn ? 'ক্যাটাগরি' : 'Category'}</th>
                      <th className="p-3">{isBn ? 'এলাকা' : 'Location'}</th>
                      <th className="p-3">{isBn ? 'উৎস' : 'Source'}</th>
                      <th className="p-3">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                      <th className="p-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {adminPosts.map((post) => (
                      <tr key={post.id} className="hover:bg-slate-900/50">
                        <td className="p-3 max-w-xs">
                          <div className="font-semibold text-white truncate">
                            {isBn ? post.title_bn : post.title_en || post.title_bn}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {isBn ? post.title_en : post.title_bn}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            {post.is_breaking && (
                              <span className="bg-red-900 text-red-200 text-[9px] px-1 py-0.5 rounded font-bold">
                                {isBn ? 'ব্রেকিং' : 'Breaking'}
                              </span>
                            )}
                            {post.is_featured && (
                              <span className="bg-amber-900 text-amber-200 text-[9px] px-1 py-0.5 rounded font-bold">
                                {isBn ? 'ফিচার্ড' : 'Featured'}
                              </span>
                            )}
                            {post.is_sponsored && (
                              <span className="bg-purple-900 text-purple-200 text-[9px] px-1 py-0.5 rounded font-bold">
                                {isBn ? 'স্পন্সরড' : 'Sponsored'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 font-medium text-slate-300">
                          {translateCategory(post.category, adminLang)}
                        </td>
                        <td className="p-3 text-slate-400">
                          {formatBilingualLocation(post.location, adminLang) ||
                            post.location.district ||
                            post.location.division}
                        </td>
                        <td className="p-3 text-slate-400">{post.source_name}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              post.status === 'published'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : 'bg-amber-950 text-amber-300 border border-amber-800'
                            }`}
                          >
                            {post.status === 'published'
                              ? isBn
                                ? 'প্রকাশিত (Published)'
                                : 'Published'
                              : isBn
                              ? 'ড্রাফট (Draft)'
                              : 'Draft'}
                          </span>
                        </td>
                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                          {canPublishPosts && post.status === 'draft' && (
                            <button
                              onClick={() => handlePublishPost(post.id)}
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              title={isBn ? 'সরাসরি পাবলিশ করুন' : 'Publish directly'}
                            >
                              <CheckCircle className="w-3 h-3" />
                              <span>{isBn ? 'পাবলিশ' : 'Publish'}</span>
                            </button>
                          )}
                          <button
                            onClick={() => setEditingPost(post)}
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-400 cursor-pointer"
                            title={isBn ? 'সম্পাদনা' : 'Edit'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {(canPublishPosts || post.status === 'draft') && (
                            <button
                              onClick={() => handleDeletePost(post.id)}
                              className="p-1.5 rounded bg-slate-800 hover:bg-red-900/50 text-red-400 cursor-pointer"
                              title={isBn ? 'মুছে ফেলুন' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. LOCAL INFO MANAGER */}
          {canAccess('ads') && activeTab === 'ads' && (
            <div className="space-y-6">
              {/* Header Title */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Megaphone className="w-5 h-5 text-sky-400" />
                    <span>
                      {isBn
                        ? 'বিজ্ঞাপন ও মনিটাইজেশন কন্ট্রোল সেন্টার'
                        : 'Ads & Monetization Control Center'}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isBn
                      ? 'Google AdSense, Adsterra ও নিজস্ব লোকাল স্পন্সর ব্যানারের জন্য সকল সেকশন ও সেটিংস'
                      : 'Configure Google AdSense, Adsterra, and local sponsor ad slots across the portal'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('ad_proposals')}
                    className="text-xs bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Inbox className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      {isBn
                        ? `প্রাপ্ত বিজ্ঞাপন প্রস্তাব (${fmt(adminAdProposals.length)})`
                        : `Ad Proposals (${fmt(adminAdProposals.length)})`}
                    </span>
                    {pendingAdProposals > 0 && (
                      <span className="bg-amber-500 text-slate-950 text-[10px] font-black px-1.5 py-0.2 rounded-full tabular-nums">
                        {fmt(pendingAdProposals)} {isBn ? 'নতুন' : 'New'}
                      </span>
                    )}
                  </button>
                  <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-3 py-1 rounded-full font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Google Ads Ready
                  </span>
                </div>
              </div>

              {/* Quick Inbox Alert inside Ads Manager if proposals exist */}
              {adminAdProposals.length > 0 && (
                <div className="bg-amber-950/30 border border-amber-500/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Inbox className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-amber-200 tabular-nums">
                        {isBn
                          ? `মোট ${fmt(adminAdProposals.length)} টি বিজ্ঞাপন প্রস্তাব পাওয়া গেছে (${fmt(pendingAdProposals)} টি অপেক্ষমাণ)`
                          : `${fmt(adminAdProposals.length)} ad proposals received (${fmt(pendingAdProposals)} pending)`}
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {isBn ? 'সর্বশেষ আবেদন:' : 'Latest inquiry:'}{' '}
                        <strong className="text-white">{adminAdProposals[0].advertiser_name}</strong> (
                        {adminAdProposals[0].phone}) — {getAdTypeLabel(adminAdProposals[0].ad_type)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ad_proposals')}
                    className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3.5 py-2 rounded-lg text-xs shrink-0 transition cursor-pointer"
                  >
                    {isBn ? 'সব প্রস্তাব দেখুন ও ম্যানেজ করুন' : 'View & Manage Proposals'}
                  </button>
                </div>
              )}

              {/* 1. MASTER GOOGLE ADSENSE CONFIGURATION CARD */}
              <div className="bg-gradient-to-br from-slate-800 via-slate-800 to-slate-850 p-5 sm:p-6 rounded-2xl border border-sky-500/30 shadow-lg space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-400/30 flex items-center justify-center font-black text-lg shrink-0">
                      G
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-white flex items-center gap-2 flex-wrap">
                        <span>
                          {isBn ? 'Google AdSense ইন্টিগ্রেশন (গুগল অ্যাড)' : 'Google AdSense Integration'}
                        </span>
                        <span className="text-[10px] bg-sky-500 text-white font-bold px-2 py-0.5 rounded-full">
                          {isBn ? 'ভবিষ্যতের জন্য প্রস্তুত' : 'Ready'}
                        </span>
                      </h3>
                      <p className="text-xs text-slate-300">
                        {isBn
                          ? 'আপনার AdSense পাবলিশার কোড বসালে সাইটের নির্ধারিত স্লটে গুগল অ্যাড স্বয়ংক্রিয়ভাবে পরিবেশিত হবে'
                          : 'Paste your AdSense publisher client ID to automatically serve ads in configured slots'}
                      </p>
                    </div>
                  </div>

                  {/* Enable Switch */}
                  <label className="flex items-center gap-2 cursor-pointer bg-slate-900/80 px-3 py-2 rounded-xl border border-slate-700 hover:border-sky-500 transition">
                    <input
                      type="checkbox"
                      checked={data.ads.google_adsense?.enabled || false}
                      onChange={(e) =>
                        onUpdateData((prev) => ({
                          ...prev,
                          ads: {
                            ...prev.ads,
                            google_adsense: {
                              ...prev.ads.google_adsense!,
                              enabled: e.target.checked
                            }
                          }
                        }))
                      }
                      className="w-4 h-4 text-sky-500 rounded cursor-pointer"
                    />
                    <span className="text-xs font-bold text-white">
                      {data.ads.google_adsense?.enabled
                        ? isBn
                          ? 'অ্যাডসেন্স চালু'
                          : 'AdSense Enabled'
                        : isBn
                        ? 'অ্যাডসেন্স বন্ধ'
                        : 'AdSense Disabled'}
                    </span>
                  </label>
                </div>

                {/* Google Config Inputs Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-700/80 text-xs">
                  {/* Client ID */}
                  <div className="md:col-span-2 space-y-1">
                    <label className="font-semibold text-slate-300 flex items-center gap-1.5">
                      <span>
                        {isBn ? 'পাবলিশার ক্লায়েন্ট আইডি (Publisher Client ID):' : 'Publisher Client ID:'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-normal">(e.g. ca-pub-XXXXXXXXXXXXXXXX)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="ca-pub-1234567890123456"
                      value={data.ads.google_adsense?.client_id || ''}
                      onChange={(e) =>
                        onUpdateData((prev) => ({
                          ...prev,
                          ads: {
                            ...prev.ads,
                            google_adsense: {
                              ...prev.ads.google_adsense!,
                              client_id: e.target.value.trim()
                            }
                          }
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-white font-mono text-xs focus:border-sky-500 focus:outline-hidden"
                    />
                    <p className="text-[11px] text-slate-400">
                      {isBn
                        ? 'গুগল অ্যাডসেন্স অ্যাকাউন্ট অনুমোদন পাওয়ার পর আপনার পাবলিশার আইডিটি এখানে পেস্ট করবেন।'
                        : 'Paste your Publisher ID here after Google AdSense approval.'}
                    </p>
                  </div>

                  {/* Options */}
                  <div className="space-y-3">
                    <label className="font-semibold text-slate-300 block">
                      {isBn ? 'অন্যান্য অপশন:' : 'Additional Options:'}
                    </label>
                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.ads.google_adsense?.auto_ads ?? false}
                        onChange={(e) =>
                          onUpdateData((prev) => ({
                            ...prev,
                            ads: {
                              ...prev.ads,
                              google_adsense: {
                                ...prev.ads.google_adsense!,
                                auto_ads: e.target.checked
                              }
                            }
                          }))
                        }
                        className="rounded text-sky-500"
                      />
                      <span>{isBn ? 'অটো অ্যাডস (Auto Ads Script)' : 'Auto Ads Script'}</span>
                    </label>

                    <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.ads.google_adsense?.test_mode ?? true}
                        onChange={(e) =>
                          onUpdateData((prev) => ({
                            ...prev,
                            ads: {
                              ...prev.ads,
                              google_adsense: {
                                ...prev.ads.google_adsense!,
                                test_mode: e.target.checked
                              }
                            }
                          }))
                        }
                        className="rounded text-sky-500"
                      />
                      <span>
                        {isBn ? 'টেস্ট / প্রিভিউ মোড (প্লেসহোল্ডার প্রদর্শন)' : 'Test / Preview Mode'}
                      </span>
                    </label>
                  </div>
                </div>

                {/* Google AdSense Guidance Banner */}
                <div className="bg-sky-950/40 border border-sky-800/60 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-sky-200">
                  <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-bold text-white block">
                      {isBn ? 'কীভাবে গুগল অ্যাড চালু করবেন?' : 'How to activate Google AdSense?'}
                    </span>
                    <p className="text-[11px] text-sky-200/90 leading-relaxed">
                      {isBn ? (
                        <>
                          ১. আপনার ডোমেইন দিয়ে Google AdSense-এ আবেদন করুন (আমাদের সাইটে প্রাইভেসি পলিসি, শর্তাবলি ও কন্টাক্ট পেজ যুক্ত থাকায় আবেদন দ্রুত অনুমোদিত হবে)।
                          <br />
                          ২. অনুমোদন পেলে আপনার <strong>পাবলিশার ক্লায়েন্ট আইডি</strong> উপরে বসান এবং নিচের সেকশনগুলো থেকে{' '}
                          <strong>&apos;গুগল অ্যাডসেন্স&apos;</strong> সিলেক্ট করে স্লট আইডি দিয়ে দিন।
                        </>
                      ) : (
                        <>
                          1. Apply to Google AdSense using your domain (Privacy Policy, Terms, and Contact pages are already integrated).
                          <br />
                          2. Once approved, enter your <strong>Publisher Client ID</strong> above and select{' '}
                          <strong>Google AdSense</strong> on any slot below with its Slot ID.
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. ALL BANNER SLOTS SECTION */}
              <div>
                <h3 className="text-base font-bold text-white mb-3 flex items-center justify-between flex-wrap gap-2">
                  <span>
                    {isBn
                      ? 'বিজ্ঞাপন সেকশন ও স্লটসমূহ (Banner, Sidebar & Slide-Up Ad Slots)'
                      : 'Ad Placements & Slots (Banner, Sidebar & Slide-Up)'}
                  </span>
                  <span className="text-xs text-slate-400 font-normal">
                    {isBn ? 'মোট ১৩টি ভিজ্যুয়াল ও পোর্টাল অ্যাড সেকশন' : '13 Visual & Portal Ad Placements'}
                  </span>
                </h3>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {[
                    {
                      key: 'banner_728' as const,
                      titleBn: '১. হেডার ব্যানার (Header Top)',
                      titleEn: '1. Header Top Banner',
                      sizeLabel: isBn ? '728x90 বা রেসপনসিভ' : '728x90 / Responsive',
                      defaultAdsterraFormat: '728x90' as const,
                      descBn: 'সাইটের মূল হেডারের ঠিক ডানপাশে বা ওপরে প্রদর্শিত হয়।',
                      descEn: 'Displayed beside or above the main portal header.'
                    },
                    {
                      key: 'sidebar_300' as const,
                      titleBn: '২. সাইডবার ব্যানার ১ (Main Sidebar Top)',
                      titleEn: '2. Main Sidebar Banner 1',
                      sizeLabel: isBn ? '300x250 বর্গাকার' : '300x250 Rectangle',
                      defaultAdsterraFormat: '300x250' as const,
                      descBn: 'মেইন সাইডবারে জনপ্রিয় সংবাদের ঠিক নিচে প্রদর্শিত হয়।',
                      descEn: 'Displayed below Popular Stories in the main sidebar.'
                    },
                    {
                      key: 'in_article' as const,
                      titleBn: '৩. খবরের ভেতরের মাঝখানে (In-Article Middle)',
                      titleEn: '3. In-Article Middle Banner',
                      sizeLabel: isBn ? '728x90 বা ফ্লুইড' : '728x90 / Fluid',
                      defaultAdsterraFormat: '728x90' as const,
                      descBn: 'প্রতিটি সংবাদের মূল প্রতিবেদনের মাঝখানে প্রদর্শিত হয়।',
                      descEn: 'Displayed inside the body of full article pages.'
                    },
                    {
                      key: 'home_middle' as const,
                      titleBn: '৪. হোমপেজ সেকশন ব্যানার (Between Sections)',
                      titleEn: '4. Homepage Middle Banner',
                      sizeLabel: isBn ? '970x90 বা 728x90' : '970x90 / 728x90',
                      defaultAdsterraFormat: '728x90' as const,
                      descBn: 'হোমপেজের মূল সংবাদ গ্রিড এবং ব্যবসা ডিরেক্টরির মধ্যবর্তী স্থানে প্রদর্শিত হয়।',
                      descEn: 'Displayed between the Latest News grid and the category sections.'
                    },
                    {
                      key: 'local_info_top' as const,
                      titleBn: '৫. নাগরিক সেবা ব্যানার (Civic Info Hub)',
                      titleEn: '5. Homepage Section Banner',
                      sizeLabel: isBn ? '728x90 বা রেসপনসিভ' : '728x90 / Responsive',
                      defaultAdsterraFormat: '728x90' as const,
                      descBn: 'নাগরিক সেবা কেন্দ্রের ঠিক ওপরে স্পন্সর বা অ্যাড প্রদর্শিত হয়।',
                      descEn: 'Reserved homepage banner slot (currently not placed on the page).'
                    },
                    {
                      key: 'footer_banner' as const,
                      titleBn: '৬. ফুটার ব্যানার (Footer Top)',
                      titleEn: '6. Footer Top Banner',
                      sizeLabel: isBn ? '728x90 বা 970x90' : '728x90 / 970x90',
                      defaultAdsterraFormat: '728x90' as const,
                      descBn: 'ফুটারের ঠিক ওপরে পুরো প্রস্থ জুড়ে প্রদর্শিত হয়।',
                      descEn: 'Full-width banner placed right above the site footer.'
                    },
                    {
                      key: 'sidebar_secondary' as const,
                      titleBn: '৭. সাইডবার ব্যানার ২ (Main Sidebar Bottom)',
                      titleEn: '7. Main Sidebar Banner 2',
                      sizeLabel: '300x250 / 300x600',
                      defaultAdsterraFormat: '300x250' as const,
                      descBn: 'মেইন সাইডবারের নিচের অংশে দ্বিতীয় সাইডবার বিজ্ঞাপন হিসেবে প্রদর্শিত হয়।',
                      descEn: 'Secondary banner in the lower half of the main sidebar.'
                    },
                    {
                      key: 'portal_left_sidebar' as const,
                      titleBn: '৮. পোর্টাল বাম সাইডবার (Portal Left Rail)',
                      titleEn: '8. Portal Left Skyscraper Rail',
                      sizeLabel: isBn ? '160x600 স্কাইস্ক্র্যাপার' : '160x600 Skyscraper',
                      defaultAdsterraFormat: '160x600' as const,
                      descBn: 'পোর্টালের বাম পাশে (ডেস্কটপে ফ্লোটিং লেফট সাইডবার) প্রদর্শিত হয়।',
                      descEn: 'Floating left rail displayed on wide desktop viewports.'
                    },
                    {
                      key: 'portal_right_sidebar' as const,
                      titleBn: '৯. পোর্টাল ডান সাইডবার (Portal Right Rail)',
                      titleEn: '9. Portal Right Skyscraper Rail',
                      sizeLabel: isBn ? '160x600 স্কাইস্ক্র্যাপার' : '160x600 Skyscraper',
                      defaultAdsterraFormat: '160x600' as const,
                      descBn: 'পোর্টালের ডান পাশে (ডেস্কটপে ফ্লোটিং রাইট সাইডবার) প্রদর্শিত হয়।',
                      descEn: 'Floating right rail displayed on wide desktop viewports.'
                    },
                    {
                      key: 'news_grid_middle' as const,
                      titleBn: '১০. খবরের তালিকার মাঝখানে (In-Feed News Grid)',
                      titleEn: '10. In-Feed News Grid Banner',
                      sizeLabel: isBn ? '728x90 ইন-ফিড' : '728x90 In-Feed',
                      defaultAdsterraFormat: '728x90' as const,
                      descBn: 'হোমপেজের সাম্প্রতিক খবরের কার্ডগুলোর মাঝখানে মাঝখানে প্রদর্শিত হয়।',
                      descEn: 'Inserted mid-feed between recent news story cards.'
                    },
                    {
                      key: 'featured_bottom' as const,
                      titleBn: '১১. প্রধান খবরের নিচে ব্যানার (Below Featured)',
                      titleEn: '11. Below Featured News Banner',
                      sizeLabel: isBn ? '970x90 বা 728x90' : '970x90 / 728x90',
                      defaultAdsterraFormat: '728x90' as const,
                      descBn: 'শীর্ষ খবরের ঠিক নিচে এবং নাগরিক সেবা কেন্দ্রের আগে প্রদর্শিত হয়।',
                      descEn: 'Displayed below Top Headlines, before the Latest News grid.'
                    },
                    {
                      key: 'article_bottom' as const,
                      titleBn: '১২. খবরের শেষের ব্যানার (Article Bottom)',
                      titleEn: '12. Article Bottom Banner',
                      sizeLabel: isBn ? '728x90 বা ফ্লুইড' : '728x90 / Fluid',
                      defaultAdsterraFormat: '728x90' as const,
                      descBn: 'সংবাদের উৎস বক্সের নিচে ও সম্পর্কিত খবরের আগে প্রদর্শিত হয়।',
                      descEn: 'Displayed below the article source box before related stories.'
                    },
                    {
                      key: 'bottom_sticky' as const,
                      titleBn: '১৩. নিচে থেকে আপ হওয়া স্লাইড-আপ অ্যাড (Bottom Sticky)',
                      titleEn: '13. Bottom Slide-Up Sticky Ad',
                      sizeLabel: '728x90 / 320x50',
                      defaultAdsterraFormat: '728x90' as const,
                      descBn: 'স্ক্রিনের নিচ থেকে স্লাইড হয়ে ওপরে ওঠে (বন্ধ করার বাটনসহ)।',
                      descEn: 'Dismissible sticky ad bar sliding up from the bottom edge.'
                    }
                  ].map((slotInfo) => {
                    const slotData = data.ads[slotInfo.key] || {
                      enabled: false,
                      ad_provider: 'local',
                      code: '',
                      google_slot_id: '',
                      google_ad_format: 'horizontal',
                      adsterra_format: slotInfo.defaultAdsterraFormat
                    };
                    const provider = slotData.ad_provider || (slotData.google_slot_id ? 'google_adsense' : 'local');

                    const updateSlot = (partial: any) => {
                      onUpdateData((prev) => ({
                        ...prev,
                        ads: {
                          ...prev.ads,
                          [slotInfo.key]: {
                            ...(prev.ads[slotInfo.key] || {}),
                            ...partial
                          }
                        }
                      }));
                    };

                    return (
                      <div
                        key={slotInfo.key}
                        className={`bg-slate-800 rounded-xl border p-4 sm:p-5 text-xs transition duration-200 flex flex-col justify-between ${
                          slotData.enabled ? 'border-slate-650 shadow-md' : 'border-slate-700/60 opacity-80'
                        }`}
                      >
                        <div className="space-y-3.5">
                          {/* Card Header with Toggle */}
                          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-700/80">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-bold text-sm text-white">
                                  {isBn ? slotInfo.titleBn : slotInfo.titleEn}
                                </h4>
                                <span className="text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded font-mono">
                                  {slotInfo.sizeLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                {isBn ? slotInfo.descBn : slotInfo.descEn}
                              </p>
                            </div>

                            <label className="flex items-center gap-1.5 cursor-pointer shrink-0">
                              <input
                                type="checkbox"
                                checked={slotData.enabled}
                                onChange={(e) => updateSlot({ enabled: e.target.checked })}
                                className="w-4 h-4 text-sky-500 rounded cursor-pointer"
                              />
                              <span
                                className={`text-[11px] font-bold ${
                                  slotData.enabled ? 'text-emerald-400' : 'text-slate-500'
                                }`}
                              >
                                {slotData.enabled
                                  ? isBn
                                    ? 'চালু'
                                    : 'Active'
                                  : isBn
                                  ? 'বন্ধ'
                                  : 'Off'}
                              </span>
                            </label>
                          </div>

                          {/* Provider Selector Tabs */}
                          <div>
                            <label className="text-slate-400 font-semibold block mb-1.5">
                              {isBn ? 'বিজ্ঞাপনের ধরন নির্বাচন করুন:' : 'Select Ad Provider:'}
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-900 p-1 rounded-lg border border-slate-700/80">
                              <button
                                type="button"
                                onClick={() => updateSlot({ ad_provider: 'local' })}
                                className={`py-1.5 px-2 rounded font-semibold text-[11px] transition text-center cursor-pointer ${
                                  provider === 'local'
                                    ? 'bg-sky-600 text-white shadow-xs'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {isBn ? '🔹 লোকাল স্পন্সর' : '🔹 Local Sponsor'}
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSlot({ ad_provider: 'google_adsense' })}
                                className={`py-1.5 px-2 rounded font-semibold text-[11px] transition text-center cursor-pointer ${
                                  provider === 'google_adsense'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {isBn ? '🟢 গুগল অ্যাডস' : '🟢 Google Ads'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSlot({
                                    ad_provider: 'adsterra',
                                    adsterra_format: slotData.adsterra_format || slotInfo.defaultAdsterraFormat
                                  })
                                }
                                className={`py-1.5 px-2 rounded font-semibold text-[11px] transition text-center cursor-pointer ${
                                  provider === 'adsterra'
                                    ? 'bg-purple-600 text-white shadow-xs'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {isBn ? '🟣 অ্যাডস্টেরা' : '🟣 Adsterra'}
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSlot({ ad_provider: 'custom_script' })}
                                className={`py-1.5 px-2 rounded font-semibold text-[11px] transition text-center cursor-pointer ${
                                  provider === 'custom_script'
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {isBn ? '🔶 কাস্টম কোড' : '🔶 Custom Code'}
                              </button>
                            </div>
                          </div>

                          {/* OPTION 1: GOOGLE ADSENSE DETAILS */}
                          {provider === 'google_adsense' && (
                            <div className="space-y-3 bg-slate-900/60 p-3 rounded-lg border border-emerald-500/30">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-emerald-400 font-bold flex items-center gap-1">
                                  <Sparkles className="w-3 h-3" />
                                  Google AdSense Slot Configuration
                                </span>
                                <span className="text-slate-400">
                                  {data.ads.google_adsense?.client_id
                                    ? `ID: ${data.ads.google_adsense.client_id.slice(0, 10)}...`
                                    : isBn
                                    ? '⚠️ উপরে ক্লায়েন্ট আইডি দিন'
                                    : '⚠️ Set Client ID above'}
                                </span>
                              </div>

                              <div>
                                <label className="text-slate-400 block mb-1">
                                  {isBn ? 'গুগল অ্যাড স্লট আইডি (Slot ID):' : 'Google Ad Slot ID:'}
                                </label>
                                <input
                                  type="text"
                                  placeholder={isBn ? 'যেমন: 8923412567' : 'e.g. 8923412567'}
                                  value={slotData.google_slot_id || ''}
                                  onChange={(e) => updateSlot({ google_slot_id: e.target.value.trim() })}
                                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white font-mono text-xs focus:border-emerald-500 focus:outline-hidden"
                                />
                                <p className="text-[10px] text-slate-500 mt-1">
                                  {isBn
                                    ? 'আপনার Google AdSense ড্যাশবোর্ডে অ্যাড ইউনিট তৈরি করে তার Slot ID-টি দিন।'
                                    : 'Create an ad unit in Google AdSense and enter its Slot ID.'}
                                </p>
                              </div>

                              <div>
                                <label className="text-slate-400 block mb-1">
                                  {isBn ? 'অ্যাড ফরম্যাট (Ad Format):' : 'Ad Format:'}
                                </label>
                                <select
                                  value={slotData.google_ad_format || 'auto'}
                                  onChange={(e) => updateSlot({ google_ad_format: e.target.value as any })}
                                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-xs"
                                >
                                  <option value="auto">
                                    {isBn ? 'Auto Responsive (রেসপনসিভ - সব ডিভাইসের জন্য)' : 'Auto Responsive'}
                                  </option>
                                  <option value="horizontal">
                                    {isBn ? 'Horizontal (অনুভূমিক ব্যানার 728x90)' : 'Horizontal Banner (728x90)'}
                                  </option>
                                  <option value="rectangle">
                                    {isBn ? 'Rectangle (বর্গাকার ব্যানার 300x250)' : 'Rectangle Banner (300x250)'}
                                  </option>
                                  <option value="vertical">
                                    {isBn ? 'Vertical (লম্বা সাইডবার 160x600)' : 'Vertical Skyscraper (160x600)'}
                                  </option>
                                </select>
                              </div>
                            </div>
                          )}

                          {/* OPTION 2: ADSTERRA DETAILS */}
                          {provider === 'adsterra' && (
                            <div className="space-y-3 bg-slate-900/60 p-3 rounded-lg border border-purple-500/40">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-purple-400 font-bold flex items-center gap-1">
                                  <Zap className="w-3.5 h-3.5" />
                                  Adsterra Banner / Script Configuration
                                </span>
                                <span className="text-[10px] bg-purple-950/90 text-purple-300 px-1.5 py-0.5 rounded font-mono border border-purple-700/50">
                                  {slotData.adsterra_format || slotInfo.defaultAdsterraFormat}
                                </span>
                              </div>

                              <div>
                                <label className="text-slate-400 block mb-1">
                                  {isBn ? 'Adsterra অ্যাড ফরম্যাট (Format):' : 'Adsterra Ad Format:'}
                                </label>
                                <select
                                  value={slotData.adsterra_format || slotInfo.defaultAdsterraFormat}
                                  onChange={(e) => updateSlot({ adsterra_format: e.target.value as any })}
                                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-xs focus:border-purple-500 focus:outline-hidden"
                                >
                                  <option value="728x90">Banner 728x90 (Leaderboard)</option>
                                  <option value="300x250">Banner 300x250 (Medium Rectangle)</option>
                                  <option value="160x600">Banner 160x600 (Sidebar Skyscraper)</option>
                                  <option value="320x50">Banner 320x50 (Mobile / Sticky Bottom)</option>
                                  <option value="468x60">Banner 468x60 (Full Banner)</option>
                                  <option value="native">Native Banner</option>
                                  <option value="direct_link">Direct Link</option>
                                </select>
                              </div>

                              <div>
                                <label className="text-slate-400 block mb-1 flex items-center justify-between">
                                  <span>
                                    {isBn
                                      ? 'Adsterra ব্যানার / স্ক্রিপ্ট কোড (<script>):'
                                      : 'Adsterra Banner / Script Code (<script>):'}
                                  </span>
                                  <span className="text-[10px] text-purple-400 font-mono">atOptions / invoke.js</span>
                                </label>
                                <textarea
                                  rows={3}
                                  placeholder={'<script type="text/javascript">\n  atOptions = { ... };\n</script>\n<script src="...invoke.js"></script>'}
                                  value={slotData.code || ''}
                                  onChange={(e) => updateSlot({ code: e.target.value })}
                                  className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white font-mono text-xs focus:border-purple-500 focus:outline-hidden"
                                />
                              </div>

                              <div>
                                <label className="text-slate-400 block mb-1">
                                  {isBn
                                    ? 'অথবা Adsterra Direct Link URL (ঐচ্ছিক):'
                                    : 'Or Adsterra Direct Link URL (Optional):'}
                                </label>
                                <input
                                  type="text"
                                  placeholder="https://www.highrevenuegate.com/..."
                                  value={slotData.adsterra_direct_link || ''}
                                  onChange={(e) => updateSlot({ adsterra_direct_link: e.target.value.trim() })}
                                  className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white font-mono text-xs focus:border-purple-500 focus:outline-hidden"
                                />
                              </div>
                            </div>
                          )}

                          {/* OPTION 3: LOCAL SPONSOR DETAILS */}
                          {provider === 'local' && (
                            <div className="space-y-2.5 bg-slate-900/40 p-3 rounded-lg border border-slate-700/60">
                              <div>
                                <label className="text-slate-400 block mb-1">
                                  {isBn
                                    ? 'স্পন্সর প্রতিষ্ঠানের নাম / শিরোনাম:'
                                    : 'Sponsor Organization / Title:'}
                                </label>
                                <input
                                  type="text"
                                  placeholder={
                                    isBn
                                      ? 'যেমন: সিটি ডায়াগনস্টিক সেন্টার - বিশেষ ২০% ছাড়'
                                      : 'e.g. City Diagnostic Center - 20% Off'
                                  }
                                  value={slotData.local_sponsor?.title || ''}
                                  onChange={(e) =>
                                    updateSlot({
                                      local_sponsor: {
                                        ...(slotData.local_sponsor || { link: '', start_date: '', end_date: '' }),
                                        title: e.target.value,
                                        image_url: slotData.local_sponsor?.image_url || ''
                                      }
                                    })
                                  }
                                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-xs"
                                />
                              </div>

                              <div>
                                <label className="text-slate-400 block mb-1">
                                  {isBn ? 'ব্যানার ইমেজ লিংক (Image URL):' : 'Banner Image URL:'}
                                </label>
                                <input
                                  type="text"
                                  placeholder="https://images.unsplash.com/..."
                                  value={slotData.local_sponsor?.image_url || ''}
                                  onChange={(e) =>
                                    updateSlot({
                                      local_sponsor: {
                                        ...(slotData.local_sponsor || { title: '', start_date: '', end_date: '' }),
                                        image_url: e.target.value,
                                        link: slotData.local_sponsor?.link || ''
                                      }
                                    })
                                  }
                                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-xs"
                                />
                              </div>

                              <div>
                                <label className="text-slate-400 block mb-1">
                                  {isBn ? 'ক্লিক গন্তব্য লিংক (Destination Link):' : 'Destination Link:'}
                                </label>
                                <input
                                  type="text"
                                  placeholder={
                                    isBn
                                      ? 'https://facebook.com/mybusiness বা ওয়েবসাইট লিংক'
                                      : 'https://facebook.com/mybusiness or website URL'
                                  }
                                  value={slotData.local_sponsor?.link || ''}
                                  onChange={(e) =>
                                    updateSlot({
                                      local_sponsor: {
                                        ...(slotData.local_sponsor || { title: '', image_url: '', start_date: '', end_date: '' }),
                                        link: e.target.value
                                      }
                                    })
                                  }
                                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-xs"
                                />
                              </div>

                              {/* Live Image Preview */}
                              {slotData.local_sponsor?.image_url && (
                                <div className="mt-2 pt-2 border-t border-slate-800 flex items-center gap-3">
                                  <img
                                    src={slotData.local_sponsor.image_url}
                                    alt="Preview"
                                    className="w-16 h-10 object-cover rounded border border-slate-700 shrink-0"
                                  />
                                  <div className="truncate text-[11px] text-slate-300">
                                    <span className="text-slate-500 block text-[10px]">
                                      {isBn ? 'লাইভ প্রিভিউ:' : 'Live Preview:'}
                                    </span>
                                    {slotData.local_sponsor.title || (isBn ? 'শিরোনাম নেই' : 'Untitled')}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* OPTION 4: CUSTOM CODE */}
                          {provider === 'custom_script' && (
                            <div className="space-y-2 bg-slate-900/60 p-3 rounded-lg border border-amber-500/30">
                              <label className="text-slate-400 block mb-1 flex items-center justify-between">
                                <span>
                                  {isBn ? 'কাস্টম HTML / JavaScript স্ক্রিপ্ট কোড:' : 'Custom HTML / JS Script Code:'}
                                </span>
                                <span className="text-[10px] text-amber-400 font-mono">&lt;script&gt; / &lt;ins&gt;</span>
                              </label>
                              <textarea
                                rows={3}
                                placeholder={
                                  isBn
                                    ? '<!-- Ezoic, PropellerAds বা অন্য যেকোনো কাস্টম HTML/JS কোড এখানে পেস্ট করুন -->'
                                    : '<!-- Paste Ezoic, PropellerAds or custom HTML/JS ad code here -->'
                                }
                                value={slotData.code || ''}
                                onChange={(e) => updateSlot({ code: e.target.value })}
                                className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white font-mono text-xs focus:border-amber-500 focus:outline-hidden"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. ADSTERRA POPUNDER, SOCIAL BAR & NATIVE FLOATING ADS */}
              <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700 space-y-4">
                <h3 className="font-bold text-base text-white flex items-center gap-2">
                  <Code className="w-4 h-4 text-purple-400" />
                  <span>
                    {isBn
                      ? 'Adsterra ফ্লোটিং, পপ-আন্ডার ও নেটিভ স্ক্রিপ্টস'
                      : 'Adsterra Floating, Popunder & Native Scripts'}
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  {isBn
                    ? 'Adsterra-এর Popunder, Social Bar (ভাসমান বিজ্ঞাপন) এবং Native Banner কোড এখানে পেস্ট করে সরাসরি চালু/বন্ধ করতে পারবেন।'
                    : 'Paste Adsterra Popunder, Social Bar, and Native Banner scripts below to toggle them on/off.'}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  {/* Popunder Slot */}
                  <div className="bg-slate-900/70 p-4 rounded-xl border border-slate-700/80 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">
                        {isBn ? 'Adsterra Popunder স্ক্রিপ্ট' : 'Adsterra Popunder Script'}
                      </span>
                      <input
                        type="checkbox"
                        checked={data.ads.popunder?.enabled || false}
                        onChange={(e) =>
                          onUpdateData((prev) => ({
                            ...prev,
                            ads: {
                              ...prev.ads,
                              popunder: {
                                ...prev.ads.popunder,
                                enabled: e.target.checked
                              }
                            }
                          }))
                        }
                        className="w-4 h-4 text-sky-500 rounded cursor-pointer"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={data.ads.popunder?.code || ''}
                      onChange={(e) =>
                        onUpdateData((prev) => ({
                          ...prev,
                          ads: {
                            ...prev.ads,
                            popunder: {
                              ...prev.ads.popunder,
                              code: e.target.value
                            }
                          }
                        }))
                      }
                      placeholder="<!-- Popunder script code here -->"
                      className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-white font-mono text-xs focus:border-purple-500 focus:outline-hidden"
                    />
                  </div>

                  {/* Social Bar Slot */}
                  <div className="bg-slate-900/70 p-4 rounded-xl border border-slate-700/80 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">
                        {isBn ? 'Adsterra Social Bar স্ক্রিপ্ট' : 'Adsterra Social Bar Script'}
                      </span>
                      <input
                        type="checkbox"
                        checked={data.ads.social_bar?.enabled || false}
                        onChange={(e) =>
                          onUpdateData((prev) => ({
                            ...prev,
                            ads: {
                              ...prev.ads,
                              social_bar: {
                                ...prev.ads.social_bar,
                                enabled: e.target.checked
                              }
                            }
                          }))
                        }
                        className="w-4 h-4 text-sky-500 rounded cursor-pointer"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={data.ads.social_bar?.code || ''}
                      onChange={(e) =>
                        onUpdateData((prev) => ({
                          ...prev,
                          ads: {
                            ...prev.ads,
                            social_bar: {
                              ...prev.ads.social_bar,
                              code: e.target.value
                            }
                          }
                        }))
                      }
                      placeholder="<!-- Social bar script code here -->"
                      className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-white font-mono text-xs focus:border-purple-500 focus:outline-hidden"
                    />
                  </div>

                  {/* Native Banner Slot */}
                  <div className="bg-slate-900/70 p-4 rounded-xl border border-slate-700/80 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">Adsterra Native Banner</span>
                      <input
                        type="checkbox"
                        checked={data.ads.native_banner?.enabled || false}
                        onChange={(e) =>
                          onUpdateData((prev) => ({
                            ...prev,
                            ads: {
                              ...prev.ads,
                              native_banner: {
                                ...prev.ads.native_banner,
                                ad_provider: 'adsterra',
                                enabled: e.target.checked
                              }
                            }
                          }))
                        }
                        className="w-4 h-4 text-sky-500 rounded cursor-pointer"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={data.ads.native_banner?.code || ''}
                      onChange={(e) =>
                        onUpdateData((prev) => ({
                          ...prev,
                          ads: {
                            ...prev.ads,
                            native_banner: {
                              ...prev.ads.native_banner,
                              ad_provider: 'adsterra',
                              code: e.target.value
                            }
                          }
                        }))
                      }
                      placeholder="<!-- Native banner script & container div -->"
                      className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-white font-mono text-xs focus:border-purple-500 focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5B. AD PROPOSALS & INQUIRIES INBOX */}
          {canAccess('ad_proposals') && activeTab === 'ad_proposals' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Inbox className="w-5 h-5 text-amber-400" />
                    <span>{isBn ? 'বিজ্ঞাপন আবেদন ও প্রস্তাবসমূহ (Ad Proposals)' : 'Ad Proposals & Booking Inquiries'}</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isBn
                      ? 'সাইটের “বিজ্ঞাপন দিন” ফর্ম থেকে পাঠানো সকল বিজ্ঞাপন প্রস্তাব ও বুকিং অনুরোধ এখানে সংরক্ষিত থাকে'
                      : 'All ad proposals and slot booking requests submitted from the portal are listed here'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('ads')}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                >
                  {isBn ? '← অ্যাড স্লট ম্যানেজারে ফিরুন' : '← Back to Ad Slot Manager'}
                </button>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {[
                  { id: 'all' as const, label: isBn ? `সকল (${fmt(adminAdProposals.length)})` : `All (${fmt(adminAdProposals.length)})` },
                  { id: 'pending' as const, label: isBn ? `অপেক্ষমাণ (${fmt(adminAdProposals.filter((p) => p.status === 'pending').length)})` : `Pending (${fmt(adminAdProposals.filter((p) => p.status === 'pending').length)})` },
                  { id: 'contacted' as const, label: isBn ? `যোগাযোগ হয়েছে (${fmt(adminAdProposals.filter((p) => p.status === 'contacted').length)})` : `Contacted (${fmt(adminAdProposals.filter((p) => p.status === 'contacted').length)})` },
                  { id: 'approved' as const, label: isBn ? `অনুমোদিত (${fmt(adminAdProposals.filter((p) => p.status === 'approved').length)})` : `Approved (${fmt(adminAdProposals.filter((p) => p.status === 'approved').length)})` },
                  { id: 'rejected' as const, label: isBn ? `বাতিল (${fmt(adminAdProposals.filter((p) => p.status === 'rejected').length)})` : `Rejected (${fmt(adminAdProposals.filter((p) => p.status === 'rejected').length)})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAdProposalFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                      adProposalFilter === f.id
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Proposals List */}
              {adminAdProposals.filter((p) => adProposalFilter === 'all' || p.status === adProposalFilter).length === 0 ? (
                <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-10 text-center space-y-2">
                  <Inbox className="w-10 h-10 text-slate-500 mx-auto" />
                  <div className="text-sm font-bold text-slate-300">
                    {isBn ? 'কোনো বিজ্ঞাপন প্রস্তাব পাওয়া যায়নি' : 'No ad proposals found'}
                  </div>
                  <p className="text-xs text-slate-400">
                    {isBn
                      ? 'পোর্টালের “বিজ্ঞাপন দিন” ফর্ম থেকে কেউ নতুন আবেদন করলে তা এখানে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।'
                      : 'New inquiries submitted from the portal "Advertise With Us" form will automatically appear here.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {adminAdProposals
                    .filter((p) => adProposalFilter === 'all' || p.status === adProposalFilter)
                    .map((prop) => {
                      const statusConfig = {
                        pending: { label: isBn ? 'অপেক্ষমাণ' : 'Pending', cls: 'bg-amber-900/80 text-amber-200 border border-amber-500/40' },
                        contacted: { label: isBn ? 'যোগাযোগ হয়েছে' : 'Contacted', cls: 'bg-sky-900/80 text-sky-200 border border-sky-500/40' },
                        approved: { label: isBn ? 'অনুমোদিত' : 'Approved', cls: 'bg-emerald-900/80 text-emerald-200 border border-emerald-500/40' },
                        rejected: { label: isBn ? 'বাতিল' : 'Rejected', cls: 'bg-red-900/80 text-red-200 border border-red-500/40' }
                      }[prop.status];

                      return (
                        <div
                          key={prop.id}
                          className="p-4 sm:p-5 bg-slate-800 rounded-xl border border-slate-700 text-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-white">{prop.advertiser_name}</span>
                              <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${statusConfig.cls}`}>
                                {statusConfig.label}
                              </span>
                              <span className="text-[10px] bg-slate-900 text-sky-300 border border-slate-700 px-2 py-0.5 rounded font-semibold">
                                {getAdTypeLabel(prop.ad_type)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-4 text-slate-300">
                              <a
                                href={`tel:${prop.phone}`}
                                className="flex items-center gap-1.5 text-emerald-400 hover:underline font-semibold"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>{prop.phone}</span>
                              </a>
                              <span className="flex items-center gap-1 text-slate-400">
                                <Clock className="w-3.5 h-3.5" />
                                <span>{new Date(prop.created_at).toLocaleString(isBn ? 'bn-BD' : 'en-US')}</span>
                              </span>
                            </div>

                            {prop.notes && (
                              <p className="text-slate-300 bg-slate-900/70 border border-slate-700/80 rounded-lg p-2.5 mt-1">
                                <span className="text-slate-400 font-semibold">
                                  {isBn ? 'নোট/বিস্তারিত: ' : 'Notes / Details: '}
                                </span>
                                {prop.notes}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {prop.status !== 'contacted' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateAdProposalStatus(prop.id, 'contacted')}
                                className="bg-sky-600 hover:bg-sky-500 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                              >
                                {isBn ? 'যোগাযোগ হয়েছে' : 'Mark Contacted'}
                              </button>
                            )}
                            {prop.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateAdProposalStatus(prop.id, 'approved')}
                                className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                              >
                                {isBn ? 'অনুমোদন' : 'Approve'}
                              </button>
                            )}
                            {prop.status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateAdProposalStatus(prop.id, 'rejected')}
                                className="bg-amber-600 hover:bg-amber-500 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                              >
                                {isBn ? 'বাতিল' : 'Reject'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteAdProposal(prop.id)}
                              className="bg-red-600 hover:bg-red-500 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isBn ? 'ডিলিট' : 'Delete'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* 5C. COMMUNITY REQUESTS PORTAL (CATEGORY-WISE APPROVE / REJECT) */}
          {canAccess('n8n') && activeTab === 'n8n' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Bot className="w-6 h-6 text-emerald-400" />
                  <span>{isBn ? 'DeepSeek এআই ইনবক্স ও ড্রাফট' : 'DeepSeek AI Inbox & Drafts'}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {isBn
                    ? 'বাইরের DeepSeek স্ক্রিপ্ট বা এআই বট থেকে আসা সংবাদ ড্রাফট হিসেবে জমা হয়। এডিটর রিভিউ করে পাবলিশ করবেন।'
                    : 'Incoming news items from external DeepSeek scripts or AI bots are queued as drafts for Editor review.'}
                </p>
              </div>

              <div className="bg-slate-800 p-5 rounded-xl border border-slate-700 space-y-4">
                <h3 className="font-bold text-sm text-white">
                  {isBn ? 'DeepSeek-Harness JSON ইনপুট পেস্ট করুন' : 'Paste DeepSeek-Harness JSON Input'}
                </h3>
                <textarea
                  rows={5}
                  value={n8nJsonInput}
                  onChange={(e) => setN8nJsonInput(e.target.value)}
                  placeholder={`[
  {
    "title_en": "New AI model beats records on reasoning tests",
    "summary": "Researchers say the new system scored higher than any previous model...",
    "source_name": "Reuters",
    "category": "AI",
    "location": { "division": "", "district": "San Francisco", "country": "United States" }
  }
]`}
                  className="w-full bg-slate-950 font-mono text-xs text-emerald-300 p-3 rounded-lg border border-slate-700 outline-none"
                ></textarea>
                <button
                  onClick={handleProcessN8nInbox}
                  disabled={!n8nJsonInput.trim()}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-lg text-xs transition cursor-pointer"
                >
                  {isBn ? 'ইনবক্স প্রসেস করে ড্রাফটে জমা দিন' : 'Process Inbox & Save as Drafts'}
                </button>
              </div>

              {/* Drafts awaiting review */}
              <div className="space-y-3">
                <h3 className="font-bold text-sm text-white">
                  {isBn
                    ? `রিভিউ অপেক্ষমাণ ড্রাফটসমূহ (${fmt(adminPosts.filter((p) => p.status === 'draft').length)})`
                    : `Drafts Awaiting Review (${fmt(adminPosts.filter((p) => p.status === 'draft').length)})`}
                </h3>
                {adminPosts
                  .filter((p) => p.status === 'draft')
                  .map((draft) => (
                    <div
                      key={draft.id}
                      className="p-4 bg-slate-800 rounded-xl border border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white text-sm">
                          {isBn ? draft.title_bn : draft.title_en || draft.title_bn}
                        </div>
                        <div className="text-slate-400 mt-0.5">
                          {isBn
                            ? `উৎস: ${draft.source_name} | লেখক: ${draft.author.name_bn}`
                            : `Source: ${draft.source_name} | Author: ${draft.author.name_bn}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => {
                            onUpdateData((prev) => {
                              const current = prev.news_posts || prev.posts || [];
                              const updated = current.map((p) =>
                                p.id === draft.id ? { ...p, status: 'published' } : p
                              );
                              return {
                                ...prev,
                                posts: updated,
                                news_posts: updated
                              };
                            });
                            showToast(
                              isBn
                                ? 'ড্রাফটটি সরাসরি পাবলিশ করা হয়েছে!'
                                : 'Draft published directly!'
                            );
                          }}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                        >
                          {isBn ? 'অনুমোদন ও প্রকাশ' : 'Approve & Publish'}
                        </button>
                        <button
                          onClick={() => {
                            setEditingPost(draft);
                            setActiveTab('news');
                          }}
                          className="bg-slate-700 hover:bg-slate-600 text-sky-300 px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                        >
                          {isBn ? 'সম্পাদনা' : 'Edit'}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 7. COMMENTS MODERATION */}
          {canAccess('comments') && activeTab === 'comments' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-white">
                  {isBn ? 'পাঠকদের মন্তব্য মডারেশন' : 'Reader Comments Moderation'}
                </h2>
                <p className="text-xs text-slate-400">
                  {isBn
                    ? 'অ্যাডমিন বা এডিটরের অনুমোদন ছাড়া কোনো মন্তব্য সাইটে দৃশ্যমান হয় না'
                    : 'Comments remain hidden from the public portal until approved by an Editor or Admin'}
                </p>
              </div>

              <div className="space-y-3">
                {data.comments.map((comm) => (
                  <div
                    key={comm.id}
                    className="p-4 bg-slate-800 rounded-xl border border-slate-700 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-white">{comm.author_name}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                            comm.status === 'approved'
                              ? 'bg-emerald-900 text-emerald-200'
                              : comm.status === 'rejected'
                              ? 'bg-red-900 text-red-200'
                              : 'bg-amber-900 text-amber-200'
                          }`}
                        >
                          {comm.status === 'approved'
                            ? isBn ? 'অনুমোদিত' : 'APPROVED'
                            : comm.status === 'rejected'
                            ? isBn ? 'বাতিল' : 'REJECTED'
                            : isBn ? 'অপেক্ষমাণ' : 'PENDING'}
                        </span>
                      </div>
                      <p className="text-slate-300">{comm.comment}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {comm.status !== 'approved' && (
                        <button
                          onClick={() => handleApproveComment(comm.id)}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer"
                        >
                          {isBn ? 'অনুমোদন' : 'Approve'}
                        </button>
                      )}
                      {comm.status !== 'rejected' && (
                        <button
                          onClick={() => handleRejectComment(comm.id)}
                          className="bg-amber-600 hover:bg-amber-500 text-white px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer"
                        >
                          {isBn ? 'রিজেক্ট' : 'Reject'}
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteComment(comm.id)}
                        className="bg-red-600 hover:bg-red-500 text-white px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer"
                      >
                        {isBn ? 'ডিলিট' : 'Delete'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. SETTINGS & SEO */}
          {canAccess('settings') && activeTab === 'settings' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-white">
                  {isBn ? 'সাইট ও এসইও কনফিগারেশন' : 'Site & SEO Configuration'}
                </h2>
                <p className="text-xs text-slate-400">
                  {isBn
                    ? 'নাম, ট্যাগলাইন, ফেসবুক ওপেনগ্রাফ, গুগল অ্যানালিটিক্স'
                    : 'Portal branding, tagline, hotline, official contact & SEO settings'}
                </p>
              </div>

              <div className="bg-slate-800 p-5 rounded-xl border border-slate-700 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-slate-400">
                      'Portal Name:'
                    </label>
                    <input
                      type="text"
                      value={data.settings.site_name_en}
                      onChange={(e) =>
                        onUpdateData((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            site_name_en: e.target.value,
                            site_name_bn: e.target.value,
                            name_en: e.target.value,
                            name_bn: e.target.value
                          }
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-slate-400">
                    'Portal Tagline:'
                  </label>
                  <input
                    type="text"
                    value={data.settings.tagline_en}
                    onChange={(e) =>
                      onUpdateData((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          tagline_en: e.target.value,
                          tagline_bn: e.target.value
                        }
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white mt-1"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-slate-400">
                      {isBn ? 'হটলাইন মোবাইল নম্বর:' : 'Hotline Phone Number:'}
                    </label>
                    <input
                      type="text"
                      value={data.settings.contact_phone}
                      onChange={(e) =>
                        onUpdateData((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, contact_phone: e.target.value }
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">
                      {isBn ? 'অফিশিয়াল ইমেইল:' : 'Official Email:'}
                    </label>
                    <input
                      type="email"
                      value={data.settings.contact_email}
                      onChange={(e) =>
                        onUpdateData((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, contact_email: e.target.value }
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white mt-1"
                    />
                  </div>
                </div>

                <div>
                  <button
                    onClick={() =>
                      showToast(isBn ? 'সেটিংস সফলভাবে সংরক্ষিত হয়েছে!' : 'Settings saved successfully!')
                    }
                    className="bg-sky-600 hover:bg-sky-500 text-white font-bold px-4 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    {isBn ? 'সেটিংস সেভ করুন' : 'Save Settings'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 7B. USER MANAGEMENT (SUPER ADMIN ONLY) */}
          {canAccess('user_management') && activeTab === 'user_management' && (
            <UserManagementPage
              currentUserRole={currentUser?.role}
              staffUsers={adminStaffUsers}
              customRoles={data.settings.customRoles || []}
              staffActivity={staffActivity}
              onAddStaff={handleAddStaff}
              onToggleStatus={handleToggleStaffStatus}
              onDeleteStaff={handleDeleteStaff}
              lang={adminLang}
            />
          )}

          {/* 9. EXPORT & NETLIFY DEPLOYMENT */}
          {canAccess('export') && activeTab === 'export' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Package className="w-6 h-6 text-emerald-400" />
                  <span>{isBn ? 'Netlify Export ও ব্যাকআপ সেন্টার' : 'Netlify Export & Backup Center'}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {isBn
                    ? 'কোনো সার্ভার বা জটিল বিল্ড ছাড়াই সরাসরি Netlify-এ ড্রপ করে লাইভ করার জন্য রেডি প্যাকেজ'
                    : 'Ready-to-deploy static package for instant drag-and-drop publishing on Netlify'}
                </p>
              </div>

              {/* Netlify One-Click Box */}
              <div className="bg-gradient-to-r from-emerald-950 to-slate-900 border border-emerald-800/80 rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                    <Download className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      {isBn ? 'Netlify Static ZIP তৈরি করুন' : 'Generate Netlify Static ZIP'}
                    </h3>
                    <p className="text-xs text-slate-300">
                      {isBn
                        ? 'ফেসবুক শেয়ারের প্রিভিউ ইমেজ সহ স্বয়ংসম্পূর্ণ স্ট্যাটিক সাইট ডাউনলোড'
                        : 'Download complete static portal bundle with OpenGraph social share metadata'}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {isBn ? (
                    <>
                      এই বাটনে ক্লিক করলে আপনার সাইটের সমস্ত হালনাগাদ করা খবর, লোকাল ইনফো এবং সেটিংস সমন্বিত একটি জিপ ফাইল ডাউনলোড হবে। এরপর{' '}
                      <a href="https://app.netlify.com/drop" target="_blank" rel="noopener noreferrer" className="text-sky-400 font-bold underline">
                        Netlify Drop
                      </a>{' '}
                      পেজে জিপটি ড্র্যাগ অ্যান্ড ড্রপ করলেই সেকেন্ডের মধ্যে সম্পূর্ণ সাইট লাইভ হয়ে যাবে!
                    </>
                  ) : (
                    <>
                      Clicking below downloads a complete ZIP archive containing all updated posts, local info, businesses, and settings. Drag and drop the ZIP onto{' '}
                      <a href="https://app.netlify.com/drop" target="_blank" rel="noopener noreferrer" className="text-sky-400 font-bold underline">
                        Netlify Drop
                      </a>{' '}
                      to go live in seconds!
                    </>
                  )}
                </p>

                <button
                  onClick={handleExportNetlify}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-black px-6 py-3 rounded-xl text-sm transition shadow-lg flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {isBn ? 'ডাউনলোড করুন Netlify ZIP (Full Package)' : 'Download Netlify ZIP (Full Package)'}
                  </span>
                </button>
              </div>

              {/* JSON Backup & Restore */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-800 p-5 rounded-xl border border-slate-700 space-y-3">
                  <h4 className="font-bold text-white text-sm">
                    {isBn ? 'JSON ব্যাকআপ ডাউনলোড' : 'Download JSON Backup'}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {isBn
                      ? 'ভবিষ্যতে রিস্টোরের জন্য সম্পূর্ণ ডাটাবেস একটি মাত্র JSON ফাইলে সেভ করে রাখুন।'
                      : 'Export the full portal database into a single JSON file for safe archiving.'}
                  </p>
                  <button
                    onClick={handleDownloadBackup}
                    className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-lg text-xs cursor-pointer"
                  >
                    {isBn ? 'JSON ব্যাকআপ ডাউনলোড' : 'Download JSON Backup'}
                  </button>
                </div>

                <div className="bg-slate-800 p-5 rounded-xl border border-slate-700 space-y-3">
                  <h4 className="font-bold text-white text-sm">
                    {isBn ? 'JSON ব্যাকআপ রিস্টোর' : 'Restore JSON Backup'}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {isBn
                      ? 'পূর্বে সেভ করা JSON ফাইল আপলোড করে ডাটা ফিরিয়ে আনুন।'
                      : 'Upload a previously exported JSON backup file to restore portal data.'}
                  </p>
                  <label className="w-full py-2 bg-sky-700 hover:bg-sky-600 text-white font-bold rounded-lg text-xs flex items-center justify-center cursor-pointer">
                    <Upload className="w-3.5 h-3.5 mr-1.5" />
                    <span>{isBn ? 'ফাইল সিলেক্ট করুন' : 'Select JSON File'}</span>
                    <input type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: EDIT POST */}
      {editingPost && (
        <div className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSavePost}
            className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 text-xs text-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">
                {editingPost.id
                  ? isBn ? 'সংবাদ সম্পাদনা করুন' : 'Edit News Post'
                  : isBn ? 'নতুন সংবাদ লিখুন' : 'Write New News Post'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="text-slate-400 font-bold">
                'Headline *'
              </label>
              <input
                type="text"
                required
                value={editingPost.title_en || editingPost.title_bn || ''}
                onChange={(e) =>
                  setEditingPost({ ...editingPost, title_en: e.target.value, title_bn: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white mt-1 text-sm font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 font-bold">
                  {isBn ? 'ক্যাটাগরি' : 'Category'}
                </label>
                <select
                  value={editingPost.category || 'World'}
                  onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white mt-1"
                >
                  {CATEGORIES_LIST.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>
                      {translateCategory(c.id, adminLang)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-400 font-bold">
                  {isBn ? 'উৎস (Source Name - Mandatory) *' : 'Source Name (Mandatory) *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Reuters / Staff Correspondent"
                  value={editingPost.source_name || ''}
                  onChange={(e) => setEditingPost({ ...editingPost, source_name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-400 font-bold">Place (City / Country, optional)</label>
              <input
                type="text"
                placeholder="e.g. Washington, United States"
                value={editingPost.location?.district || ''}
                onChange={(e) =>
                  setEditingPost({
                    ...editingPost,
                    location: {
                      division: '',
                      district: e.target.value,
                      country: editingPost.location?.country || ''
                    }
                  })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white mt-1"
              />
            </div>

            <div>
              <label className="text-slate-400">
                {isBn ? 'ছবির লিংক (Image URL)' : 'Image URL'}
              </label>
              <input
                type="text"
                value={editingPost.image || ''}
                onChange={(e) => setEditingPost({ ...editingPost, image: e.target.value })}
                className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white mt-1 font-mono text-[11px]"
              />
            </div>

            <div>
              <label className="text-slate-400">
                'Excerpt / Summary'
              </label>
              <textarea
                rows={2}
                value={editingPost.excerpt_en || editingPost.excerpt_bn || ''}
                onChange={(e) =>
                  setEditingPost({ ...editingPost, excerpt_en: e.target.value, excerpt_bn: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white mt-1"
              ></textarea>
            </div>

            <div>
              <label className="text-slate-400">
                'Article Body'
              </label>
              <textarea
                rows={5}
                value={editingPost.body_en || editingPost.body_bn || ''}
                onChange={(e) =>
                  setEditingPost({ ...editingPost, body_en: e.target.value, body_bn: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white mt-1 text-sm leading-relaxed"
              ></textarea>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingPost.is_breaking)}
                  onChange={(e) => setEditingPost({ ...editingPost, is_breaking: e.target.checked })}
                />
                <span className="text-red-400 font-bold">
                  {isBn ? '🔥 ব্রেকিং নিউজ' : '🔥 Breaking News'}
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingPost.is_featured)}
                  onChange={(e) => setEditingPost({ ...editingPost, is_featured: e.target.checked })}
                />
                <span className="text-amber-400 font-bold">
                  {isBn ? '⭐ শীর্ষ খবর' : '⭐ Featured Story'}
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingPost.is_sponsored)}
                  onChange={(e) => setEditingPost({ ...editingPost, is_sponsored: e.target.checked })}
                />
                <span className="text-purple-400 font-bold">
                  {isBn ? '📢 স্পন্সরড' : '📢 Sponsored'}
                </span>
              </label>
            </div>

            {/* RBAC Publish / Draft Control */}
            {canPublishPosts ? (
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-white">
                    {isBn ? 'প্রকাশনার ধরন (Publication Status)' : 'Publication Status'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isBn
                      ? 'আপনার রোলে সরাসরি পাবলিশের অনুমতি আছে — পাবলিশ অথবা ড্রাফট হিসেবে সংরক্ষণ করতে পারেন'
                      : 'Your role can publish directly or save as a draft'}
                  </div>
                </div>
                <select
                  value={editingPost.status === 'draft' ? 'draft' : 'published'}
                  onChange={(e) =>
                    setEditingPost({ ...editingPost, status: e.target.value as 'published' | 'draft' })
                  }
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-semibold"
                >
                  <option value="published">
                    {isBn ? '✅ সরাসরি পাবলিশড (Published)' : '✅ Published'}
                  </option>
                  <option value="draft">
                    {isBn ? '📝 ড্রাফট (Draft)' : '📝 Draft'}
                  </option>
                </select>
              </div>
            ) : (
              <div className="bg-amber-950/60 border border-amber-500/40 rounded-xl p-3 text-amber-200 flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  {isBn ? (
                    <>
                      <strong>রিপোর্টার মোড:</strong> সরাসরি পাবলিশ করার অপশন বন্ধ রয়েছে। আপনার প্রতিবেদনটি <strong>ড্রাফট (Draft)</strong> হিসেবে সেভ হবে।
                    </>
                  ) : (
                    <>
                      <strong>Draft Mode:</strong> Your role cannot publish directly. Your article will be saved as a <strong>Draft</strong>.
                    </>
                  )}
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="px-4 py-2 bg-slate-800 rounded text-slate-300 font-bold cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                className={`px-5 py-2 text-white rounded font-bold cursor-pointer ${
                  draftOnly
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : 'bg-sky-600 hover:bg-sky-500'
                }`}
              >
                {draftOnly
                  ? isBn ? 'ড্রাফট হিসেবে সেভ করুন' : 'Save as Draft'
                  : editingPost.status === 'draft'
                  ? isBn ? 'ড্রাফট সংরক্ষণ করুন' : 'Save Draft'
                  : isBn ? 'সংরক্ষণ ও পাবলিশ করুন' : 'Save & Publish'}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
