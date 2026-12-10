/**
 * Overload 2.0 B (spec §7.4, §15; RD-B-13, RD-B-15, RD-B-45, RD-B-49):
 * Between you is the viewer's own inbox and outbox filtered to one person.
 */
import type {
  InvitationSummaryDto,
  InvitationsResponseDto,
} from "@overload/shared/contracts/social";
import {
  BETWEEN_YOU_MAX,
  betweenYou,
  invitationFromLine,
  waitingSubtitle,
} from "@overload/shared/profile/between-you";

const JORDAN = {
  username: "jordan_lee",
  displayName: "Jordan Lee",
  relationship: "friends" as const,
};
const NINA = {
  username: "nina_lifts",
  displayName: null,
  relationship: "outgoing" as const,
};

let seq = 0;
function inv(over: Partial<InvitationSummaryDto>): InvitationSummaryDto {
  seq += 1;
  return {
    id: `inv-${String(seq).padStart(3, "0")}`,
    kind: "template",
    title: `Title ${seq}`,
    summary: "6 exercises · 18 sets",
    status: "pending",
    person: JORDAN,
    createdAt: "2026-12-01T15:00:00.000Z",
    respondedAt: null,
    ...over,
  };
}

const today = "2026-12-10";

describe("betweenYou", () => {
  it("keeps only this person's invitations, matched as stored", () => {
    const data: InvitationsResponseDto = {
      incoming: [
        inv({ title: "From Jordan" }),
        inv({ title: "From Nina", person: NINA }),
        inv({
          title: "Other case",
          person: { ...JORDAN, username: "Jordan_Lee" },
        }),
      ],
      outgoing: [inv({ title: "To Nina", person: NINA })],
    };
    expect(
      betweenYou(data, "jordan_lee", today, "UTC").map((r) => r.title),
    ).toEqual(["From Jordan"]);
    expect(
      betweenYou(data, "nina_lifts", today, "UTC").map((r) => r.title),
    ).toEqual(["From Nina", "To Nina"]);
    expect(betweenYou(data, "nobody", today, "UTC")).toEqual([]);
  });

  it("pending and accepted only; declined, withdrawn and unavailable stay in Shared", () => {
    const data: InvitationsResponseDto = {
      incoming: (
        ["pending", "accepted", "declined", "withdrawn", "unavailable"] as const
      ).map((status) =>
        inv({
          status,
          title: status,
          respondedAt: status === "pending" ? null : "2026-12-02T10:00:00.000Z",
        }),
      ),
      outgoing: [],
    };
    expect(
      betweenYou(data, "jordan_lee", today, "UTC")
        .map((r) => r.title)
        .sort(),
    ).toEqual(["accepted", "pending"]);
  });

  it("directions, actions and subtitles in the shipped kind words", () => {
    const data: InvitationsResponseDto = {
      incoming: [
        inv({
          kind: "block",
          title: "Hypertrophy Base",
          createdAt: "2026-12-05T12:00:00.000Z",
        }),
        inv({
          kind: "template",
          title: "Push Day",
          status: "accepted",
          createdAt: "2026-11-28T12:00:00.000Z",
          respondedAt: "2026-11-30T12:00:00.000Z",
        }),
      ],
      outgoing: [
        inv({
          kind: "structure",
          title: "Upper B",
          createdAt: "2026-12-04T12:00:00.000Z",
        }),
        inv({
          kind: "block",
          title: "Strength Block 1",
          status: "accepted",
          createdAt: "2026-11-21T12:00:00.000Z",
          respondedAt: "2026-11-22T12:00:00.000Z",
        }),
      ],
    };
    expect(betweenYou(data, "jordan_lee", today, "UTC")).toEqual([
      {
        id: expect.any(String),
        direction: "in",
        kind: "block",
        title: "Hypertrophy Base",
        subtitle: "Training block from Jordan Lee · waiting for you",
        action: "open",
      },
      {
        id: expect.any(String),
        direction: "out",
        kind: "structure",
        title: "Upper B",
        subtitle: "You sent the workout structure · Dec 4 · waiting",
        action: null,
      },
      {
        id: expect.any(String),
        direction: "in",
        kind: "template",
        title: "Push Day",
        subtitle: "Workout from Jordan Lee · added Nov 30",
        action: "view",
      },
      {
        id: expect.any(String),
        direction: "out",
        kind: "block",
        title: "Strength Block 1",
        subtitle: "You sent the training block · Nov 21 · added",
        action: null,
      },
    ]);
  });

  it("names a person without a display name by @username (RD-B-21)", () => {
    const data: InvitationsResponseDto = {
      incoming: [inv({ person: NINA })],
      outgoing: [],
    };
    expect(betweenYou(data, "nina_lifts", today, "UTC")[0].subtitle).toBe(
      "Workout from @nina_lifts · waiting for you",
    );
  });

  it("newest first across both directions, at most ten", () => {
    const incoming = Array.from({ length: 8 }, (_, i) =>
      inv({
        title: `in ${i}`,
        createdAt: `2026-11-${String(i * 2 + 1).padStart(2, "0")}T12:00:00.000Z`,
      }),
    );
    const outgoing = Array.from({ length: 8 }, (_, i) =>
      inv({
        title: `out ${i}`,
        createdAt: `2026-11-${String(i * 2 + 2).padStart(2, "0")}T12:00:00.000Z`,
      }),
    );
    const rows = betweenYou({ incoming, outgoing }, "jordan_lee", today, "UTC");
    expect(BETWEEN_YOU_MAX).toBe(10);
    expect(rows).toHaveLength(10);
    expect(rows.map((r) => r.title)).toEqual([
      "out 7",
      "in 7",
      "out 6",
      "in 6",
      "out 5",
      "in 5",
      "out 4",
      "in 4",
      "out 3",
      "in 3",
    ]);
  });

  it("dates an invitation in the viewer's time zone, with the year only when it is not this year", () => {
    const late = inv({
      status: "accepted",
      createdAt: "2026-12-01T12:00:00.000Z",
      respondedAt: "2026-12-05T03:00:00.000Z",
    });
    const data: InvitationsResponseDto = { incoming: [late], outgoing: [] };
    expect(betweenYou(data, "jordan_lee", today, "UTC")[0].subtitle).toBe(
      "Workout from Jordan Lee · added Dec 5",
    );
    expect(
      betweenYou(data, "jordan_lee", today, "America/Chicago")[0].subtitle,
    ).toBe("Workout from Jordan Lee · added Dec 4");
    const noDate = inv({ status: "accepted", respondedAt: null });
    expect(
      betweenYou(
        { incoming: [noDate], outgoing: [] },
        "jordan_lee",
        today,
        "UTC",
      )[0].subtitle,
    ).toBe("Workout from Jordan Lee · added");
    const old = inv({
      status: "pending",
      createdAt: "2025-06-01T12:00:00.000Z",
    });
    expect(
      betweenYou(
        { incoming: [], outgoing: [old] },
        "jordan_lee",
        today,
        "UTC",
      )[0].subtitle,
    ).toBe("You sent the workout · Jun 1, 2025 · waiting");
  });
});

describe("the inbox lines on You (B PR 3; design §6.1, §6.2)", () => {
  it("names the kind and the sender, then waiting for you", () => {
    const block = inv({ kind: "block" });
    expect(invitationFromLine(block)).toBe("Training block from Jordan Lee");
    expect(waitingSubtitle(block)).toBe(
      "Training block from Jordan Lee · waiting for you",
    );
    expect(invitationFromLine(inv({ person: NINA }))).toMatch(
      / from @nina_lifts$/,
    );
  });
});
