export type Language = 'bn' | 'en';
export type ThemeMode = 'dark' | 'light';

export type UserRole = 'super_admin' | 'agent_admin' | 'editor' | 'reporter' | 'ad_manager';

export type AdminTab =
  | 'overview'
  | 'news'
  | 'ads'
  | 'ad_proposals'
  | 'n8n'
  | 'comments'
  | 'user_management'
  | 'settings'
  | 'export';

/**
 * Owner-defined staff role. Definitions live in
 * site_settings.settings.customRoles (no schema change). `tabs` never
 * contains 'user_management' — staff management stays Super Admin only.
 */
export interface CustomRoleDef {
  name: string;
  tabs: AdminTab[];
  canPublish: boolean;
}

export interface LocationHierarchy {
  country?: string;
  division: string;
  district: string;
  upazila?: string;
  thana?: string;
  union?: string;
  ward?: string;
  municipality?: string;
  village?: string;
}

export interface NewsPost {
  id: string;
  slug: string;
  title_bn: string;
  title_en?: string;
  excerpt_bn: string;
  excerpt_en?: string;
  body_bn: string;
  body_en?: string;
  image: string;
  image_alt_bn?: string;
  image_alt_en?: string;
  category: string;
  tags?: string[];
  type?: 'news';
  location: LocationHierarchy;
  author: {
    name_bn: string;
    name_en?: string;
    role: string;
    avatar?: string;
  };
  published_at: string;
  updated_at: string;
  is_breaking: boolean;
  is_featured: boolean;
  is_sponsored: boolean;
  is_sample: boolean;
  source_name: string;
  source_url?: string;
  views: number;
  shares?: number;
  reading_time_min: number;
  status: 'published' | 'draft' | 'review';
}

export type LocalInfoCategory =
  | 'notice'
  | 'job'
  | 'education'
  | 'doctor'
  | 'business'
  | 'market'
  | 'weather'
  | 'lost_found'
  | 'emergency'
  | 'blood'
  | 'transport'
  | 'rent_service'
  | 'union_notice';

export interface LocalInfoItem {
  id: string;
  slug: string;
  category: LocalInfoCategory;
  title_bn: string;
  title_en: string;
  details_bn: string;
  details_en: string;
  location: LocationHierarchy & {
    address_bn?: string;
    address_en?: string;
  };
  contact_phone?: string;
  contact_email?: string;
  map_url?: string;
  timing_bn?: string;
  timing_en?: string;
  is_verified: boolean;
  extra_data?: Record<string, any>;
  last_updated: string;
  views: number;
  status: 'published' | 'draft';
  is_sample?: boolean;
}

export interface BusinessListing {
  id: string;
  name_bn: string;
  name_en: string;
  category_bn: string;
  category_en: string;
  phone: string;
  address_bn: string;
  address_en: string;
  location: {
    division: string;
    district: string;
    upazila: string;
  };
  map_url: string;
  image_url: string;
  description_bn: string;
  description_en: string;
  package_type: 'free' | 'featured' | 'sponsored';
  expiry_date: string;
  payment_status: 'paid' | 'pending' | 'free';
  is_homepage_featured?: boolean;
  is_featured_homepage?: boolean;
}

export interface SponsorBanner {
  image_url: string;
  link: string;
  title: string;
  start_date?: string;
  end_date?: string;
}

export type AdProvider = 'local' | 'google_adsense' | 'adsterra' | 'custom_script';

export interface AdsterraAdSlot {
  enabled: boolean;
  code: string;
  ad_provider?: AdProvider;
  google_slot_id?: string;
  google_ad_format?: 'auto' | 'horizontal' | 'rectangle' | 'vertical';
  adsterra_format?: '728x90' | '300x250' | '160x600' | '320x50' | '468x60' | 'native' | 'direct_link';
  adsterra_direct_link?: string;
  local_sponsor?: SponsorBanner;
}

export interface GoogleAdSenseGlobalConfig {
  enabled: boolean;
  client_id: string; // e.g. "ca-pub-1234567890123456"
  auto_ads: boolean;
  test_mode: boolean;
}

export interface AdsterraAdsConfig {
  google_adsense?: GoogleAdSenseGlobalConfig;
  popunder: AdsterraAdSlot;
  social_bar: AdsterraAdSlot;
  banner_728: AdsterraAdSlot;
  featured_bottom?: AdsterraAdSlot;
  sidebar_300: AdsterraAdSlot;
  sidebar_secondary?: AdsterraAdSlot;
  portal_left_sidebar?: AdsterraAdSlot;
  portal_right_sidebar?: AdsterraAdSlot;
  news_grid_middle?: AdsterraAdSlot;
  in_article: AdsterraAdSlot;
  article_bottom?: AdsterraAdSlot;
  home_middle?: AdsterraAdSlot;
  local_info_top?: AdsterraAdSlot;
  footer_banner: AdsterraAdSlot;
  bottom_sticky?: AdsterraAdSlot;
  native_banner: AdsterraAdSlot;
  smartlink?: { enabled: boolean; url: string };
}

export interface CommentItem {
  id: string;
  post_id: string;
  author_name: string;
  comment: string;
  created_at: string;
  status: 'approved' | 'pending' | 'rejected';
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
}

export interface SiteSettings {
  name_bn: string;
  name_en: string;
  site_name_bn?: string;
  site_name_en?: string;
  tagline_bn: string;
  tagline_en: string;
  contact_email: string;
  contact_phone: string;
  office_address_bn: string;
  office_address_en: string;
  address?: string;
  social: {
    facebook: string;
    twitter: string;
    youtube: string;
    whatsapp: string;
    telegram: string;
  };
  seo: {
    meta_title: string;
    meta_description: string;
    keywords: string;
    canonical_url: string;
    google_analytics_id?: string;
    facebook_app_id?: string;
  };
  breaking_ticker_active: boolean;
  customRoles?: CustomRoleDef[];
  /**
   * Last-seen activity per admin/staff account: normalized email -> ISO
   * timestamp, updated on login + heartbeat while the panel is open.
   * Stored here (site_settings.settings jsonb) to avoid a schema change.
   */
  staffActivity?: Record<string, string>;
}

export interface N8nImportPayload {
  title_bn: string;
  title_en?: string;
  excerpt_bn?: string;
  excerpt_en?: string;
  body_bn: string;
  body_en?: string;
  category: string;
  type: string;
  tags?: string[];
  image?: string;
  source: string;
  country?: string;
  division?: string;
  district?: string;
  upazila?: string;
  thana?: string;
  union?: string;
  ward?: string;
  municipality?: string;
  village?: string;
  status?: string;
}

export interface AdProposalItem {
  id: string;
  advertiser_name: string;
  phone: string;
  ad_type: string;
  notes?: string;
  status: 'pending' | 'contacted' | 'approved' | 'rejected';
  created_at: string;
}

export type CommunityRequestCategory =
  | 'blood'
  | 'lost_found'
  | 'house_rent'
  | 'land'
  | 'service'
  | 'paid_promotion';

export interface CommunityRequestItem {
  id: string;
  category: CommunityRequestCategory;
  title: string;
  details: string;
  applicant_name: string;
  phone: string;
  location: LocationHierarchy & {
    address_detail?: string;
  };
  blood_group?: string;
  lost_found_type?: 'lost' | 'found';
  price_or_rent?: string;
  service_type?: string;
  promotion_budget?: string;
  image_url?: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  reviewed_at?: string;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: string;
  is_custom_role?: boolean;
  status: 'active' | 'inactive';
  created_at: string;
}

export interface SiteDataState {
  posts: NewsPost[];
  news_posts?: NewsPost[];
  local_info: LocalInfoItem[];
  businesses: BusinessListing[];
  ads: AdsterraAdsConfig;
  ad_proposals?: AdProposalItem[];
  community_requests?: CommunityRequestItem[];
  staff_users?: StaffUser[];
  comments: CommentItem[];
  settings: SiteSettings;
  n8n_inbox: (N8nImportPayload & { id: string; received_at: string })[];
}


export interface NewStaffInput extends Omit<StaffUser, 'id' | 'created_at' | 'status'> {
  customRoleDef?: CustomRoleDef;
}
