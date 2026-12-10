/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * Overload 2.0 A6 PR 5, web keyboard (spec §10.1 items 1 and 3, §15
 * "Keyboard"; RD-A6-20, RD-A6-26). In the real signed-in shell:
 *
 * - "Skip to content" is the first tab stop, the navigation comes next, and
 *   activating the link moves focus to `main#main`, so the next Tab starts in
 *   the page;
 * - the navigation marks the current page with `aria-current="page"` from one
 *   helper.
 *
 * And in the shared overlays: a dialog, an alert dialog and a sheet take
 * focus when they open, keep Tab inside (a focus trap), close on Escape and
 * hand focus back to the control that opened them.
 *
 * jsdom has no layout and does not move focus on Tab by itself, so the tab
 * order is the document order of the tabbable elements (what a browser
 * follows when nothing sets a positive tabIndex), and a Tab is a keydown the
 * overlays' focus scope handles. The browser run is spec §15 `keyboard.spec.ts`.
 */
let mockPath = "/history";
jest.mock("next/navigation", () => ({
  usePathname: () => mockPath,
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    refresh: jest.fn(),
  }),
}));
jest.mock("next/link", () => {
  const { createElement, forwardRef } =
    jest.requireActual<typeof import("react")>("react");
  const Link = forwardRef<
    HTMLAnchorElement,
    { href: string; children?: React.ReactNode; prefetch?: unknown }
  >(function Link({ href, children, prefetch, ...rest }, ref) {
    void prefetch;
    return createElement("a", { href, ref, ...rest }, children);
  });
  return { __esModule: true, default: Link };
});
jest.mock("@/app/(app)/tour-actions", () => ({
  markTourOfferedAction: jest.fn(async () => ({ ok: true })),
  recordTourOutcomeAction: jest.fn(async () => ({ ok: true })),
}));
jest.mock("@/app/(app)/release-notes-actions", () => ({
  markReleaseNotesSeenAction: jest.fn(async () => ({ ok: true })),
}));
jest.mock("@/app/(app)/trial-notice-actions", () => ({
  markTrialNoticeShownAction: jest.fn(async () => ({ ok: true })),
}));

import { AppShell } from "@/components/shell/app-shell";
import { MAIN_ID } from "@/components/shell/skip-link";
import { isCurrentNav, navAriaCurrent } from "@/lib/navigation/current";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom lacks these browser APIs; the shell and Radix read them.
beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

const TABBABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]';

/** The tab sequence: tabbable elements in document order, skipping inert and tabIndex −1. */
function tabOrder(scope: ParentNode = document): HTMLElement[] {
  return [...scope.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (el) => el.tabIndex >= 0 && !el.closest("[inert]"),
  );
}

/** Let Radix's deferred focus return (a 0 ms timer on unmount) run. */
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

function press(key: string, opts: KeyboardEventInit = {}) {
  const target = (document.activeElement ?? document.body) as HTMLElement;
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...opts,
      }),
    );
  });
}

const ACCOUNT = {
  firstName: "Ana",
  lastName: "Lee",
  username: "ana",
  email: "ana@x.test",
};

function renderShell() {
  act(() =>
    root.render(
      <AppShell
        appearance="system"
        tourAutoStart={false}
        whatsNew={null}
        account={ACCOUNT}
      >
        <h1>History</h1>
        <button type="button">First control in the page</button>
      </AppShell>,
    ),
  );
}

describe("skip link and tab order (A6 §10.1 item 1)", () => {
  it("Skip to content is the first tab stop; the navigation follows", () => {
    renderShell();
    const order = tabOrder();
    expect(order[0].tagName).toBe("A");
    expect(order[0].textContent).toBe("Skip to content");
    expect(order[0].getAttribute("href")).toBe(`#${MAIN_ID}`);
    expect(order[1].closest('nav[aria-label="Primary"]')).not.toBeNull();
  });

  it("activating it moves focus to main#main; the next stop is inside the page", () => {
    renderShell();
    const main = document.getElementById(MAIN_ID);
    expect(main?.tagName).toBe("MAIN");
    // Not focusable until the skip link is used (RD-A6-104): a click inside
    // the page never focuses the landmark.
    expect(main?.hasAttribute("tabindex")).toBe(false);
    const skip = tabOrder()[0];
    act(() => skip.focus());
    expect(document.activeElement).toBe(skip);
    act(() => skip.click());
    expect(document.activeElement).toBe(main);
    // A script-only target while it holds focus: never a tab stop itself.
    expect(main?.getAttribute("tabindex")).toBe("-1");
    const order = tabOrder();
    const next = order.find(
      (el) =>
        main!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_CONTAINED_BY,
    );
    expect(next?.textContent).toBe("First control in the page");
    // Leaving main takes the tabindex away again.
    act(() => next!.focus());
    expect(main?.hasAttribute("tabindex")).toBe(false);
  });

  it("the page has one main landmark", () => {
    renderShell();
    expect(document.querySelectorAll("main")).toHaveLength(1);
  });
});

describe("aria-current from one helper (A6 §10.1 item 3)", () => {
  it("isCurrentNav compares whole paths, ignoring a trailing slash", () => {
    expect(isCurrentNav("/history", "/history")).toBe(true);
    expect(isCurrentNav("/history/", "/history")).toBe(true);
    expect(isCurrentNav("/history/exercises", "/history")).toBe(false);
    expect(isCurrentNav("/", "/")).toBe(true);
  });

  it("page on the link's own page, true within its section, nothing otherwise", () => {
    expect(navAriaCurrent("/history", "/history", true)).toBe("page");
    expect(navAriaCurrent("/history/exercises", "/history", true)).toBe("true");
    expect(navAriaCurrent("/plan", "/history", false)).toBeUndefined();
  });

  it("the sidebar and the tab bar mark the same page", () => {
    mockPath = "/history";
    renderShell();
    const current = [
      ...document.querySelectorAll<HTMLAnchorElement>(
        'nav[aria-label="Primary"] a[aria-current="page"]',
      ),
    ].map((a) => a.getAttribute("href"));
    // Sidebar (with the History sub-link "Workouts" when it is /history) and
    // the phone tab bar both say History is the page.
    expect(
      current.filter((h) => h === "/history").length,
    ).toBeGreaterThanOrEqual(2);
    mockPath = "/history/exercises";
    act(() => root.unmount());
    root = createRoot(host);
    renderShell();
    const tabBarHistory = document.querySelector(
      'nav[data-tabbar] a[href="/history"]',
    );
    expect(tabBarHistory?.getAttribute("aria-current")).toBe("true");
    mockPath = "/history";
  });
});

describe("overlays: focus moves in, Tab is trapped, Escape closes (A6 §15)", () => {
  function expectTrapped(container: HTMLElement) {
    const inside = tabOrder(container);
    expect(inside.length).toBeGreaterThanOrEqual(2);
    // Focus starts inside.
    expect(container.contains(document.activeElement)).toBe(true);
    // Tab from the last control wraps to the first; Shift+Tab from the first
    // wraps to the last.
    act(() => inside[inside.length - 1].focus());
    press("Tab");
    expect(document.activeElement).toBe(inside[0]);
    press("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(inside[inside.length - 1]);
  }

  it("a dialog", async () => {
    act(() =>
      root.render(
        <Dialog>
          <DialogTrigger asChild>
            <Button>Open dialog</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>Change exercise</DialogTitle>
            <DialogDescription>Pick one.</DialogDescription>
            <Button>Bench Press</Button>
          </DialogContent>
        </Dialog>,
      ),
    );
    const trigger = document.querySelector("button")!;
    act(() => trigger.focus());
    act(() => trigger.click());
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog).not.toBeNull();
    expectTrapped(dialog);
    // The close button is a real, named control inside the trap.
    expect(tabOrder(dialog).some((b) => b.textContent?.includes("Close"))).toBe(
      true,
    );
    press("Escape");
    await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("an alert dialog", async () => {
    act(() =>
      root.render(
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button>Discard</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Discard changes?</AlertDialogTitle>
            <AlertDialogDescription>Nothing is saved.</AlertDialogDescription>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction>Discard</AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>,
      ),
    );
    const trigger = document.querySelector("button")!;
    act(() => trigger.focus());
    act(() => trigger.click());
    const dialog = document.querySelector<HTMLElement>('[role="alertdialog"]')!;
    expect(dialog).not.toBeNull();
    expectTrapped(dialog);
    press("Escape");
    await settle();
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("a sheet", async () => {
    act(() =>
      root.render(
        <Sheet>
          <SheetTrigger asChild>
            <Button>Open sheet</Button>
          </SheetTrigger>
          <SheetContent side="bottom">
            <SheetTitle>All exercises</SheetTitle>
            <SheetDescription>Jump to one.</SheetDescription>
            <Button>Bench Press</Button>
          </SheetContent>
        </Sheet>,
      ),
    );
    const trigger = document.querySelector("button")!;
    act(() => trigger.focus());
    act(() => trigger.click());
    const sheet = document.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(sheet).not.toBeNull();
    expectTrapped(sheet);
    press("Escape");
    await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
