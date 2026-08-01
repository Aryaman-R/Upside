# Deploying Upside

Upside builds to a **static site** (`npm run build` → `dist/`) and runs fully
client-side on its seed data, so it can be hosted anywhere that serves static
files. This guide covers getting a clean, shareable demo URL — ideal for sharing
with reviewers (e.g. a YC application).

## TL;DR

- **Recommended: Vercel.** Zero config, auto-detects Vite, handles SPA routing,
  redeploys on every push. A committed [`vercel.json`](../vercel.json) makes the
  setup explicit.
- **No environment variables are required.** Cloud sync (Supabase) is optional;
  with the env vars unset the app runs entirely local on seed data — exactly what
  you want for a public demo.
- **The app uses client-side routing,** so the host must serve `index.html` for
  every path (SPA fallback). The committed [`vercel.json`](../vercel.json) and
  [`public/_redirects`](../public/_redirects) handle this for all the hosts below.

## The one thing every host must do: SPA fallback

Upside uses React Router, so deep links like `/connect`, `/portfolio`,
`/money-kept`, and `/?tour=1` are resolved in the browser. The host must rewrite
**all** unmatched routes to `/index.html` (HTTP 200), or those URLs 404 on
refresh. This repo ships the config for that:

- `vercel.json` → `rewrites` all routes to `/index.html` (Vercel).
- `public/_redirects` → `/*  /index.html  200` (Netlify **and** Cloudflare Pages
  both honor this; Vite copies it into `dist/` on build).

---

## Option A — Vercel (recommended)

1. Push to GitHub (already done: `Aryaman-R/Upside`).
2. On [vercel.com](https://vercel.com) → **Add New → Project** → import the repo.
3. Accept the auto-detected settings (Framework: **Vite**, Build: `npm run build`,
   Output: `dist`). Leave environment variables empty.
4. **Deploy.** You get an HTTPS `*.vercel.app` URL that redeploys on every push to
   `master`, plus a preview URL per pull request.

`vercel.json` is committed, so the build command, output dir, and SPA rewrite are
explicit and reproducible.

## Option B — Netlify

1. [app.netlify.com](https://app.netlify.com) → **Add new site → Import from Git**.
2. Build command `npm run build`, publish directory `dist`.
3. Deploy. SPA fallback comes from the committed `public/_redirects`.

## Option C — Cloudflare Pages

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Build command `npm run build`, output directory `dist`.
3. Deploy. SPA fallback also comes from `public/_redirects`.

## Option D — GitHub Pages (works, but more friction)

GitHub Pages serves from a subpath (`/<repo>/`) and has no native SPA fallback,
so it needs two changes the other hosts don't:

1. Set `base: '/Upside/'` in `vite.config.js` (so asset URLs resolve under the
   subpath).
2. Add an SPA fallback (e.g. copy `dist/index.html` to `dist/404.html` after
   build) so deep links don't 404.

Because of this extra setup, prefer Vercel/Netlify/Cloudflare for a demo.

---

## Optional: enable cloud sync (Supabase)

The demo does **not** need this. To enable accounts + multi-device sync, set two
build-time environment variables in your host's dashboard:

```
VITE_SUPABASE_URL=https://YOUR-PROJECT-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

Then apply `supabase/migrations/0001_init.sql` to your project. With these unset,
the app is fully local/offline. See [`../supabase/README.md`](../supabase/README.md)
and [`BACKEND.md`](BACKEND.md).

---

## Sharing the demo (for reviewers / YC)

- The app is **self-guiding**: onboarding runs on first load, then the guided
  walkthrough is offered automatically.
- Link straight into the tour by appending **`?tour=1`** to the URL
  (e.g. `https://your-demo.vercel.app/?tour=1`).
- Reviewers can reset and replay anytime via the **Restart demo** button
  (sidebar footer / mobile "More" sheet).
- Everything runs on simulated seed data — no sign-in, no setup, nothing real to
  configure. See the "What's real vs. simulated" note in the [README](../README.md).
