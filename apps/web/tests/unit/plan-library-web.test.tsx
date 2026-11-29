/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * Pitch 27C on the web (design W3, W4): the activation confirmation names the
 * block it replaces in the Plan Library's words, carries the start date,
 * changes nothing until confirmed, and is enabled when the only open item is
 * the start date; the import banner keeps Import and Activate apart.
 */
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn() }),
}));
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));
const mockPush = jest.fn();
const mockActivate = jest.fn();
const mockDuplicate = jest.fn();
jest.mock("@/app/(app)/plan/actions", () => ({
  activateMesocycleAction: (...a: unknown[]) => mockActivate(...a),
  archiveDraftMesocycleAction: jest.fn(),
  duplicateMesocycleAction: (...a: unknown[]) => mockDuplicate(...a),
}));

import {
  ActivateButton,
  DuplicateButton,
} from "@/components/plan/lifecycle-controls";
import { ImportedBanner } from "@/components/plan/imported-banner";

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
  mockActivate.mockResolvedValue({
    ok: true,
    data: { id: "d1", archivedId: "a1" },
  });
  mockDuplicate.mockResolvedValue({
    ok: true,
    data: { id: "c1", name: "Strength Block 1 Copy" },
  });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

/** The last matching button: inside an open dialog, its own button. */
const button = (text: string) =>
  [...document.querySelectorAll("button")]
    .filter((b) => b.textContent?.trim() === text)
    .pop() as HTMLButtonElement | undefined;

async function click(el: HTMLElement | undefined) {
  if (!el) throw new Error("missing element");
  await act(async () => {
    el.click();
  });
  await act(async () => {});
}

function render(node: React.ReactNode) {
  act(() => root.render(node));
}

const DRAFT = {
  mesocycleId: "d1",
  name: "Upper/Lower — 4 Days",
  startDate: null,
  today: "2026-12-01",
  blockerCount: 0,
};

describe("activation confirmation (W3)", () => {
  it("names both blocks in the Plan Library's words; Keep current plan changes nothing", async () => {
    render(
      <ActivateButton
        {...DRAFT}
        activeOther={{ id: "a1", name: "Strength Block 2" }}
      />,
    );
    await click(button("Activate"));
    const text = document.body.textContent ?? "";
    expect(text).toContain("Activate this training block?");
    expect(text).toContain("You're currently training with Strength Block 2.");
    expect(text).toContain(
      "Activating Upper/Lower — 4 Days will move your current block to Archived.",
    );
    expect(text).toContain(
      "Your completed workouts and training history will remain intact.",
    );
    // The start date defaults to today when the draft has none.
    const date = document.querySelector(
      'input[type="date"]',
    ) as HTMLInputElement;
    expect(date.value).toBe("2026-12-01");
    await click(button("Keep current plan"));
    expect(mockActivate).not.toHaveBeenCalled();
  });

  it("Activate new block sends the confirmed active block and the start date", async () => {
    render(
      <ActivateButton
        {...DRAFT}
        startDate="2026-12-07"
        activeOther={{ id: "a1", name: "Strength Block 2" }}
      />,
    );
    await click(button("Activate"));
    await click(button("Activate new block"));
    expect(mockActivate).toHaveBeenCalledWith({
      mesocycleId: "d1",
      expectedActiveId: "a1",
      startDate: "2026-12-07",
    });
  });

  it("a past start date defaults to today; with nothing active there is no warning", async () => {
    render(
      <ActivateButton {...DRAFT} startDate="2026-10-01" activeOther={null} />,
    );
    await click(button("Activate"));
    const text = document.body.textContent ?? "";
    expect(text).not.toContain("currently training");
    expect(text).toContain(
      "Upper/Lower — 4 Days becomes your current plan, starting",
    );
    expect(
      (document.querySelector('input[type="date"]') as HTMLInputElement).value,
    ).toBe("2026-12-01");
    await click(button("Activate"));
    expect(mockActivate).toHaveBeenCalledWith({
      mesocycleId: "d1",
      expectedActiveId: null,
      startDate: "2026-12-01",
    });
  });

  it("a refusal stays inline and leaves the dialog open", async () => {
    mockActivate.mockResolvedValue({
      ok: false,
      error: {
        code: "conflict",
        message: "The active mesocycle changed. Review and try again.",
      },
    });
    render(
      <ActivateButton
        {...DRAFT}
        activeOther={{ id: "a1", name: "Strength Block 2" }}
      />,
    );
    await click(button("Activate"));
    await click(button("Activate new block"));
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      "The active mesocycle changed.",
    );
    expect(document.body.textContent).toContain(
      "Activate this training block?",
    );
  });

  it("other open items keep it disabled; a missing start date alone doesn't (RD-8)", () => {
    render(<ActivateButton {...DRAFT} blockerCount={2} activeOther={null} />);
    expect(button("Activate")?.disabled).toBe(true);
    expect(document.body.textContent).toContain("Fix 2 items first.");
  });
});

describe("import success (W4) and Use again", () => {
  it("says draft, links to the library, and Activate now opens the same confirmation", async () => {
    render(
      <ImportedBanner>
        <ActivateButton
          {...DRAFT}
          activeOther={{ id: "a1", name: "Strength Block 2" }}
          label="Activate now"
        />
      </ImportedBanner>,
    );
    const text = document.body.textContent ?? "";
    expect(text).toContain("Added to your Plan Library");
    expect(text).toContain(
      "The imported block was saved as a draft. Your current training plan hasn't changed.",
    );
    expect(
      document
        .querySelector('a[href="/plan"]')
        ?.textContent?.includes("View in Plan Library"),
    ).toBe(true);
    expect(mockActivate).not.toHaveBeenCalled();
    await click(button("Activate now"));
    expect(document.body.textContent).toContain(
      "Activate this training block?",
    );
  });

  it("Use again makes a new draft and opens it", async () => {
    render(
      <DuplicateButton
        mesocycleId="x1"
        sourceName="Strength Block 1"
        label="Use again as a draft"
      />,
    );
    await click(button("Use again as a draft"));
    expect(mockDuplicate).toHaveBeenCalledWith("x1");
    expect(mockPush).toHaveBeenCalledWith("/plan/c1");
  });
});
