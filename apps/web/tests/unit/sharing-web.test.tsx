/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * Pitch 27 on the web: the sign-in return path (only a share link, never an
 * open redirect), the code entry, the shared exercise list's words, and the
 * import forms' explicit choices and refusals.
 */
const mockPush = jest.fn();
const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    refresh: mockRefresh,
  }),
}));
const mockAdd = jest.fn();
const mockRecord = jest.fn();
jest.mock("@/app/(app)/share/actions", () => ({
  addSharedToPlanAction: (...a: unknown[]) => mockAdd(...a),
  recordSharedWorkoutAction: (...a: unknown[]) => mockRecord(...a),
  shareWorkoutAction: jest.fn(),
  revokeShareAction: jest.fn(),
}));
// Pitch 27B: the forms also accept a direct invitation.
jest.mock("@/app/(app)/shared/actions", () => ({
  acceptInvitationAction: jest.fn(),
}));

import { loginRedirectFor, safeReturnPath } from "@/lib/auth-routes";
import { OpenSharedForm } from "@/components/sharing/open-shared-form";
import { SharedExerciseList } from "@/components/sharing/shared-exercise-list";
import {
  AddToPlanForm,
  RecordWorkoutForm,
} from "@/components/sharing/share-import-forms";

const CODE = "7K3QMZ8DXW2P4RTB9HJC";

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  jest.clearAllMocks();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto =
    el instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  el.dispatchEvent(
    new Event(el instanceof HTMLSelectElement ? "change" : "input", {
      bubbles: true,
    }),
  );
}

async function submit(form: HTMLFormElement) {
  await act(async () => {
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
  });
}

describe("sign-in return path", () => {
  it("returns only to a share link", () => {
    expect(safeReturnPath(`/share/${CODE}`)).toBe(`/share/${CODE}`);
    for (const bad of [
      "/",
      "/plan",
      "//evil.example",
      "https://evil.example/share/" + CODE,
      `/share/${CODE}/x`,
      `/share/${CODE.toLowerCase()}`,
      null,
      3,
    ]) {
      expect(safeReturnPath(bad)).toBeNull();
    }
    expect(loginRedirectFor(`/share/${CODE}`)).toBe(
      `/login?next=%2Fshare%2F${CODE}`,
    );
    expect(loginRedirectFor("/history")).toBe("/login");
  });
});

describe("Open a shared workout", () => {
  it("opens a pasted link or code and refuses anything else, announced", async () => {
    act(() => root.render(<OpenSharedForm />));
    const input = container.querySelector("input")!;
    const form = container.querySelector("form")!;
    act(() => setValue(input, "nope"));
    await submit(form);
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Enter a share link or a 20-character code.",
    );
    expect(mockPush).not.toHaveBeenCalled();
    act(() =>
      setValue(
        input,
        `https://www.overloadtraining.app/share/${CODE.toLowerCase()}`,
      ),
    );
    await submit(form);
    expect(mockPush).toHaveBeenCalledWith(`/share/${CODE}`);
  });
});

describe("shared exercise list", () => {
  it("shows sets and rep ranges in words, and a spoken label per row", () => {
    act(() =>
      root.render(
        <SharedExerciseList
          exercises={[
            {
              position: 1,
              name: "Hack Squat",
              primaryMuscle: "quads",
              equipmentType: "machine",
              custom: false,
              sets: 4,
              repRange: { min: 8, max: 10 },
              available: true,
            },
            {
              position: 2,
              name: "Cable Fly",
              primaryMuscle: "chest",
              equipmentType: "cable",
              custom: true,
              sets: 2,
              repRange: null,
              available: false,
            },
          ]}
        />,
      ),
    );
    const rows = [...container.querySelectorAll("li")];
    expect(rows[0].textContent).toContain("4 × 8–10");
    expect(rows[1].textContent).toContain("2 sets");
    expect(rows[1].textContent).toContain("Custom");
    expect(rows[1].textContent).toContain("Not available");
    expect(rows[0].getAttribute("aria-label")).toBe(
      "Hack Squat, 4 sets of 8 to 10 reps",
    );
  });
});

describe("Add to my plan", () => {
  const blocks = [
    {
      id: "b1",
      name: "Hypertrophy Block 3",
      status: "active" as const,
      days: [1, 2, 3, 4, 5, 6, 7].map((d) => ({
        dayOfWeek: d,
        occupiedBy: d === 1 ? "Push Day 1" : null,
      })),
    },
  ];

  it("defaults to off the schedule, disables occupied days, and sends a request key", async () => {
    mockAdd.mockResolvedValue({
      ok: true,
      data: { mesocycleId: "b1", sessionId: "s9", createdMesocycle: false },
    });
    act(() =>
      root.render(
        <AddToPlanForm
          code={CODE}
          version="0123456789abcdef"
          blocks={blocks}
          hasCustom
          blockedReason={null}
        />,
      ),
    );
    const day = container.querySelector<HTMLSelectElement>("#share-day")!;
    expect(day.value).toBe("none");
    const monday = [...day.options].find((o) => o.value === "1")!;
    expect(monday.disabled).toBe(true);
    expect(monday.textContent).toBe("Monday — Push Day 1");
    expect(container.textContent).toContain(
      "Custom exercises are added to your library.",
    );
    await submit(container.querySelector("form")!);
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        code: CODE,
        mesocycleId: "b1",
        dayOfWeek: null,
        requestKey: expect.stringMatching(/^web:/),
      }),
    );
    expect(mockPush).toHaveBeenCalledWith("/plan/b1/sessions/s9?notice=shared");
  });

  it("offers a new draft block and shows a refusal", async () => {
    mockAdd.mockResolvedValue({
      ok: false,
      error: { code: "conflict", message: "Tuesday already has Upper." },
    });
    act(() =>
      root.render(
        <AddToPlanForm
          code={CODE}
          version="0123456789abcdef"
          blocks={[]}
          hasCustom={false}
          blockedReason={null}
        />,
      ),
    );
    const block = container.querySelector<HTMLSelectElement>("#share-block")!;
    expect(block.value).toBe("new");
    await submit(container.querySelector("form")!);
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({ mesocycleId: null }),
    );
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Tuesday already has Upper.",
    );
  });
});

describe("Record my workout", () => {
  it("says the fields start empty, bounds the date, and offers Resume on a conflict", async () => {
    mockRecord.mockResolvedValue({
      ok: false,
      error: {
        code: "conflict",
        message: "Finish Pull Day 1 first.",
        details: { loggedSessionId: "ls1", sessionName: "Pull Day 1" },
      },
    });
    act(() =>
      root.render(
        <RecordWorkoutForm
          code={CODE}
          version="0123456789abcdef"
          gyms={[{ id: "g1", name: "Downtown Gym" }]}
          today="2026-11-28"
          earliestDate="2026-11-14"
          blockedReason={null}
        />,
      ),
    );
    expect(container.textContent).toContain(
      "Every weight, rep, and RIR starts empty",
    );
    const date = container.querySelector<HTMLInputElement>("#share-date")!;
    expect([date.min, date.max, date.value]).toEqual([
      "2026-11-14",
      "2026-11-28",
      "2026-11-28",
    ]);
    await submit(container.querySelector("form")!);
    expect(mockRecord).toHaveBeenCalledWith({
      code: CODE,
      version: "0123456789abcdef",
      date: "2026-11-28",
      gymId: "g1",
    });
    const resume =
      container.querySelector<HTMLAnchorElement>('[role="alert"] a')!;
    expect(resume.textContent).toBe("Resume Pull Day 1");
    expect(resume.getAttribute("href")).toBe("/log/ls1");
  });

  it("asks for a gym first when the account has none", () => {
    act(() =>
      root.render(
        <RecordWorkoutForm
          code={CODE}
          version="0123456789abcdef"
          gyms={[]}
          today="2026-11-28"
          earliestDate="2026-11-14"
          blockedReason={null}
        />,
      ),
    );
    expect(container.textContent).toContain("Add a gym first");
    expect(
      container.querySelector<HTMLButtonElement>('button[type="submit"]')!
        .disabled,
    ).toBe(true);
  });
});
