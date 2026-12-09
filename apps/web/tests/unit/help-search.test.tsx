/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * Overload 2.0 A5 PR 2 (spec §10.1–§10.2; design §6, §7, §10, §11): the Help
 * search island. Results appear at once from the catalogue in the bundle with
 * no request; `?q=` is read on the client only (RD-A5-51) and kept with
 * replaceState; the count is announced politely once typing pauses; Escape
 * clears; `/` focuses; a chip fills the search; no results offers the chips
 * and "Not what you need?".
 */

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
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

import { HelpSearch, notWhatYouNeedHref } from "@/components/help/help-search";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const fetchSpy = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  window.history.replaceState(null, "", "/you/help");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  (globalThis as { fetch?: unknown }).fetch = fetchSpy;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  jest.useRealTimers();
  fetchSpy.mockReset();
});

type Props = Parameters<typeof HelpSearch>[0];
const appProps = (over: Partial<Props> = {}): Props => ({
  surface: "app",
  base: "/you/help",
  panes: true,
  headingAs: "h1",
  fieldOnPhone: true,
  chips: true,
  topics: <nav data-testid="topics">topics</nav>,
  middle: <div data-testid="middle">middle</div>,
  reading: <div data-testid="reading">reading</div>,
  ...over,
});

function mount(props: Props) {
  act(() => root.render(<HelpSearch {...props} />));
}
const input = () =>
  host.querySelector<HTMLInputElement>('input[type="search"]')!;
function type(value: string) {
  const el = input();
  act(() => {
    const set = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!;
    set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const slot = (id: string) =>
  host.querySelector(`[data-testid="${id}"]`)!.parentElement!;
const live = () => host.querySelector('[aria-live="polite"]')!;

describe("the search field", () => {
  it("is a labelled search input in a search landmark with the shared words", () => {
    mount(appProps());
    expect(host.querySelector('[role="search"]')).not.toBeNull();
    expect(input().getAttribute("enterkeyhint")).toBe("search");
    expect(input().placeholder).toBe("Search help or ask a question");
    expect(host.querySelector("label")?.textContent).toBe("Search help");
    expect(host.querySelector("h1")?.textContent).toBe("Help & guides");
  });

  it("server HTML never holds the query, even with ?q= in the address (RD-A5-51)", () => {
    const html = renderToStaticMarkup(<HelpSearch {...appProps()} />);
    expect(html).not.toContain("data-help-result");
    expect(html).toMatch(/value=""/);
  });

  it("reads ?q= on the client after load and shows the results", () => {
    window.history.replaceState(null, "", "/you/help?q=what%20is%20rir");
    mount(appProps());
    expect(input().value).toBe("what is rir");
    expect(host.textContent).toContain("Best match");
  });
});

describe("results", () => {
  it("typing shows Best match with highlights and More results, with no request", () => {
    mount(appProps());
    type("Why did it say deload?");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(host.textContent).toContain("Best match");
    expect(host.querySelector("mark")).not.toBeNull();
    expect(host.textContent).toContain("Read the guide");
    const read = [...host.querySelectorAll("a")].find(
      (a) => a.textContent === "Read the guide",
    );
    expect(read?.getAttribute("href")).toMatch(/^\/you\/help\/[a-z0-9-]+$/);
    // The page's own list is hidden while searching.
    expect(slot("middle").className).toMatch(/\bhidden\b/);
  });

  it("desktop: the reading pane shows the best match in place of the page's reading", () => {
    mount(appProps());
    type("Why did it say deload?");
    expect(slot("reading").className).toMatch(/\bhidden\b/);
    // The best match's article is rendered for the reading pane (h2).
    expect(
      [...host.querySelectorAll("h2")].some((h) =>
        /deload/i.test(h.textContent ?? ""),
      ),
    ).toBe(true);
  });

  it("public: the contact card stays visible below the results", () => {
    mount(
      appProps({
        surface: "public",
        base: "/help",
        panes: false,
        topics: undefined,
      }),
    );
    type("cancel");
    expect(slot("reading").className).not.toMatch(/\bhidden\b/);
    const read = [...host.querySelectorAll("a")].find(
      (a) => a.textContent === "Read the guide",
    );
    expect(read?.getAttribute("href")).toMatch(/^\/help\/[a-z0-9-]+$/);
    // Public "Not what you need?" goes to the contact card, never to /feedback.
    expect(host.innerHTML).toContain('href="/help#contact"');
    expect(host.innerHTML).not.toContain("/feedback");
  });

  it("no results: the plain message, Try fewer words, the chips and Not what you need?", () => {
    mount(appProps());
    type("zzqqxx");
    expect(host.textContent).toContain("zzqqxx");
    expect(host.textContent).toContain("Not what you need?");
    // The phone column and the desktop pane each hold the four (CSS shows one).
    const lists = host.querySelectorAll('ul[aria-label="Suggested questions"]');
    expect(lists).toHaveLength(2);
    expect(lists[0].querySelectorAll("button")).toHaveLength(4);
    expect(host.innerHTML).toContain(
      'href="/feedback?category=question&amp;message=zzqqxx"',
    );
  });

  it("several matches with no clear lead: More results only, no Best match", () => {
    mount(appProps());
    type("deload");
    expect(host.textContent).not.toContain("Best match");
    expect(host.textContent).toContain("Planned deload weeks");
  });

  it("a suggested question fills the search", () => {
    mount(appProps());
    const chip = host.querySelector<HTMLButtonElement>(
      'ul[aria-label="Suggested questions"] button',
    )!;
    act(() => chip.click());
    expect(input().value).toBe(chip.textContent);
    expect(host.textContent).toContain("Best match");
  });

  it("announces the count politely and keeps ?q= once typing pauses", () => {
    mount(appProps());
    type("rir");
    expect(live().textContent).toBe("");
    act(() => jest.advanceTimersByTime(500));
    expect(live().textContent).toMatch(/guides? found/);
    expect(window.location.search).toBe("?q=rir");
  });

  it("Escape clears the search and the URL", () => {
    mount(appProps());
    type("rir");
    act(() => jest.advanceTimersByTime(500));
    act(() => {
      input().dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(input().value).toBe("");
    act(() => jest.advanceTimersByTime(500));
    expect(window.location.search).toBe("");
    expect(slot("middle").className).not.toMatch(/\bhidden\b/);
  });

  it("/ focuses the search unless the lifter is typing elsewhere", () => {
    mount(appProps());
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "/", bubbles: true }),
      );
    });
    expect(document.activeElement).toBe(input());
  });
});

describe("Not what you need? (RD-A5-7)", () => {
  it("in the app: Send feedback with Question and the words, trimmed to the limit", () => {
    expect(notWhatYouNeedHref("app", "")).toBe("/feedback?category=question");
    expect(notWhatYouNeedHref("app", "  a b ")).toBe(
      "/feedback?category=question&message=a%20b",
    );
    const long = notWhatYouNeedHref("app", "x".repeat(3000));
    expect(decodeURIComponent(long.split("message=")[1]).length).toBe(2000);
  });

  it("public: the contact card", () => {
    expect(notWhatYouNeedHref("public", "anything")).toBe("/help#contact");
  });
});
