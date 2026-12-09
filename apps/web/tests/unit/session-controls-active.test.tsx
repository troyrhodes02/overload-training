/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * Overload 2.0 A4b (OVE-351, RD-2, RD-23): on the active block a session can't
 * replace another on its day, so the web's occupied-day prompt never offers
 * Replace there; it says why, in the shared lock words. The block status
 * comes from the page (a server component), never a client fetch, and the
 * server still refuses a replace on the active block on its own.
 */

const addSessionAction = jest.fn();
const moveSessionAction = jest.fn();
const duplicateSessionAction = jest.fn();
jest.mock("@/app/(app)/plan/actions", () => ({
  addSessionAction: (...a: unknown[]) => addSessionAction(...a),
  moveSessionAction: (...a: unknown[]) => moveSessionAction(...a),
  duplicateSessionAction: (...a: unknown[]) => duplicateSessionAction(...a),
  removeSessionAction: jest.fn(),
  renameSessionAction: jest.fn(),
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

import { PLAN_BUILDER_COPY } from "@overload/shared/plan/builder-copy";
import {
  AddSessionButton,
  DayPickerDialog,
} from "@/components/plan/session-controls";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const session = {
  id: "s-arms",
  name: "Arms",
  dayOfWeek: null,
  exerciseCount: 3,
};
const occupancy = [1, 2, 3, 4, 5, 6, 7].map((d) => ({
  dayOfWeek: d,
  sessionId: d === 4 ? "s-pull" : null,
  sessionName: d === 4 ? "Pull Day 1" : null,
}));

let host: HTMLDivElement;
let root: Root;
let pick: jest.Mock;

async function open(active: boolean) {
  pick = jest.fn();
  await act(async () => {
    root.render(
      <DayPickerDialog
        open
        onOpenChange={() => {}}
        mode="duplicate"
        session={session}
        occupancy={occupancy}
        pick={pick}
        onPicked={() => {}}
        active={active}
      />,
    );
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

const buttons = () => [...document.querySelectorAll<HTMLElement>("button")];
const button = (text: string) =>
  buttons().find((el) => el.textContent?.trim() === text);
const dayRow = (name: string) =>
  buttons().find((el) => el.textContent?.includes(name));

beforeEach(() => {
  jest.clearAllMocks();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

describe("the occupied-day prompt (A4b RD-23)", () => {
  it("on a draft, asks with an explicit Replace naming both sessions", async () => {
    await open(false);
    await act(async () => dayRow("Pull Day 1")!.click());
    expect(document.body.textContent).toContain(
      PLAN_BUILDER_COPY.replaceBody("Pull Day 1", "mesocycle"),
    );
    expect(button("Replace")).toBeDefined();
    expect(pick).not.toHaveBeenCalled();
  });

  it("on the active block, hides Replace and shows the lock words", async () => {
    await open(true);
    await act(async () => dayRow("Pull Day 1")!.click());
    expect(document.body.textContent).toContain(
      PLAN_BUILDER_COPY.activeDayTaken(4, "Pull Day 1"),
    );
    expect(button("Replace")).toBeUndefined();
    expect(button("Replacing…")).toBeUndefined();
    expect(pick).not.toHaveBeenCalled();
  });

  it("on the active block, a server conflict still never offers Replace", async () => {
    await open(true);
    pick.mockResolvedValue({
      ok: false,
      error: {
        code: "conflict",
        message: "Wednesday already has Legs.",
        details: { occupiedBy: "Legs", dayOfWeek: "3" },
      },
    });
    // Wednesday looks free here, but the server says it was just taken.
    await act(async () => dayRow("Wed")!.click());
    expect(pick).toHaveBeenCalledWith(3, false);
    expect(document.body.textContent).toContain(
      PLAN_BUILDER_COPY.activeDayTaken(3, "Legs"),
    );
    expect(button("Replace")).toBeUndefined();
    expect(pick).toHaveBeenCalledTimes(1);
  });
});

describe("Add session on an occupied day (A4b RD-23)", () => {
  async function addOn(active: boolean) {
    await act(async () => {
      root.render(
        <AddSessionButton mesocycleId="m-1" dayOfWeek={4} active={active} />,
      );
    });
    await act(async () =>
      document
        .querySelector<HTMLElement>('[aria-label="Add a session on Thursday"]')!
        .click(),
    );
    const input = document.querySelector<HTMLInputElement>("#as-name")!;
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!;
    await act(async () => {
      setValue.call(input, "Core");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    addSessionAction.mockResolvedValue({
      ok: false,
      error: {
        code: "conflict",
        message: "Thursday already has Pull Day 1.",
        details: { occupiedBy: "Pull Day 1", dayOfWeek: "4" },
      },
    });
    await act(async () =>
      document
        .querySelector<HTMLElement>('form button[type="submit"]')!
        .click(),
    );
  }

  it("on a draft, the conflict asks with Replace", async () => {
    await addOn(false);
    expect(addSessionAction).toHaveBeenCalledWith(
      expect.objectContaining({ dayOfWeek: 4, replace: false }),
    );
    expect(button("Replace")).toBeDefined();
  });

  it("on the active block, the conflict shows the lock words and no Replace", async () => {
    await addOn(true);
    expect(document.body.textContent).toContain(
      PLAN_BUILDER_COPY.activeDayTaken(4, "Pull Day 1"),
    );
    expect(button("Replace")).toBeUndefined();
    expect(addSessionAction).toHaveBeenCalledTimes(1);
  });
});

describe("the session menu on the active block (PR review)", () => {
  async function openMenu(active: boolean) {
    const { SessionActionsMenu } = jest.requireActual(
      "@/components/plan/session-controls",
    ) as typeof import("@/components/plan/session-controls");
    await act(async () => {
      root.render(
        <SessionActionsMenu
          mesocycleId="m1"
          session={session}
          occupancy={occupancy}
          variant="row"
          active={active}
        />,
      );
    });
    const trigger = button("") ?? buttons()[0];
    await act(async () => {
      trigger.focus();
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
  const items = () =>
    [...document.querySelectorAll('[role="menuitem"]')].map((el) =>
      el.textContent?.trim(),
    );

  it("a draft offers Move, Duplicate and Remove", async () => {
    await openMenu(false);
    expect(items()).toEqual([
      "Move to another day",
      "Duplicate to another day",
      "Remove session",
    ]);
  });

  it("the active block offers no Move: its sessions keep their days", async () => {
    await openMenu(true);
    expect(items()).toEqual(["Duplicate to another day", "Remove session"]);
  });
});
