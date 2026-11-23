import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";

const PUBLIC_PATHS = ["/login", "/forgot-password", "/set-password"];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );
  const { data: { user } } = await supabase.auth.getUser();
  const isPublic = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (user && isPublic && request.nextUrl.pathname !== "/set-password") {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    return NextResponse.redirect(url);
  }
  // AU-15: a temp-password account is forced to /set-password before anything else.
  if (user && !isPublic) {
    const { data: me } = await supabase
      .from("app_users")
      .select("must_change_password")
      .eq("id", user.id)
      .maybeSingle();
    if (me?.must_change_password) {
      const url = request.nextUrl.clone();
      url.pathname = "/set-password";
      return NextResponse.redirect(url);
    }
  }
  // AU-17: TOTP is required for Super Admin and Accounts — gate everything except /profile
  // (where they set it up) and /set-password, until a verified factor exists.
  if (user && !isPublic && request.nextUrl.pathname !== "/profile") {
    const { data: myProfiles } = await supabase
      .from("user_profiles")
      .select("profiles(name)")
      .eq("user_id", user.id);
    const needsTotp = (myProfiles ?? []).some((r) => {
      const name = (r.profiles as { name: string } | null)?.name;
      return name === "Super Admin" || name === "Accounts";
    });
    if (needsTotp) {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const hasVerified = (factors?.totp ?? []).some((f) => f.status === "verified");
      if (!hasVerified) {
        const url = request.nextUrl.clone();
        url.pathname = "/profile";
        return NextResponse.redirect(url);
      }
    }
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|woff2?)$).*)"],
};
