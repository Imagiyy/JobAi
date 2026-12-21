export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-sm font-semibold text-white">
              J
            </span>
            <span className="text-lg font-semibold tracking-tight">
              JobAI India
            </span>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
            Phase 0 · Setup Complete
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <p className="text-sm font-medium text-zinc-500">
          India-first opportunity finder
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
          Setup complete — ready for Phase 1.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
          This starter page confirms that your website runs locally and is ready
          to connect to Supabase and our first permitted job sources
          (Greenhouse, Himalayas, Jobicy, and sample Gov/PSU listings).
        </p>

        <section className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Done
            </p>
            <p className="mt-2 font-medium text-zinc-900">
              Next.js + Tailwind scaffold
            </p>
            <p className="mt-1 text-sm text-zinc-600">
              Rules file, folders, and blank env template are in place.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Next (Task 2)
            </p>
            <p className="mt-2 font-medium text-zinc-900">
              Database schema &amp; RLS
            </p>
            <p className="mt-1 text-sm text-zinc-600">
              Create core listing tables and security locks in Supabase.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              After (Task 3)
            </p>
            <p className="mt-2 font-medium text-zinc-900">
              First live collector
            </p>
            <p className="mt-1 text-sm text-zinc-600">
              Fetch real India-eligible roles via Greenhouse dry-run.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-4 text-xs text-zinc-500 sm:px-6">
          Aggregated links only — always verify job details and never pay a
          private employer to apply.
        </div>
      </footer>
    </div>
  );
}
