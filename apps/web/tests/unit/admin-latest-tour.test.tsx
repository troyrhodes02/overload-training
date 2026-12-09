/**
 * @jest-environment jsdom
 */
/**
 * Overload 2.0 A5 (OVE-365, spec §5.4, §12.2, RD-A5-50): with five tours,
 * `TourProgress`'s one outcome is the latest finished or skipped outcome of
 * any tour. The admin's Tour column says so: "Latest tour" with a one-line
 * description, values unchanged, and the read still takes only `userId` and
 * `outcome` (metadata, never a tour id or training content).
 */
import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { AccountDirectory } from "@/components/admin/account-directory";
import type { AdminAccountRowDto } from "@/lib/admin/types";
import {
  LATEST_TOUR_DESCRIPTION,
  LATEST_TOUR_LABEL,
  LATEST_TOUR_VALUE,
} from "@/components/admin/latest-tour";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SRC = path.resolve(__dirname, "..", "..", "src");
const read = (f: string) => fs.readFileSync(path.join(SRC, f), "utf8");

it("the label, its description and the unchanged values", () => {
  expect(LATEST_TOUR_LABEL).toBe("Latest tour");
  expect(LATEST_TOUR_DESCRIPTION).toBe(
    "The latest finished or skipped tour, of any tour",
  );
  expect(LATEST_TOUR_VALUE).toEqual({
    finished: "Finished",
    skipped: "Skipped",
    not_yet: "Not yet",
  });
});

it("the directory and the account page use it; no bare Tour column is left", () => {
  for (const f of [
    "components/admin/account-directory.tsx",
    "app/admin/accounts/[id]/page.tsx",
  ]) {
    const src = read(f);
    expect([f, src.includes("LATEST_TOUR_LABEL")]).toEqual([f, true]);
    expect([f, src.includes("LATEST_TOUR_DESCRIPTION")]).toEqual([f, true]);
    expect([f, /["']Tour["']/.test(src)]).toEqual([f, false]);
  }
});

it("the admin read is unchanged: only userId and outcome", () => {
  const src = read("lib/data/admin/accounts.ts");
  const fn = src.slice(src.indexOf("async function tourOutcomes"));
  expect(fn.slice(0, 400)).toMatch(/select: \{ userId: true, outcome: true \}/);
});

describe("the directory table", () => {
  let root: Root | null = null;
  let host: HTMLElement;
  afterEach(async () => {
    await act(async () => root?.unmount());
    host?.remove();
  });

  it("heads the column Latest tour, describes it, and shows the outcome", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const row: AdminAccountRowDto = {
      id: "00000000-0000-4000-8000-000000000001",
      firstName: "Sam",
      lastName: "Rivera",
      username: "sam",
      email: "sam@example.test",
      status: "active",
      isAdmin: false,
      membership: "free",
      signupOn: "2026-11-01",
      lastActiveOn: "2026-12-08",
      tour: "skipped",
    };
    await act(async () =>
      root!.render(
        <AccountDirectory
          data={{
            rows: [row],
            page: 1,
            pageCount: 1,
            total: 1,
            emailsAvailable: true,
          }}
          q=""
          status="all"
          today="2026-12-09"
        />,
      ),
    );
    const th = [...host.querySelectorAll("th")].find(
      (h) => h.textContent === LATEST_TOUR_LABEL,
    );
    expect(th?.getAttribute("title")).toBe(LATEST_TOUR_DESCRIPTION);
    expect(host.textContent).toContain(
      `${LATEST_TOUR_LABEL}: ${LATEST_TOUR_DESCRIPTION}.`,
    );
    expect(host.querySelector("tbody")?.textContent).toContain("Skipped");
  });
});
