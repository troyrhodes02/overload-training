"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** The old in-page anchor for Profile & privacy (Pitch 27B W3). */
export const OLD_PRIVACY_HASH = "#profile-privacy";
export const PRIVACY_PATH = "/settings/privacy";

/**
 * Overload 2.0 A4 (spec §7.2, design §12): Profile & privacy moved from a
 * section of Settings to its own page. A fragment never reaches the server,
 * so an old `/settings#profile-privacy` link is carried over here, once, on
 * the client, replacing the history entry so Back doesn't bounce.
 */
export function ProfilePrivacyRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (window.location.hash === OLD_PRIVACY_HASH) router.replace(PRIVACY_PATH);
  }, [router]);
  return null;
}
