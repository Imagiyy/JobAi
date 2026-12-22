import { Suspense } from "react";
import { BrowseListings } from "@/components/BrowseListings";
import { SiteFooter } from "@/components/SiteFooter";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { filterAndSortListings } from "@/lib/browseEngine";
import { getCachedIndexedCatalog } from "@/lib/listingsQuery";

async function ListingsSection() {
  const { indexed, facets, fetchedAtMs, errorMessage } = await getCachedIndexedCatalog();
  const initialPage = filterAndSortListings(
    indexed,
    facets,
    { page: 1, pageSize: 20, sort: "newest" },
    fetchedAtMs
  );

  return (
    <BrowseListings
      initialPage={initialPage}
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
      <WorkspaceHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Find legitimate opportunities across India
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Collected from permitted company job boards, remote feeds, and
            curated official notices — browse freely, or sign in with Google to
            save preferences and track applications.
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

      <SiteFooter />
    </div>
  );
}
