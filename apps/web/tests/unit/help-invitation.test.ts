import {
  INVITATION_COPY,
  OVERLOAD_2_NOTE_ID,
  invitationVisible,
  nativeTourDueOrActive,
  overload2Cutover,
  overload2InvitationEligible,
  todayWorkoutInProgress,
} from "@overload/shared/help/invitation";
import { HELP_COPY } from "@overload/shared/help/copy";
import { RELEASE_NOTES } from "@overload/shared/release-notes/entries";
import { orderedReleaseNotes } from "@overload/shared/release-notes/catalog";
import type { ReleaseNoteEntry } from "@overload/shared/release-notes/types";
import type { DashboardTodayDto } from "@overload/shared/contracts/logging";
import type { TodayDto } from "@overload/shared/contracts/views";
import { INVITATION_TOUR, tourDefinition } from "@overload/shared/tour/tours";

/**
 * Overload 2.0 A5 (OVE-366; spec §5, §7.6, §15 `help-invitation.test.ts`):
 * the one-time invitation's pure rules. The cutover comes from the release
 * notes (RD-A5-38), eligibility is computed on read (RD-A5-12, RD-A5-13),
 * and the card is drawn only when nothing else is in the way (RD-A5-41,
 * RD-A5-42).
 */

const CUTOVER = new Date("2026-12-09T00:00:00.000Z");
const ms = (iso: string) => new Date(iso);

describe("the cutover (RD-A5-38)", () => {
  it("OVERLOAD_2_NOTE_ID names an entry in RELEASE_NOTES (the note-id guard)", () => {
    const entry = RELEASE_NOTES.find((e) => e.id === OVERLOAD_2_NOTE_ID);
    expect(entry).toBeDefined();
    // The validated catalog has it too.
    expect(orderedReleaseNotes().some((e) => e.id === OVERLOAD_2_NOTE_ID)).toBe(
      true,
    );
  });

  it("is 00:00 UTC on that entry's date", () => {
    const entry = RELEASE_NOTES.find((e) => e.id === OVERLOAD_2_NOTE_ID)!;
    expect(overload2Cutover()?.toISOString()).toBe(
      `${entry.date}T00:00:00.000Z`,
    );
  });

  it("A5's entry is design §23's words, not significant (RD-A5-25), found by id", () => {
    expect(RELEASE_NOTES.find((e) => e.id === OVERLOAD_2_NOTE_ID)).toEqual({
      id: OVERLOAD_2_NOTE_ID,
      date: OVERLOAD_2_NOTE_ID.slice(0, 10),
      title: "Help & guides",
      body: "Tap ? on You for Help & guides: search in your own words, short guides with links into the app, and short tours you can replay. In a workout, ? beside a call explains how it was made.",
      significant: false,
      audience: "internal",
    });
  });

  it("moves with a re-dated entry, and is null when the id names nothing", () => {
    const redated: ReleaseNoteEntry[] = [
      {
        id: OVERLOAD_2_NOTE_ID,
        date: "2027-01-15",
        title: "t",
        body: "b",
        significant: false,
        audience: "internal",
      },
    ];
    expect(overload2Cutover(redated)?.toISOString()).toBe(
      "2027-01-15T00:00:00.000Z",
    );
    expect(overload2Cutover([])).toBeNull();
    expect(
      overload2Cutover([{ ...redated[0], id: "2027-01-15-something-else" }]),
    ).toBeNull();
  });
});

describe("eligibility (spec §5.2): the full truth table", () => {
  const created = {
    before: ms("2026-12-08T23:59:59.999Z"),
    at: CUTOVER,
    after: ms("2026-12-09T00:00:00.001Z"),
  };
  const outcome = {
    none: null,
    before: ms("2026-12-08T23:59:59.999Z"),
    at: CUTOVER,
    after: ms("2026-12-10T12:00:00Z"),
  };
  const cases: [keyof typeof created, boolean, keyof typeof outcome][] = [];
  for (const c of Object.keys(created) as (keyof typeof created)[])
    for (const w of [false, true])
      for (const o of Object.keys(outcome) as (keyof typeof outcome)[])
        cases.push([c, w, o]);

  it.each(cases)(
    "created %s the cutover, What's New pending %s, tour outcome %s",
    (c, whatsNewPending, o) => {
      const expected =
        c === "before" && !whatsNewPending && (o === "none" || o === "before");
      expect(
        overload2InvitationEligible({
          createdAt: created[c],
          whatsNewPending,
          tourOutcomeAt: outcome[o],
          cutover: CUTOVER,
        }),
      ).toBe(expected);
    },
  );

  it("an account created at or after the cutover is never eligible (RD-A5-13)", () => {
    for (const createdAt of [CUTOVER, ms("2027-03-01T00:00:00Z")])
      expect(
        overload2InvitationEligible({
          createdAt,
          whatsNewPending: false,
          tourOutcomeAt: null,
          cutover: CUTOVER,
        }),
      ).toBe(false);
  });
});

describe("visibility (spec §7.6): the full truth table", () => {
  const flags = [false, true];
  const cases: [boolean, boolean, boolean, boolean][] = [];
  for (const e of flags)
    for (const w of flags)
      for (const t of flags) for (const n of flags) cases.push([e, w, t, n]);

  it.each(cases)(
    "eligible %s, workout in progress %s, tour due or active %s, What's New pending %s",
    (eligible, workoutInProgress, tourDueOrActive, whatsNewPending) => {
      expect(
        invitationVisible({
          eligible,
          workoutInProgress,
          tourDueOrActive,
          whatsNewPending,
        }),
      ).toBe(
        eligible && !workoutInProgress && !tourDueOrActive && !whatsNewPending,
      );
    },
  );
});

describe("the iPhone's tourDueOrActive (RD-A5-42)", () => {
  it("a due first-run tour counts only when app-config.tourAutoStart is on", () => {
    expect(
      nativeTourDueOrActive({
        tourActive: false,
        meAutoStart: true,
        configAutoStart: false,
      }),
    ).toBe(false);
    expect(
      nativeTourDueOrActive({
        tourActive: false,
        meAutoStart: true,
        configAutoStart: true,
      }),
    ).toBe(true);
    expect(
      nativeTourDueOrActive({
        tourActive: false,
        meAutoStart: false,
        configAutoStart: true,
      }),
    ).toBe(false);
  });

  it("a running tour always counts", () => {
    for (const meAutoStart of [false, true])
      for (const configAutoStart of [false, true])
        expect(
          nativeTourDueOrActive({
            tourActive: true,
            meAutoStart,
            configAutoStart,
          }),
        ).toBe(true);
  });
});

describe("a workout in progress, as Today knows it", () => {
  const day = (kind: DashboardTodayDto["kind"]): DashboardTodayDto => ({
    kind,
    sessionId: "s",
    loggedSessionId: kind === "pending" ? null : "ls",
    sessionName: "Upper A",
    scheduledFor: "2026-12-09",
    week: 1,
    scheduledDeloadWeek: false,
    gymName: null,
    exercises: [],
    setsLogged: 0,
    cardio: [],
  });
  const view = (
    dashboard: TodayDto["dashboard"],
    over: Partial<Pick<TodayDto, "unfinishedWorkouts" | "wingIt">> = {},
  ) => ({ dashboard, ...over });

  it("today's workout showing Resume", () => {
    expect(todayWorkoutInProgress(view(day("in_progress")))).toBe(true);
    expect(todayWorkoutInProgress(view(day("pending")))).toBe(false);
    expect(todayWorkoutInProgress(view(day("complete")))).toBe(false);
    expect(todayWorkoutInProgress(view({ kind: "no_plan" }))).toBe(false);
    expect(
      todayWorkoutInProgress(view({ kind: "rest", week: 1, cardio: [] })),
    ).toBe(false);
  });

  it("today's workout in progress under a missed day", () => {
    const missed = (
      below: DashboardTodayDto | null,
    ): TodayDto["dashboard"] => ({
      kind: "missed_day",
      today: "2026-12-09",
      missed: {} as never,
      below,
      cardio: [],
    });
    expect(todayWorkoutInProgress(view(missed(day("in_progress"))))).toBe(true);
    expect(todayWorkoutInProgress(view(missed(day("pending"))))).toBe(false);
    expect(todayWorkoutInProgress(view(missed(null)))).toBe(false);
  });

  it("an earlier day's unfinished workout, or an open Wing-It workout", () => {
    expect(
      todayWorkoutInProgress(
        view(day("pending"), { unfinishedWorkouts: [{} as never] }),
      ),
    ).toBe(true);
    expect(
      todayWorkoutInProgress(
        view(day("pending"), { wingIt: { open: {} } as never }),
      ),
    ).toBe(true);
    expect(
      todayWorkoutInProgress(
        view(day("pending"), {
          unfinishedWorkouts: [],
          wingIt: { open: null } as never,
        }),
      ),
    ).toBe(false);
  });
});

describe("the card's words (spec §7.5, RD-A5-40)", () => {
  it("are the spec's, with the tour's own length", () => {
    expect(INVITATION_COPY).toMatchObject({
      title: "Overload 2.0 is here",
      caption: "See what moved in 60 seconds. We'll only ask once.",
      takeTour: "Take the tour",
      notNow: "Not now",
    });
    expect(INVITATION_COPY.caption).toContain(
      `${tourDefinition(INVITATION_TOUR).seconds} seconds`,
    );
    expect(INVITATION_TOUR).toBe("whats-moved");
  });

  it("never says 'Shown once', a price, or a purchase word (iPhone billing rule)", () => {
    const words = Object.values(INVITATION_COPY).join(" ");
    expect(words).not.toMatch(/shown once/i);
    expect(words).not.toMatch(
      /\$|price|pric|checkout|subscri|upgrad|purchas|\bbuy\b|\bpro\b/i,
    );
    // Help's own words are unchanged by the invitation.
    expect(HELP_COPY.title).toBe("Help & guides");
  });
});
