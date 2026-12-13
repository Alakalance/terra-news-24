import { INITIAL_SITE_DATA } from './defaultSiteData';
import {
  AdProposalItem,
  AdsterraAdsConfig,
  BusinessListing,
  CommentItem,
  CommunityRequestItem,
  LocalInfoItem,
  NewsPost,
  N8nImportPayload,
  SiteDataState,
  SiteSettings,
  StaffUser
} from '../types';
import { supabase } from '../lib/supabase';
import { sanitizeCustomRoles } from '../utils/adminPermissions';
import {
  StaffActivityMap,
  mergeStaffActivity,
  normalizeActivityEmail,
  sanitizeStaffActivity
} from '../utils/staffActivity';

const STORAGE_KEY = 'terranews24_site_data_v1';

/**
 * Merge stored settings over the built-in defaults so older saves (which
 * predate fields like customRoles) load cleanly, and sanitize custom-role
 * definitions coming from localStorage / Supabase / backup imports.
 */
function normalizeSettings(settings: Partial<SiteSettings> | null | undefined): SiteSettings {
  const defaults = INITIAL_SITE_DATA.settings;
  const raw = settings || {};
  return {
    ...defaults,
    ...raw,
    social: { ...defaults.social, ...(raw.social || {}) },
    seo: { ...defaults.seo, ...(raw.seo || {}) },
    customRoles: sanitizeCustomRoles(raw.customRoles),
    staffActivity: sanitizeStaffActivity(raw.staffActivity)
  };
}

/**
 * Merge saved ad config over the built-in slots (which carry Terra News
 * 24's own Adsterra codes). Saved codes from the admin panel win.
 */
function sanitizeAds(loaded: Partial<AdsterraAdsConfig> | null | undefined): AdsterraAdsConfig {
  const defaults = INITIAL_SITE_DATA.ads;
  const raw = (loaded || {}) as Record<string, any>;
  const out: Record<string, any> = { ...defaults, ...raw };
  for (const key of Object.keys(defaults) as (keyof AdsterraAdsConfig)[]) {
    const def: any = (defaults as any)[key];
    out[key] = { ...def, ...(raw[key] || {}) };
    // A saved slot with no code (fresh-install row) must not blank out the
    // built-in Terra codes; a saved non-empty code always wins, and a slot
    // disabled in admin while keeping its code stays disabled.
    if (def?.code && !out[key]?.code) {
      out[key] = { ...out[key], code: def.code, enabled: def.enabled };
    }
    if (key === 'smartlink' && def?.url && !out[key]?.url) {
      out[key] = { ...out[key], url: def.url, enabled: def.enabled };
    }
  }
  return out as AdsterraAdsConfig;
}

export function loadSiteData(): SiteDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed) {
        const rawPosts = Array.isArray(parsed.posts)
          ? parsed.posts
          : Array.isArray(parsed.news_posts)
          ? parsed.news_posts
          : INITIAL_SITE_DATA.posts;

        // Demo/sample seed posts must never re-enter live data: older saves
        // may contain them, and they previously leaked into the breaking
        // ticker. Real published news always has is_sample === false.
        const mergedPosts = rawPosts.filter((p: any) => !p.is_sample);

        const postsArray = mergedPosts;

        return {
          ...INITIAL_SITE_DATA,
          ...parsed,
          posts: postsArray,
          news_posts: postsArray,
          local_info: Array.isArray(parsed.local_info) ? parsed.local_info : INITIAL_SITE_DATA.local_info,
          businesses: Array.isArray(parsed.businesses) ? parsed.businesses : INITIAL_SITE_DATA.businesses,
          comments: Array.isArray(parsed.comments) ? parsed.comments : INITIAL_SITE_DATA.comments,
          ads: sanitizeAds({
            ...INITIAL_SITE_DATA.ads,
            ...(parsed.ads || {}),
            google_adsense: {
              ...INITIAL_SITE_DATA.ads.google_adsense,
              ...(parsed.ads?.google_adsense || {})
            },
            banner_728: { ...INITIAL_SITE_DATA.ads.banner_728, ...(parsed.ads?.banner_728 || {}) },
            featured_bottom: { ...(INITIAL_SITE_DATA.ads.featured_bottom || {}), ...(parsed.ads?.featured_bottom || {}) },
            sidebar_300: { ...INITIAL_SITE_DATA.ads.sidebar_300, ...(parsed.ads?.sidebar_300 || {}) },
            sidebar_secondary: { ...(INITIAL_SITE_DATA.ads.sidebar_secondary || {}), ...(parsed.ads?.sidebar_secondary || {}) },
            portal_left_sidebar: { ...(INITIAL_SITE_DATA.ads.portal_left_sidebar || {}), ...(parsed.ads?.portal_left_sidebar || {}) },
            portal_right_sidebar: { ...(INITIAL_SITE_DATA.ads.portal_right_sidebar || {}), ...(parsed.ads?.portal_right_sidebar || {}) },
            news_grid_middle: { ...(INITIAL_SITE_DATA.ads.news_grid_middle || {}), ...(parsed.ads?.news_grid_middle || {}) },
            in_article: { ...INITIAL_SITE_DATA.ads.in_article, ...(parsed.ads?.in_article || {}) },
            article_bottom: { ...(INITIAL_SITE_DATA.ads.article_bottom || {}), ...(parsed.ads?.article_bottom || {}) },
            home_middle: { ...(INITIAL_SITE_DATA.ads.home_middle || {}), ...(parsed.ads?.home_middle || {}) },
            local_info_top: { ...(INITIAL_SITE_DATA.ads.local_info_top || {}), ...(parsed.ads?.local_info_top || {}) },
            footer_banner: { ...INITIAL_SITE_DATA.ads.footer_banner, ...(parsed.ads?.footer_banner || {}) },
            bottom_sticky: { ...(INITIAL_SITE_DATA.ads.bottom_sticky || {}), ...(parsed.ads?.bottom_sticky || {}) },
            native_banner: { ...INITIAL_SITE_DATA.ads.native_banner, ...(parsed.ads?.native_banner || {}) },
            popunder: { ...INITIAL_SITE_DATA.ads.popunder, ...(parsed.ads?.popunder || {}) },
            social_bar: { ...INITIAL_SITE_DATA.ads.social_bar, ...(parsed.ads?.social_bar || {}) }
          }),
          settings: normalizeSettings(parsed.settings),
          n8n_inbox: Array.isArray(parsed.n8n_inbox) ? parsed.n8n_inbox : (INITIAL_SITE_DATA.n8n_inbox || []),
          ad_proposals: Array.isArray(parsed.ad_proposals) ? parsed.ad_proposals : (INITIAL_SITE_DATA.ad_proposals || []),
          community_requests: Array.isArray(parsed.community_requests)
            ? parsed.community_requests
            : (INITIAL_SITE_DATA.community_requests || []),
          staff_users: Array.isArray(parsed.staff_users)
            ? parsed.staff_users
            : (INITIAL_SITE_DATA.staff_users || [])
        };
      }
    }
  } catch (err) {
    console.error('Error loading site data from localStorage:', err);
  }
  return {
    ...INITIAL_SITE_DATA,
    news_posts: INITIAL_SITE_DATA.posts,
    ad_proposals: INITIAL_SITE_DATA.ad_proposals || [],
    community_requests: INITIAL_SITE_DATA.community_requests || [],
    staff_users: INITIAL_SITE_DATA.staff_users || []
  };
}

export function saveSiteData(data: SiteDataState): void {
  try {
    const postsArray = data.posts || data.news_posts || INITIAL_SITE_DATA.posts;
    const normalized: SiteDataState = {
      ...data,
      posts: postsArray,
      news_posts: postsArray,
      local_info: data.local_info || [],
      businesses: data.businesses || [],
      comments: data.comments || [],
      ad_proposals: data.ad_proposals || [],
      community_requests: data.community_requests || [],
      staff_users: data.staff_users || [],
      ads: data.ads || INITIAL_SITE_DATA.ads,
      settings: normalizeSettings(data.settings)
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch (err) {
    console.error('Error saving site data to localStorage:', err);
  }
}

export function resetSiteData(): SiteDataState {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {}
  return INITIAL_SITE_DATA;
}

// ---------------------------------------------------------------------------
// Supabase backend (optional).
// When VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are set, App.tsx loads
// from Supabase first and every admin change is synced there. localStorage
// is ALWAYS written too, so the site keeps working offline and when
// Supabase is not configured. If Supabase is unreachable, the app silently
// falls back to the local copy.
// ---------------------------------------------------------------------------

type DbRow = Record<string, any>;

function rowToPost(row: DbRow): NewsPost {
  return {
    id: row.id,
    slug: row.slug,
    title_bn: row.title_bn,
    title_en: row.title_en ?? undefined,
    excerpt_bn: row.excerpt_bn ?? '',
    excerpt_en: row.excerpt_en ?? undefined,
    body_bn: row.body_bn ?? '',
    body_en: row.body_en ?? undefined,
    image: row.image ?? '',
    image_alt_bn: row.image_alt_bn ?? undefined,
    image_alt_en: row.image_alt_en ?? undefined,
    category: row.category ?? 'World',
    tags: Array.isArray(row.tags) ? row.tags : [],
    type: 'news',
    location: row.location ?? { division: '', district: '' },
    author: row.author ?? { name_bn: 'Terra News 24', name_en: 'Terra News 24', role: 'reporter' },
    published_at: row.published_at ?? row.created_at ?? new Date().toISOString(),
    updated_at: row.updated_at ?? row.created_at ?? new Date().toISOString(),
    is_breaking: Boolean(row.is_breaking),
    is_featured: Boolean(row.is_featured),
    is_sponsored: Boolean(row.is_sponsored),
    is_sample: Boolean(row.is_sample),
    source_name: row.source_name ?? '',
    source_url: row.source_url ?? undefined,
    views: row.views ?? 0,
    shares: row.shares ?? 0,
    reading_time_min: row.reading_time_min ?? 2,
    status: row.status ?? 'draft'
  };
}

function postToRow(post: NewsPost): DbRow {
  return {
    id: post.id,
    slug: post.slug,
    title_bn: post.title_bn,
    title_en: post.title_en ?? null,
    excerpt_bn: post.excerpt_bn,
    excerpt_en: post.excerpt_en ?? null,
    body_bn: post.body_bn,
    body_en: post.body_en ?? null,
    image: post.image,
    image_alt_bn: post.image_alt_bn ?? null,
    image_alt_en: post.image_alt_en ?? null,
    category: post.category,
    tags: post.tags ?? [],
    type: post.type ?? 'news',
    location: post.location,
    author: post.author,
    published_at: post.published_at,
    updated_at: post.updated_at,
    is_breaking: post.is_breaking,
    is_featured: post.is_featured,
    is_sponsored: post.is_sponsored,
    is_sample: post.is_sample,
    source_name: post.source_name,
    views: post.views,
    shares: post.shares ?? 0,
    reading_time_min: post.reading_time_min,
    status: post.status
  };
}

function rowToLocalInfo(row: DbRow): LocalInfoItem {
  return {
    id: row.id,
    slug: row.slug,
    category: row.category,
    title_bn: row.title_bn,
    title_en: row.title_en ?? '',
    details_bn: row.details_bn ?? '',
    details_en: row.details_en ?? '',
    location: row.location ?? { division: '', district: '' },
    contact_phone: row.contact_phone ?? undefined,
    contact_email: row.contact_email ?? undefined,
    map_url: row.map_url ?? undefined,
    timing_bn: row.timing_bn ?? undefined,
    timing_en: row.timing_en ?? undefined,
    is_verified: Boolean(row.is_verified),
    extra_data: row.extra_data ?? undefined,
    last_updated: row.last_updated ?? row.updated_at ?? new Date().toISOString(),
    views: row.views ?? 0,
    status: row.status ?? 'draft',
    is_sample: Boolean(row.is_sample)
  };
}

function localInfoToRow(item: LocalInfoItem): DbRow {
  return {
    id: item.id,
    slug: item.slug,
    category: item.category,
    title_bn: item.title_bn,
    title_en: item.title_en,
    details_bn: item.details_bn,
    details_en: item.details_en,
    location: item.location,
    contact_phone: item.contact_phone ?? null,
    contact_email: item.contact_email ?? null,
    map_url: item.map_url ?? null,
    timing_bn: item.timing_bn ?? null,
    timing_en: item.timing_en ?? null,
    is_verified: item.is_verified,
    extra_data: item.extra_data ?? null,
    last_updated: item.last_updated,
    views: item.views,
    status: item.status,
    is_sample: item.is_sample ?? false
  };
}

function rowToBusiness(row: DbRow): BusinessListing {
  return {
    id: row.id,
    name_bn: row.name_bn,
    name_en: row.name_en ?? '',
    category_bn: row.category_bn ?? '',
    category_en: row.category_en ?? '',
    phone: row.phone ?? '',
    address_bn: row.address_bn ?? '',
    address_en: row.address_en ?? '',
    location: row.location ?? { division: '', district: '', upazila: '' },
    map_url: row.map_url ?? '',
    image_url: row.image_url ?? '',
    description_bn: row.description_bn ?? '',
    description_en: row.description_en ?? '',
    package_type: row.package_type ?? 'free',
    expiry_date: row.expiry_date ?? '',
    payment_status: row.payment_status ?? 'free',
    is_homepage_featured: Boolean(row.is_homepage_featured),
    is_featured_homepage: Boolean(row.is_featured_homepage)
  };
}

function businessToRow(item: BusinessListing): DbRow {
  return {
    id: item.id,
    name_bn: item.name_bn,
    name_en: item.name_en,
    category_bn: item.category_bn,
    category_en: item.category_en,
    phone: item.phone,
    address_bn: item.address_bn,
    address_en: item.address_en,
    location: item.location,
    map_url: item.map_url,
    image_url: item.image_url,
    description_bn: item.description_bn,
    description_en: item.description_en,
    package_type: item.package_type,
    expiry_date: item.expiry_date || null,
    payment_status: item.payment_status,
    is_homepage_featured: item.is_homepage_featured ?? false,
    is_featured_homepage: item.is_featured_homepage ?? false
  };
}

function rowToComment(row: DbRow): CommentItem {
  return {
    id: row.id,
    post_id: row.post_id,
    author_name: row.author_name,
    comment: row.comment,
    created_at: row.created_at ?? new Date().toISOString(),
    status: row.status ?? 'pending'
  };
}

function commentToRow(item: CommentItem): DbRow {
  return {
    id: item.id,
    post_id: item.post_id,
    author_name: item.author_name,
    comment: item.comment,
    status: item.status,
    created_at: item.created_at
  };
}

function rowToStaff(row: DbRow): StaffUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    // Passwords are never read back from Supabase (see staffToRow).
    password: undefined,
    role: row.role,
    is_custom_role: Boolean(row.is_custom_role),
    status: row.status ?? 'active',
    created_at: row.created_at ?? new Date().toISOString()
  };
}

function staffToRow(item: StaffUser): DbRow {
  // SECURITY: never sync passwords to Supabase. Passwords belong in
  // Supabase Auth, not in a table. Staff login accounts are created in
  // Auth (see createStaffAuthAccount in lib/supabase); this table holds
  // only name, email, role and status.
  return {
    id: item.id,
    name: item.name,
    email: item.email,
    role: item.role,
    is_custom_role: item.is_custom_role ?? false,
    status: item.status,
    created_at: item.created_at
  };
}

function rowToAdProposal(row: DbRow): AdProposalItem {
  return {
    id: row.id,
    advertiser_name: row.advertiser_name,
    phone: row.phone,
    ad_type: row.ad_type,
    notes: row.notes ?? undefined,
    status: row.status ?? 'pending',
    created_at: row.created_at ?? new Date().toISOString()
  };
}

function rowToCommunityRequest(row: DbRow): CommunityRequestItem {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    details: row.details ?? '',
    applicant_name: row.applicant_name,
    phone: row.phone,
    location: row.location ?? { division: '', district: '' },
    blood_group: row.blood_group ?? undefined,
    lost_found_type: row.lost_found_type ?? undefined,
    price_or_rent: row.price_or_rent ?? undefined,
    service_type: row.service_type ?? undefined,
    promotion_budget: row.promotion_budget ?? undefined,
    image_url: row.image_url ?? undefined,
    status: row.status ?? 'pending',
    created_at: row.created_at ?? new Date().toISOString(),
    reviewed_at: row.reviewed_at ?? undefined
  };
}

/** Delete rows that no longer exist in the local state (e.g. admin deletes). */
async function pruneDeleted(table: string, keepIds: string[]): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase.from(table).select('id');
  if (error || !data) return;
  const stale = (data as { id: string }[])
    .map((r) => r.id)
    .filter((id) => !keepIds.includes(id));
  if (stale.length > 0) {
    await supabase.from(table).delete().in('id', stale);
  }
}

/**
 * Load the whole site state from Supabase. Returns null when Supabase is
 * not configured, the schema has not been run yet, or any query fails —
 * the caller (App.tsx) then falls back to localStorage.
 * Empty tables fall back to the built-in defaults, matching the
 * localStorage loader's fresh-install behaviour.
 */
export async function loadSiteDataFromSupabase(): Promise<SiteDataState | null> {
  if (!supabase) return null;
  try {
    const [postsRes, infoRes, bizRes, commentsRes, staffRes, settingsRes, inboxRes, proposalsRes, requestsRes] =
      await Promise.all([
        supabase.from('news_posts').select('*').order('published_at', { ascending: false }),
        supabase.from('local_info').select('*'),
        supabase.from('businesses').select('*'),
        supabase.from('comments').select('*').order('created_at', { ascending: false }),
        supabase.from('staff_users').select('*'),
        supabase.from('site_settings').select('*').eq('id', 'site').maybeSingle(),
        supabase.from('n8n_inbox').select('*').order('received_at', { ascending: false }),
        supabase.from('ad_proposals').select('*'),
        supabase.from('community_requests').select('*')
      ]);

    const failed = [postsRes, infoRes, bizRes, commentsRes, staffRes, settingsRes, inboxRes, proposalsRes, requestsRes].find(
      (r) => r.error
    );
    if (failed?.error) {
      console.error('Supabase load failed, falling back to local data:', failed.error.message);
      return null;
    }

    // Live news come ONLY from Supabase. The built-in demo posts are used
    // only when Supabase has no news at all (fresh install) — never merged
    // in, otherwise the demo news keep showing on the live site forever.
    const remotePosts = (postsRes.data ?? []).map(rowToPost).filter((p) => !p.is_sample);
    const posts = remotePosts.length > 0 ? remotePosts : INITIAL_SITE_DATA.posts;

    const settingsRow = settingsRes.data as DbRow | null;
    return {
      ...INITIAL_SITE_DATA,
      posts,
      news_posts: posts,
      local_info: (infoRes.data ?? []).length > 0 ? (infoRes.data as DbRow[]).map(rowToLocalInfo) : INITIAL_SITE_DATA.local_info,
      businesses: (bizRes.data ?? []).length > 0 ? (bizRes.data as DbRow[]).map(rowToBusiness) : INITIAL_SITE_DATA.businesses,
      comments: (commentsRes.data ?? []).map(rowToComment),
      ads: sanitizeAds(settingsRow?.ads),
      settings: normalizeSettings(settingsRow?.settings),
      n8n_inbox: (inboxRes.data ?? []).map((row: DbRow) => ({
        ...((row.payload ?? {}) as N8nImportPayload),
        id: String(row.id),
        received_at: String(row.received_at)
      })),
      ad_proposals: (proposalsRes.data ?? []).map(rowToAdProposal),
      community_requests: (requestsRes.data ?? []).map(rowToCommunityRequest),
      staff_users: (staffRes.data ?? []).length > 0 ? (staffRes.data as DbRow[]).map(rowToStaff) : INITIAL_SITE_DATA.staff_users || []
    };
  } catch (err) {
    console.error('Supabase load failed, falling back to local data:', err);
    return null;
  }
}

/**
 * Record that an admin/staff account is active right now (login + panel
 * heartbeat). Targeted read-modify-write of ONLY the site_settings row's
 * settings jsonb: fetch the stored settings, merge this email's timestamp
 * into settings.staffActivity, write the settings back untouched
 * otherwise. This never routes through the whole-state save, so it cannot
 * prune other tables or clobber other settings. Returns the merged
 * activity map, or null when Supabase is unavailable / the write failed —
 * callers treat failure as silent (activity tracking must never block
 * panel use).
 */
export async function recordStaffActivity(email: string): Promise<StaffActivityMap | null> {
  if (!supabase) return null;
  const normalizedEmail = normalizeActivityEmail(email);
  if (!normalizedEmail.includes('@')) return null;
  try {
    const { data: row, error: readError } = await supabase
      .from('site_settings')
      .select('settings')
      .eq('id', 'site')
      .maybeSingle();
    if (readError) return null;

    const nowIso = new Date().toISOString();
    const existingSettings = ((row as DbRow | null)?.settings ?? {}) as Record<string, any>;
    const staffActivity = mergeStaffActivity(existingSettings.staffActivity, {
      [normalizedEmail]: nowIso
    });
    const mergedSettings = { ...existingSettings, staffActivity };

    if (row) {
      const { error } = await supabase
        .from('site_settings')
        .update({ settings: mergedSettings })
        .eq('id', 'site');
      if (error) return null;
    } else {
      // No settings row yet (fresh install): create it the same way the
      // whole-state save would, with defaults plus this activity entry.
      const { error } = await supabase.from('site_settings').upsert(
        {
          id: 'site',
          settings: { ...normalizeSettings(undefined), staffActivity },
          ads: INITIAL_SITE_DATA.ads
        },
        { onConflict: 'id' }
      );
      if (error) return null;
    }
    return staffActivity;
  } catch {
    return null;
  }
}

/**
 * Fetch just the staff last-seen map (for refreshing User Management
 * without reloading the whole site state). Null on any failure.
 */
export async function fetchStaffActivity(): Promise<StaffActivityMap | null> {
  if (!supabase) return null;
  try {
    const { data: row, error } = await supabase
      .from('site_settings')
      .select('settings')
      .eq('id', 'site')
      .maybeSingle();
    if (error || !row) return null;
    return sanitizeStaffActivity(((row as DbRow).settings ?? {}).staffActivity);
  } catch {
    return null;
  }
}

/**
 * Upsert the whole site state to Supabase (insert new rows, update changed
 * ones, delete rows removed in the admin). Returns false when Supabase is
 * not configured or any write fails — localStorage always has the data.
 */
export async function saveSiteDataToSupabase(data: SiteDataState): Promise<boolean> {
  if (!supabase) return false;
  try {
    const posts = (data.posts || data.news_posts || []).map(postToRow);
    const localInfo = (data.local_info || []).map(localInfoToRow);
    const businesses = (data.businesses || []).map(businessToRow);
    const comments = (data.comments || []).map(commentToRow);
    const staff = (data.staff_users || []).map(staffToRow);
    const inbox = (data.n8n_inbox || []).map((item) => {
      const { id, received_at, ...payload } = item as Record<string, any>;
      return { id, payload, received_at };
    });
    const proposals = (data.ad_proposals || []).map((item) => ({
      id: item.id,
      advertiser_name: item.advertiser_name,
      phone: item.phone,
      ad_type: item.ad_type,
      notes: item.notes ?? null,
      status: item.status,
      created_at: item.created_at
    }));
    const requests = (data.community_requests || []).map((item) => ({
      id: item.id,
      category: item.category,
      title: item.title,
      details: item.details,
      applicant_name: item.applicant_name,
      phone: item.phone,
      location: item.location,
      blood_group: item.blood_group ?? null,
      lost_found_type: item.lost_found_type ?? null,
      price_or_rent: item.price_or_rent ?? null,
      service_type: item.service_type ?? null,
      promotion_budget: item.promotion_budget ?? null,
      image_url: item.image_url ?? null,
      status: item.status,
      created_at: item.created_at,
      reviewed_at: item.reviewed_at ?? null
    }));

    // Staff activity heartbeats write directly to the settings row, so
    // this session's copy may be stale for other accounts. Merge the
    // stored map (latest timestamp per email wins) before writing, so a
    // whole-state save can never revert someone else's last-seen time.
    const settingsToWrite = normalizeSettings(data.settings);
    try {
      const { data: existingRow } = await supabase
        .from('site_settings')
        .select('settings')
        .eq('id', 'site')
        .maybeSingle();
      const storedActivity = ((existingRow as DbRow | null)?.settings ?? {}).staffActivity;
      settingsToWrite.staffActivity = mergeStaffActivity(
        storedActivity,
        settingsToWrite.staffActivity
      );
    } catch {
      // Merge is best-effort; fall through with the local copy.
    }

    const results = await Promise.all([
      supabase.from('news_posts').upsert(posts, { onConflict: 'id' }),
      supabase.from('local_info').upsert(localInfo, { onConflict: 'id' }),
      supabase.from('businesses').upsert(businesses, { onConflict: 'id' }),
      supabase.from('comments').upsert(comments, { onConflict: 'id' }),
      supabase.from('staff_users').upsert(staff, { onConflict: 'id' }),
      supabase.from('site_settings').upsert(
        { id: 'site', settings: settingsToWrite, ads: data.ads },
        { onConflict: 'id' }
      ),
      supabase.from('n8n_inbox').upsert(inbox, { onConflict: 'id' }),
      supabase.from('ad_proposals').upsert(proposals, { onConflict: 'id' }),
      supabase.from('community_requests').upsert(requests, { onConflict: 'id' })
    ]);
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      console.error('Supabase save failed, local data kept:', failed.error.message);
      return false;
    }

    await Promise.all([
      pruneDeleted('news_posts', posts.map((p) => p.id)),
      pruneDeleted('local_info', localInfo.map((r) => r.id)),
      pruneDeleted('businesses', businesses.map((r) => r.id)),
      pruneDeleted('comments', comments.map((r) => r.id)),
      pruneDeleted('staff_users', staff.map((r) => r.id)),
      pruneDeleted('n8n_inbox', inbox.map((r) => r.id)),
      pruneDeleted('ad_proposals', proposals.map((r) => r.id)),
      pruneDeleted('community_requests', requests.map((r) => r.id))
    ]);
    return true;
  } catch (err) {
    console.error('Supabase save failed, local data kept:', err);
    return false;
  }
}
