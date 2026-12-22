"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import type { UserProfile } from "@/types/user";

interface AuthUser {
  id: string;
  email?: string;
}

export function WorkspaceHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [consentChecked18, setConsentChecked18] = useState(false);
  const [consentCheckedPrivacy, setConsentCheckedPrivacy] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      Promise.resolve().then(() => {
        if (mounted) setLoadingAuth(false);
      });
      return () => {
        mounted = false;
      };
    }

    let lastLoadedUid: string | null = null;

    async function loadProfile(userId: string) {
      if (lastLoadedUid === userId) return;
      lastLoadedUid = userId;
      const { data } = await supabase!
        .from("user_profiles")
        .select("user_id, display_name, age_18_confirmed, consent_accepted_at, role, plan_tier")
        .eq("user_id", userId)
        .maybeSingle();
      if (mounted) {
        setProfile((data as UserProfile | null) ?? null);
        setProfileLoaded(true);
      }
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const u = session?.user
        ? { id: session.user.id, email: session.user.email }
        : null;
      setUser(u);
      setLoadingAuth(false);
      if (u) {
        loadProfile(u.id);
      } else {
        lastLoadedUid = null;
        setProfile(null);
        setProfileLoaded(false);
      }
    });

    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      const u = data.user ? { id: data.user.id, email: data.user.email } : null;
      setUser(u);
      setLoadingAuth(false);
      if (u) loadProfile(u.id);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function handleGoogleSignIn() {
    setAuthNotice(null);
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setAuthNotice("Supabase is not configured yet.");
      return;
    }
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(pathname || "/")}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) {
      setAuthNotice("Google sign-in is not enabled yet in Supabase Auth.");
    }
  }

  async function handleSignOut() {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  async function handleConfirmConsent() {
    if (!user || !consentChecked18 || !consentCheckedPrivacy) return;
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    setSavingConsent(true);
    setAuthNotice(null);

    const nowIso = new Date().toISOString();
    // Use UPDATE directly instead of UPSERT because `user_id` is intentionally
    // excluded from authenticated UPDATE column grants (least-privilege security).
    const { data: updated, error: updErr } = await supabase
      .from("user_profiles")
      .update({
        age_18_confirmed: true,
        consent_accepted_at: nowIso,
      })
      .eq("user_id", user.id)
      .select("user_id, display_name, age_18_confirmed, consent_accepted_at, role, plan_tier")
      .maybeSingle();

    let finalError = updErr;
    let savedProfile = updated as UserProfile | null;

    if (!updErr && !savedProfile) {
      // Fallback only if profile row didn't exist yet (e.g., pre-trigger user).
      const { data: inserted, error: insErr } = await supabase
        .from("user_profiles")
        .insert({
          user_id: user.id,
          age_18_confirmed: true,
          consent_accepted_at: nowIso,
        })
        .select("user_id, display_name, age_18_confirmed, consent_accepted_at, role, plan_tier")
        .single();
      finalError = insErr;
      savedProfile = inserted as UserProfile | null;
    }

    setSavingConsent(false);
    if (!finalError && savedProfile) {
      setProfile(savedProfile);
      router.refresh();
    } else {
      setAuthNotice(
        `Could not save consent: ${finalError?.message ?? "unknown error"}`
      );
    }
  }

  const needsConsent =
    Boolean(user) &&
    profileLoaded &&
    (profile === null || !profile.age_18_confirmed || !profile.consent_accepted_at);

  const navLink = (href: string, label: string) => (
    <Link
      href={href}
      className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
        pathname === href
          ? "bg-indigo-50 text-indigo-700"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-xs">
              J
            </span>
            <div>
              <p className="text-base font-semibold leading-tight tracking-tight text-slate-900">
                JobAI India
              </p>
              <p className="text-xs text-slate-500">
                Internships, jobs &amp; Gov/PSU
              </p>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1.5">
            {navLink("/", "Browse")}
            {user && navLink("/submit", "Submit Role")}
            {user && navLink("/tracker", "My Tracker")}
            {user && navLink("/settings", "Preferences")}
            {user && profile?.role === "admin" && navLink("/admin", "Admin")}

            {!loadingAuth && !user && (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="ml-1 inline-flex min-h-[36px] items-center rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 sm:text-sm"
              >
                Continue with Google
              </button>
            )}

            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="ml-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Sign out
              </button>
            )}
          </nav>
        </div>
        {authNotice && (
          <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
            {authNotice}
          </div>
        )}
      </header>

      {/* Mandatory DPDP + 18+ consent gate after first Google sign-in */}
      {needsConsent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="consent-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="consent-title" className="text-lg font-semibold text-slate-900">
              One quick step before saving
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              To comply with India’s DPDP Act rules while we run our v1 beta,
              account features (saved preferences, bookmarks, tracker, reports)
              require confirming the two boxes below. Guests can always browse
              without an account.
            </p>

            <div className="mt-4 space-y-3 text-sm text-slate-700">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={consentChecked18}
                  onChange={(e) => setConsentChecked18(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>I confirm that I am <strong>18 years or older</strong>.</span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={consentCheckedPrivacy}
                  onChange={(e) => setConsentCheckedPrivacy(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>
                  I agree to the{" "}
                  <Link href="/privacy" className="underline text-indigo-700">
                    Privacy Policy
                  </Link>{" "}
                  and{" "}
                  <Link href="/terms" className="underline text-indigo-700">
                    Terms of Use
                  </Link>{" "}
                  and consent to storing my preferences, bookmarks, and tracker
                  notes. (You can delete your account anytime in Settings.)
                </span>
              </label>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              {authNotice && (
                <p className="mr-auto text-xs text-rose-700">{authNotice}</p>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Sign out
              </button>
              <button
                type="button"
                disabled={!consentChecked18 || !consentCheckedPrivacy || savingConsent}
                onClick={handleConfirmConsent}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {savingConsent ? "Saving…" : "Confirm & continue"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
