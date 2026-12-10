/**
 * @jest-environment jsdom
 */
/**
 * Overload 2.0 A5 (OVE-366; spec §5.3, §6.1, §7.6, §15 "Web components";
 * design §14; `p3h-invite-*`): the web's "Overload 2.0 is here" card on
 * Today. It shows only while `invitationVisible` holds, writes nothing on
 * render, starts "What moved in Overload 2.0" from Take the tour, and records
 * `skipped` once through the shipped `recordTourOutcomeAction` on Not now and
 * ✕. Every answer closes it for the rest of the app session (RD-A5-135).
 */
import fs from "node:fs";
import path from "node:path";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: jest.fn() }),
}));
let mockAnswer: () => Promise<unknown> = async () => ({
  ok: true,
  outcome: "skipped",
});
const mockRecord = jest.fn((outcome: string) => {
  void outcome;
  return mockAnswer();
});
jest.mock("@/app/(app)/tour-actions", () => ({
  recordTourOutcomeAction: (o: string) => mockRecord(o),
}));

import { InvitationCard } from "@/components/today/invitation-card";
import { TodayHeader } from "@/components/today/today-header";
import { TourContext, type TourApi } from "@/components/tour/tour-context";
import { INVITATION_COPY } from "@overload/shared/help/invitation";
import { motion } from "@overload/shared/design/motion";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement;
const start = jest.fn();
const answerInvitation = jest.fn();
function tourApi(active = false, invitationAnswered = false): TourApi {
  return {
    start,
    active,
    returningFocus: () => false,
    invitationAnswered,
    answerInvitation,
  };
}

type Props = Parameters<typeof InvitationCard>[0];
const VISIBLE: Props = {
  eligible: true,
  workoutInProgress: false,
  tourDue: false,
  whatsNewPending: false,
};

async function mount(props: Partial<Props> = {}, tour: TourApi = tourApi()) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () =>
    root!.render(wrap(<InvitationCard {...VISIBLE} {...props} />, tour)),
  );
}
const wrap = (node: ReactNode, tour: TourApi) => (
  <TourContext.Provider value={tour}>{node}</TourContext.Provider>
);
const card = () => host.querySelector("[data-invitation]");
const button = (name: string) =>
  [...host.querySelectorAll("button")].find(
    (b) => (b.getAttribute("aria-label") ?? b.textContent?.trim()) === name,
  ) as HTMLButtonElement;
async function click(name: string) {
  await act(async () => {
    button(name).click();
    await Promise.resolve();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockAnswer = async () => ({ ok: true, outcome: "skipped" });
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  jest.useRealTimers();
});

describe("when the card shows", () => {
  it("shows the board's words and writes nothing on render", async () => {
    await mount();
    expect(card()).not.toBeNull();
    const heading = host.querySelector("h2");
    expect(heading?.textContent).toBe("Overload 2.0 is here");
    expect(host.textContent).toContain(
      "See what moved in 60 seconds. We'll only ask once.",
    );
    expect(host.textContent).not.toMatch(/Shown once/);
    expect(button("Take the tour")).toBeTruthy();
    expect(button("Not now")).toBeTruthy();
    expect(button(INVITATION_COPY.dismiss)).toBeTruthy();
    expect(mockRecord).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it.each([
    ["the account isn't eligible", { eligible: false }, false],
    ["a workout is in progress", { workoutInProgress: true }, false],
    ["the first-run tour is due", { tourDue: true }, false],
    ["a What's New dialog is pending", { whatsNewPending: true }, false],
  ] as [string, Partial<Props>, boolean][])(
    "is hidden when %s",
    async (_why, props) => {
      await mount(props);
      expect(card()).toBeNull();
      expect(mockRecord).not.toHaveBeenCalled();
    },
  );

  it("is hidden while a tour is running", async () => {
    await mount({}, tourApi(true));
    expect(card()).toBeNull();
  });

  it("is hidden once answered in this app session, even when the server still says eligible (RD-A5-135)", async () => {
    await mount({}, tourApi(false, true));
    expect(card()).toBeNull();
    expect(mockRecord).not.toHaveBeenCalled();
  });
});

describe("answering it", () => {
  it("Take the tour starts 'What moved in Overload 2.0', records nothing itself, and is gone", async () => {
    await mount();
    await click("Take the tour");
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith("whats-moved");
    expect(answerInvitation).toHaveBeenCalledTimes(1);
    expect(mockRecord).not.toHaveBeenCalled();
    expect(card()).toBeNull();
  });

  it.each(["Not now", INVITATION_COPY.dismiss])(
    "%s records skipped once, refreshes, and the card is gone after the exit motion",
    async (name) => {
      jest.useFakeTimers();
      await mount();
      await click(name);
      // A second tap during the close makes no second write.
      await act(async () => button(name)?.click());
      expect(mockRecord).toHaveBeenCalledTimes(1);
      expect(mockRecord).toHaveBeenCalledWith("skipped");
      expect(answerInvitation).toHaveBeenCalledTimes(1);
      expect(start).not.toHaveBeenCalled();
      await act(async () => {
        await Promise.resolve();
      });
      expect(mockRefresh).toHaveBeenCalledTimes(1);
      await act(async () => {
        jest.advanceTimersByTime(motion.exit.durationMs);
      });
      expect(card()).toBeNull();
    },
  );

  it("a failed write is silent: no refresh, no error, and the card still closes for this visit", async () => {
    jest.useFakeTimers();
    mockAnswer = async () => {
      throw new Error("offline");
    };
    await mount();
    await click("Not now");
    await act(async () => {
      jest.advanceTimersByTime(motion.exit.durationMs);
    });
    expect(mockRecord).toHaveBeenCalledTimes(1);
    expect(mockRefresh).not.toHaveBeenCalled();
    expect(card()).toBeNull();
  });

  it.each(["Not now", INVITATION_COPY.dismiss])(
    "%s by keyboard hands focus to Today's heading, never the page body",
    async (name) => {
      jest.useFakeTimers();
      // Today's real heading, above the card as the page draws them.
      const top = document.createElement("div");
      document.body.appendChild(top);
      const headerRoot = createRoot(top);
      await act(async () =>
        headerRoot.render(
          <TodayHeader today="2026-12-09" greeting="Good evening, Sam." />,
        ),
      );
      const heading = top.querySelector("h1")!;
      try {
        await mount();
        button(name).focus();
        expect(document.activeElement).toBe(button(name));
        await click(name);
        expect(document.activeElement).toBe(heading);
        await act(async () => {
          jest.advanceTimersByTime(motion.exit.durationMs);
        });
        expect(card()).toBeNull();
        expect(document.activeElement).toBe(heading);
      } finally {
        await act(async () => headerRoot.unmount());
        top.remove();
      }
    },
  );

  it("an answer the server refuses is silent too", async () => {
    mockAnswer = async () => ({ ok: false, error: { code: "internal_error" } });
    await mount();
    await click(INVITATION_COPY.dismiss);
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});

describe("its place on Today (RD-A5-14)", () => {
  const page = fs.readFileSync(
    path.join(__dirname, "../../src/app/(app)/page.tsx"),
    "utf8",
  );
  it("sits between the greeting and the block card, only for an invited account", () => {
    const header = page.indexOf("<TodayHeader");
    const invitation = page.indexOf("<InvitationCard");
    expect(header).toBeGreaterThan(-1);
    expect(invitation).toBeGreaterThan(header);
    // Inside the header, which every state renders above its block card.
    expect(page.indexOf("const header = (")).toBeLessThan(invitation);
    expect(invitation).toBeLessThan(page.indexOf("<UnfinishedWorkouts"));
    expect(page).toMatch(/invited \? \(\s*<InvitationCard/);
    expect(page).toContain("getOverload2Invitation(account)");
    expect(page).toContain("todayWorkoutInProgress(view)");
  });
});
