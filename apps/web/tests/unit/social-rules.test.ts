/**
 * Pitch 27B pure rules (spec §3): the block snapshot's strict parser, the
 * username query and path parsers, the profile input parser, the share
 * message format (RD-35), and the words that must never reveal a block.
 */
import {
  parseAnySnapshot,
  parseBlockSnapshot,
  snapshotExercises,
} from "@overload/shared/sharing/snapshot";
import {
  blockSummaryLine,
  shareSheetMessage,
} from "@overload/shared/sharing/copy";
import {
  normalizeUsernameQuery,
  parseSocialProfileInput,
  usernameParam,
} from "@overload/shared/social/validate";
import {
  personLabel,
  relationshipHint,
  SOCIAL_COPY,
} from "@overload/shared/social/copy";

const LIB = "11111111-1111-4111-8111-111111111111";
const ex = (sets = 3) => ({
  ref: { library: LIB },
  name: "Barbell Bench Press",
  primaryMuscle: "chest",
  equipmentType: "barbell",
  sets,
  repMin: 6,
  repMax: 8,
});
const block = (over: Record<string, unknown> = {}) => ({
  v: 1,
  kind: "block",
  title: "Hypertrophy Block 3",
  lengthWeeks: 5,
  deloadEveryWeeks: 5,
  splitType: "custom",
  sessions: [
    { name: "Upper A", dayOfWeek: 1, exercises: [ex()] },
    { name: "Extra", dayOfWeek: null, exercises: [] },
  ],
  cardio: [{ dayOfWeek: 3, type: "Incline Walk", durationMin: 20 }],
  ...over,
});

describe("block snapshot", () => {
  it("parses a valid block, and parseAnySnapshot routes by kind", () => {
    const b = parseBlockSnapshot(block());
    expect(b?.sessions.map((s) => s.dayOfWeek)).toEqual([1, null]);
    expect(parseAnySnapshot(block())?.kind).toBe("block");
    expect(snapshotExercises(b!)).toHaveLength(1);
  });

  it("refuses unknown keys, two workouts on a day, bad days, no exercises, and sender data", () => {
    expect(parseBlockSnapshot(block({ startDate: "2026-01-01" }))).toBeNull();
    expect(parseBlockSnapshot(block({ userId: LIB }))).toBeNull();
    expect(
      parseBlockSnapshot(
        block({
          sessions: [
            { name: "A", dayOfWeek: 1, exercises: [ex()] },
            { name: "B", dayOfWeek: 1, exercises: [ex()] },
          ],
        }),
      ),
    ).toBeNull();
    expect(
      parseBlockSnapshot(
        block({ sessions: [{ name: "A", dayOfWeek: 0, exercises: [ex()] }] }),
      ),
    ).toBeNull();
    expect(
      parseBlockSnapshot(
        block({ sessions: [{ name: "A", dayOfWeek: 1, exercises: [] }] }),
      ),
    ).toBeNull();
    expect(
      parseBlockSnapshot(
        block({
          sessions: [
            {
              name: "A",
              dayOfWeek: 1,
              exercises: [{ ...ex(), weightLbs: 225 }],
            },
          ],
        }),
      ),
    ).toBeNull();
  });

  it("summarizes a block", () => {
    expect(blockSummaryLine(parseBlockSnapshot(block())!)).toBe(
      "2 workouts · 5 weeks",
    );
  });
});

describe("share message (RD-35)", () => {
  it("puts the intro, link, and code on separate lines", () => {
    expect(
      shareSheetMessage(
        "https://staging.example/share/ABC",
        "7K3Q M Z8D",
        "template",
      ),
    ).toBe(
      "Here's a workout from Overload:\n\nhttps://staging.example/share/ABC\n\nCode: 7K3Q M Z8D",
    );
    expect(
      shareSheetMessage("u", "c", "block").startsWith(
        "Here's a training block",
      ),
    ).toBe(true);
  });
});

describe("usernames", () => {
  it("a search query keeps only the username alphabet (never a LIKE wildcard)", () => {
    expect(normalizeUsernameQuery("  @Sam_Lifts ")).toBe("sam_lifts");
    expect(normalizeUsernameQuery("s%a_m*")).toBe("sa_m");
    expect(normalizeUsernameQuery("x".repeat(40))).toHaveLength(20);
  });

  it("a path username must be the stored shape", () => {
    expect(usernameParam("@Sam_Lifts")).toBe("sam_lifts");
    expect(usernameParam("ab")).toBeNull();
    expect(usernameParam("a b c")).toBeNull();
    expect(usernameParam(42)).toBeNull();
  });
});

describe("profile input", () => {
  it("trims, empties to null, and checks lengths and choices", () => {
    expect(
      parseSocialProfileInput({ displayName: "  Sam  ", bio: "  " }),
    ).toEqual({
      ok: true,
      value: { displayName: "Sam", bio: null },
    });
    const bad = parseSocialProfileInput({
      displayName: "x".repeat(41),
      bio: "y".repeat(161),
      discoverable: "yes",
      incomingShares: "everyone",
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok)
      expect(Object.keys(bad.details).sort()).toEqual([
        "bio",
        "discoverable",
        "displayName",
        "incomingShares",
      ]);
    // A single-line field folds any line break into a space.
    expect(parseSocialProfileInput({ displayName: "a\nb" })).toEqual({
      ok: true,
      value: { displayName: "a b" },
    });
    // Control characters are refused.
    expect(parseSocialProfileInput({ bio: "a\u0007b" }).ok).toBe(false);
  });
});

describe("words", () => {
  it("never say blocked to the person who was blocked", () => {
    expect(SOCIAL_COPY.notFound).toBe("We couldn't find that person.");
    expect(relationshipHint("none")).toBeNull();
    expect(personLabel({ username: "sam", displayName: null })).toBe("@sam");
    expect(personLabel({ username: "sam", displayName: "Sam" })).toBe(
      "Sam (@sam)",
    );
  });
});
