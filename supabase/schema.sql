-- ============================================================================
-- Terra News 24 — Supabase schema
-- ----------------------------------------------------------------------------
-- English-only international news portal (World / AI / Technology / Gaming /
-- US News). Adapted from the Elaka Lens schema; the table/column shape is
-- kept identical so the shared codebase works unchanged. English story text
-- is stored in BOTH the *_en and *_bn columns (the admin panel mirrors them).
--
-- How to apply: create a NEW Supabase project for Terra News 24, then
-- Dashboard -> SQL Editor -> paste this file -> Run.
-- (Or: supabase db push, if you use the Supabase CLI.)
--
-- SECURITY
-- --------
-- Row Level Security below is the hardened setup (same as live Elaka Lens):
--   * anon (publishable key) can READ published news, approved comments and
--     site settings only;
--   * anon can INSERT pending comments / ad proposals / community requests
--     (public forms), nothing else;
--   * all writes to admin tables require an authenticated Supabase Auth
--     user. Admin access itself is gated in the app by the Super Admin
--     email allowlist (src/lib/supabase.ts) or an active staff_users row.
-- Never expose the secret / service_role key in the browser or in git.
-- ============================================================================

-- Shared updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- news_posts — one row per NewsPost (src/types.ts)
-- Nested fields (location, author, tags) are stored as jsonb.
-- ----------------------------------------------------------------------------
create table if not exists public.news_posts (
  id text primary key,
  slug text not null unique,
  title_bn text not null,
  title_en text,
  excerpt_bn text not null default '',
  excerpt_en text,
  body_bn text not null default '',
  body_en text,
  image text not null default '',
  image_alt_bn text,
  image_alt_en text,
  category text not null default 'World',
  tags jsonb not null default '[]'::jsonb,
  type text not null default 'news',
  location jsonb not null default '{"division": "", "district": ""}'::jsonb,
  author jsonb not null default '{"name_bn": "Terra News 24", "name_en": "Terra News 24", "role": "reporter"}'::jsonb,
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  is_breaking boolean not null default false,
  is_featured boolean not null default false,
  is_sponsored boolean not null default false,
  is_sample boolean not null default false,
  source_name text not null default '',
  source_url text,
  views integer not null default 0,
  shares integer not null default 0,
  reading_time_min integer not null default 2,
  status text not null default 'draft'
    check (status in ('published', 'draft', 'review')),
  created_at timestamptz not null default now()
);
create index if not exists news_posts_status_idx on public.news_posts (status);
create index if not exists news_posts_category_idx on public.news_posts (category);
create index if not exists news_posts_published_at_idx on public.news_posts (published_at desc);
drop trigger if exists news_posts_set_updated_at on public.news_posts;
create trigger news_posts_set_updated_at
  before update on public.news_posts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- local_info — one row per LocalInfoItem (notices, jobs, doctors, market, …)
-- ----------------------------------------------------------------------------
create table if not exists public.local_info (
  id text primary key,
  slug text not null unique,
  category text not null,
  title_bn text not null,
  title_en text not null default '',
  details_bn text not null default '',
  details_en text not null default '',
  location jsonb not null default '{"division": "", "district": ""}'::jsonb,
  contact_phone text,
  contact_email text,
  map_url text,
  timing_bn text,
  timing_en text,
  is_verified boolean not null default false,
  extra_data jsonb,
  last_updated timestamptz,
  views integer not null default 0,
  status text not null default 'draft'
    check (status in ('published', 'draft')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists local_info_category_idx on public.local_info (category);
create index if not exists local_info_status_idx on public.local_info (status);
drop trigger if exists local_info_set_updated_at on public.local_info;
create trigger local_info_set_updated_at
  before update on public.local_info
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- businesses — one row per BusinessListing
-- ----------------------------------------------------------------------------
create table if not exists public.businesses (
  id text primary key,
  name_bn text not null,
  name_en text not null default '',
  category_bn text not null default '',
  category_en text not null default '',
  phone text not null default '',
  address_bn text not null default '',
  address_en text not null default '',
  location jsonb not null default '{"division": "", "district": "", "upazila": ""}'::jsonb,
  map_url text not null default '',
  image_url text not null default '',
  description_bn text not null default '',
  description_en text not null default '',
  package_type text not null default 'free'
    check (package_type in ('free', 'featured', 'sponsored')),
  expiry_date text,
  payment_status text not null default 'free'
    check (payment_status in ('paid', 'pending', 'free')),
  is_homepage_featured boolean not null default false,
  is_featured_homepage boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists businesses_set_updated_at on public.businesses;
create trigger businesses_set_updated_at
  before update on public.businesses
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- comments — one row per CommentItem (moderated; only approved are public)
-- ----------------------------------------------------------------------------
create table if not exists public.comments (
  id text primary key,
  post_id text not null,
  author_name text not null,
  comment text not null,
  status text not null default 'pending'
    check (status in ('approved', 'pending', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists comments_post_id_idx on public.comments (post_id);
create index if not exists comments_status_idx on public.comments (status);
drop trigger if exists comments_set_updated_at on public.comments;
create trigger comments_set_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- staff_users — one row per StaffUser (admin roster, NOT the login system)
-- The password column exists only for shape compatibility. Do NOT store
-- plaintext passwords here; use Supabase Auth for real logins. The app
-- deliberately never writes passwords to this table.
-- ----------------------------------------------------------------------------
create table if not exists public.staff_users (
  id text primary key,
  name text not null,
  email text not null unique,
  password text,
  role text not null default 'Reporter',
  is_custom_role boolean not null default false,
  status text not null default 'active'
    check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists staff_users_set_updated_at on public.staff_users;
create trigger staff_users_set_updated_at
  before update on public.staff_users
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- site_settings — SINGLE ROW (id = 'site') holding the whole SiteSettings
-- object plus the Adsterra/AdSense ads config, both as jsonb.
-- ----------------------------------------------------------------------------
create table if not exists public.site_settings (
  id text primary key check (id = 'site'),
  settings jsonb not null,
  ads jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- n8n_inbox — AI / automation import queue (DeepSeek / n8n JSON payloads)
-- Each row is one imported payload, kept as jsonb until an editor reviews it.
-- ----------------------------------------------------------------------------
create table if not exists public.n8n_inbox (
  id text primary key,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists n8n_inbox_set_updated_at on public.n8n_inbox;
create trigger n8n_inbox_set_updated_at
  before update on public.n8n_inbox
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- ad_proposals — advertiser enquiries from the site
-- ----------------------------------------------------------------------------
create table if not exists public.ad_proposals (
  id text primary key,
  advertiser_name text not null,
  phone text not null,
  ad_type text not null,
  notes text,
  status text not null default 'pending'
    check (status in ('pending', 'contacted', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists ad_proposals_set_updated_at on public.ad_proposals;
create trigger ad_proposals_set_updated_at
  before update on public.ad_proposals
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- community_requests — blood / lost & found / rent / service requests
-- ----------------------------------------------------------------------------
create table if not exists public.community_requests (
  id text primary key,
  category text not null,
  title text not null,
  details text not null default '',
  applicant_name text not null,
  phone text not null,
  location jsonb not null default '{"division": "", "district": ""}'::jsonb,
  blood_group text,
  lost_found_type text,
  price_or_rent text,
  service_type text,
  promotion_budget text,
  image_url text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists community_requests_status_idx on public.community_requests (status);
drop trigger if exists community_requests_set_updated_at on public.community_requests;
create trigger community_requests_set_updated_at
  before update on public.community_requests
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Row Level Security (hardened)
-- ----------------------------------------------------------------------------
-- anon: read published content + insert pending public-form rows only.
-- authenticated: full access (admin panel; app-side role checks apply).
-- ============================================================================
alter table public.news_posts enable row level security;
alter table public.local_info enable row level security;
alter table public.businesses enable row level security;
alter table public.comments enable row level security;
alter table public.staff_users enable row level security;
alter table public.site_settings enable row level security;
alter table public.n8n_inbox enable row level security;
alter table public.ad_proposals enable row level security;
alter table public.community_requests enable row level security;

-- Public reads (anon + authenticated)
create policy "public read published news" on public.news_posts
  for select using (status = 'published');
create policy "public read published local info" on public.local_info
  for select using (status = 'published');
create policy "public read businesses" on public.businesses
  for select using (true);
create policy "public read approved comments" on public.comments
  for select using (status = 'approved');
create policy "public read site settings" on public.site_settings
  for select using (true);

-- Public form submissions: insert-only, always pending
create policy "public submit pending comment" on public.comments
  for insert with check (status = 'pending');
create policy "public submit pending ad proposal" on public.ad_proposals
  for insert with check (status = 'pending');
create policy "public submit pending community request" on public.community_requests
  for insert with check (status = 'pending');

-- Authenticated admin access (Supabase Auth session required).
-- These also grant SELECT on drafts/staff/inbox to signed-in admins.
create policy "authenticated write news" on public.news_posts
  for all to authenticated using (true) with check (true);
create policy "authenticated write local info" on public.local_info
  for all to authenticated using (true) with check (true);
create policy "authenticated write businesses" on public.businesses
  for all to authenticated using (true) with check (true);
create policy "authenticated write comments" on public.comments
  for all to authenticated using (true) with check (true);
create policy "authenticated write staff" on public.staff_users
  for all to authenticated using (true) with check (true);
create policy "authenticated write site settings" on public.site_settings
  for all to authenticated using (true) with check (true);
create policy "authenticated write n8n inbox" on public.n8n_inbox
  for all to authenticated using (true) with check (true);
create policy "authenticated write ad proposals" on public.ad_proposals
  for all to authenticated using (true) with check (true);
create policy "authenticated write community requests" on public.community_requests
  for all to authenticated using (true) with check (true);
