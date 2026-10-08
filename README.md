# Kurnool Startup Community

A production-oriented Next.js and Supabase platform for founders, startups, investors, builders, local stewards, and event hosts. The public experience is intentionally editorial and restrained; the authenticated product is built around real, server-validated workflows.

## What is included

- Responsive public site, live event discovery/detail, startup/group/people directories, community board, onboarding, dashboard, steward workspace, and local-admin application flow.
- Supplied Kurnool Startup artwork used as the live brand asset and App Router favicon.
- Supabase email/password authentication with an OAuth-ready callback route.
- Profiles, global geographic hierarchy, organizations and team membership, groups, event galleries and organizer profiles, capacity-aware registrations, local-admin applications/grants, notifications, community posts/comments/reactions, audit events, and active-user counters.
- A private draft → review → publish/reject workflow for events, startups, and groups. Published event records and their approved media appear on the public home/events experience; private attendee totals remain private.
- Row-level security, narrowly granted security-definer RPCs, geographic permissions, per-action rate limits, private operational tables, and storage policies.
- SEO metadata, sitemap, robots rules, security headers/CSP, reduced-motion support, keyboard focus styles, mobile navigation, and Playwright visual smoke coverage.

## Run locally

```bash
pnpm install
Copy-Item .env.example .env.local
pnpm dev
```

Open `http://localhost:3000`. Pages render safely without Supabase credentials, but all writes deliberately show a configuration message until a project is connected.

## Connect Supabase

1. Create a new Supabase project owned by this community. Do not reuse an unrelated project.
2. Set the public URL, publishable key, site URL, and a long random `RATE_LIMIT_NAMESPACE` in `.env.local` and in the deployment host.
3. Link and apply the committed migration:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

4. In Supabase Auth, set the Site URL and add `https://YOUR_DOMAIN/auth/callback` to Redirect URLs.
5. After the first trusted user has signed in, grant the initial super-admin role in the SQL editor (substitute that Auth user UUID):

```sql
insert into public.platform_roles (user_id, role)
values ('AUTH_USER_UUID', 'super_admin');
```

The migration creates the `public-media` and `admin-evidence` buckets. It also seeds World → India → Andhra Pradesh → Kurnool, while the hierarchy is designed to expand to any country, region, city, or area.

## Content review

Creators can save an event, startup, or group with up to five images, then submit it for review. Super-admins see every pending submission in `/admin`; approved local administrators use `/steward` and can review only content inside their active geographic grant. Reviewers cannot approve their own submissions. Every decision notifies the creator and is written to the private audit trail.

Members RSVP from the event page. The database serializes the capacity decision, makes repeat RSVPs idempotent, and places overflow on the waitlist when enabled. A new member is returned to the original event after signing in and completing the required profile.

## Deploy

Deploy to Vercel (or another Node.js 22+ host) after adding the required public URL/key, canonical `NEXT_PUBLIC_SITE_URL`, and a long random `RATE_LIMIT_NAMESPACE` from `.env.example`. `SUPABASE_SECRET_KEY` is optional and is not used by the browser. The app uses `next build` and `next start`; no service-role key is exposed to the browser.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm build
pnpm test:visual
```

`test:visual` needs a running local server. It checks key routes at desktop/mobile sizes, HTTP responses, console errors, and horizontal overflow. Screenshots are written to `.artifacts/visual/`.

## Security boundary

The browser never decides who is a super-admin or local admin. Permissions are checked inside Supabase using live roles and geographic grants. Client code does not receive private profile data, audit records, or rate-limit windows. The only secret variable is server-only; do not prefix it with `NEXT_PUBLIC_`.
