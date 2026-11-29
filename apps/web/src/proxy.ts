import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  isAdminPath,
  loginRedirectFor,
  isMobileApiPath,
  routeRedirect,
  routeRewrite,
} from "@/lib/auth-routes";
import { isAdminUserId } from "@/lib/admin/allowlist";

/** A path no route answers: rewriting to it renders the ordinary 404. */
const NOT_FOUND_PATH = "/_not-found-overload";

/**
 * Next.js 16 Proxy (formerly Middleware). Three jobs:
 *  1. Refresh the Supabase auth session cookie on every request.
 *  2. OPTIMISTICALLY redirect unauthenticated requests away from protected
 *     routes to /login (and signed-in visitors away from login and signup).
 *     This is defense-in-depth only — the protected layout's requireAccount()
 *     and every server action re-check the session authoritatively.
 *  3. Serve the public landing page at `/` to signed-out visitors (a rewrite,
 *     so the URL stays `/`); a signed-in lifter's `/` is Today, untouched
 *     (Public Landing Page & Changelog, spec §7).
 */

export async function proxy(request: NextRequest) {
  // The mobile API authenticates with a bearer token in its own request
  // pipeline (Pitch 21c spec §15): no cookie to refresh, no redirect, and no
  // second Auth call here. Every other path is handled exactly as before.
  if (isMobileApiPath(request.nextUrl.pathname)) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect while preserving any session cookies the Supabase client refreshed
  // during getUser(): a plain NextResponse.redirect would drop them, leaving the
  // client with a stale refresh token and bouncing it back to /login next time.
  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    // A target may carry its own query (the login return to a share link).
    const [pathname, search] = path.split("?");
    url.pathname = pathname;
    if (search !== undefined) url.search = `?${search}`;
    const redirect = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    return redirect;
  };

  const target = routeRedirect(request.nextUrl.pathname, Boolean(user));
  if (target)
    return redirectTo(
      target === "/login" ? loginRedirectFor(request.nextUrl.pathname) : target,
    );

  const landing = routeRewrite(request.nextUrl.pathname, Boolean(user));
  if (landing) {
    const url = request.nextUrl.clone();
    url.pathname = landing;
    // `{ request }` forwards the request cookies Supabase refreshed above to
    // the render, so the landing page never re-checks a spent token (review
    // finding 6 on PR #121); the response cookies go to the browser.
    const rewrite = NextResponse.rewrite(url, { request });
    for (const cookie of response.cookies.getAll()) {
      rewrite.cookies.set(cookie);
    }
    return rewrite;
  }

  // Admin Center & Feedback (spec R23): a signed-in non-admin gets the very
  // same 404 as a URL that does not exist — status included, which a page
  // that has started streaming can no longer change — and not one byte of
  // the admin area. Optimistic like the redirect above: requireAdmin() on
  // every admin page and action is the authoritative check.
  if (
    user &&
    isAdminPath(request.nextUrl.pathname) &&
    !isAdminUserId(user.id)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = NOT_FOUND_PATH;
    url.search = "";
    const rewrite = NextResponse.rewrite(url);
    for (const cookie of response.cookies.getAll()) {
      rewrite.cookies.set(cookie);
    }
    return rewrite;
  }
  return response;
}

export const config = {
  // Run on everything except Next internals and static asset files.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
