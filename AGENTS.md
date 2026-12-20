# AGENTS.md — rules for any coding model working on this repo

Read this whole file before you write anything. It is the build spec for **SEO Sadara** (صدارة SEO):
an Arabic-first, right-to-left SEO autopilot product, rebuilt as a full app in the **Sadara Studio**
design language.

---

## 1. What this product is

A merchant or SaaS founder adds their site, and the app does the SEO work in steps a person can see:

1. **Analysis** — fetch the site's homepage, `robots.txt`, `sitemap.xml` and `llms.txt` (nothing more
   aggressive than that), extract title, meta description, H1, word count, internal link count, schema
   presence, then produce a health score and a list of issues, each with its fix.
2. **Plan** — a buying-intent page plan: comparison pages, competitor alternatives, use cases,
   integrations, FAQ, pricing, feature pages, guides. Every item carries a target keyword, search
   intent, priority, a scheduled date and a one-line reason.
3. **Drafts** — Arabic content drafts from templates (H1/H2/FAQ/comparison table/meta/JSON-LD), with
   `[أكّد هنا ...]` placeholders instead of invented numbers or competitor claims.
4. **Approval** — every draft is `pending` until the user approves or rejects it. Nothing publishes
   without approval.
5. **Export** — approved drafts export as Markdown with frontmatter, or as RTL HTML with JSON-LD.

Honesty is a product rule, not a nicety: Google rank and AI-answer visibility stay labelled
«لسه ما اتقاسش» until a real source is connected. Never invent a ranking, a traffic number or a
search volume.

The old MVP (github.com/sadaraai/seo-sadara, Python stdlib + SQLite) is the reference for the engine
logic only. Read it if useful; do not copy its UI or its storage.

---

## 2. Stack and hosting

- **Vite 5 + React 18 + react-router-dom 6 + TypeScript.** Hand-written CSS only: no Tailwind, no UI kit.
- **Hosting: Cloudflare Pages.** Build `npm run build`, serve `dist/`. Keep `public/_redirects` with the
  SPA fallback so a refresh on `/login`, `/app/*` or `/admin` does not 404, and `public/_headers` with
  the cache and security headers.
- **Backend: Supabase** (auth, Postgres, RLS). The database choice is not final yet, so **every read and
  write goes through one thin module** (see §6). Screens must never import a database client directly.
- No paid services, no card, no analytics SDK.

---

## 3. Design system — copy it, do not invent one

The look is the Sadara Studio look: light, warm, editorial. Colour lives in the content; the chrome
stays quiet. Tokens (put them in `src/styles.css` `:root`):

```
--paper: #faf9f7;   --paper-2: #f5f3ef;  --ink: #292724;   --ink-2: #4a4640;
--muted: #78726a;   --line: #eae7e2;     --line-2: #dcd7cf;
--clay: #b4462a;    --clay-2: #8f3520;   --clay-soft: #f2e2db;   /* brand orange */
--pine: #1e3a33;    --pine-2: #142a25;   --sand: #efebe5;   --gold: #c18b45;
--success: #398568; --success-soft: #e6f1ec;
--warning: #c18b45; --warning-soft: #f8efe2;
--error: #c75d55;   --error-soft: #f8e9e7;
--radius: 12px;     --radius-sm: 8px;
--display: 'Almarai', 'Segoe UI', system-ui, sans-serif;
--body: 'IBM Plex Sans Arabic', 'Segoe UI', system-ui, sans-serif;
--wrap: 1240px;
```

Rules that come with it:

- `dir="rtl"` on `<html>`, Arabic copy first. Every layout must be checked at 390 px, 768 px and 1280 px.
- Body 16.5px / line-height 1.7, font-weight 400. Headings use `--display`, weight 800.
- Buttons: clay fill for the primary action, ghost with `--line-2` border for the secondary. Radius 12/8.
- Cards: white surface, `1px solid var(--line)`, `--radius`, `--shadow-card`. Shadows stay subtle.
- Dark surfaces (`--pine`) are for the auth side panel and the closing band, not for the app.
- Use Latin digits everywhere in the UI (١٢٣ is a bug). Keep the studio's digit guard habit: no
  Arabic-Indic digits in shipped source.
- Focus states are visible: `outline: 2px solid var(--clay); outline-offset: 2px`.
- No emoji as icons. Use inline SVG icons, 16–20 px, `currentColor`.

---

## 4. Screens to build (this milestone)

**Public**
- `/` landing: hero (headline + one-line what-it-does + primary CTA), the five steps above as a row of
  cards, a proof block, a plans block, FAQ accordion, footer. Arabic copy, real numbers only.
- `/pricing` plans page reading from the plans table (fallback to constants): Starter / Pro / Business.
- `/login`, `/signup`, `/forgot` — email + password. Signup asks for name, email, password (6+ chars),
  shows the trial credits line, and confirms by email. Google sign-in is out of scope for now.
  The auth screens use the studio pattern: form on one side, `--pine` panel on the other with a short
  value statement.

**Signed-in app** (`/app`, guarded)
- App shell: 240 px sidebar (المواقع، الخطة، المسودات، الموافقات، الرصيد، الإعدادات), header with the
  account menu and a credit pill, mobile drawer under 1024 px.
- `/app` overview: the user's sites, their last analysis score, open tasks, recent activity.
- `/app/sites` list + «ضيف موقع» (URL, product name, description, competitors, audience).
- `/app/sites/:id` tabs: تحليل / الخطة / المسودات / الموافقات / النشاط.
- `/app/billing`: plan, credits, credit history. No checkout this milestone: show the plan and a
  «تواصل للترقية» action.
- `/app/settings`: name, password, language, delete account.

**Admin** (`/admin`, role `admin` only, Arabic only)
- Same shell, admin sidebar: نظرة عامة، المستخدمون، الخطط والأسعار، الاستخدام، المواقع، سجل النشاط.
- Users: search, role, plan, credits, status (active/suspended), last seen, per-user drawer.
- Plans: the three plans with price and credits, editable.
- Usage: credits spent per day, runs per day, top users.
- Every admin action is gated by role on the server side too, not just by hiding the link.

---

## 5. Data model

Write it as SQL files under `supabase/sql/` (dated, one change per file), even while the provider is
undecided, so the schema is the record:

- `profiles` — `id uuid pk` (auth user), `email`, `name`, `role` (`user`|`admin`), `plan_code`,
  `credits int`, `status` (`active`|`suspended`), `created_at`, `last_seen_at`.
- `plans` — `code pk`, `name_ar`, `price_month`, `price_year`, `credits`, `limits jsonb`, `featured`.
- `plan_prices` — `plan_code`, `country`, `currency`, `month`, `year`.
- `sites` — `id`, `user_id`, `url`, `domain`, `product_name`, `description`, `competitors text[]`,
  `audience`, `created_at`.
- `analyses` — `id`, `site_id`, `fetched_at`, `score int`, `metrics jsonb`, `issues jsonb`.
- `plan_items` — `id`, `site_id`, `page_type`, `keyword`, `intent`, `priority`, `scheduled_for`, `reason`,
  `status`.
- `drafts` — `id`, `site_id`, `plan_item_id`, `title`, `body_md`, `meta jsonb`,
  `status` (`pending`|`approved`|`rejected`), `created_at`, `approved_at`.
- `runs` — `id`, `site_id`, `kind`, `status`, `detail`, `started_at`, `finished_at`.
- `activity` — `id`, `user_id`, `site_id`, `message`, `created_at`.
- `usage_events` — `id`, `user_id`, `site_id`, `kind`, `units`, `created_at`.
- `credit_ledger` — `id`, `user_id`, `delta`, `reason`, `balance_after`, `created_at`.

Row-level security: a user reads and writes only rows they own (`user_id = auth.uid()`); `profiles.role`
decides admin access through a `security definer` helper, never through a client-side check alone.
The first account created becomes admin.

---

## 6. The one interface everything goes through

Create `src/lib/` with a single contract, and implement it twice: `mock` (in-memory, for screens and
for the reviewer) and `supabase`. `src/lib/provider.ts` picks one from an env var and the app imports
only from there.

```ts
export type Auth = {
  signUp(input: { name: string; email: string; password: string }): Promise<Session>;
  signIn(input: { email: string; password: string }): Promise<Session>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  session(): Promise<Session | null>;
  onChange(cb: (s: Session | null) => void): () => void;
};
export type Data = {
  me(): Promise<Profile>;
  sites: { list(): Promise<Site[]>; get(id: string): Promise<Site>; create(i: NewSite): Promise<Site>; remove(id: string): Promise<void> };
  analyses: { latest(siteId: string): Promise<Analysis | null>; run(siteId: string): Promise<Analysis> };
  plan: { list(siteId: string): Promise<PlanItem[]>; generate(siteId: string): Promise<PlanItem[]> };
  drafts: { list(siteId: string): Promise<Draft[]>; generate(siteId: string, itemId: string): Promise<Draft>;
            setStatus(id: string, s: 'approved' | 'rejected'): Promise<Draft>; export(id: string, fmt: 'md' | 'html'): Promise<Blob> };
  admin: { users(): Promise<Profile[]>; plans(): Promise<Plan[]>; usage(range: string): Promise<UsageRow[]> };
};
```

Swapping Supabase for another database later must mean writing one more file in `src/lib/`, nothing else.

---

## 7. Working rules

- **Never touch the studio project.** Its repo and its database are out of bounds. This repo only.
- Sync with `main` before every edit: `git fetch origin && git pull --ff-only`.
- Small commits with plain messages. Push to `main` only when the build passes.
- Run `npm run build` before every push. A red build is not "done".
- Arabic copy is written by a human eye: no machine-translated stiffness, no promises of Google
  rankings, no invented statistics. If a number is unknown, say it is not measured yet.
- Mobile first: every screen must work at 390 px with no horizontal scroll.
- Accessibility: real labels on inputs, `aria-current` on the active nav item, visible focus rings,
  keyboard-reachable menus.
- Keep `README.md` current: how to run, how to build, what is real and what is still mock.
