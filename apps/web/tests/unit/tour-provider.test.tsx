/**
 * @jest-environment jsdom
 */
/**
 * Overload 2.0 A5 (OVE-365, spec §12.2, §15): the web tour mechanism with
 * five tours. `start(tourId)` walks that tour's steps from the real registry,
 * a note step is a centred card with no spotlight, the automatic first run is
 * "Your first workout", Help's tour cards and an article's Take the tour
 * replay their tours, and every run records only its outcome (the latest
 * outcome of any tour, RD-A5-50).
 */
import { act, useEffect, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

/** Screens that re-render when the tour's router moves (a page mount). */
const mockRouteListeners = new Set<() => void>();
const mockPush = jest.fn((url: string) => {
  window.history.pushState(null, "", url);
  mockRouteListeners.forEach((listen) => listen());
});
const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
  // The tour's own moves are read from window.location; a constant pathname
  // means no navigation is mistaken for a foreign one here.
  usePathname: () => "/",
}));
const mockRecord = jest.fn(async (outcome: string) => ({
  ok: true as const,
  outcome,
}));
const mockOffered = jest.fn(async () => ({ ok: true as const }));
jest.mock("@/app/(app)/tour-actions", () => ({
  recordTourOutcomeAction: (o: string) => mockRecord(o),
  markTourOfferedAction: () => mockOffered(),
}));
jest.mock("sonner", () => ({ toast: { error: jest.fn() } }));

import { TOUR_ANCHORS } from "@/lib/tour/steps";
import { TourProvider } from "@/components/tour/tour-provider";
import { useTour } from "@/components/tour/tour-context";
import { ArticleTourButton, GuidedTours } from "@/components/help/tour-cards";
import { TOURS, type TourId } from "@overload/shared/tour/tours";
import { InvitationCard } from "@/components/today/invitation-card";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let desktop = true;
beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (q: string) => ({
      matches: desktop,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
  // jsdom has no layout: every anchor is "on screen".
  jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    () =>
      ({
        top: 100,
        left: 100,
        width: 120,
        height: 40,
        right: 220,
        bottom: 140,
        x: 100,
        y: 100,
        toJSON: () => ({}),
      }) as DOMRect,
  );
  Element.prototype.scrollIntoView = jest.fn();
});

let root: Root | null = null;
let host: HTMLElement;
let api: ReturnType<typeof useTour> | null = null;
const keepApi = (a: ReturnType<typeof useTour>) => {
  api = a;
};
function Probe({ onApi }: { onApi: typeof keepApi }) {
  const tour = useTour();
  useEffect(() => onApi(tour));
  return null;
}
/** Every web anchor, rendered once, so each step can find its target. */
function Anchors() {
  return (
    <div>
      {TOUR_ANCHORS.map((a) => (
        <button key={a} type="button" data-tour={a}>
          {a}
        </button>
      ))}
    </div>
  );
}
async function mount(node: ReactNode, autoStart = false) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () =>
    root!.render(
      <TourProvider autoStart={autoStart}>
        <Probe onApi={keepApi} />
        <Anchors />
        {node}
      </TourProvider>,
    ),
  );
  await flush();
}
async function flush() {
  for (let i = 0; i < 5; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  api = null;
  jest.clearAllMocks();
  window.history.pushState(null, "", "/");
  desktop = true;
});

const card = () => document.querySelector<HTMLElement>("[data-tour-card]");
const title = () => card()?.querySelector("h2")?.textContent ?? null;
const counterLine = () => card()?.querySelector("p")?.textContent ?? "";
const press = async (name: string) => {
  const b = [...(card()?.querySelectorAll("button") ?? [])].find(
    (x) => x.textContent === name,
  );
  if (!b) throw new Error(`no ${name}`);
  await act(async () => b.click());
  await flush();
};

/** Next until the last step, then Done. */
async function nextToDone() {
  for (let guard = 0; guard < 20 && card(); guard++) {
    const last = [...card()!.querySelectorAll("button")].some(
      (b) => b.textContent === "Done",
    );
    await press(last ? "Done" : "Next");
  }
}

/**
 * Help home as the app renders it: mounted only on /you/help (so the tour's
 * own navigation unmounts it and Done mounts it anew), with Guided tours
 * twice, the phone row hidden at this width, as at 1024 px and wider.
 */
function HelpHome() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const listen = () => setPath(window.location.pathname);
    mockRouteListeners.add(listen);
    return () => {
      mockRouteListeners.delete(listen);
    };
  }, []);
  if (path !== "/you/help") return null;
  return (
    <>
      <div hidden data-testid="phone-row">
        <GuidedTours layout="row" />
      </div>
      <GuidedTours layout="grid" />
    </>
  );
}

/** Starts `id` and walks it to Done, returning each step's title and route. */
async function walk(id: TourId) {
  await act(async () => api!.start(id));
  await flush();
  const seen: { title: string | null; path: string; note: boolean }[] = [];
  for (let guard = 0; guard < 20 && card(); guard++) {
    seen.push({
      title: title(),
      path: window.location.pathname,
      note: card()!.hasAttribute("data-tour-note"),
    });
    const last = [...card()!.querySelectorAll("button")].some(
      (b) => b.textContent === "Done",
    );
    await press(last ? "Done" : "Next");
  }
  return seen;
}

describe("each tour runs start to finish (desktop)", () => {
  it.each(TOURS.map((t) => [t.id, t] as const))("%s", async (_id, tour) => {
    await mount(null);
    window.history.pushState(null, "", "/you/help");
    const seen = await walk(tour.id);
    // Desktop has no tab-bar step; every other step of the tour is shown.
    const expected = tour.steps.filter((s) => s !== "navigation");
    expect(seen.map((s) => s.title)).toHaveLength(expected.length);
    expect(card()).toBeNull();
    // One outcome per run, and Done returns to where it started.
    expect(mockRecord.mock.calls).toEqual([["completed"]]);
    expect(window.location.pathname).toBe("/you/help");
    expect(mockOffered).not.toHaveBeenCalled();
  });

  it("What moved in Overload 2.0 walks Today, History, Plan and You, ending on Help & guides", async () => {
    await mount(null);
    const seen = await walk("whats-moved");
    expect(seen).toEqual([
      { title: "Today", path: "/", note: false },
      { title: "History", path: "/history", note: false },
      { title: "Training resources", path: "/plan", note: false },
      { title: "Settings", path: "/you", note: false },
      { title: "Help & guides", path: "/you", note: false },
    ]);
  });

  it("on a phone it also points at the tab bar", async () => {
    desktop = false;
    await mount(null);
    const seen = await walk("whats-moved");
    expect(seen.map((s) => s.title)).toEqual([
      "Today",
      "Getting around",
      "History",
      "Training resources",
      "Settings",
      "Help & guides",
    ]);
  });
});

describe("note steps (RD-A5-17)", () => {
  it("are centred cards with no spotlight, on their own route", async () => {
    await mount(null);
    await act(async () => api!.start("fix-logged-workout"));
    await flush();
    expect(title()).toBe("History");
    expect(document.querySelector("[data-tour-spotlight]")).not.toBeNull();
    await press("Next"); // Open a workout
    expect(title()).toBe("Open a workout");
    await press("Next"); // Edit workout (note)
    expect(title()).toBe("Edit workout");
    expect(card()!.hasAttribute("data-tour-note")).toBe(true);
    expect(card()!.className).toMatch(/top-1\/2/);
    expect(document.querySelector("[data-tour-spotlight]")).toBeNull();
    expect(window.location.pathname).toBe("/history");
    await press("Next");
    expect(title()).toBe("Correct");
    await press("Done");
    expect(mockRecord.mock.calls).toEqual([["completed"]]);
  });
});

describe("the counter names the running tour", () => {
  it("shows the tour's title and the step's position", async () => {
    await mount(null);
    await act(async () => api!.start("share-friend"));
    await flush();
    expect(counterLine()).toBe("Share with a friend · step 1 of 5");
  });
});

describe("the automatic first run is Your first workout (RD-A5-18)", () => {
  it("starts it once, spends the offer, and a skip records skipped", async () => {
    await mount(null, true);
    expect(title()).toBe("Today");
    expect(counterLine()).toMatch(/^Your first workout · /);
    expect(mockOffered).toHaveBeenCalledTimes(1);
    await press("Skip tour");
    expect(card()).toBeNull();
    expect(mockRecord.mock.calls).toEqual([["skipped"]]);
  });

  it("start() with no tour named is the first-run tour too", async () => {
    await mount(null);
    await act(async () => api!.start());
    await flush();
    expect(counterLine()).toMatch(/^Your first workout · /);
  });
});

describe("replay from Help", () => {
  it("a Guided tours card starts its tour, and Done brings focus back to it", async () => {
    await mount(<GuidedTours layout="grid" />);
    window.history.pushState(null, "", "/you/help?section=tours");
    const plan = host.querySelector<HTMLButtonElement>(
      '[data-tour-start="plan-week"]',
    )!;
    expect(plan.getAttribute("aria-label")).toBe(
      "Plan your week, 45-second tour, replay any time",
    );
    plan.focus();
    await act(async () => plan.click());
    await flush();
    expect(title()).toBe("Plan");
    expect(counterLine()).toMatch(/^Plan your week · /);
    await nextToDone();
    expect(card()).toBeNull();
    expect(mockRecord.mock.calls).toEqual([["completed"]]);
    expect(window.location.pathname + window.location.search).toBe(
      "/you/help?section=tours",
    );
    expect(document.activeElement).toBe(plan);
  });

  it("Skip keeps the lifter in place and brings focus back to the card", async () => {
    await mount(<GuidedTours layout="grid" />);
    const plan = host.querySelector<HTMLButtonElement>(
      '[data-tour-start="plan-week"]',
    )!;
    plan.focus();
    await act(async () => plan.click());
    await flush();
    await press("Skip tour");
    expect(mockRecord.mock.calls).toEqual([["skipped"]]);
    expect(document.activeElement).toBe(plan);
  });

  it("Done from a desktop Help page focuses the visible card, never the hidden phone row or the heading (RD-A5-123)", async () => {
    // jsdom has no layout: a box only outside the hidden phone row.
    const rects = jest
      .spyOn(Element.prototype, "getClientRects")
      .mockImplementation(function (this: Element) {
        return {
          length: this.closest("[hidden]") ? 0 : 1,
        } as unknown as DOMRectList;
      });
    try {
      window.history.pushState(null, "", "/you/help?section=tours");
      await mount(<HelpHome />);
      // Opened at ?section=tours, the visible Guided tours heading has focus.
      const heading = () =>
        document.querySelector<HTMLElement>("#help-tours-grid");
      expect(document.activeElement).toBe(heading());

      const visible = () =>
        document.querySelector<HTMLElement>(
          '[data-help-tours="grid"] [data-tour-start="plan-week"]',
        )!;
      visible().focus();
      await act(async () => visible().click());
      await flush();
      expect(title()).toBe("Plan");
      // The tour went to /plan: Help home unmounted.
      expect(document.querySelector("[data-help-tours]")).toBeNull();

      const focused: Element[] = [];
      const log = (e: FocusEvent) => focused.push(e.target as Element);
      document.addEventListener("focus", log, true);
      await nextToDone();
      await flush();
      document.removeEventListener("focus", log, true);

      // Done went back to Help, which rendered anew.
      expect(window.location.pathname + window.location.search).toBe(
        "/you/help?section=tours",
      );
      expect(document.activeElement).toBe(visible());
      expect(document.activeElement!.closest("[hidden]")).toBeNull();
      // The section's own focus stood aside for the tour's.
      expect(focused.some((el) => el.tagName === "H2")).toBe(false);
      expect(
        focused.some((el) => el.closest('[data-testid="phone-row"]')),
      ).toBe(false);
    } finally {
      rects.mockRestore();
    }
  });

  it("lists the four listed tours, never What moved", async () => {
    await mount(<GuidedTours layout="row" />);
    expect(
      [...host.querySelectorAll("[data-tour-start]")].map((b) =>
        b.getAttribute("data-tour-start"),
      ),
    ).toEqual([
      "first-workout",
      "fix-logged-workout",
      "plan-week",
      "share-friend",
    ]);
  });

  it("an article's Take the tour starts the article's tour, including What moved", async () => {
    await mount(<ArticleTourButton tourId="whats-moved" />);
    const b = host.querySelector<HTMLButtonElement>(
      '[data-tour-start="whats-moved"]',
    )!;
    expect(b.textContent).toBe("Take the 60-second tour");
    await act(async () => b.click());
    await flush();
    expect(counterLine()).toMatch(/^What moved in Overload 2\.0 · /);
  });

  it("a second start while a tour runs is ignored", async () => {
    await mount(null);
    await act(async () => api!.start("plan-week"));
    await flush();
    await act(async () => api!.start("share-friend"));
    await flush();
    expect(counterLine()).toMatch(/^Plan your week · /);
  });
});

/**
 * Overload 2.0 A5 (OVE-366, RD-A5-135): Done's way back to Today starts at
 * once, so Today can be rendered before the run's outcome is saved and still
 * find the account eligible. The answer is held for the app session, and
 * Today is refreshed once the outcome is saved.
 */
describe("the Overload 2.0 invitation's tour", () => {
  /**
   * Today as the app renders it: mounted only on "/", so the tour's own
   * navigation unmounts it and Done mounts it anew, its card drawn from a
   * render that still says eligible.
   */
  function TodayPage() {
    const [path, setPath] = useState(window.location.pathname);
    useEffect(() => {
      const listen = () => setPath(window.location.pathname);
      mockRouteListeners.add(listen);
      return () => {
        mockRouteListeners.delete(listen);
      };
    }, []);
    if (path !== "/") return null;
    return (
      <InvitationCard
        eligible
        workoutInProgress={false}
        tourDue={false}
        whatsNewPending={false}
      />
    );
  }
  const invitation = () => document.querySelector("[data-invitation]");
  async function takeTheTour() {
    const b = [...(invitation()?.querySelectorAll("button") ?? [])].find(
      (x) => x.textContent === "Take the tour",
    );
    if (!b) throw new Error("no Take the tour");
    await act(async () => b.click());
    await flush();
  }

  it("Take the tour, then Done back on Today: the card is not drawn again, and Today is refreshed once the outcome is saved", async () => {
    await mount(<TodayPage />);
    expect(invitation()).not.toBeNull();
    await takeTheTour();
    expect(counterLine()).toMatch(/^What moved in Overload 2\.0 · /);
    expect(invitation()).toBeNull();
    let leftToday = false;
    for (let guard = 0; guard < 20 && card(); guard++) {
      if (window.location.pathname !== "/") leftToday = true;
      const last = [...card()!.querySelectorAll("button")].some(
        (b) => b.textContent === "Done",
      );
      await press(last ? "Done" : "Next");
    }
    // Today was left (unmounted) and drawn anew by Done's navigation.
    expect(leftToday).toBe(true);
    expect(window.location.pathname).toBe("/");
    expect(mockRecord.mock.calls).toEqual([["completed"]]);
    expect(invitation()).toBeNull();
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("an outcome the server refuses still leaves the card closed, with no refresh", async () => {
    mockRecord.mockImplementationOnce(async () => {
      throw new Error("offline");
    });
    await mount(<TodayPage />);
    await takeTheTour();
    await nextToDone();
    expect(window.location.pathname).toBe("/");
    expect(invitation()).toBeNull();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("a run that ends where it started (Skip on Today) records skipped with no refresh", async () => {
    await mount(<TodayPage />);
    await takeTheTour();
    await press("Skip tour");
    expect(window.location.pathname).toBe("/");
    expect(mockRecord.mock.calls).toEqual([["skipped"]]);
    expect(invitation()).toBeNull();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
