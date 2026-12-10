/**
 * Overload 2.0 B (spec §7.1, §11.3, §15; RD-B-14, RD-B-18, RD-B-21, RD-B-49):
 * the profile's words, pinned to design §6, and every iPhone-visible string
 * free of purchase words (A6 `assertIphoneWords`).
 */
import { assertIphoneWords } from "@overload/shared/billing/iphone-words";
import type { AchievementDto } from "@overload/shared/contracts/profile";
import {
  achievementDateLine,
  achievementLabel,
  achievementTitle,
} from "@overload/shared/profile/achievements";
import { betweenYou } from "@overload/shared/profile/between-you";
import { blockMetaLine, workoutTile } from "@overload/shared/profile/blocks";
import { PROFILE_COPY, personName } from "@overload/shared/profile/copy";
import { highlightTileWords } from "@overload/shared/profile/highlights";
import {
  INVITATION_KIND_LABEL,
  SOCIAL_COPY,
} from "@overload/shared/social/copy";
import { PEOPLE_QUERY_MIN } from "@overload/shared/social/limits";

describe("personName (RD-B-21)", () => {
  it("is the display name as typed, or @username", () => {
    expect(
      personName({ username: "jordan_lee", displayName: "Jordan Lee" }),
    ).toBe("Jordan Lee");
    expect(personName({ username: "nina_lifts", displayName: null })).toBe(
      "@nina_lifts",
    );
  });
});

describe("PROFILE_COPY is design §6's words", () => {
  it("header, rows and tabs", () => {
    expect(PROFILE_COPY.counts).toEqual({
      workouts: "Workouts",
      friends: "Friends",
      goalsReached: "Goals reached",
    });
    expect(PROFILE_COPY.countLabel("workouts", 86)).toBe("86 workouts");
    expect(PROFILE_COPY.countLabel("friends", 1)).toBe("1 friend");
    expect(PROFILE_COPY.countLabel("goalsReached", 4)).toBe("4 goals reached");
    expect(PROFILE_COPY.handleLine("sam_lifts", true)).toBe(
      "@sam_lifts · Private profile",
    );
    expect(PROFILE_COPY.handleLine("sam_lifts", false)).toBe("@sam_lifts");
    expect(PROFILE_COPY.privateProfileLabel).toBe(
      "Private profile, hidden from search",
    );
    expect(PROFILE_COPY.chooseUsername).toBe(
      "Choose a username so friends can find you.",
    );
    expect(PROFILE_COPY.friendRequests).toBe("Friend requests");
    expect(PROFILE_COPY.noRequests).toBe("No requests waiting");
    expect(PROFILE_COPY.nothingWaiting).toBe("Nothing waiting");
    expect(PROFILE_COPY.tabs).toEqual({
      highlights: "Highlights",
      blocks: "Blocks",
      workouts: "Workouts",
    });
  });

  it("requestNames names the first two and counts the rest", () => {
    expect(PROFILE_COPY.requestNames(["Tess Ng"], 1)).toBe("Tess Ng");
    expect(PROFILE_COPY.requestNames(["Tess Ng", "Ben"], 2)).toBe(
      "Tess Ng and Ben",
    );
    expect(PROFILE_COPY.requestNames(["Tess Ng", "Ben", "Kim"], 3)).toBe(
      "Tess Ng, Ben and 1 more",
    );
    expect(PROFILE_COPY.requestNames(["Tess Ng", "Ben"], 7)).toBe(
      "Tess Ng, Ben and 5 more",
    );
    expect(PROFILE_COPY.requestNames([], 0)).toBe("");
  });

  it("the Shared with me row uses the shipped inbox name (RD-B-49)", () => {
    expect(SOCIAL_COPY.sharedWithMe).toBe("Shared with me");
    expect(PROFILE_COPY.sharedWithMeSection).toBe(SOCIAL_COPY.sharedWithMe);
    expect(PROFILE_COPY.sharedNewest("Hypertrophy Base", "Jordan Lee")).toBe(
      "Hypertrophy Base from Jordan Lee",
    );
  });

  it("tab content and states", () => {
    expect(PROFILE_COPY.showAll(9)).toBe("Show all (9)");
    expect(PROFILE_COPY.monthLine("December", 4)).toBe("December · 4 workouts");
    expect(PROFILE_COPY.monthLine("December", 1)).toBe("December · 1 workout");
    expect(PROFILE_COPY.showMonth("November")).toBe("Show November");
    expect(PROFILE_COPY.monthEmpty("December")).toBe(
      "No workouts finished in December yet.",
    );
    expect(PROFILE_COPY.highlightsEmpty).toBe(
      "Your best set on each lift shows here after your first workout.",
    );
    expect(PROFILE_COPY.blocksEmpty).toBe("No blocks yet.");
    expect(PROFILE_COPY.workoutsEmpty).toBe("Finished workouts show here.");
    expect(PROFILE_COPY.countsFailed).toBe("Couldn't load your counts.");
  });

  it("the owner note (RD-B-18)", () => {
    expect(PROFILE_COPY.ownerNote).toEqual({
      strong: "Only you see Highlights, Blocks and Workouts.",
      rest: "Friends see your name, username and bio.",
    });
  });

  it("a person's notes never reveal their settings (RD-B-14)", () => {
    expect(PROFILE_COPY.privacyLine("Jordan Lee")).toEqual({
      strong: "Jordan Lee's training stays private.",
      rest: "Friends see a name, username and bio. Workouts, records, plans and gyms are never shown, even to friends.",
    });
    expect(PROFILE_COPY.incomingNote("Tess Ng")).toBe(
      "Tess Ng wants to be friends. Accepting shares nothing about your training.",
    );
    expect(PROFILE_COPY.blockedNote("Tess Ng")).toEqual({
      strong: "You blocked this account.",
      rest: "Tess Ng can't find you, see your profile or send you anything. Tess Ng isn't told.",
    });
    const notes = [
      PROFILE_COPY.incomingNote("X"),
      PROFILE_COPY.privacyLine("X").strong,
      PROFILE_COPY.privacyLine("X").rest,
    ].join(" ");
    expect(notes).not.toMatch(/search|accepts workouts|friends only/i);
  });

  it("shipped words are referenced, not retyped (RD-B-49, RD-B-59)", () => {
    expect(PROFILE_COPY.counts.friends).toBe(SOCIAL_COPY.friends);
    expect(PROFILE_COPY.friendsRow).toBe(SOCIAL_COPY.friends);
    expect(PROFILE_COPY.friendsSection).toBe(SOCIAL_COPY.friends);
    expect(PROFILE_COPY.requests).toBe(SOCIAL_COPY.requests);
    expect(PROFILE_COPY.findOnlyDiscoverable).toBe(
      "Only people who turned on search appear here.",
    );
    // The number lives only in the shipped hint, from PEOPLE_QUERY_MIN.
    expect(PROFILE_COPY.findOnlyDiscoverable).not.toMatch(/\d/);
    expect(SOCIAL_COPY.searchHint).toBe(
      `Type ${PEOPLE_QUERY_MIN} or more characters of a username.`,
    );
    expect("findHint" in PROFILE_COPY).toBe(false);
  });

  it("Friends, Between you and the send picker", () => {
    expect(PROFILE_COPY.withCount(PROFILE_COPY.requests, 2)).toBe(
      "Requests · 2",
    );
    expect(PROFILE_COPY.sentSubtitle("nina_lifts")).toBe(
      "@nina_lifts · Requested",
    );
    expect(PROFILE_COPY.noFriendsMatch("ben")).toBe('No friends match "ben".');
    expect(PROFILE_COPY.declineLabel("Tess Ng")).toBe("Decline Tess Ng");
    expect(PROFILE_COPY.choosePerson).toBe(
      "Choose someone to see their profile.",
    );
    expect(PROFILE_COPY.betweenYou).toBe("Between you");
    expect(PROFILE_COPY.nothingBetween).toBe("Nothing shared between you yet.");
    expect(PROFILE_COPY.allInShared).toBe("All in Shared");
    expect(PROFILE_COPY.sendToTitle("Jordan Lee")).toBe("Send to Jordan Lee");
    expect(PROFILE_COPY.nothingToSend).toBe("You have nothing to send yet.");
  });
});

/** Every string a value holds, calling each function form with sample input. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "function") {
    const fn = value as (...args: unknown[]) => unknown;
    // Every function form takes names, numbers or a list of names.
    const samples: unknown[][] = [
      ["Jordan Lee", 3],
      [["Tess Ng", "Ben", "Kim"], 3],
      ["workouts", 86],
      ["friends", 6],
      ["goalsReached", 4],
      ["sam_lifts", true],
    ];
    return samples.flatMap((args) => {
      try {
        return strings(fn(...args));
      } catch {
        return [];
      }
    });
  }
  if (value && typeof value === "object")
    return Object.values(value).flatMap(strings);
  return [];
}

describe("iPhone words (A6 §7.3, spec §11.3)", () => {
  it("every PROFILE_COPY string passes assertIphoneWords", () => {
    const all = strings(PROFILE_COPY);
    expect(all.length).toBeGreaterThan(80);
    for (const s of all) assertIphoneWords(s);
  });

  it("every computed line passes assertIphoneWords", () => {
    const today = "2026-12-10";
    const achievements: AchievementDto[] = [
      { kind: "first_workout", dateIso: "2026-08-24", loggedSessionId: "x" },
      { kind: "workouts", count: 1000, dateIso: "2026-11-20" },
      {
        kind: "goal_reached",
        goalId: "g",
        exerciseName: "Leg Press",
        gymName: "Northside Strength",
        targetWeightLbs: 400,
        targetReps: 8,
        dateIso: "2026-11-02",
      },
      {
        kind: "block_finished",
        mesocycleId: "m",
        blockName: "Strength Block 1",
        dateIso: "2026-11-15",
      },
    ];
    const lines = [
      ...achievements.flatMap((a) => [
        achievementTitle(a),
        achievementDateLine(a, today),
        achievementLabel(a, today),
      ]),
      ...Object.values(INVITATION_KIND_LABEL),
      ...betweenYou(
        {
          incoming: [
            {
              id: "1",
              kind: "block",
              title: "T",
              summary: "",
              status: "pending",
              person: {
                username: "u",
                displayName: null,
                relationship: "friends",
              },
              createdAt: "2026-12-01T00:00:00Z",
              respondedAt: null,
            },
          ],
          outgoing: [
            {
              id: "2",
              kind: "structure",
              title: "T",
              summary: "",
              status: "accepted",
              person: {
                username: "u",
                displayName: null,
                relationship: "friends",
              },
              createdAt: "2026-12-01T00:00:00Z",
              respondedAt: "2026-12-02T00:00:00Z",
            },
          ],
        },
        "u",
        today,
        "UTC",
      ).map((r) => r.subtitle),
      ...(["active", "draft", "archived"] as const).map((status) =>
        blockMetaLine(
          {
            id: "m",
            name: "B",
            status,
            splitType: "full_body",
            splitLabel: "Full body",
            startDate: "2026-11-01",
            endDate: "2026-12-12",
            lengthWeeks: 6,
            deloadEveryWeeks: 5,
            sessionCount: 3,
            issueCount: 0,
          } as never,
          today,
          4,
        ),
      ),
      ...[
        workoutTile(14, 12),
        workoutTile(9, 12),
        workoutTile(7, null),
      ].flatMap((t) => [t.label, t.a11y]),
      ...Object.values(
        highlightTileWords(
          {
            exerciseId: "e",
            name: "Leg Press",
            isArchived: false,
            kind: "machine",
            lastIso: today,
            bestSet: { weightLbs: 300, reps: 8, dateIso: today },
            machine: {
              gymId: "g",
              gymName: "Northside Strength",
              workingWeightLbs: 280,
            },
            newBest: true,
            historyHref: "/x",
          },
          today,
        ) ?? {},
      ).filter((v): v is string => typeof v === "string"),
    ];
    expect(lines.length).toBeGreaterThan(20);
    for (const s of lines) assertIphoneWords(s);
  });
});
