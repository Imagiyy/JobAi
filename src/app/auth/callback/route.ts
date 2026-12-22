import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer } from "@/lib/supabaseServer";

function getSafeNextPath(raw: string | null, origin: string): string {
  // Prevent open-redirect attacks including //evil.com and /\evil.com.
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/";
  }
  try {
    const resolved = new URL(raw, origin);
    if (resolved.origin !== origin) return "/";
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return "/";
  }
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = getSafeNextPath(searchParams.get("next"), origin);

  if (code) {
    const supabase = await createSupabaseServer();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        const res = NextResponse.redirect(`${origin}${nextPath}`);
        res.headers.set("Cache-Control", "no-store");
        return res;
      }
    }
  }

  return NextResponse.redirect(`${origin}/?authError=1`);
}
