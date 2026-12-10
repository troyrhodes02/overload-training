/**
 * Overload 2.0 A5 (OVE-366; RD-A5-138): `GET /me` reads the account's What's
 * New state once. Its route handler has no per-request React cache, so the
 * view hands its own read to the invitation's eligibility instead of letting
 * it read again. Without that value (Today), the invitation reads it itself.
 */
const mockWhatsNew = jest.fn();
jest.mock("@/lib/release-notes/seen", () => ({
  getWhatsNewDialog: (...args: unknown[]) => mockWhatsNew(...args),
}));
jest.mock("@/lib/accounts/profile", () => ({
  getSettingsProfile: async () => ({ firstName: "Sam" }),
}));
jest.mock("@/lib/accounts/verification", () => ({
  getEmailVerification: async (_a: unknown, email: string) => ({
    email,
    verified: false,
  }),
}));
jest.mock("@/lib/accounts/appearance", () => ({
  getAccountAppearance: async () => "dark",
}));
jest.mock("@/lib/entitlements/resolve", () => ({
  resolveEntitlement: async () => ({
    plan: "free",
    capabilities: new Set(),
    sources: [],
    displayState: "free",
    trialDaysLeft: null,
  }),
}));
jest.mock("@/lib/tour/progress", () => ({
  getTourAutoStart: async () => false,
}));
jest.mock("@/lib/billing/trial-notice", () => ({
  getTrialNotice: async () => null,
}));
jest.mock("@/lib/api/mobile/version", () => ({
  mobileTourAutoStartEnabled: () => false,
}));

import type { Account } from "@/lib/data/account";
import { getMeView } from "@/lib/views/me";
import { getOverload2Invitation } from "@/lib/tour/invitation";
import { overload2Cutover } from "@overload/shared/help/invitation";

const CUTOVER = overload2Cutover()!;
const DAY = 24 * 60 * 60 * 1000;

/** An account created a day before the cutover, with no tour outcome. */
function existingAccount(): Account {
  return {
    userId: "a0000000-0000-4000-8000-000000000001",
    timeZone: "UTC",
    db: {
      profile: {
        findUnique: jest.fn(async () => ({
          createdAt: new Date(CUTOVER.getTime() - DAY),
        })),
      },
      tourProgress: { findUnique: jest.fn(async () => null) },
    },
  } as unknown as Account;
}

beforeEach(() => mockWhatsNew.mockReset());

it("GET /me reads What's New once and the invitation uses that read", async () => {
  mockWhatsNew.mockResolvedValue(null);
  const me = await getMeView(existingAccount(), "a@example.test");
  expect(mockWhatsNew).toHaveBeenCalledTimes(1);
  expect(me.tour).toEqual({ autoStart: false, overload2Invitation: true });
  expect(me.whatsNew).toBeNull();
});

it("a pending What's New, read once, is the dialog and holds the invitation back", async () => {
  const dialog = { entries: [], throughId: "x" };
  mockWhatsNew.mockResolvedValue(dialog);
  const me = await getMeView(existingAccount(), "a@example.test");
  expect(mockWhatsNew).toHaveBeenCalledTimes(1);
  expect(me.whatsNew).toBe(dialog);
  expect(me.tour.overload2Invitation).toBe(false);
});

it("without a value passed in (Today), the invitation reads What's New itself", async () => {
  mockWhatsNew.mockResolvedValue(null);
  expect(await getOverload2Invitation(existingAccount())).toBe(true);
  expect(mockWhatsNew).toHaveBeenCalledTimes(1);
});
