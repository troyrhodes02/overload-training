/**
 * PA3 (Public Accounts spec R9, §11) — the recovery/support/verify public
 * paths and the reintroduced `/auth/confirm` code-exchange callback.
 */

const verifyOtp = jest.fn();
const getUser = jest.fn();

jest.mock("@/lib/supabase/server", () => ({
  createServerSupabase: jest.fn(async () => ({
    auth: { verifyOtp, getUser },
  })),
}));

// The verification write goes through the account-scoped client; record it.
const updateMany = jest.fn(async () => ({ count: 1 }));
const findUnique = jest.fn(async () => ({ emailVerifiedAt: new Date() }));
const createAccountClient = jest.fn((id: string) => {
  void id;
  return { profile: { updateMany, findUnique } };
});
jest.mock("@/lib/data/account-db", () => ({
  createAccountClient: (id: string) => createAccountClient(id),
}));
jest.mock("@/lib/auth", () => ({ getAuthUser: jest.fn() }));

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "a@x.test" };
const verified = () => ({
  data: { user: USER, session: { access_token: "jwt" } },
  error: null,
});

import { NextRequest } from "next/server";
import { isPublicPath, routeRedirect, PUBLIC_PATHS } from "@/lib/auth-routes";
import { GET } from "@/app/auth/confirm/route";
import {
  supportEmail,
  SUPPORT_EMAIL_PLACEHOLDER,
} from "@/lib/accounts/support-email";

describe("public paths (PA3 / R9)", () => {
  const newDoors = [
    "/forgot-password",
    "/reset-password",
    "/support",
    "/auth/confirm",
    "/verify-email",
  ];

  // Plans, Billing & Promo Codes: the Stripe webhook is a server-to-server
  // endpoint authenticated by its signature, not a session — the proxy must
  // NOT redirect its unauthenticated POST to /login (the reported bug).
  const webhooks = ["/api/stripe/webhook"];

  it.each([...newDoors, ...webhooks, "/login", "/signup"])(
    "%s is public and reachable without a session (no /login bounce)",
    (path) => {
      expect(isPublicPath(path)).toBe(true);
      expect(routeRedirect(path, false)).toBeNull();
    },
  );

  it("the Stripe webhook is public for a signed-in visitor too (never bounced)", () => {
    expect(routeRedirect("/api/stripe/webhook", true)).toBeNull();
  });

  // Public Landing Page & Changelog (spec §7): the marketing pages and Next's
  // metadata routes joined the public set.
  const marketing = [
    "/welcome",
    "/pricing",
    "/changelog",
    "/privacy", // OVE-265
    "/help", // Overload 2.0 A5: the public Help & guides
    "/robots.txt",
    "/sitemap.xml",
    "/manifest.webmanifest",
  ];

  it("exports exactly the expected public path set", () => {
    expect([...PUBLIC_PATHS].sort()).toEqual(
      [
        "/login",
        "/signup",
        ...newDoors,
        ...webhooks,
        ...marketing,
        // Pitch 21c: the mobile API authenticates by bearer token in its own
        // pipeline (mobile-api-proxy.test.ts), never by the cookie redirect.
        "/api/mobile",
        // Overload 2.0 A1: the static component gallery, not-found on
        // Production (design-system-gallery.test.ts).
        "/design-system",
      ].sort(),
    );
  });

  // "/" is not a public path: signed out it is REWRITTEN to the landing page
  // (routeRewrite), signed in it is Today. See marketing-routing.test.ts.
  it.each([
    "/settings",
    "/plan",
    "/goals",
    "/you",
    "/you/help", // Overload 2.0 A5: the signed-in Help & guides
    "/you/help/why-deload",
    "/admin",
    "/loginx",
    "/helpful",
  ])("%s still requires an auth session", (path) => {
    expect(isPublicPath(path)).toBe(false);
    expect(routeRedirect(path, false)).toBe("/login");
  });

  it("still bounces a signed-in visitor off the sign-in doors only", () => {
    expect(routeRedirect("/login", true)).toBe("/");
    expect(routeRedirect("/signup", true)).toBe("/");
  });

  it("lets a signed-in visitor stay on recovery/support/verify paths", () => {
    // A verify link followed from Settings, or /support opened while signed in,
    // must not bounce to Today.
    for (const path of newDoors) {
      expect(routeRedirect(path, true)).toBeNull();
    }
  });

  // Overload 2.0 A5 (spec §10.1): the public Help & guides renders the same
  // for signed-in and signed-out visitors, and its topics and articles too.
  it.each(["/help", "/help/why-deload", "/help/topic/progress"])(
    "%s is public and never bounces either visitor",
    (path) => {
      expect(isPublicPath(path)).toBe(true);
      expect(routeRedirect(path, false)).toBeNull();
      expect(routeRedirect(path, true)).toBeNull();
    },
  );

  it("matches sub-paths too (startsWith segment boundary)", () => {
    expect(isPublicPath("/auth/confirm/extra")).toBe(true);
    expect(isPublicPath("/supporting")).toBe(false); // not a segment boundary
  });
});

describe("GET /auth/confirm (PA3 / R3)", () => {
  function request(query: string): NextRequest {
    return new NextRequest(`http://127.0.0.1:3000/auth/confirm${query}`);
  }

  function location(res: Response): string {
    return (
      new URL(res.headers.get("location") as string).pathname +
      new URL(res.headers.get("location") as string).search
    );
  }

  beforeEach(() => {
    verifyOtp.mockReset();
    getUser.mockReset();
    getUser.mockResolvedValue({ data: { user: USER }, error: null });
    updateMany.mockClear();
    createAccountClient.mockClear();
  });

  it("recovery: a valid token exchanges and lands on /reset-password", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const res = await GET(request("?token_hash=abc&type=recovery"));
    expect(verifyOtp).toHaveBeenCalledWith({
      type: "recovery",
      token_hash: "abc",
    });
    expect(res.status).toBe(303);
    expect(location(res)).toBe("/reset-password");
  });

  it("recovery: a valid recovery session NEVER marks the email verified (OVE-121)", async () => {
    verifyOtp.mockResolvedValue(verified());
    await GET(request("?token_hash=abc&type=recovery"));
    expect(updateMany).not.toHaveBeenCalled();
    expect(createAccountClient).not.toHaveBeenCalled();
  });

  it.each(["email", "signup", "email_change", "magiclink"])(
    "verify (%s): a valid token records verification in this request and lands on /verify-email",
    async (type) => {
      verifyOtp.mockResolvedValue(verified());
      const res = await GET(request(`?token_hash=tok&type=${type}`));
      expect(verifyOtp).toHaveBeenCalledWith({ type, token_hash: "tok" });
      expect(getUser).toHaveBeenCalledWith("jwt");
      expect(createAccountClient).toHaveBeenCalledWith(USER.id);
      expect(updateMany).toHaveBeenCalledWith({
        where: { userId: USER.id, emailVerifiedAt: null },
        data: { emailVerifiedAt: expect.any(Date) },
      });
      expect(location(res)).toBe("/verify-email");
    },
  );

  it("verify: a token for an email that no longer matches the account records nothing", async () => {
    verifyOtp.mockResolvedValue(verified());
    getUser.mockResolvedValue({
      data: { user: { id: USER.id, email: "changed@x.test" } },
      error: null,
    });
    const res = await GET(request("?token_hash=tok&type=magiclink"));
    expect(updateMany).not.toHaveBeenCalled();
    // The page shows the stored (unverified) state; not the expired card.
    expect(location(res)).toBe("/verify-email");
  });

  it("recovery: an invalid/expired token lands on the recovery expired state", async () => {
    verifyOtp.mockResolvedValue({ error: { message: "expired" } });
    const res = await GET(request("?token_hash=stale&type=recovery"));
    expect(location(res)).toBe("/forgot-password?link=expired");
  });

  it("verify: an invalid/expired token lands on the verify expired state and records nothing", async () => {
    verifyOtp.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "expired" },
    });
    const res = await GET(request("?token_hash=stale&type=email"));
    expect(location(res)).toBe("/verify-email?error=expired");
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("verify: a thrown verifyOtp lands on the verify expired state and records nothing", async () => {
    verifyOtp.mockRejectedValue(new Error("network"));
    const res = await GET(request("?token_hash=x&type=magiclink"));
    expect(location(res)).toBe("/verify-email?error=expired");
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("a thrown error never reaches an error page (recovery)", async () => {
    verifyOtp.mockRejectedValue(new Error("network"));
    const res = await GET(request("?token_hash=x&type=recovery"));
    expect(res.status).toBe(303);
    expect(location(res)).toBe("/forgot-password?link=expired");
  });

  it("a missing token never calls verifyOtp and routes to the expired state", async () => {
    const recovery = await GET(request("?type=recovery"));
    expect(location(recovery)).toBe("/forgot-password?link=expired");
    const verify = await GET(request("?type=email"));
    expect(location(verify)).toBe("/verify-email?error=expired");
    // magiclink is the verification path an already-confirmed account uses
    // (signInWithOtp); a missing token lands on the verify expired door too.
    const magic = await GET(request("?type=magiclink"));
    expect(location(magic)).toBe("/verify-email?error=expired");
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("an unknown or missing type defaults to the recovery expired door", async () => {
    const unknown = await GET(request("?token_hash=x&type=bogus"));
    expect(location(unknown)).toBe("/forgot-password?link=expired");
    const none = await GET(request(""));
    expect(location(none)).toBe("/forgot-password?link=expired");
    expect(verifyOtp).not.toHaveBeenCalled();
  });
});

describe("supportEmail (PA3 / §11)", () => {
  const original = process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL;
  afterEach(() => {
    if (original === undefined)
      delete process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL;
    else process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL = original;
  });

  it("returns the configured address, trimmed", () => {
    process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL = "  help@overload.app  ";
    expect(supportEmail()).toBe("help@overload.app");
  });

  it("falls back to a visible placeholder when unset or blank", () => {
    delete process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL;
    expect(supportEmail()).toBe(SUPPORT_EMAIL_PLACEHOLDER);
    process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL = "   ";
    expect(supportEmail()).toBe(SUPPORT_EMAIL_PLACEHOLDER);
  });
});
