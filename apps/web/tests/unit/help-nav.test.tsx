import { renderToStaticMarkup } from "react-dom/server";

/**
 * Overload 2.0 A5 PR 2 (spec §10.1; `p3x-navs-*`, `p3w-dHelp-*`): Help &
 * guides lives under You. On the desktop sidebar and rail its footer item is
 * the active one (and You is not); on the phone tab bar You stays selected.
 */
let mockPath = "/";
jest.mock("next/navigation", () => ({ usePathname: () => mockPath }));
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

import { AppNav } from "@/components/shell/app-nav";
import { destinationFor, isHelpPath } from "@/components/shell/nav-items";

const ACCOUNT = {
  firstName: "Ana",
  lastName: "Lee",
  username: "ana",
  email: "ana@x.test",
};

function current(pathname: string, value = "page"): string[] {
  mockPath = pathname;
  const html = renderToStaticMarkup(
    <AppNav account={ACCOUNT} isAdmin={false} />,
  );
  return [
    ...html.matchAll(
      new RegExp(`<a[^>]*href="([^"]+)"[^>]*aria-current="${value}"`, "g"),
    ),
  ].map((m) => m[1]);
}

describe("Help & guides in the navigation (A5)", () => {
  it("isHelpPath matches /you/help and its pages only", () => {
    expect(isHelpPath("/you/help")).toBe(true);
    expect(isHelpPath("/you/help/topic/progress")).toBe(true);
    expect(isHelpPath("/you/help/why-deload")).toBe(true);
    expect(isHelpPath("/you")).toBe(false);
    expect(isHelpPath("/you/helpful")).toBe(false);
    expect(isHelpPath("/help")).toBe(false);
  });

  it("the phone tab bar keeps You selected on Help", () => {
    expect(destinationFor("/you/help")).toBe("you");
    expect(destinationFor("/you/help/why-deload")).toBe("you");
  });

  it("the sidebar marks Help & guides, not You, on every Help page", () => {
    // Help home is the page itself…
    expect(current("/you/help")).toEqual(["/you/help"]);
    // …and below it Help & guides is the current section ("true"), not the page.
    for (const p of ["/you/help/topic/plans", "/you/help/what-is-rir"]) {
      expect(current(p)).toEqual([]);
      expect(current(p, "true")).toEqual(["/you/help"]);
    }
  });

  it("Help & guides takes the accent fill; What's New, when current, does not", () => {
    const footerLink = (html: string, href: string) =>
      html.match(new RegExp(`<a[^>]*href="${href}"[^>]*>`))?.[0] ?? "";
    mockPath = "/you/help";
    const onHelp = renderToStaticMarkup(
      <AppNav account={ACCOUNT} isAdmin={false} />,
    );
    expect(footerLink(onHelp, "/you/help")).toContain("bg-accent-soft");

    mockPath = "/settings/whats-new";
    const onWhatsNew = renderToStaticMarkup(
      <AppNav account={ACCOUNT} isAdmin={false} />,
    );
    const whatsNew = footerLink(onWhatsNew, "/settings/whats-new");
    expect(whatsNew).toContain('aria-current="page"');
    expect(whatsNew).not.toContain("bg-accent-soft");
    expect(whatsNew).not.toContain("text-accent-text");
    expect(whatsNew).toContain("text-foreground");
    expect(footerLink(onWhatsNew, "/you/help")).not.toContain("bg-accent-soft");
  });

  it("on You itself, You is marked and Help is not", () => {
    // (You and the profile row at the foot both point at /you.)
    expect(new Set(current("/you"))).toEqual(new Set(["/you"]));
  });
});
