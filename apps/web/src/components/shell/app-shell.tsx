import type { ReactNode } from "react";
import { AppNav } from "./app-nav";
import type { ShellAccount } from "./shell-account";
import { AppearanceSync } from "./appearance-sync";
import { MAIN_ID, SkipLink } from "./skip-link";
import { TabBar } from "./tab-bar";
import { OverloadLockup } from "@/components/brand/overload-lockup";
import { Toaster } from "@/components/ui/sonner";
import { TourProvider } from "@/components/tour/tour-provider";
import { WhatsNewDialog } from "@/components/release-notes/whats-new-dialog";
import type { Appearance } from "@overload/shared/appearance/appearance";
import type { WhatsNewDialogData } from "@/lib/release-notes/seen";
import { TrialNoticeDialog } from "@/components/billing/trial-notice-dialog";
import type { TrialNoticeData } from "@/lib/billing/trial-notice";

/**
 * The authenticated application shell: a top app bar, a content region, and the
 * primary navigation. Chrome only — it holds no data access. Later pitches
 * render their surfaces inside the content region and extend nav-items.ts.
 *
 * Overload 2.0 A2 (design.md §2–§4): phones (below md) get a compact top bar
 * with the mark and the floating tab bar of the five destinations; md to lg
 * an icon rail; lg+ the sidebar. Settings (with Plan & Billing, What's New,
 * feedback, Admin and sign-out) is reached from You's gear and the sidebar's
 * account row. While the tab bar shows, `--tabbar-space` (globals.css) lifts
 * pinned thumb-reach bars and the page end above it.
 *
 * `appearance` is the account's stored preference (read by the layout): the
 * shell keeps the document and the toasts on it. `tourAutoStart` says the
 * account is due its first onboarding tour (Onboarding Tour); the provider
 * opens it once and lets Settings replay it. `whatsNew` holds the significant
 * release notes the account hasn't seen (What's New), or null; the dialog
 * opens with all of them, once, and only from the visit's first render.
 */
export function AppShell({
  appearance,
  tourAutoStart,
  whatsNew,
  trialNotice = null,
  isAdmin = false,
  account,
  children,
}: {
  appearance: Appearance;
  tourAutoStart: boolean;
  whatsNew: WhatsNewDialogData | null;
  /** Trial notices (OVE-112): the one-time trial notice due, or null. */
  trialNotice?: TrialNoticeData | null;
  /** Server-resolved (admin allowlist): show the Admin navigation item. */
  isAdmin?: boolean;
  /** The signed-in account's own name, username, and email (OVE-119). */
  account: ShellAccount;
  children: ReactNode;
}) {
  return (
    <TourProvider autoStart={tourAutoStart}>
      <div className="flex min-h-dvh flex-col md:flex-row">
        {/* The first tab stop: past the navigation to the page (A6). */}
        <SkipLink />
        <AppearanceSync appearance={appearance} />
        {/* Left rail at md+; renders nothing below md. */}
        <AppNav account={account} isAdmin={isAdmin} />

        <div className="flex min-h-dvh flex-1 flex-col">
          {/* Phones only: the compact mark (the rail and sidebar carry it at md+).
              Today draws its own brand row (Overload 2.0 A3), so the mark
              shows once there. */}
          <header className="flex h-12 items-center px-4 md:hidden [:root:has([data-brand-row])_&]:hidden [:root:has([data-own-header])_&]:hidden">
            <OverloadLockup size="sm" />
          </header>

          {/* A page that needs room (the plan-import review) renders an element with
              data-wide-page; :has() widens the region for that page only. Every
              other page keeps the phone-width column. */}
          <main
            id={MAIN_ID}
            // The skip link's target: focusable by script only, and no ring
            // when it takes that focus (A6 spec §10.1 item 1).
            tabIndex={-1}
            className="mx-auto w-full max-w-screen-sm flex-1 outline-none px-4 pt-2 pb-[calc(1.5rem+var(--tabbar-space))] has-[[data-wide-page]]:max-w-screen-2xl md:pt-6"
          >
            {children}
          </main>
        </div>

        {/* Below md: the five destinations (hidden in a workout). */}
        <TabBar account={account} />

        {/* One toaster for the whole authenticated app (archive/undo, saves). */}
        <Toaster theme={appearance} />
        <WhatsNewDialog data={whatsNew} />
        <TrialNoticeDialog data={trialNotice} />
      </div>
    </TourProvider>
  );
}
