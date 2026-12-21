import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-6 text-xs leading-5 text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          JobAI India links to external opportunities and is not the employer.
          Always verify final details on the original website.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/privacy" className="underline decoration-slate-300 underline-offset-2 hover:text-slate-800">
            Privacy
          </Link>
          <Link href="/terms" className="underline decoration-slate-300 underline-offset-2 hover:text-slate-800">
            Terms
          </Link>
          <a
            href="mailto:zuwiabrar@gmail.com"
            className="underline decoration-slate-300 underline-offset-2 hover:text-slate-800"
          >
            Takedowns: zuwiabrar@gmail.com
          </a>
        </div>
      </div>
    </footer>
  );
}
