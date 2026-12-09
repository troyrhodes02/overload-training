import fs from "node:fs";
import path from "node:path";
import { icons } from "@overload/shared/design/icons";
import {
  profilePrivacySubtitle,
  SETTINGS_ROWS,
  settingsGroupsFor,
  settingsRowTitle,
  timeZoneCity,
} from "@overload/shared/settings/rows";

/**
 * Overload 2.0 A4 S1 (design.md §9 S1; spec §11 `SETTINGS_ROWS`, §13 shared
 * unit; RD-A4-16 to RD-A4-20): the grouped list's shared words, icons and
 * order, the per-client groups, and the row values both clients derive.
 */
describe("SETTINGS_ROWS", () => {
  it("orders the groups as the board does, with Delete account apart and last", () => {
    expect(SETTINGS_ROWS.map((g) => g.id)).toEqual([
      "account",
      "plan",
      "app",
      "help",
      "data",
      "about",
      "admin",
      "signOut",
      "delete",
    ]);
    const last = SETTINGS_ROWS[SETTINGS_ROWS.length - 1];
    expect(last.label).toBeNull();
    expect(last.rows.map((r) => r.id)).toEqual(["deleteAccount"]);
  });

  it("the web shows no About group; the iPhone no Admin group", () => {
    const rows = (c: "web" | "ios") =>
      settingsGroupsFor(c).flatMap((g) => g.rows.map((r) => r.id));
    expect(rows("web")).toEqual([
      "accountDetails",
      "profilePrivacy",
      "timeZone",
      "plan",
      "appearance",
      "whatsNew",
      "tour",
      "help",
      "feedback",
      "export",
      "privacyPolicy",
      "admin",
      "signOut",
      "deleteAccount",
    ]);
    expect(rows("ios")).toEqual([
      "accountDetails",
      "profilePrivacy",
      "timeZone",
      "plan",
      "appearance",
      "whatsNew",
      "tour",
      "help",
      "feedback",
      "export",
      "privacyPolicy",
      "about",
      "diagnostics",
      "signOut",
      "deleteAccount",
    ]);
  });

  it("every row's icon is in the shared map", () => {
    for (const g of SETTINGS_ROWS)
      for (const r of g.rows)
        expect([r.id, r.icon in icons]).toEqual([r.id, true]);
  });

  it("the plan row is Plan & Billing on the web and Plan & access on iPhone", () => {
    expect(settingsRowTitle("plan", "web")).toBe("Plan & Billing");
    expect(settingsRowTitle("plan", "ios")).toBe("Plan & access");
    expect(settingsRowTitle("help", "ios")).toBe("Help & guides");
  });
});

describe("row values", () => {
  it("the zone's city", () => {
    expect(timeZoneCity("America/Chicago")).toBe("Chicago");
    expect(timeZoneCity("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
    expect(timeZoneCity("UTC")).toBe("UTC");
  });

  it("the two privacy choices, short", () => {
    expect(profilePrivacySubtitle(false, "friends")).toBe(
      "Hidden from search · Workouts from friends",
    );
    expect(profilePrivacySubtitle(true, "anyone")).toBe(
      "Findable by username · Workouts from anyone",
    );
    expect(profilePrivacySubtitle(true, "nobody")).toBe(
      "Findable by username · Workouts from nobody",
    );
  });
});

describe("the web list draws each row with its mapped Lucide icon", () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "src/components/settings/settings-list.tsx"),
    "utf8",
  );
  const pascal = (kebab: string) =>
    kebab.replace(/(^|-)([a-z0-9])/g, (_m, _d, c: string) => c.toUpperCase());
  it.each(settingsGroupsFor("web").flatMap((g) => g.rows.map((r) => r.icon)))(
    "%s",
    (concept) => {
      expect(src).toMatch(
        new RegExp(`\\b${concept}: ${pascal(icons[concept].lucide)},`),
      );
    },
  );
});
