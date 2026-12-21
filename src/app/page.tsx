import { Suspense } from "react";
import { BrowseListings } from "@/components/BrowseListings";
import { getActiveListings } from "@/lib/listingsQuery";

async function ListingsSection() {
  const { listings, fetchedAtMs, errorMessage } = await getActiveListings();
  return (
    <BrowseListings
      initialListings={listings}
      fetchedAtMs={fetchedAtMs}
      errorMessage={errorMessage}
    />
  );
}

function ListingsFallback() {
  return (
    <div className="space-y-4">
      <div className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-xs">
              J
            </span>
            <div>
              <p className="text-base font-semibold leading-tight tracking-tight text-slate-900">
                JobAI India
              </p>
              <p className="text-xs text-slate-500">
                Open internships, jobs &amp; Gov/PSU roles
              </p>
            </div>
          </div>

          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
            Beta · India
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Find legitimate opportunities across India
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Collected from permitted company job boards, remote feeds, and
            curated official notices — browse freely without signing up.
          </p>
        </div>

        <div
          role="note"
          className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900 sm:text-sm"
        >
          <strong>Safety reminder:</strong> Never pay a private employer a
          “registration,” “training,” or “certificate” fee to apply. Official{" "}
          <strong>Gov / PSU</strong> exam fees are shown separately on official
          portals. Always verify final details on the original site.
        </div>

        <Suspense fallback={<ListingsFallback />}>
          <ListingsSection />
        </Suspense>
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-xs leading-5 text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            JobAI India links to external opportunities and is not the employer.
            We do not guarantee third-party postings.
          </p>
          <p className="shrink-0">
            Takedowns / Privacy:{" "}
            <a
              href="mailto:zuwiabrar@gmail.com"
              className="underline decoration-slate-300 underline-offset-2 hover:text-slate-800"
            >
              zuwiabrar@gmail.com
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
