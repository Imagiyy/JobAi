# India-First Job & Internship Aggregator — Final Consolidated Plan (Stage 7)

> **Status:** All decisions from **Stages 1–6** are consolidated here into one standalone reference document.
> **Disclaimer:** I am not a lawyer. All legal, Terms of Service (**ToS**), and free-tier quota notes marked *“verify”* must be confirmed directly on official sites or with a qualified Indian professional before scaling or monetizing.

---

## 1. Executive Summary & Confirmed Decisions

| Decision | Locked Choice |
| :--- | :--- |
| **Product** | Public website that collects open opportunities from across the internet and shows each user personalized matches + a basic application tracker. |
| **Market** | **India only for v1**, with hidden `country_code` (`IN`) and `currency` (`INR`) hooks so other countries can be added later without a rewrite. |
| **Opportunity Types** | **All types & industries**: internships, full-time, part-time, freelance, contract, fresher/entry-level, apprenticeships, graduate trainee, and Gov/PSU recruitments. |
| **Primary Day-1 Audience** | **College students & freshers** (0–1 yr experience), while supporting experienced workers, career changers, and freelancers. |
| **Delivery** | **Responsive website only** in v1 (phones + laptops). No mobile apps and no Email/Telegram/WhatsApp alerts yet (later phase). |
| **Budget & Cards** | **₹0/month**, **no credit/debit card required** free tiers only. |
| **Monetization** | **Undecided / not planned soon.** Kept unblocked structurally (`is_promoted`, `listing_origin`, `plan_tier`), not built in v1. |
| **3-Month Target** | **20–50 active users (up to ~100 max)**, built part-time at **5–10 hrs/week** with **no hard deadline**. |
| **Founder & Build Setup** | Solo **individual founder** (no company registered yet) on **Fedora Linux + Hyprland**, using **Antigravity** (AI writes most code; Git/GitHub & terminal ready). |

---

## 2. Product Scope & Preference Schema (Stage 1)

### Target Users
- **Primary (Day 1):** College students (internships, stipends, deadlines, scam safety) and freshers (entry-level private roles, apprenticeships, Gov/PSU openings).
- **Secondary (supported):** Experienced job seekers, career changers, freelancers/part-time/contract seekers.

### Minimum Lovable v1 vs. Out of Scope
- **Included in v1:**
  - **Open guest browsing** with filters (no forced signup wall).
  - Clean listing cards: title, company, location/work mode, type, pay / **“Unpaid”** badge (+ one-click **“Paid only”** toggle), **“Gov/PSU”** badge + optional display-only metadata (vacancies, official exam fee, age limit note, ad number, deadline), freshness, source credit, original apply link.
  - **“Report broken link or scam”** button + **“Submit an Opportunity”** link (Google Form, moderated).
  - Accounts (**Google Sign-In active first**; Email ready once custom domain + SMTP are added) with **18+ confirmation**, DPDP consent checkbox, and **Delete My Account** button.
  - **Saved Preferences** + **My Matches** tab, **Bookmark**, **Hide**, and **Option B Application Tracker** (*Saved, Applied, Interviewing, Offer, Rejected, Withdrawn* + date + short note).
  - Lightweight **Admin curation form** (for Gov/PSU notices, local non-tech internships, report triage, and `sync_runs` health) + Privacy Policy, Terms, Disclaimer, and dedicated takedown email.
- **Explicitly Out of Scope (v1):**
  - Email, Telegram, or WhatsApp alerts; mobile apps; resume/CV uploads or auto-apply; direct employer accounts/posting; detailed branch/graduation-year eligibility engine; regional-language UI; payments/ads/sponsored slots; sensitive personal user data (phone numbers, government IDs, caste/reservation category).

### v1 Filter & Preference Schema
| Dimension | v1 Status | Notes |
| :--- | :---: | :--- |
| Role / title & include/exclude keywords | **Must-have** | Exclude words (e.g., *telecalling*) cuts student noise. |
| Field / function & industry / sector | **Must-have** | Separates private roles from **Gov/PSU**. |
| Location (city, state) & work mode (remote/hybrid/on-site) | **Must-have** | Hidden `country_code` (`IN`) for future expansion. |
| Employment type & experience level | **Must-have** | Covers all confirmed types + Student/Fresher/etc. |
| Pay / stipend, Paid/Unpaid toggle & “Include Not Disclosed” | **Must-have** | Monthly stipend, annual CTC/LPA, hourly/project; hidden `currency` (`INR`). |
| Deadline / “Immediate” & posting freshness (24h/3d/7d/30d) | **Must-have** | Prevents wasted time on stale postings. |
| Gov/PSU extra info (vacancies, official fee, age note, ad no.) | **Must-have (display only)** | No caste/category stored in user accounts. |
| Education level & skills | **Partial** | Basic degree tier + keyword matching in v1; structured tags/branch/grad year later. |
| Org type | **Partial** | Private/Startup/NGO/Gov-PSU tags; exact headcount bands later. |
| Internship duration/PPO, working language, shift, excluded companies | **Later** | Phase 6 expansion. |

### First 3-Month Success Metrics
| Metric | Early Target |
| :--- | :--- |
| Weekly Active Users (WAU) | **20–50 active users** (max ~100) |
| Activation (% signups saving prefs + clicking Apply or Bookmark) | **≥ 40%** |
| 4-Week Retention (% signups returning in week 4) | **≥ 20%** |
| Outbound Apply Clicks | **≥ 2 / active user / week** |
| Tracker Adoption (% signups updating a status) | **≥ 25%** |
| Stale / Broken Link Rate | **< 5%** |
| Verified Scam Listings Slipped Through | **~0** (reviewed within 24–48 hrs) |

---

## 3. Data Sources & Legal/Compliance Posture (Stage 2)

### Source Strategy (Permitted-First, Individual-Founder Compatible)
| Tier | Sources | Role in v1 | Key Caveat *(verify live)* |
| :--- | :--- | :--- | :--- |
| **Tier 1 (Core v1)** | **Jooble API**, **Public ATS feeds** (Greenhouse, Lever, Ashby, Workable, SmartRecruiters — seeded with 100–200 Indian tech, non-tech & NGO companies), **Himalayas**, **Jobicy**, **Remote OK**, **Curated/Submitted Gov/PSU & local internships** (~30–60 min/wk + Google Form) | Main engine covering tech, non-tech, entry-level, internships, remote contract/freelance, and Gov/PSU at ₹0. | Jooble ~100 req/day *(apply Day 1)*. Himalayas bans redistributing to Google Jobs/aggregators & requires unmodified `applicationLink`. Jobicy max ~1 poll/hr + credit. Remote OK requires attribution link. |
| **Tier 2 (Limited Supplement)** | **JSearch (RapidAPI / Google for Jobs)**, **`schema.org/JobPosting`** on open company pages (`robots.txt`/ToS-allowed) | Optional extra India non-tech & internship reach. | JSearch free tier ~200 req/mo (tiny quota; paid ~\$25/mo for 10k). Third-party gov RSS blogs are **internal alert aids only** (never copy editorial summaries). Skip **Adzuna** (eval-only free tier) & **Arbeitnow** (EU-only); keep **Careerjet** for later live search. |
| **Tier 3 (Do NOT Scrape)** | **Naukri, Indeed, LinkedIn, Internshala, Unstop, Upwork, We Work Remotely, Freelancer.com**, plus login/anti-bot-gated **NCS / AICTE / Employment News** | **Excluded from automated scraping.** *(Note: Founder asked to scrape these if possible; excluded here because they forbid scraping, use logins/WAFs, break constantly, and carry legal/ban risk. Pluggable connectors allow adding official partner APIs later.)* | Safe alternatives: direct ATS feeds, Jooble, tiny JSearch cap, curated official `.gov.in` links, community/startup submission form, and official MoUs/partnerships after growth. |

### Compliance Guardrails *(Not legal advice — verify with an Indian lawyer before scaling/monetizing)*
- **Copyright & ToS:** Store/display factual metadata + **plain-text short summaries (~300–500 chars)** only; credit sources and link to original postings; do **not** emit `schema.org/JobPosting` markup for third-party API listings restricted from syndication (e.g., Himalayas). Save dated ToS PDFs.
- **IT Act, 2000 & `robots.txt`:** Never bypass logins, anti-bot walls, or throttling; respect `robots.txt` and identify requests politely.
- **India DPDP Act, 2023 & Rules:** Reported phased rollout — Rules notified Nov 2025, Phase 1 (DPBI setup) Nov 2025, Phase 2 (Consent Managers) Nov 2026, **Phase 3 (full Data Fiduciary compliance & IT Act Sec 43A/SPDI sunset) May 13, 2027** *(verify official MeitY/DPBI text)*. Build DPDP-ready from Day 1: minimal data, plain-language Privacy Notice, explicit consent, **18+ account signup requirement** (guest browsing open), working **Delete Account** button, and dedicated public takedown/grievance email.

---

## 4. System Architecture & No-Card Free-Tier Stack (Stage 3)

```mermaid
flowchart TD
    S1["Tier 1/2 APIs (Jooble, Himalayas, Jobicy, Remote OK, JSearch cap)"] --> GH["GitHub Actions Scheduler (2-4x/day)"]
    S2["Public ATS Feeds (Greenhouse, Lever, Ashby, Workable, SmartRecruiters)"] --> GH
    S3["Admin Form + Submit Form (Gov/PSU & local internships)"] --> DB["Supabase Postgres + RLS"]
    GH --> RAW["raw_listings (30-day auto-prune)"]
    RAW --> NORM["Normalize, Dedup, Scam-Flag, Expiry Check"]
    NORM --> DB
    AUTH["Supabase Auth (Google active; Email ready later)"] <--> WEB["Next.js (TypeScript) on Vercel Hobby"]
    DB <--> WEB
    WEB --> USER["Users (Guest Browse, My Matches, Bookmarks, Tracker)"]
    WEB --> MON["Sentry Free + sync_runs Log"]
    GH --> MON
```

### Stack, Free Limits & Upgrade Triggers *(verify all quotas before building)*
| Layer | Chosen Free Tier (No Card) | Alternative (No Card) | Key Free Limits | When Outgrown / Next Cost |
| :--- | :--- | :--- | :--- | :--- |
| **Web Hosting + Backend** | **Next.js (TS) + Tailwind on Vercel Hobby** (`*.vercel.app`) | **Cloudflare Pages/Workers Free** *(allows commercial use!)* | 100 GB transfer/mo, 1M function calls/mo, 1/day built-in cron, **NON-COMMERCIAL ONLY**. | **Before any monetization** → move to **Cloudflare Free (₹0)** or **Vercel Pro (~\$20/mo per deploying seat)**. |
| **Database** | **Supabase Free (Postgres)** | **Neon Free** (1 GB, 100 CU-hrs/mo, cold start) | **500 MB DB**, 5 GB egress/mo, 2 active projects, **pauses after 7 days idle** *(daily collector keeps awake — verify)*. No auto backups. | >500 MB DB, backups, or zero-pause SLA → **Supabase Pro (~\$25/mo)**. |
| **Scheduler** | **GitHub Actions Free** | Cloudflare Cron (10 ms CPU — too tight) | Public repo: unmetered. Private repo: **2,000 Linux min/mo** (est. ~240 min/mo used). **Pauses after 60 days without commits.** | Heavy scale → optimize/split or paid runner minutes. |
| **Auth** | **Supabase Auth** | Clerk Free | **50,000 MAU**. Built-in email capped at **~2/hr, team members only!** | **Google Sign-In works Day 1.** For public Email login: custom domain (**~₹500–₹1,000/yr**) + free SMTP (e.g., Resend 3k/mo). |
| **Monitoring** | **Sentry Free** + `sync_runs` table | **PostHog Free** (1M events/mo; disable replays) | 5,000 errors/mo, 1 user, email alerts (drops extras at cap). | Team >1 or >5k errors/mo → Sentry paid or PostHog exceptions. |
| **Optional AI (later)** | **Gemini API Free** (Flash) | None (rules only in v1) | Modest RPM/RPD. **Free-tier inputs may be used to improve models — never send user personal data!** | Heavy/private workloads → paid API tier. |

### Matching & Data Model
- **Matching (v1):** Hard structured filters (+ “Include Not Disclosed” handling) + transparent 0–100 relevance score (title/skill keywords `+40`, city/field `+20`, freshness `+15`/`+8`, clear pay `+10`, direct source `+10`, scam suspect `-50`/hidden). **Later upgrade:** `pgvector` embeddings inside Postgres for semantic matching (public job text only or paid privacy tier; <\$1/mo at small scale).
- **Tables:** `sources`, `sync_runs`, `raw_listings` (30-day prune), `listings` (with `country_code`, `currency`, `gov_meta`, `is_promoted`, `listing_origin`, `dedup_key`, `scam_flag`), `user_profiles` (with `plan_tier`, `age_18_confirmed`, `consent_timestamp`), `user_preferences` (with `alerts_enabled`), `user_listing_actions` (bookmarks, hide, tracker status/date/note), `listing_reports`. **RLS locks** enforced on every table.

### Future Monetization Options (Kept Unblocked, Not Built in v1)
| Option | Trade-Off |
| :--- | :--- |
| **Premium Tier** (alerts, AI summaries, extra filters) | Keeps core free for students; Indian students are price-sensitive without clear speed/exclusivity value. |
| **Sponsored / Promoted Listings** | Strong per-employer revenue; must label clearly & vet strictly to preserve trust. |
| **Direct Employer Self-Post** | Also fills the local non-tech internship gap; adds employer accounts & moderation work. |
| **Affiliate / Career Resources** | Quick to test; easy to hurt trust if cluttered or pushed aggressively. |

*(Reminder: leave **Vercel Hobby** before turning on any monetization.)*

---

## 5. Phased Roadmap (Stage 4 — 5–10 hrs/week, No Hard Deadline)

```mermaid
flowchart TD
    P0["Phase 0: Setup, Seed Start & Repo ★"] --> P1["Phase 1: Keyless Prototype (GH + Himalayas + Jobicy) ★"]
    P0 --> JKEY["Background: Apply & Wait for Jooble API Key"]
    P0 --> SEED["Background: Build 100-200 Tech + Non-Tech Seed List"]
    P1 --> P2["Phase 2: Pipeline, Dedup, Scam, Expiry & Scheduler ★"]
    JKEY --> JCONN["Plug In Jooble Connector"]
    SEED --> P2
    P2 --> P3["Phase 3: Google Auth, RLS, Matches, Tracker & Admin ★"]
    JCONN --> P3
    P3 --> GFORM["Background: Privacy/Terms + Submit-a-Role Form"]
    P3 --> P4["Phase 4: Sentry, Smoke Tests, Compliance & 5-10 Friend Beta ★"]
    JCONN --> P4
    GFORM --> P4
    P4 --> P5["Phase 5: Public Launch (20-100 Active Users) ★"]
    P5 --> P6["Phase 6: Alerts, Domain/Email, AI Matching, Multi-Country"]
```
*(★ = **Critical path** — delays here push back launch.)*

| Phase | Effort | Key Exit Criteria |
| :--- | :--- | :--- |
| **Phase 0: Setup & Key Requests** | 4–8 hrs (~1 wk) | Hello-world deploys to `*.vercel.app`; Supabase connected; Jooble key applied; ToS PDFs saved; 30-company seed started. |
| **Phase 1: Shortest Prototype** | 10–16 hrs (~1.5–3 wks) | Live `*.vercel.app` shows ≥ 50 India-eligible roles from Greenhouse + Himalayas + Jobicy (+ 5 sample Gov/PSU rows) with 4–5 basic filters. |
| **Phase 2: Full Pipeline & Quality** | 18–28 hrs (~2.5–5 wks) | Jooble (once key arrives), Lever/Ashby/Workable/SmartRecruiters, Remote OK, optional JSearch cap; normalization, dedup, scam flags, expiry, `raw_listings` prune, GitHub Actions runs 3 days cleanly unattended. |
| **Phase 3: Accounts, Matches & Tracker** | 20–30 hrs (~3–5.5 wks) | Google Sign-In, 18+ consent, Delete Account, RLS verified with 2 accounts, My Matches, Bookmarks/Hide, Option B Tracker, full v1 filters, Gov/PSU fields, Admin form, Google Form & Report button. |
| **Phase 4: Testing, Compliance & Beta** | 10–16 hrs (~1.5–3 wks) | Sentry live, Privacy/Terms/Disclaimer + takedown email, broken-link rate <5%, 5–10 friend beta completed with zero blocker bugs. |
| **Phase 5: Public Launch & Ops** | 6–10 hrs + **1–2 hrs/wk** | 20–50+ active users (max ~100); weekly Gov/PSU & internship curation + report review. |
| **Phase 6: Later Expansion** | Future | Email/Telegram/WhatsApp alerts, custom domain + Email SMTP login, extra filters (branch/grad yr/duration/PPO/language/shift), `schema.org` readers, `pgvector` AI matching, partner API outreach, multi-country rollout, optional monetization. |

**Total to launch (Phases 0–4): ~62–98 hours → roughly 8–16 weeks (~2–4 months) at 5–10 hrs/week.**

---

## 6. Key Risks & Mitigations Summary (Stage 5)

| Area | Top Risk | Key Mitigation & Habit |
| :--- | :--- | :--- |
| **Scam Internships** | Pay-to-intern / fee / WhatsApp task scams. | Fee-keyword flag (exempts Gov/PSU), safety banner, moderated Google Form, **login-gated auto-hide after 2–3 distinct user reports** pending 24–48 hr review. |
| **Source Breakage** | API format changes, rate limits, shutdowns. | Isolated pluggable connectors, polite polling, 30-day `raw_listings` buffer, `sync_runs` health view, no single-source dependency. |
| **Data Quality** | Duplicates, dead links, mislabeled experience. | Exact + soft dedup, deadline/ATS-absence/30-day expiry, `"3+ yrs"` check, user link-report button. |
| **Security & User Data** | RLS bugs, leaked `service_role` key, **XSS** from feed HTML. | Minimal data, plain-text summary stripping (no `dangerouslySetInnerHTML`), safe `http(s)` links only, `.env.local` in `.gitignore`, GitHub/Vercel Secrets, **2FA everywhere**, 2-account RLS test. |
| **Limits & Backups** | Free-tier pauses (500 MB DB, 7-day idle, **60-day GitHub cron pause**); no auto DB backups. | **Monthly 15-min check:** verify `<70%` usage, check `sync_runs`, export encrypted off-site backup of user tables, make one small commit if quiet. |
| **Legal & Cost Cliffs** | ToS/copyright complaints, DPDP under-18/May 2027, Vercel Hobby non-commercial rule. | Tier 1/2 only, summary + attribution, 18+ signup + Delete Account, dedicated takedown email (24–48 hr response), move off Vercel Hobby before any revenue. |
| **Abuse & Traffic Spikes** | Report brigading, spam forms, viral college post. | Login + 1 report/user/listing; moderated forms; paginate (20/page) & cache public Browse (5–15 min). |

---

## 7. Build Workflow & Costs Summary (Stage 6)

### Working with Antigravity on Fedora + Hyprland
- **Single TypeScript repo:** `PROJECT_RULES.md`, `src/` (Next.js UI/lib/types), `collectors/` (isolated source modules, `normalize.ts`, `dedup.ts`, `expiry.ts`, `scamGuard.ts`, `seeds/companies.json`, `run.ts`), `supabase/migrations/`, `.github/workflows/sync-jobs.yml`, `docs/tos-snapshots/`.
- **5-step task loop:** 1 tiny goal (15–60 min) → 4-part prompt (*read `PROJECT_RULES.md`, exact goal, guardrails, verify+explain*) → run `npm run lint && npx tsc --noEmit && npm run build` (plus `--dry-run`, RLS check, or DevTools mobile view `Ctrl+Shift+M`) → glance at `git status` & `git diff --stat` → commit & push checkpoint.
- **Recovery:** `git restore .` (discard messy edits), `git revert HEAD` (undo bad commit), fresh chat pointing to `PROJECT_RULES.md` + exact error; **rotate any leaked key immediately**.
- **Starter Prompts (in Stage 6 above):**
  1. **Prompt 1 (Phase 0):** Next.js/TS/Tailwind scaffold + `PROJECT_RULES.md` + `.env.example` + `.gitignore` + build check.
  2. **Prompt 2 (Phase 1A):** `supabase/migrations/001_initial_schema.sql` with core tables, future hooks, seeded sources, and RLS.
  3. **Prompt 3 (Phase 1B):** First pluggable connector `collectors/sources/greenhouse.ts` + plain-text normalization + safe URL check + `--dry-run` CLI runner.

### Expected Monthly Cost Trajectory
| Stage | Monthly Cost | What Triggers the Next Step |
| :--- | :---: | :--- |
| **v1 Beta (20–100 users, non-commercial)** | **₹0 / mo** *(no card)* | — |
| **Optional Domain + Email Sign-In** | **~₹500–₹1,000 / yr** | Wanting public Email login (SMTP) or custom brand domain. |
| **Any Monetization / Commercial Launch** | **₹0** (move to Cloudflare Free) **or ~\$20/mo** (Vercel Pro) | Vercel Hobby prohibits commercial use. |
| **Growing Traffic / DB / Backups** | **~\$25/mo** (Supabase Pro) | >500 MB DB, >5 GB egress, or automatic daily backups needed. |
| **Optional Broader Job Feed** | **~\$25/mo** (JSearch paid) | Outgrowing 200 req/mo free cap. |

---

## 8. Open Questions & Pre-Build Verification Checklist

Complete these checks before/during **Phase 0** and before public scaling:
1. **Verify live API terms & quotas (save dated PDFs in `docs/tos-snapshots/`):** Jooble (individual-founder approval + exact daily cap), Himalayas, Jobicy, Remote OK, JSearch, and each ATS's acceptable-use terms.
2. **Verify current free-tier limits & rules:** Vercel Hobby, Supabase Free (especially whether daily collector writes reset the 7-day pause timer!), GitHub Actions (2,000 private min/mo & 60-day pause), Sentry Free.
3. **Legal check (with a qualified Indian lawyer before wide scaling or May 13, 2027):** Confirm exact **DPDP Act 2023 & DPDP Rules** obligations (including **under-18** college students, Privacy Notice wording, breach reporting, log retention), Terms/disclaimer wording, and whether business registration is needed before commercial APIs/revenue.
4. **Verify 3 real Greenhouse board tokens** hiring in India when running Prompt 3 (plus begin growing your 100–200 tech, non-tech, and NGO company seed list).
5. **Create dedicated free site email** (for privacy/takedown requests + Sentry alerts) and enable **2FA** on GitHub, Supabase, Vercel, and that email.
6. **Confirm Node.js version** on Fedora (`node -v && npm -v && git --version`; aim for Node 20 LTS or 22 LTS).
7. **Revisit later (not blocking launch):** When to add a custom domain + SMTP for Email login, whether to move to Cloudflare Pages Free before any monetization, and whether official partnerships (NCS/AICTE/job boards) become realistic once you grow past 100 active users.
