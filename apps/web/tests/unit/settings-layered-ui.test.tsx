/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { BillingScreenDto } from "@/lib/billing/screen";

/**
 * Overload 2.0 A4 Settings (spec §15 slice 4; RD-A4-17 to RD-A4-21; design.md
 * §9 S1, S2): the web Settings is the grouped list in the shared order, with
 * Appearance inline, Take a tour as a row to Help's Guided tours (Overload
 * 2.0 A5, RD-A5-19; it carries no tour anchor, RD-A5-114), the shipped export as a row, the Privacy Policy, Admin only for an
 * allowlisted account (cosmetic: /admin re-checks), Sign out through the
 * shipped action, and Delete account apart and last. The profile, privacy,
 * tour and duplicate Shared workouts sections are gone from the page; an old
 * `#profile-privacy` link is carried to /settings/privacy. Plan & Billing is
 * restyled with every shipped control and state kept.
 */

const mockReplace = jest.fn();
const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: mockReplace,
    refresh: mockRefresh,
  }),
}));
jest.mock("next/link", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: ({
      href,
      children,
      ...rest
    }: { href: string; children: React.ReactNode } & Record<string, unknown>) =>
      createElement("a", { href, ...rest }, children),
  };
});
const mockSignOut = jest.fn();
jest.mock("@/app/login/actions", () => ({
  signOutAction: (...a: unknown[]) => mockSignOut(...a),
}));
const mockSaveAppearance = jest.fn();
const mockSendVerification = jest.fn();
jest.mock("@/app/(app)/settings/actions", () => ({
  updateAppearanceAction: (...a: unknown[]) => mockSaveAppearance(...a),
  sendVerificationEmailAction: (...a: unknown[]) => mockSendVerification(...a),
}));
const mockCheckout = jest.fn();
const mockPortal = jest.fn();
jest.mock("@/app/(app)/settings/billing/actions", () => ({
  checkoutOutcomeAction: jest.fn(),
  createCheckoutSessionAction: (...a: unknown[]) => mockCheckout(...a),
  createPortalSessionAction: (...a: unknown[]) => mockPortal(...a),
}));
const mockApply = jest.fn();
jest.mock("@/lib/appearance/apply", () => ({
  applyAppearance: (...a: unknown[]) => mockApply(...a),
}));
const mockTourStart = jest.fn();
jest.mock("@/components/tour/tour-provider", () => ({
  useTour: () => ({ start: mockTourStart, active: false }),
}));
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

import {
  SettingsList,
  type SettingsListProps,
} from "@/components/settings/settings-list";
import { ProfilePrivacyRedirect } from "@/components/settings/profile-privacy-redirect";
import { PlanBilling } from "@/components/billing/plan-billing";
import {
  FREE_ALWAYS,
  FREE_ALWAYS_WEB_ONLY,
  proFeatures,
} from "@overload/shared/billing/features";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement;
async function mount(node: React.ReactNode) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(node));
}
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  jest.clearAllMocks();
  window.location.hash = "";
});

const PROPS: SettingsListProps = {
  isAdmin: false,
  privacySubtitle: "Hidden from search · Workouts from friends",
  timeZone: "America/Chicago",
  planLabel: "Pro — trial · 9d",
  appearance: "system",
};
const text = (el: Element | null | undefined) => el?.textContent?.trim() ?? "";
const link = (name: string) =>
  [...host.querySelectorAll("a")].find((a) => text(a).startsWith(name)) as
    HTMLAnchorElement | undefined;
const button = (name: string) =>
  [...host.querySelectorAll("button")].find((b) => text(b).startsWith(name)) as
    HTMLButtonElement | undefined;

describe("S1 Settings, web (RD-A4-17)", () => {
  it("draws the groups in order, Delete account apart and last", async () => {
    await mount(<SettingsList {...PROPS} />);
    expect(
      [...host.querySelectorAll("[data-settings-group]")].map((g) =>
        g.getAttribute("data-settings-group"),
      ),
    ).toEqual(["account", "plan", "app", "help", "data", "signOut", "delete"]);
    expect([...host.querySelectorAll("h2")].map(text)).toEqual([
      "Account",
      "Plan",
      "App",
      "Appearance",
      "Help",
      "Your data",
    ]);
    const last = [...host.querySelectorAll("li")].pop();
    expect(text(last)).toBe("Delete account");
    expect(last?.querySelector('[data-slot="icon-tile"]')?.className).toMatch(
      /text-destructive-text/,
    );
    // Every row leads with its icon tile.
    expect(host.querySelectorAll('[data-slot="icon-tile"]').length).toBe(13);
  });

  it("each row opens the page that already shipped", async () => {
    await mount(<SettingsList {...PROPS} />);
    for (const [name, href] of [
      ["Account details", "/settings/account"],
      ["Profile & privacy", "/settings/privacy"],
      // RD-A4-18: the zone is edited and saved on Account details.
      ["Time zone", "/settings/account#time-zone"],
      ["Plan & Billing", "/settings/billing"],
      ["What's New", "/settings/whats-new"],
      ["Help & guides", "/you/help"],
      ["Send feedback", "/feedback"],
      ["Privacy Policy", "/privacy"],
      ["Delete account", "/settings/delete-account"],
    ] as const) {
      expect([name, link(name)?.getAttribute("href")]).toEqual([name, href]);
    }
    // RD-A4-19: the policy opens in a new tab, and says so.
    const policy = link("Privacy Policy");
    expect(policy?.getAttribute("target")).toBe("_blank");
    expect(policy?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(text(policy)).toContain("(opens in a new tab)");
  });

  it("shows the plan label, the zone's city and the privacy choices", async () => {
    await mount(<SettingsList {...PROPS} />);
    expect(text(link("Account details"))).toBe("Account detailsName and email");
    expect(text(link("Profile & privacy"))).toContain(
      "Hidden from search · Workouts from friends",
    );
    expect(text(link("Time zone"))).toBe("Time zoneChicago");
    expect(text(link("Plan & Billing"))).toBe("Plan & BillingPro — trial · 9d");
  });

  it("a failed privacy read shows the row without a subtitle", async () => {
    await mount(<SettingsList {...PROPS} privacySubtitle={undefined} />);
    expect(text(link("Profile & privacy"))).toBe("Profile & privacy");
  });

  it("Admin is hidden for everyone but an allowlisted account, in its own group above Sign out", async () => {
    await mount(<SettingsList {...PROPS} />);
    expect(link("Admin")).toBeUndefined();
    expect(host.innerHTML).not.toMatch(/\/admin/);
    await act(async () => root!.unmount());
    host.remove();
    await mount(<SettingsList {...PROPS} isAdmin />);
    expect(link("Admin")?.getAttribute("href")).toBe("/admin");
    expect(
      [...host.querySelectorAll("[data-settings-group]")]
        .map((g) => g.getAttribute("data-settings-group"))
        .slice(-3),
    ).toEqual(["admin", "signOut", "delete"]);
  });

  it("leaves the moved sections out: no profile or privacy form, tour section or Shared workouts", async () => {
    await mount(<SettingsList {...PROPS} />);
    expect(host.querySelector("input")).toBeNull();
    expect(host.querySelector("textarea")).toBeNull();
    for (const gone of [
      "Shared workouts",
      "Replay tour",
      "First name",
      "Display name",
      "About this app",
      "Diagnostics",
    ]) {
      expect(host.textContent).not.toContain(gone);
    }
  });

  it("Take a tour opens Help & guides at Guided tours and starts nothing itself (A5, RD-A5-19)", async () => {
    await mount(<SettingsList {...PROPS} />);
    const tour = [...host.querySelectorAll("a")].find((a) =>
      a.textContent?.includes("Take a tour"),
    );
    expect(tour?.getAttribute("href")).toBe("/you/help?section=tours");
    expect(tour?.querySelector("svg.lucide-chevron-right")).not.toBeNull();
    expect(mockTourStart).not.toHaveBeenCalled();
  });

  it("Sign out submits the shipped sign-out action (this browser only)", async () => {
    await mount(<SettingsList {...PROPS} />);
    const out = button("Sign out");
    expect(out?.getAttribute("type")).toBe("submit");
    expect(out?.closest("form")).not.toBeNull();
    expect(out?.className).not.toMatch(/glow|shadow/);
  });

  it("Appearance is inline as System · Light · Dark, and a choice saves through the shipped action", async () => {
    mockSaveAppearance.mockResolvedValue({
      ok: true,
      data: { appearance: "dark" },
    });
    await mount(<SettingsList {...PROPS} />);
    const radios = [...host.querySelectorAll('[role="radio"]')];
    expect(radios.map((r) => r.getAttribute("value"))).toEqual([
      "system",
      "light",
      "dark",
    ]);
    expect(radios[0].getAttribute("aria-checked")).toBe("true");
    await act(async () => (radios[2] as HTMLButtonElement).click());
    expect(mockApply).toHaveBeenCalledWith("dark");
    expect(mockSaveAppearance).toHaveBeenCalledWith("dark");
    expect(radios[2].getAttribute("aria-checked")).toBe("true");
  });

  describe("Export your data, as a row", () => {
    const originalFetch = global.fetch;
    afterEach(() => {
      global.fetch = originalFetch;
    });

    it("says Preparing… and can't be pressed while the file is assembled", async () => {
      let finish: (r: Response) => void = () => {};
      global.fetch = jest.fn(
        () => new Promise<Response>((r) => (finish = r)),
      ) as unknown as typeof fetch;
      await mount(<SettingsList {...PROPS} />);
      await act(async () => button("Export your data")!.click());
      expect(global.fetch).toHaveBeenCalledWith("/settings/export", {
        headers: { Accept: "application/json" },
      });
      const row = button("Export your data")!;
      expect(row.disabled).toBe(true);
      expect(text(row)).toContain("Preparing…");
      await act(async () =>
        finish({ ok: false, status: 500 } as unknown as Response),
      );
      expect(button("Export your data")!.disabled).toBe(false);
    });

    it("a failure says so, plainly, and pressing again retries", async () => {
      global.fetch = jest.fn(async () => ({
        ok: false,
        status: 500,
      })) as unknown as typeof fetch;
      await mount(<SettingsList {...PROPS} />);
      await act(async () => button("Export your data")!.click());
      expect(text(host.querySelector('[role="alert"]'))).toBe(
        "Couldn't prepare your export. Try again.",
      );
      await act(async () => button("Export your data")!.click());
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
  });
});

describe("old links still land (spec §9, design §12)", () => {
  it("/settings#profile-privacy goes to /settings/privacy, replacing the entry", async () => {
    window.location.hash = "#profile-privacy";
    await mount(<ProfilePrivacyRedirect />);
    expect(mockReplace).toHaveBeenCalledWith("/settings/privacy");
  });

  it("plain /settings stays put", async () => {
    await mount(<ProfilePrivacyRedirect />);
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

const PRO_LINES = proFeatures({ client: "web", planImport: true });

describe("S2 Plan & Billing, restyled (RD-A4-21)", () => {
  const screenDto = (
    over: Partial<BillingScreenDto> = {},
  ): BillingScreenDto => ({
    displayState: "trial",
    label: "Pro — trial · 9 days left",
    shortLabel: "Pro — trial · 9d",
    explanation:
      "You have full Pro during your trial. After it ends you move to Free, with nothing lost.",
    canSubscribe: true,
    canManage: false,
    emailVerified: true,
    trialDaysLeft: 9,
    prices: { monthly: "$4.99", annual: "$39.99" },
    problem: false,
    billingEnabled: true,
    freeProPeriod: false,
    inAppShell: false,
    cancelAtPeriodEnd: false,
    endsOn: null,
    promoReminder: null,
    ...over,
  });

  it("the plan card, the shipped Subscribe choice, and the plan lists beside it", async () => {
    await mount(
      <PlanBilling screen={screenDto()} status={null} proLines={PRO_LINES} />,
    );
    // Overload 2.0 A5 CX4: the Questions block sits under the plan card.
    expect([...host.querySelectorAll("h2")].map(text)).toEqual([
      "Your plan",
      "Questions",
      "Pro adds",
      "Free always includes",
    ]);
    expect(host.textContent).toContain("Pro — trial · 9 days left");
    expect(button("Monthly — $4.99/mo")).toBeDefined();
    expect(button("Annual — $39.99/yr")).toBeDefined();
    // A6 PR 4 (RD-A6-17, RD-A6-85): the shared lists beside the plan card,
    // as `p3e-dBilling-*` draws them, with no plan name, price or Current.
    const lists = host.querySelector('[data-testid="feature-lists"]')!;
    expect([...lists.querySelectorAll("li")].map(text)).toEqual([
      ...PRO_LINES,
      ...FREE_ALWAYS,
      ...FREE_ALWAYS_WEB_ONLY,
    ]);
    expect(lists.textContent).not.toMatch(/Current|\$/);
    // The side column from 1024 (p3e-dBilling-*).
    expect(host.firstElementChild?.className).toMatch(
      /lg:grid-cols-\[minmax\(0,1fr\)_360px\]/,
    );
    // Choosing a plan still shows the disclosure before Stripe.
    await act(async () => button("Annual — $39.99/yr")!.click());
    expect(button("Continue to checkout")).toBeDefined();
    expect(host.textContent).toContain(
      "Subscribing now starts paid billing today",
    );
    expect(mockCheckout).not.toHaveBeenCalled();
  });

  it("an unverified email gets its own note under the card, and no Subscribe", async () => {
    await mount(
      <PlanBilling
        screen={screenDto({ emailVerified: false })}
        status={null}
        proLines={PRO_LINES}
      />,
    );
    expect(host.textContent).toContain("Verify your email to subscribe");
    expect(button("Send the verification email")).toBeDefined();
    expect(button("Monthly — $4.99/mo")).toBeUndefined();
  });

  it("in the app shell: the plan only, with no Subscribe or Manage billing", async () => {
    await mount(
      <PlanBilling
        screen={screenDto({
          canSubscribe: false,
          canManage: false,
          inAppShell: true,
        })}
        status={null}
        proLines={PRO_LINES}
      />,
    );
    expect(host.textContent).toContain(
      "Plan changes aren't available in the app.",
    );
    expect(button("Monthly")).toBeUndefined();
    expect(button("Manage billing")).toBeUndefined();
  });

  it("a subscriber manages billing in the Customer Portal", async () => {
    mockPortal.mockResolvedValue({
      ok: false,
      error: { message: "Couldn't open billing." },
    });
    await mount(
      <PlanBilling
        screen={screenDto({
          displayState: "paid_monthly",
          label: "Pro — Monthly",
          canSubscribe: false,
          canManage: true,
        })}
        status={null}
        proLines={PRO_LINES}
      />,
    );
    await act(async () => button("Manage billing")!.click());
    expect(mockPortal).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Couldn't open billing.");
  });

  // Overload 2.0 A5 CX4 (p3e-dBilling-*; RD-A5-27, RD-A5-43): the Questions
  // block is informational and true in every billing state, so it shows in
  // each; an app shell, which shows no purchase words, has none.
  const STATES = [
    "free",
    "included",
    "trial",
    "paid_monthly",
    "paid_annual",
    "comp",
    "canceling",
    "grace",
  ] as const;

  it.each(STATES)(
    "Questions shows its three rows when the state is %s",
    async (displayState) => {
      await mount(
        <PlanBilling
          screen={screenDto({
            displayState,
            canSubscribe: displayState === "free",
            canManage:
              displayState.startsWith("paid") ||
              displayState === "canceling" ||
              displayState === "grace",
            problem: displayState === "grace",
          })}
          status={null}
          proLines={PRO_LINES}
        />,
      );
      const block = host.querySelector("[data-billing-questions]");
      expect(block).not.toBeNull();
      expect(text(block?.querySelector("h2"))).toBe("Questions");
      expect([...block!.querySelectorAll("h3 button")].map(text)).toEqual([
        "What happens to my data if I go back to Free?",
        "Can I cancel any time?",
        "Why can't I subscribe in the iPhone app?",
      ]);
      // No price and no action inside it.
      expect(block!.textContent).not.toMatch(/\$|Subscribe now|Manage billing/);
    },
  );

  it("a question opens to its summary and Read the guide in the app's Help", async () => {
    await mount(
      <PlanBilling screen={screenDto()} status={null} proLines={PRO_LINES} />,
    );
    const block = host.querySelector("[data-billing-questions]")!;
    const trigger = block.querySelector<HTMLButtonElement>("h3 button")!;
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    await act(async () => trigger.click());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const link = [...block.querySelectorAll("a")].find((a) =>
      text(a).startsWith("Read the guide"),
    );
    expect(link?.getAttribute("href")).toBe("/you/help/back-to-free");
  });

  it("an app shell has no Questions block (purchase-free, OVE-112)", async () => {
    await mount(
      <PlanBilling
        screen={screenDto({ inAppShell: true })}
        status={null}
        proLines={PRO_LINES}
      />,
    );
    expect(host.querySelector("[data-billing-questions]")).toBeNull();
  });
});
