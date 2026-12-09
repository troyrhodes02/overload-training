/**
 * Where the privacy policy lives (OVE-265; Pitch 21l Gate 4). The web serves
 * the page at PRIVACY_POLICY_PATH. The iPhone app always opens the public
 * Production URL, in every build: Apple's reviewers and every tester read the
 * one published policy, and a staging deployment sits behind Vercel's
 * deployment protection.
 */
import { PUBLIC_SITE_ORIGIN } from "../site/origin";

export const PRIVACY_POLICY_PATH = "/privacy";

/**
 * The exact URL entered in App Store Connect and opened by the app:
 * "https://www.overloadtraining.app/privacy", built from the public origin
 * (Overload 2.0 A5, RD-A5-22; the value is unchanged).
 */
export const PRIVACY_POLICY_URL = `${PUBLIC_SITE_ORIGIN}${PRIVACY_POLICY_PATH}`;
