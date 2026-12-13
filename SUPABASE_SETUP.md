# Terra News 24 — Supabase setup

Terra News 24 needs its **own** Supabase project (separate from Elaka Lens)
so the two portals' news, staff and settings never mix. The free tier is
enough to start.

## 1. Create the project

1. Go to [supabase.com](https://supabase.com) → sign in (GitHub login with
   the project Gmail works, same as Elaka Lens).
2. **New project** → name it e.g. `Terra News 24`, region Singapore
   (ap-southeast-1) or closest, set a strong database password and save it
   somewhere safe (it is not used by the website).
3. Wait for provisioning to finish.

## 2. Create the tables + security policies

1. Dashboard → **SQL Editor** → New query.
2. Paste the whole of [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   This creates all tables and the hardened Row Level Security policies:
   public reads of published news only, public insert-only (pending) for
   comments/ad proposals, and authenticated-only writes for the admin panel.

## 3. Auth settings

1. Dashboard → **Authentication → URL Configuration**:
   - Site URL: `https://terranews24.pages.dev` (update later if a custom
     domain is connected).
2. Dashboard → **Authentication → Providers → Email**: keep Email enabled.
   Turn **Confirm email OFF** if you want the Super Admin/staff to sign in
   immediately after account creation (same choice as Elaka Lens).

## 4. Connect the website

Dashboard → **Project Settings → API** → copy:

- **Project URL** → `VITE_SUPABASE_URL`
- **Publishable key** (new-style, replaces the legacy anon key) →
  `VITE_SUPABASE_ANON_KEY`

Put them in `.env` locally (see `.env.example`) and in Cloudflare Pages →
project → Settings → Environment variables for production.

**Never** put the secret / service_role key in `.env`, in Cloudflare, in
git, or in chat. The browser only ever uses the publishable key.

## 5. First login (Super Admin)

1. Open `https://terranews24.pages.dev/admin`.
2. Click **"First time? Create the Super Admin account"** and register with
   the owner email allowlisted in `src/lib/supabase.ts`
   (`SUPER_ADMIN_EMAIL`) and a password of at least 8 characters.
3. Sign in. From **User Management** (Super Admin only) you can then create
   staff accounts (Agent Admin, Editor, Reporter, Ad Manager, or custom
   roles) — each gets a real Supabase Auth login plus a `staff_users` row.

## Notes

- Story text is stored in both `*_en` and `*_bn` columns (legacy schema
  shape); the admin panel writes English into both automatically.
- `local_info`, `businesses` and `community_requests` tables exist for
  schema compatibility but are unused by Terra News 24's UI.
- Free projects pause after ~7 days of inactivity; regular news rounds
  keep it awake.
