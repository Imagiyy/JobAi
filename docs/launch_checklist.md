# Launch & Setup Checklist (Phase 4 — Human Steps)

Everything in the codebase is built and verified locally. Complete these quick free-tier dashboard steps in order to take **JobAI India** live!

## 1. Apply Phase 3 Database Migration (`002_user_tables.sql`)
1. Open **Supabase → SQL Editor → New query**.
2. Paste `supabase/migrations/002_user_tables.sql` and click **Run**.
3. Confirm `user_profiles`, `user_preferences`, `user_listing_actions`, and `listing_reports` appear in **Table Editor**.

## 2. Turn On Google Sign-In (Free, No Card)
1. In **Google Cloud Console**, create a free project → **APIs & Services → OAuth consent screen** (External, add `zuwiabrar@gmail.com` as contact email).
2. Create **OAuth 2.0 Client ID** (Web application):
   - Authorized redirect URI: `https://<YOUR-SUPABASE-REF>.supabase.co/auth/v1/callback`
3. Copy the **Client ID** and **Client Secret** into **Supabase → Authentication → Providers → Google** (enable it).
4. Under **Supabase → Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (switch to `https://<your-app>.vercel.app` once deployed!).
   - Redirect URLs: add both `http://localhost:3000/auth/callback` and `https://<your-app>.vercel.app/auth/callback`.

## 3. Promote Yourself to Admin
After signing in once with Google on your app, run in **Supabase SQL Editor**:
```sql
update public.user_profiles
set role = 'admin', age_18_confirmed = true, consent_accepted_at = now()
where user_id = (select id from auth.users where email = 'zuwiabrar@gmail.com');
```
Reload the site — **Admin** will appear in the top nav bar!

## 4. Connect GitHub & Turn On Twice-Daily Collector Cron
1. Create a new empty GitHub repo under your `zuwiabrar@gmail.com` account (private is totally fine — 2,000 min/mo free!).
2. Push your code:
   ```bash
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. In **GitHub Repo → Settings → Secrets and variables → Actions**, add 3 secrets:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `JOOBLE_API_KEY` *(recommend rotating this key first since it was shared in chat!)*
4. Go to **Actions → Sync Job Listings → Run workflow** once manually to verify green checkmark + new row in `sync_runs`.

## 5. Deploy Free to Vercel Hobby (`*.vercel.app`)
> Remember: **Vercel Hobby is non-commercial beta only.** Move to **Cloudflare Pages Free** or **Vercel Pro (\$20/mo)** before turning on *any* monetization.
1. Sign in to Vercel with GitHub → **Add New Project** → select your repo.
2. Add Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   *(Do NOT add `SUPABASE_SERVICE_ROLE_KEY` or `JOOBLE_API_KEY` to Vercel — the website never needs them!)*
3. Click **Deploy** and update Supabase **URL Configuration** with your new `https://<your-app>.vercel.app` URL.

## 6. Optional Safety & Beta Polish
- **Submit an Opportunity link:** Create a free Google Form for startups, NGOs, and college placement cells to send local non-tech internships (review manually via `/admin` — never auto-publish!).
- **Error monitoring:** Connect **Sentry Free** (no card, 5k errors/mo) when ready.
- **2-Account RLS check:** Open an incognito window with a second Google account and confirm Account B cannot see Account A's saved jobs or `/admin`.
- **Replace sample Gov/PSU rows** anytime with: `npx tsx collectors/seed-sample-gov.ts --remove` and add real live notices via `/admin`.
- **Friend beta:** Share with 5–10 classmates/friends first (test phone view, filter clarity, Google login, Tracker, Report button).

## 7. Monthly 15-Minute Maintenance Habit
On the 1st Sunday of every month:
1. Check `/admin → Source Health` for any failing source.
2. Check **Supabase / Vercel / GitHub** usage bars stay below **70%**.
3. Export a backup copy of `user_profiles`, `user_preferences`, and `user_listing_actions` from Supabase Table Editor (store privately off-site, never in GitHub!).
4. Commit one small seed-list update so GitHub Actions never hits its **60-day inactivity cron pause**.
5. Before **May 13, 2027**, review `/privacy`, `/terms`, and the under-18 signup rule with a qualified Indian lawyer.
