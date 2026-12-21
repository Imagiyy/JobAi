import { SiteFooter } from "@/components/SiteFooter";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <WorkspaceHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-10 text-sm leading-7 text-slate-700 sm:px-6">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <strong>Beta draft notice:</strong> Review this policy with a
          qualified Indian legal professional before wide scaling or India’s
          DPDP Rules full compliance deadline.
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-slate-950">
          Privacy Policy
        </h1>
        <p>
          <strong>JobAI India</strong> is designed to collect the minimum
          personal data needed to run saved job preferences, bookmarks, and an
          application status tracker.
        </p>

        <section>
          <h2 className="text-base font-semibold text-slate-900">
            1. What we collect
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong>Guests:</strong> You can browse and filter listings
              without creating an account.
            </li>
            <li>
              <strong>Signed-in accounts (18+ only):</strong> Google sign-in
              identifier/name/email managed by Supabase Auth, your 18+ &amp;
              consent confirmation timestamp, saved filter preferences,
              bookmarks/hidden roles, tracker statuses/notes, and any listing
              reports you submit.
            </li>
            <li>
              We do <strong>not</strong> collect phone numbers, government IDs,
              resumes/CVs, or caste/reservation category data in v1.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900">
            2. Why we store it &amp; how it is protected
          </h2>
          <p className="mt-1">
            Your data is used solely to show your personalized matches,
            bookmarks, tracker notes, and keep listings safe from spam/scams. We
            do not sell your personal data. Database Row-Level Security (RLS)
            isolates each user’s private records.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900">
            3. Deletion &amp; grievance contact
          </h2>
          <p className="mt-1">
            You can permanently delete your account and all stored preferences,
            bookmarks, notes, and reports anytime from{" "}
            <strong>Preferences → Delete my account</strong>. For privacy
            questions or requests, email{" "}
            <a
              href="mailto:zuwiabrar@gmail.com"
              className="text-indigo-700 underline"
            >
              zuwiabrar@gmail.com
            </a>
            .
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
