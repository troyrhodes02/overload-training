import { renderToStaticMarkup } from "react-dom/server";

import {
  UpgradeNote,
  UpgradeNoteView,
} from "@/components/billing/upgrade-note";
import { UPGRADE_HREF } from "@/lib/billing/config";
import {
  PRO_NOTE,
  PRO_NOTE_SURFACES,
} from "@overload/shared/entitlements/copy";
import { ExerciseRecords } from "@/components/exercises/history/exercise-records";
import { SessionHistoryList } from "@/components/exercises/history/session-history-list";
import type {
  ExerciseRecordsDto,
  SessionRowDto,
} from "@overload/shared/progression/history-types";

/**
 * Entitlement Audit — the upgrade invitation and the Free exercise-history
 * render. A Free page shows the lifter's logged data in full, one quiet
 * invitation that links to the existing plan-selection flow, and no Pro value
 * hidden anywhere in the markup.
 */

const noop = () => {};

describe("UpgradeNoteView (Overload 2.0 A6 N1)", () => {
  it.each(PRO_NOTE_SURFACES)(
    "%s: the shared words, tinted with sparkles, Explore Pro, and a 44 px dismiss",
    (surface) => {
      const html = renderToStaticMarkup(
        <UpgradeNoteView surface={surface} onDismiss={noop} />,
      );
      const { title, message } = PRO_NOTE[surface];
      expect(html).toContain(message.replace(/'/g, "&#x27;"));
      if (title) expect(html).toContain(title);
      // One form in every place (RD-A6-5): the tint, its edge, sparkles.
      expect(html).toMatch(/class="[^"]*bg-accent-soft[^"]*ring-accent-edge/);
      expect(html).toContain("lucide-sparkles");
      expect(html).not.toContain("lucide-lock");
      expect(html).toContain('role="note"');
      expect(UPGRADE_HREF).toBe("/settings/billing");
      expect(html).toContain('href="/settings/billing"');
      expect(html).toContain(">Explore Pro<");
      // Dismissible by keyboard: a real 44 px button with a name.
      expect(html).toMatch(
        /<button[^>]*class="[^"]*size-11[^"]*"[^>]*aria-label="Dismiss the Pro note"/,
      );
      // No blur, no fake preview, no countdown, no glow (OD-15).
      expect(html).not.toMatch(/blur|countdown|days left|shadow-glow/i);
    },
  );

  it("is never server-rendered (no flash of a note the lifter dismissed)", () => {
    expect(renderToStaticMarkup(<UpgradeNote surface="exerciseCard" />)).toBe(
      "",
    );
  });
});

const SET = {
  weightLbs: 185,
  reps: 8,
  dateIso: "2026-11-09",
  dateLabel: "Nov 9",
};

describe("Free exercise history renders logged data, not Pro values", () => {
  it("records: best set and heaviest stay; the estimate and rep records are locked tiles with no number; no rep-record table", () => {
    const free: ExerciseRecordsDto = {
      kind: "loaded",
      bestSet: SET,
      bestE1rm: null,
      heaviest: SET,
      repRecords: null,
    };
    const html = renderToStaticMarkup(
      <ExerciseRecords records={free} scopeName={null} />,
    );
    expect(html).toContain("185 × 8");
    expect(html).toContain("Part of Pro");
    // A4 (RD-A4-10): the locked tiles name the record and never a number.
    const locked = [
      ...html.matchAll(/<div[^>]*data-locked="true"[^>]*>(.*?)<\/div>/g),
    ].map((m) => m[0]);
    expect(locked).toHaveLength(2);
    expect(locked.join(" ")).toContain("Best e1RM");
    expect(locked.join(" ")).toContain("Rep records");
    for (const tile of locked) {
      expect(tile.replace(/<[^>]+>/g, " ")).not.toMatch(/\b\d+\b/);
    }
    expect(html).not.toContain("<table");
    expect(html).not.toContain("All rep records");
  });

  it("records: Pro shows the estimate and the rep-record frontier", () => {
    const pro: ExerciseRecordsDto = {
      kind: "loaded",
      bestSet: SET,
      bestE1rm: 234,
      heaviest: SET,
      repRecords: [SET],
    };
    const html = renderToStaticMarkup(
      <ExerciseRecords records={pro} scopeName={null} />,
    );
    expect(html).toContain("234");
    expect(html).toContain("Rep records");
    expect(html).not.toContain("Part of Pro");
  });

  it("sessions: every logged set and RIR is listed with no call label", () => {
    const row: SessionRowDto = {
      loggedExerciseId: "le1",
      loggedSessionId: "ls1",
      dateIso: "2026-11-09",
      dateLabel: "Nov 9",
      gymName: null,
      gymArchived: false,
      workingSets: [
        { weightLbs: 185, reps: 8, rir: 2 },
        { weightLbs: 185, reps: 7, rir: 1 },
      ],
      extraSets: [],
      plannedSets: 2,
      swappedFromName: null,
      sessionName: null,
      call: "none",
    };
    const html = renderToStaticMarkup(
      <SessionHistoryList
        rows={[row]}
        total={1}
        showingAll
        externalLoad
        noGymScope={false}
        viewAllHref="/x?sessions=all"
        recentOnlyHref="/x"
        scopeName={null}
      />,
    );
    expect(html).toContain("185");
    expect(html).toMatch(/RIR/);
    expect(html).not.toMatch(/Progress|Deload|Hold|Stalled/);
  });
});
