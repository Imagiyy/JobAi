import { SiteFooter } from "@/components/SiteFooter";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <WorkspaceHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-10 text-sm leading-7 text-slate-700 sm:px-6">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <strong>Beta draft notice:</strong> Review these terms with a
          qualified Indian legal professional before wide scaling or adding any
          paid features.
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-slate-950">
          Terms of Use &amp; Disclaimer
        </h1>

        <section>
          <h2 className="text-base font-semibold text-slate-900">
            1. Aggregator role only
          </h2>
          <p className="mt-1">
            JobAI India collects short factual summaries and links to open
            opportunities published on third-party career pages, permitted
            feeds, and official portals. We are <strong>not</strong> the
            employer, recruiter, or government authority, and we do not
            guarantee the accuracy, availability, or legitimacy of external
            postings. Always verify details on the original site before applying.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900">
            2. Safety against scams
          </h2>
          <p className="mt-1">
            Never pay a private company a registration, training, security, or
            certificate fee to apply for a job or internship. Official
            Government/PSU exam fees are labeled separately and must only be
            paid through official <code>.gov.in</code> / PSU websites.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900">
            3. Age requirement for accounts
          </h2>
          <p className="mt-1">
            Anyone may browse listings publicly. Creating an account requires
            confirming that you are <strong>18 years or older</strong>.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-slate-900">
            4. Source attribution &amp; takedowns
          </h2>
          <p className="mt-1">
            Listings credit their source and link back to the original posting.
            If you represent a company or website and want a listing or source
            removed, email{" "}
            <a
              href="mailto:zuwiabrar@gmail.com"
              className="text-indigo-700 underline"
            >
              zuwiabrar@gmail.com
            </a>{" "}
            and we aim to respond within 24–48 hours.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
