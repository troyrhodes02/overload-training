/**
 * OVE-265 (Pitch 21l Gate 4): the public privacy policy. The page is public
 * for everyone, reads nothing about the visitor, is linked from the public
 * footer, /support, and signup, and makes no claim the code contradicts.
 */
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import {
  PRIVACY_POLICY_PATH,
  PRIVACY_POLICY_URL,
} from "@overload/shared/legal/privacy";
import {
  isPublicPath,
  routeRedirect,
  MARKETING_PATHS,
} from "@/lib/auth-routes";
import {
  INDEXABLE_PUBLIC_PATHS,
  PUBLIC_SITE_ORIGIN,
  canonicalUrl,
} from "@/lib/marketing/site";
import { MarketingFooter } from "@/components/marketing/marketing-frame";
import { SupportCard } from "@/components/auth/support-card";

const WEB_ROOT = path.resolve(__dirname, "..", "..");
const REPO_ROOT = path.resolve(WEB_ROOT, "..", "..");
const PAGE = "src/app/(marketing)/privacy/page.tsx";
const read = (rel: string, root = WEB_ROOT) =>
  fs.readFileSync(path.join(root, rel), "utf8");

async function renderPage(): Promise<string> {
  const { default: Page } = await import("@/app/(marketing)/privacy/page");
  return renderToStaticMarkup(<Page />);
}

/** Visible text only: tags stripped, entities and whitespace normalized. */
function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

describe("where the policy lives", () => {
  it("one public URL, on the canonical origin, for the web and the app", () => {
    expect(PRIVACY_POLICY_PATH).toBe("/privacy");
    expect(PRIVACY_POLICY_URL).toBe(
      `${PUBLIC_SITE_ORIGIN}${PRIVACY_POLICY_PATH}`,
    );
    expect(PRIVACY_POLICY_URL).toBe("https://www.overloadtraining.app/privacy");
  });

  it("is public signed in and signed out, never bounced to /login", () => {
    expect(MARKETING_PATHS).toContain(PRIVACY_POLICY_PATH);
    expect(isPublicPath(PRIVACY_POLICY_PATH)).toBe(true);
    expect(routeRedirect(PRIVACY_POLICY_PATH, false)).toBeNull();
    expect(routeRedirect(PRIVACY_POLICY_PATH, true)).toBeNull();
  });

  it("is indexed and in the sitemap", () => {
    expect(INDEXABLE_PUBLIC_PATHS).toContain(PRIVACY_POLICY_PATH);
  });

  it("reads nothing about the visitor (no session, account, or database)", () => {
    const src = read(PAGE);
    const imports = [...src.matchAll(/from\s+["']([^"']+)["']/g)].map(
      (m) => m[1],
    );
    for (const i of imports) {
      expect(i).not.toMatch(
        /^@\/lib\/(auth|data|db|supabase|entitlements|billing)|next\/headers|server-only/,
      );
    }
    expect(src).not.toMatch(/\bcookies\(|\bheaders\(|connection\(/);
  });
});

describe("the page", () => {
  const saved = process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL;
  afterEach(() => {
    if (saved === undefined)
      delete process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL;
    else process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL = saved;
  });

  it("has a title, a real publication date, and canonical metadata", async () => {
    const mod = await import("@/app/(marketing)/privacy/page");
    expect(mod.PRIVACY_POLICY_UPDATED_ON).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(mod.metadata.title).toBe("Privacy Policy · Overload");
    expect(mod.metadata.alternates?.canonical).toBe(
      canonicalUrl(PRIVACY_POLICY_PATH),
    );
    const html = await renderPage();
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain(
      `<time dateTime="${mod.PRIVACY_POLICY_UPDATED_ON}">`,
    );
    expect(text(html)).toMatch(/Last updated [A-Z][a-z]+ \d{1,2}, \d{4}/);
  });

  it("names the operator and the configured support address", async () => {
    process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL = "help@overload.test";
    const html = await renderPage();
    expect(text(html)).toContain("William Rhodes");
    expect(html).toContain('href="mailto:help@overload.test"');
  });

  it("covers every section Apple and the owner asked for", async () => {
    const t = text(await renderPage());
    for (const heading of [
      "Who runs Overload",
      "What we collect",
      "Account information",
      "Training records",
      "Feedback and screenshots",
      "Progress cards: photos, videos, the camera, and the microphone",
      "Subscription and billing information",
      "Technical and security information",
      "How we use it",
      "Who we share it with",
      "How we protect it",
      "How long we keep it",
      "Your choices and rights",
      "The iPhone app and TestFlight",
      "Children",
      "Changes to this policy",
      "Contact",
    ]) {
      expect(t).toContain(heading);
    }
    // Every provider that receives personal information is named.
    for (const provider of [
      "Supabase",
      "Vercel",
      "Stripe",
      "Cloudflare Turnstile",
      "Resend",
      "Expo",
      "Apple",
    ]) {
      expect(t).toContain(provider);
    }
    // Export and deletion are described where the lifter finds them.
    expect(t).toContain("More → Export your data");
    expect(t).toContain("More → Delete account");
  });

  it("makes none of the absolute promises the service can't keep", async () => {
    const t = text(await renderPage()).toLowerCase();
    for (const overclaim of [
      "we collect no",
      "we don't collect any",
      "never share",
      "immediately deleted",
      "permanently erased",
      "deleted immediately",
      "all data is deleted",
      "100% secure",
      "completely secure",
      "fully secure",
      "gdpr compliant",
      "ccpa compliant",
      "hipaa",
    ]) {
      expect(t).not.toContain(overclaim);
    }
    // Deletion says what can remain.
    expect(t).toContain("some information can remain after deletion");
    expect(t).toContain("backups");
  });
});

describe("progress cards: the media claims match the app (OVE-315)", () => {
  // The iPhone app's permission strings and plugins live in app.config.ts.
  // Whatever the app can ask iOS for, the policy must describe, and the
  // policy must never say the app doesn't use it.
  const config = read("apps/mobile/app.config.ts", REPO_ROOT);

  it("the app really asks for the camera, the microphone, and add-to-Photos", () => {
    // If a later change drops one of these, update the policy with it.
    expect(config).toMatch(/cameraPermission:\s*CARD_MEDIA_STRINGS\.camera/);
    expect(config).toMatch(
      /microphonePermission:\s*CARD_MEDIA_STRINGS\.microphone/,
    );
    expect(config).toContain("NSPhotoLibraryAddUsageDescription");
    expect(config).not.toMatch(/cameraPermission:\s*false/);
  });

  it("the policy no longer says the app doesn't use the camera or microphone", async () => {
    const t = text(await renderPage()).toLowerCase();
    expect(t).not.toMatch(
      /the iphone app doesn't use[^.]*\b(camera|microphone)\b/,
    );
    expect(t).not.toMatch(/never uses? (the|your) (camera|microphone)/);
    // Location, contacts, and Apple Health stay unused.
    expect(t).toContain(
      "the iphone app doesn't use your location, contacts, or apple health",
    );
  });

  it("separates choosing media, recording it, making the card, and saving it", async () => {
    const t = text(await renderPage());
    expect(t).toContain(
      "Progress cards: photos, videos, the camera, and the microphone",
    );
    for (const part of [
      "Choosing a photo or video.",
      "Taking a photo or recording a video.",
      "Making the card.",
      "Saving to Photos and sharing.",
    ]) {
      expect(t).toContain(part);
    }
    // Each permission iOS shows is explained where it applies.
    expect(t).toContain("only through the system picker");
    expect(t).toContain(
      "uses the camera only when you tap Take Photo or Video",
    );
    expect(t).toContain("iOS may also ask for the microphone");
    expect(t).toContain("the card video is made without sound");
    expect(t).toContain("Save Image and Save Video in the share sheet");
    expect(t).toContain("doesn't let Overload read your library");
  });

  it("says media stays on the device, backed by the cards guards", async () => {
    const t = text(await renderPage());
    expect(t).toContain(
      "Overload doesn't upload your photo, your video, or the finished card to its servers",
    );
    // cards-guards.test.ts pins the code side: no card file uploads or
    // touches Storage, and the web composer and recorder make no network
    // call. The policy must not promise more than that, such as a deletion
    // time.
    const lower = t.toLowerCase();
    expect(lower).not.toContain("never leaves your device");
    expect(lower).not.toContain("deleted immediately");
    expect(lower).toContain("temporary copies");
    // Independent review (OVE-315): some copies can outlive the card, and
    // the policy says so rather than promising a deletion it can't make.
    expect(lower).toContain("a copy can stay in that private storage");
    expect(lower).toContain("doesn't send these copies anywhere");
    // The website's file chooser may offer the camera on a phone.
    expect(lower).toContain(
      "the website never turns on your camera or microphone itself",
    );
    // Sharing hands the card to someone else's terms.
    expect(t).toContain("that app or person handles it under their own terms");
  });
});

describe("the no-tracking claim matches the dependencies", () => {
  // The policy says Overload uses no advertising, analytics, or crash-reporting
  // tools. If one of these is ever added, the policy must change first.
  const TRACKERS =
    /^(@vercel\/(analytics|speed-insights)|@sentry\/.+|sentry-expo|@bugsnag\/.+|@react-native-firebase\/.+|firebase|posthog-.+|@posthog\/.+|mixpanel.*|@amplitude\/.+|@segment\/.+|@datadog\/.+|@hotjar\/.+|plausible-tracker|react-ga4?|@next\/third-parties|react-native-branch|react-native-appsflyer|react-native-adjust|react-native-fbsdk-next|react-native-onesignal|expo-insights|expo-tracking-transparency|expo-location|expo-contacts|expo-camera|expo-notifications|react-native-health|@kingstinct\/react-native-healthkit)$/;

  it.each([
    "apps/web/package.json",
    "apps/mobile/package.json",
    "package.json",
  ])("%s has no tracking, analytics, or crash-reporting package", (rel) => {
    const pkg = JSON.parse(read(rel, REPO_ROOT)) as {
      dependencies?: Record<string, string>;
    };
    for (const name of Object.keys(pkg.dependencies ?? {})) {
      expect(name).not.toMatch(TRACKERS);
    }
  });

  it("the web loads no third-party script tags", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).not.toMatch(/next\/script|<script[^>]+src=/);
  });
});

describe("links to the policy", () => {
  it("the public footer links it", () => {
    const html = renderToStaticMarkup(<MarketingFooter />);
    expect(html).toContain('href="/privacy"');
    expect(html).toContain("Privacy Policy");
  });

  it.each([false, true])("/support links it (signed in: %s)", (signedIn) => {
    const html = renderToStaticMarkup(
      <SupportCard signedIn={signedIn} supportAddress="s@overload.test" />,
    );
    expect(html).toContain('href="/privacy"');
  });

  it("the signup page links it", () => {
    const src = read("src/app/signup/page.tsx");
    expect(src).toContain("href={PRIVACY_POLICY_PATH}");
    expect(src).toContain("Privacy Policy");
  });
});
