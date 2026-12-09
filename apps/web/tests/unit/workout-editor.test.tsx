/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * OVE-320 (design §6.6, RD-9): Edit workout keeps a draft. Nothing is sent
 * until Save changes; Save is off until something changed and every new or
 * changed row is valid; the draft becomes one list of edits; Cancel with
 * changes asks first; a conflict says nothing was saved and offers Reload.
 */
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn() }),
}));
const mockSave = jest.fn();
jest.mock("@/app/(app)/history/actions", () => ({
  saveWorkoutEditsAction: (...a: unknown[]) => mockSave(...a),
}));

import {
  WorkoutEditor,
  buildEdits,
  initialDraft,
} from "@/components/history/workout-editor";
import type { LoggedWorkoutDetailDto } from "@overload/shared/contracts/logging";
import type { EditCandidate } from "@/lib/logging/corrections";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const detail = (
  over: Partial<LoggedWorkoutDetailDto> = {},
): LoggedWorkoutDetailDto => ({
  loggedSessionId: "ls-1",
  kind: "planned",
  finished: true,
  sessionName: "Upper A",
  dateIso: "2026-12-04",
  dateLabel: "Thu, Dec 4",
  gymName: "Downtown Gym",
  exercises: [
    {
      loggedExerciseId: "le-bench",
      exerciseId: "ex-bench",
      historyHref: "/exercises/ex-bench/history",
      performedName: "Barbell Bench Press",
      plannedName: "Barbell Bench Press",
      swapped: false,
      archived: false,
      skipped: false,
      requiresExternalWeight: true,
      plannedSets: 3,
      openEnded: false,
      primaryMuscle: "chest",
      sets: [
        {
          loggedSetId: "s-1",
          setNumber: 1,
          weightLbs: 185,
          reps: 8,
          rir: 2,
          extra: false,
        },
        {
          loggedSetId: "s-2",
          setNumber: 2,
          weightLbs: 185,
          reps: 8,
          rir: null,
          extra: false,
        },
      ],
    },
    {
      loggedExerciseId: "le-row",
      exerciseId: "ex-row",
      historyHref: "/exercises/ex-row/history",
      performedName: "Seated Cable Row",
      plannedName: "Seated Cable Row",
      swapped: false,
      archived: false,
      skipped: true,
      requiresExternalWeight: true,
      plannedSets: 3,
      openEnded: false,
      primaryMuscle: "back",
      sets: [],
    },
  ],
  ...over,
});

const candidates: EditCandidate[] = [
  {
    id: "ex-incline",
    name: "Incline Dumbbell Press",
    primaryMuscle: "chest",
    requiresExternalWeight: true,
    isFavorite: true,
  },
  {
    id: "ex-pushup",
    name: "Push-Up",
    primaryMuscle: "chest",
    requiresExternalWeight: false,
    isFavorite: false,
  },
  {
    id: "ex-bench",
    name: "Barbell Bench Press",
    primaryMuscle: "chest",
    requiresExternalWeight: true,
    isFavorite: false,
  },
];

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  mockSave.mockReset();
  mockPush.mockReset();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const button = (t: string) =>
  [...document.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === t,
  ) as HTMLButtonElement | undefined;

function type(label: string, value: string) {
  const forId = [...document.querySelectorAll("label")].find(
    (l) => l.textContent === label,
  )!.htmlFor;
  const input = document.getElementById(forId) as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function render(d = detail()) {
  act(() => root.render(<WorkoutEditor detail={d} candidates={candidates} />));
}

describe("buildEdits (OVE-320)", () => {
  it("an untouched draft sends nothing", () => {
    expect(buildEdits(initialDraft(detail()))).toEqual([]);
  });

  const added = (sets: { weight: string; reps: string }[]) => ({
    key: "new",
    loggedExerciseId: null,
    exerciseId: "ex-incline",
    original: null,
    name: "Incline Dumbbell Press",
    primaryMuscle: "chest" as const,
    requiresExternalWeight: true,
    plannedSets: null,
    notDone: false,
    archived: false,
    sets: sets.map((v, i) => ({
      key: `k${i}`,
      loggedSetId: null,
      setNumber: i + 1,
      rir: null,
      original: null,
      ...v,
    })),
  });

  it("an added exercise sends add_exercise then its filled sets; trailing empty rows are left out", () => {
    const draft = [
      ...initialDraft(detail({ kind: "wing_it" })),
      added([
        { weight: "50", reps: "10" },
        { weight: "", reps: "" },
      ]),
    ];
    expect(buildEdits(draft)).toEqual([
      { kind: "add_exercise", exerciseId: "ex-incline" },
      {
        kind: "add_set",
        exerciseId: "ex-incline",
        setNumber: 1,
        weightLbs: 50,
        reps: 10,
        rir: null,
      },
    ]);
  });

  it("an added exercise with no filled row sends nothing", () => {
    expect(
      buildEdits([
        ...initialDraft(detail({ kind: "wing_it" })),
        added([{ weight: "", reps: "" }]),
      ]),
    ).toEqual([]);
  });

  it("a value typed back to what is stored is not an edit", () => {
    const draft = initialDraft(detail());
    draft[0]!.sets[0]!.weight = "185.0";
    expect(buildEdits(draft)).toEqual([]);
  });
});

describe("Edit workout (OVE-320)", () => {
  it("says it is a draft; Save is off until something changes", () => {
    render();
    expect(host.textContent).toContain(
      "Editing Upper A · Thu, Dec 4 · Downtown Gym",
    );
    expect(host.textContent).toContain("Nothing changes until you save.");
    expect(button("Save changes")!.disabled).toBe(true);
  });

  it("a changed value and an added set make one save with both edits", async () => {
    mockSave.mockResolvedValue({ ok: true, data: { changed: true } });
    render();
    type("Set 2 reps", "7");
    expect(host.textContent).toContain("edited");
    // Add set on bench fills the missing planned set 3.
    await act(async () =>
      [...document.querySelectorAll("button")]
        .filter((b) => b.textContent?.trim() === "Add set")[0]!
        .click(),
    );
    type("Set 3 weight in pounds", "175");
    type("Set 3 reps", "6");
    expect(button("Save changes")!.disabled).toBe(false);
    await act(async () => button("Save changes")!.click());
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave).toHaveBeenCalledWith({
      loggedSessionId: "ls-1",
      edits: [
        {
          kind: "edit_set",
          loggedSetId: "s-2",
          weightLbs: 185,
          reps: 7,
          rir: null,
        },
        {
          kind: "add_set",
          loggedExerciseId: "le-bench",
          setNumber: 3,
          weightLbs: 175,
          reps: 6,
          rir: null,
        },
      ],
    });
    expect(mockPush).toHaveBeenCalledWith("/history/ls-1?saved=1");
  });

  it("an invalid row keeps Save off and says why", () => {
    render();
    type("Set 1 weight in pounds", "0");
    expect(button("Save changes")!.disabled).toBe(true);
    expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull();
  });

  it("adding a set to an exercise marked not done says it will count as done", async () => {
    render();
    const addButtons = [...document.querySelectorAll("button")].filter(
      (b) => b.textContent?.trim() === "Add set",
    );
    await act(async () => addButtons[1]!.click());
    expect(host.textContent).toContain("Logging sets here marks it as done.");
  });

  it("Change exercise only changes the draft and offers the same loading mode", async () => {
    render();
    await act(async () =>
      [...document.querySelectorAll("button")]
        .filter((b) => b.textContent?.trim() === "Change exercise")[0]!
        .click(),
    );
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain(
      "Instead of Barbell Bench Press · 2 logged sets move with it",
    );
    // Bench is already shown; Push-Up is bodyweight: neither is offered.
    expect(dialog.textContent).not.toContain("Push-Up");
    expect(
      [...dialog.querySelectorAll("li")].map((l) => l.textContent),
    ).toEqual(["Incline Dumbbell Press"]);
    await act(async () =>
      (dialog.querySelector("li button") as HTMLButtonElement).click(),
    );
    expect(mockSave).not.toHaveBeenCalled();
    expect(host.textContent).toContain("Changed from Barbell Bench Press");
    expect(button("Save changes")!.disabled).toBe(false);
  });

  it("Cancel with changes asks first; Keep editing keeps the draft", async () => {
    render();
    type("Set 2 reps", "7");
    await act(async () => button("Cancel")!.click());
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain("Discard your changes?");
    await act(async () => button("Keep editing")!.click());
    expect(mockPush).not.toHaveBeenCalled();
    await act(async () => button("Cancel")!.click());
    await act(async () => button("Discard changes")!.click());
    expect(mockPush).toHaveBeenCalledWith("/history/ls-1");
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("Cancel with no changes goes straight back", async () => {
    render();
    await act(async () => button("Cancel")!.click());
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(mockPush).toHaveBeenCalledWith("/history/ls-1");
  });

  it("a conflict says nothing was saved, keeps the draft, and offers Reload", async () => {
    mockSave.mockResolvedValue({
      ok: false,
      error: {
        code: "conflict",
        message: "That set is already logged.",
        details: { setNumber: "Already logged." },
      },
    });
    render();
    type("Set 2 reps", "7");
    await act(async () => button("Save changes")!.click());
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      "This workout changed somewhere else. Nothing was saved.",
    );
    expect(button("Reload")).toBeDefined();
    expect(mockPush).not.toHaveBeenCalled();
    expect(host.textContent).toContain("edited");
  });

  it("a refusal that isn't a taken set number says its own reason, with no Reload", async () => {
    mockSave.mockResolvedValue({
      ok: false,
      error: {
        code: "conflict",
        message: "Incline Dumbbell Press is already in this workout.",
      },
    });
    render();
    type("Set 2 reps", "7");
    await act(async () => button("Save changes")!.click());
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      "Incline Dumbbell Press is already in this workout. Nothing was saved.",
    );
    expect(button("Reload")).toBeUndefined();
  });

  it("every workout offers Add exercise; on a planned one it's tagged added (A3b)", () => {
    const base = detail();
    render(
      detail({
        exercises: [
          base.exercises[0]!,
          {
            ...base.exercises[0]!,
            loggedExerciseId: "le-curl",
            exerciseId: "ex-curl",
            performedName: "Hammer Curl",
            plannedName: "Hammer Curl",
            openEnded: true,
            added: true,
          },
        ],
      }),
    );
    expect(button("Add exercise")).toBeDefined();
    const tags = [...host.querySelectorAll('[data-testid="added-tag"]')];
    expect(tags).toHaveLength(1);
    // Read once: the visible word is hidden from a screen reader.
    expect(tags[0]!.querySelector('[aria-hidden="true"]')?.textContent).toBe(
      "Added",
    );
    expect(tags[0]!.querySelector(".sr-only")?.textContent).toBe(
      "Added to this workout",
    );
    act(() => root.unmount());
    root = createRoot(host);
    render(detail({ kind: "wing_it" }));
    expect(button("Add exercise")).toBeDefined();
  });
});

describe("A5 contextual help (design §12 CX3)", () => {
  it("the header's ? opens Edit workout's article", () => {
    render();
    const b = host.querySelector("[data-help-context]");
    expect(b?.getAttribute("data-help-context")).toBe("history.editWorkout");
    expect(b?.getAttribute("aria-label")).toBe("About Edit workout");
  });
});
