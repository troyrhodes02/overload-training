/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { InvitationSummaryDto } from "@overload/shared/contracts/social";
import type { ShareDto } from "@overload/shared/contracts/sharing";
import type { WorkoutCardSetsDto } from "@overload/shared/contracts/cards";

/**
 * Overload 2.0 A4 slice 5 (design §10, §11; RD-A4-22, RD-A4-24, RD-A4-31):
 * the set picker, the card notice and the Shared inbox in Layered. Restyled
 * only: the picker still lists exactly the workout's saved sets and opens the
 * composer for one; the inbox still says what each row said, and gains More
 * ways to share → Open a link or code (`/share`), as on iPhone.
 */
const mockCardSets = jest.fn();
const mockInvitations = jest.fn();
const mockShares = jest.fn<Promise<ShareDto[]>, []>();

jest.mock("@/lib/data/account", () => ({
  requireAccount: async () => ({ userId: "u-1", timeZone: "UTC" }),
}));
jest.mock("@/lib/cards/sources", () => ({
  getWorkoutCardSets: () => mockCardSets(),
}));
jest.mock("@/lib/social/invitations", () => ({
  listInvitations: () => mockInvitations(),
}));
jest.mock("@/lib/sharing/shares", () => ({
  listShares: () => mockShares(),
}));
jest.mock("@/components/social/invitation-buttons", () => ({
  InvitationButton: ({ op }: { op: string }) => <button>{op}</button>,
}));
jest.mock("@/app/(app)/share/actions", () => ({
  revokeShareAction: jest.fn(),
}));
jest.mock("next/server", () => ({ connection: async () => {} }));
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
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

import ChooseSetPage from "@/app/(app)/cards/workout/[loggedSessionId]/page";
import SharedPage from "@/app/(app)/shared/page";
import { CardNotice } from "@/components/cards/card-notice";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { SHARE_COPY } from "@overload/shared/sharing/copy";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

async function mount(ui: React.ReactElement) {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  await act(async () => createRoot(host).render(ui));
  return host;
}

const sets: WorkoutCardSetsDto = {
  loggedSessionId: "ls-1",
  title: "Upper A",
  dateIso: "2026-12-03",
  exercises: [
    {
      loggedExerciseId: "le-1",
      exerciseName: "Barbell Bench Press",
      sets: [
        { loggedSetId: "s-1", setNumber: 1, weightLbs: 185, reps: 8 },
        { loggedSetId: "s-2", setNumber: 2, weightLbs: 180, reps: 8 },
      ],
    },
    {
      loggedExerciseId: "le-2",
      exerciseName: "Pull-Up",
      sets: [{ loggedSetId: "s-3", setNumber: 1, weightLbs: null, reps: 12 }],
    },
  ],
  identity: { displayName: null, username: null },
};

describe("the set picker (W3, restyled)", () => {
  it("lists each saved set as a row opening the composer for it", async () => {
    mockCardSets.mockResolvedValue({ kind: "ok", source: sets });
    const host = await mount(
      await ChooseSetPage({
        params: Promise.resolve({ loggedSessionId: "ls-1" }),
      }),
    );
    expect(host.querySelector("h1")?.textContent).toBe(CARD_COPY.pickerTitle);
    expect(host.textContent).toContain(CARD_COPY.pickerIntro);
    const back = host.querySelector('a[href="/history/ls-1"]');
    expect(back?.textContent).toContain("Upper A");
    const rows = [...host.querySelectorAll('a[href^="/cards/set/"]')];
    expect(rows.map((a) => a.getAttribute("href"))).toEqual([
      "/cards/set/s-1",
      "/cards/set/s-2",
      "/cards/set/s-3",
    ]);
    expect(rows[0]!.textContent).toContain("Set 1");
    expect(host.textContent).toContain("Pull-Up");
    // Two exercises, one list each, in the workout's order.
    expect(host.querySelectorAll("ul")).toHaveLength(2);
  });

  it("an unfinished workout gets the notice, another account's is not found", async () => {
    mockCardSets.mockResolvedValue({
      kind: "not_eligible",
      reason: "workout_not_finished",
    });
    const host = await mount(
      await ChooseSetPage({
        params: Promise.resolve({ loggedSessionId: "ls-1" }),
      }),
    );
    expect(host.textContent).toContain(CARD_COPY.notFinished);
    expect(host.querySelector('a[href^="/cards/set/"]')).toBeNull();
    mockCardSets.mockResolvedValue({ kind: "not_found" });
    await expect(
      ChooseSetPage({ params: Promise.resolve({ loggedSessionId: "x" }) }),
    ).rejects.toThrow("NOT_FOUND");
  });
});

describe("the card notice (restyled)", () => {
  it("keeps its words and its way back", async () => {
    const host = await mount(
      <CardNotice
        text={CARD_COPY.notFinished}
        backHref="/history"
        backLabel="History"
      />,
    );
    expect(host.querySelector("h1")?.textContent).toBe(CARD_COPY.composerTitle);
    expect(host.textContent).toContain(CARD_COPY.notFinished);
    expect(host.querySelector('a[href="/history"]')?.textContent).toContain(
      "History",
    );
    expect(host.querySelector('[data-slot="layered-card"]')).not.toBeNull();
  });
});

const invitation = (
  over: Partial<InvitationSummaryDto>,
): InvitationSummaryDto => ({
  id: "inv-1",
  kind: "structure",
  title: "Upper A",
  summary: "5 exercises · 15 sets",
  status: "pending",
  person: {
    username: "jordanlifts",
    displayName: "Jordan",
    relationship: "friends",
  },
  createdAt: "2026-12-06T12:00:00.000Z",
  respondedAt: null,
  ...over,
});

describe("the Shared inbox (W5, restyled)", () => {
  beforeEach(() => mockShares.mockResolvedValue([]));

  it("Pending, then Earlier, with each row's shipped words", async () => {
    mockInvitations.mockResolvedValue({
      incoming: [
        invitation({}),
        invitation({ id: "inv-2", title: "Push Day", status: "accepted" }),
      ],
      outgoing: [],
    });
    const host = await mount(
      await SharedPage({ searchParams: Promise.resolve({}) }),
    );
    const text = host.textContent ?? "";
    expect(text.indexOf("Pending")).toBeLessThan(text.indexOf("Earlier"));
    expect(host.querySelector('a[href="/shared/inv-1"]')?.textContent).toBe(
      "Upper AWorkout structure · 5 exercises · 15 sets · From Jordan (@jordanlifts)",
    );
    expect(host.querySelector('a[href="/shared/inv-2"]')).not.toBeNull();
    // Never a legal name, a weight or a date of training: only what the
    // invitation summary already carried.
    expect(text).not.toMatch(/\blb\b|RIR/);
  });

  it("More ways to share opens a link or code, also when nothing was shared", async () => {
    mockInvitations.mockResolvedValue({ incoming: [], outgoing: [] });
    const host = await mount(
      await SharedPage({ searchParams: Promise.resolve({}) }),
    );
    expect(host.textContent).toContain(SHARE_COPY.moreWays);
    const open = host.querySelector('a[href="/share"]');
    expect(open?.textContent).toContain(SHARE_COPY.openLinkOrCode);
    expect(open?.textContent).toContain(SHARE_COPY.openLinkOrCodeHelp);
  });

  it("the two segments are a tablist, no text faded with opacity", async () => {
    mockInvitations.mockResolvedValue({
      incoming: [invitation({})],
      outgoing: [],
    });
    const host = await mount(
      await SharedPage({ searchParams: Promise.resolve({}) }),
    );
    const tabs = host.querySelectorAll('[role="tab"]');
    expect([...tabs].map((t) => t.textContent)).toEqual([
      "Shared with me1",
      "Shared by me",
    ]);
    for (const t of tabs) {
      expect(t.className).toContain("text-text-secondary");
    }
  });
});

describe("the composer chips (review of #491)", () => {
  it("disabled turns the words secondary, never a fade", async () => {
    const { CHIP } = await import("@/components/cards/card-classes");
    expect(CHIP).toContain("disabled:opacity-100");
    expect(CHIP).toContain("disabled:text-text-secondary");
    expect(CHIP).not.toMatch(/(^|\s)disabled:opacity-(?!100)/);
  });
});
