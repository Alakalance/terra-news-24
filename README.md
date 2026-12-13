# Terra News 24

English-only international news portal — **World • AI • Technology • Gaming • US News**
(plus a few very viral US stories). Sister portal of Elaka Lens, sharing its
codebase and admin system, with a distinct international look: dark navy
header, white background, bold Archivo headlines, red accent.

- **Sections:** World, AI, Technology, Gaming, US News (+ All)
- **Stack:** React 19, Vite 6, Tailwind 4, TypeScript, Supabase (Auth + Postgres)
- **Admin:** `/admin` — Supabase Auth login, staff roles (Super Admin / Agent
  Admin / Editor / Reporter / Ad Manager + custom roles), draft → publish,
  comments moderation, ad-slot manager, DeepSeek/n8n JSON inbox, backup export
- **Editorial rule (same as Elaka Lens):** stories are rewritten, never copied;
  the article footer shows only `Original Source: <name>` — never a link to
  the source website. `source_url` is never written back to Supabase.
- **Ads:** slot structure only, all disabled with empty code. Paste Terra News
  24's own Adsterra codes in Admin → Ads after the new site is approved.
  Never reuse Elaka Lens ad codes here.
- **Seed data:** intentionally empty (no demo news, no fake sponsors). The
  homepage shows a launch placeholder until the first story is published.

## Run locally

```bash
npm install --legacy-peer-deps
cp .env.example .env   # fill in the NEW Supabase project's URL + publishable key
npm run dev            # http://localhost:3000  (admin at /admin)
npm run build          # production build into dist/
npm run lint           # tsc --noEmit
```

Without Supabase env vars the site still runs on localStorage, but admin
login needs Supabase Auth — see `SUPABASE_SETUP.md`.

## Deploy (Cloudflare Pages)

Same Cloudflare account as Elaka Lens, as a **separate Pages project**
(e.g. `terranews24` → `https://terranews24.pages.dev`):

- Framework preset: React (Vite)
- Build command: `npm run build` (add `--legacy-peer-deps` install flag /
  `NPM_FLAGS=--legacy-peer-deps` if the install step hits peer conflicts)
- Output directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
  (publishable key only — never the secret/service_role key)

`public/_redirects` already contains the SPA fallback so `/admin` works.
