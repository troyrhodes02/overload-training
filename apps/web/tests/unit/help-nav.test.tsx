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

function current(pathname: string): string[] {
  mockPath = pathname;
  const html = renderToStaticMarkup(
    <AppNav account={ACCOUNT} isAdmin={false} />,
  );
  return [
    ...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*aria-current="page"/g),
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
    for (const p of [
      "/you/help",
      "/you/help/topic/plans",
      "/you/help/what-is-rir",
    ]) {
      expect(current(p)).toEqual(["/you/help"]);
    }
  });

  it("on You itself, You is marked and Help is not", () => {
    // (You and the profile row at the foot both point at /you.)
    expect(new Set(current("/you"))).toEqual(new Set(["/you"]));
  });
});
