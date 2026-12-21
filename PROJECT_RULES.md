# Project Rules — India-First Job & Internship Aggregator

> Read this file before making changes. These rules reflect the approved decisions in `docs/final_product_plan.md`.

## Product & Scope
- **Market:** India only for v1, always storing internal `country_code = 'IN'` and `currency = 'INR'` so other countries can be added later without a rewrite.
- **Primary audience:** College students and freshers, while supporting all opportunity types (internships, full-time, part-time, freelance, contract, apprenticeships, graduate trainee, Gov/PSU) across all industries.
- **Guest browsing:** Public Browse & filters work without logging in. Accounts are required for saved preferences, bookmarks, hiding, and the application tracker.
- **Unpaid internships & Gov/PSU:** Show unpaid internships with a clear `"Unpaid"` badge and a `"Paid only"` toggle. Display Gov/PSU extra info (vacancies, official exam fee, age note, ad number, deadline) as read-only text — do NOT collect sensitive personal data (like caste/reservation category, phone numbers, IDs, or resumes) in v1.
- **Out of scope for v1:** Email/Telegram/WhatsApp alerts, mobile apps, resume uploads/parsing, auto-apply, employer self-posting, payments/ads/sponsored slots, regional UI languages.

## Data Sources & Legality (Hard Rules)
- **Permitted sources + manual curation only.** Pluggable connectors live in `collectors/sources/` (one file per source).
- **NEVER build scrapers or anti-bot/login bypasses** for restricted platforms: Naukri, Indeed, LinkedIn, Internshala, Unstop, Upwork, We Work Remotely, Freelancer.com, or login-walled government portals (NCS, AICTE).
- **Plain-text short summaries only:** Strip external HTML job descriptions to plain text (max ~500 chars). NEVER use `dangerouslySetInnerHTML`. Only accept `http://` or `https://` links.
- **Attribution & links:** Always credit the source and preserve unmodified apply URLs where required by the provider (e.g., Himalayas, Jobicy). Do NOT emit `schema.org/JobPosting` markup for third-party API listings that restrict syndication.

## Security, Privacy & Free-Tier Rules
- **No paid services or credit-card tiers:** Keep everything compatible with no-card free tiers (Vercel Hobby non-commercial beta, Supabase Free, GitHub Actions Free, Sentry Free). Note: move off Vercel Hobby before ANY monetization.
- **Secret hygiene:** NEVER put `SUPABASE_SERVICE_ROLE_KEY`, `JOOBLE_API_KEY`, `JSEARCH_API_KEY`, or any secret in browser code or under the `NEXT_PUBLIC_` prefix. Never commit `.env.local` or paste real keys into chat.
- **Row-Level Security (RLS):** Every table in Supabase must have RLS enabled. Public users can only read active listings and enabled sources; user tables restrict access strictly to the row's owning user.
- **DPDP Act readiness:** Keep an 18+ confirmation checkbox, explicit consent timestamp, working Delete Account flow, and public takedown/privacy contact email.
- **Google Sign-In first on `*.vercel.app`:** Supabase's built-in email sender is capped at ~2/hr (team members only), so keep Email login disabled until a custom domain + SMTP provider are configured.

## Working With the Founder
- Keep tasks small, focused, and testable — change only the files needed for the current task.
- Explain changes in plain language (define technical terms the first time they appear).
- Before finishing any code task, run `npm run lint && npx tsc --noEmit && npm run build`.
- Also read `AGENTS.md` for Next.js 16 conventions in `node_modules/next/dist/docs/`.
