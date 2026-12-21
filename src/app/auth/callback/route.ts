import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer } from "@/lib/supabaseServer";

function getSafeNextPath(raw: string | null): string {
  // Prevent open-redirect attacks: only allow single-slash relative paths.
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = getSafeNextPath(searchParams.get("next"));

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
