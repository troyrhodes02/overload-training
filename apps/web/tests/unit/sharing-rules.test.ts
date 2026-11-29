import { randomBytes } from "node:crypto";
import {
  formatShareCode,
  generateShareCode,
  isShareCode,
  normalizeShareCode,
  parseShareInput,
  SHARE_CODE_ALPHABET,
  SHARE_CODE_LENGTH,
  spokenShareCode,
} from "@overload/shared/sharing/code";
import {
  canonicalSnapshot,
  parseShareSnapshot,
  shareRefKey,
} from "@overload/shared/sharing/snapshot";
import {
  shareExplanation,
  sharedRowLabel,
  sharedSchemeLine,
  shareSummaryLine,
} from "@overload/shared/sharing/copy";

/**
 * Friends & Workout Sharing (Pitch 27 spec §7.1): the pure code and snapshot
 * rules both clients and the server share.
 */

const LIB = "0b8f9a52-3f6c-4c11-9a51-2f7b1c3d4e5f";

const template = {
  v: 1,
  kind: "template",
  title: "Push Day 1",
  exercises: [
    {
      ref: { library: LIB },
      name: "Barbell Bench Press",
      primaryMuscle: "chest",
      equipmentType: "barbell",
      sets: 3,
      repMin: 6,
      repMax: 8,
    },
    {
      ref: {
        custom: {
          name: "Cable Fly (low to high)",
          primaryMuscle: "chest",
          equipmentType: "cable",
        },
      },
      name: "Cable Fly (low to high)",
      primaryMuscle: "chest",
      equipmentType: "cable",
      sets: 2,
      repMin: 12,
      repMax: 15,
    },
  ],
};

const structure = {
  v: 1,
  kind: "structure",
  title: "Wing-It workout",
  exercises: [
    {
      ref: { library: LIB },
      name: "Barbell Bench Press",
      primaryMuscle: "chest",
      equipmentType: "barbell",
      sets: 4,
    },
  ],
};

describe("share codes", () => {
  it("generates 20 symbols of Crockford base32 from 100 random bits", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateShareCode(randomBytes(13));
      expect(code).toHaveLength(SHARE_CODE_LENGTH);
      expect(isShareCode(code)).toBe(true);
      for (const c of code) expect(SHARE_CODE_ALPHABET).toContain(c);
    }
    expect(SHARE_CODE_ALPHABET).toHaveLength(32);
    expect(SHARE_CODE_ALPHABET).not.toMatch(/[ILOU]/);
  });

  it("is deterministic for given bytes and uses every bit position", () => {
    expect(generateShareCode(new Uint8Array(13))).toBe("0".repeat(20));
    expect(generateShareCode(new Uint8Array(13).fill(255))).toBe(
      "Z".repeat(20),
    );
  });

  it("refuses fewer than 13 bytes", () => {
    expect(() => generateShareCode(new Uint8Array(12))).toThrow();
  });

  it("normalizes case, spaces, dashes, and look-alikes", () => {
    const code = "7K3QMZ8DXW2P4RTB9HJC";
    expect(normalizeShareCode("7k3q-mz8d-xw2p-4rtb-9hjc")).toBe(code);
    expect(normalizeShareCode(" 7K3Q MZ8D XW2P 4RTB 9HJC ")).toBe(code);
    expect(normalizeShareCode("OOOOOOOOOOIIIIILLLLL")).toBe(
      "00000000001111111111",
    );
    expect(normalizeShareCode("7K3QMZ8DXW2P4RTB9HJ")).toBeNull(); // 19
    expect(normalizeShareCode("7K3QMZ8DXW2P4RTB9HJCU")).toBeNull(); // 21
    expect(normalizeShareCode("7K3QMZ8DXW2P4RTB9HJU")).toBeNull(); // U
    expect(normalizeShareCode(42)).toBeNull();
  });

  it("parses a pasted link on any host, an app link, or a bare code", () => {
    const code = "7K3QMZ8DXW2P4RTB9HJC";
    expect(
      parseShareInput(`https://www.overloadtraining.app/share/${code}`),
    ).toBe(code);
    expect(parseShareInput(`https://staging.example.app/share/${code}/`)).toBe(
      code,
    );
    expect(parseShareInput(`https://x.app/share/${code}?utm=1#top`)).toBe(code);
    expect(parseShareInput(`overload-dev://share/${code}`)).toBe(code);
    expect(parseShareInput(`Here's a workout: overload://share/${code}`)).toBe(
      code,
    );
    expect(parseShareInput(formatShareCode(code))).toBe(code);
    expect(parseShareInput("https://x.app/plan/123")).toBeNull();
    expect(parseShareInput("")).toBeNull();
    expect(parseShareInput("not a code")).toBeNull();
  });

  it("formats in groups of four and speaks each symbol", () => {
    expect(formatShareCode("7K3QMZ8DXW2P4RTB9HJC")).toBe(
      "7K3Q-MZ8D-XW2P-4RTB-9HJC",
    );
    expect(spokenShareCode("7K3QMZ8D")).toBe("7 K 3 Q, M Z 8 D");
  });
});

describe("share snapshot", () => {
  it("accepts a template and a structure", () => {
    expect(parseShareSnapshot(template)).toEqual(template);
    expect(parseShareSnapshot(structure)).toEqual(structure);
  });

  it("refuses any field a share may not carry, at every depth", () => {
    const withWeight = {
      ...structure,
      exercises: [{ ...structure.exercises[0], weightLbs: 185 }],
    };
    const withReps = {
      ...structure,
      exercises: [{ ...structure.exercises[0], reps: [8, 8, 7] }],
    };
    const withDate = { ...structure, performedOn: "2026-11-27" };
    const withGym = { ...structure, gymId: LIB };
    const withOwner = { ...structure, userId: LIB };
    const customWithId = {
      ...template,
      exercises: [
        {
          ...template.exercises[1],
          ref: { custom: { ...template.exercises[1].ref.custom, id: LIB } },
        },
      ],
    };
    const bothRefs = {
      ...structure,
      exercises: [
        {
          ...structure.exercises[0],
          ref: { library: LIB, custom: template.exercises[1].ref.custom },
        },
      ],
    };
    for (const bad of [
      withWeight,
      withReps,
      withDate,
      withGym,
      withOwner,
      customWithId,
      bothRefs,
    ]) {
      expect(parseShareSnapshot(bad)).toBeNull();
    }
  });

  it("refuses a rep range on a structure and requires one on a template", () => {
    expect(
      parseShareSnapshot({
        ...structure,
        exercises: [{ ...structure.exercises[0], repMin: 1, repMax: 5 }],
      }),
    ).toBeNull();
    const noRange: Record<string, unknown> = { ...template.exercises[0] };
    delete noRange.repMin;
    delete noRange.repMax;
    expect(
      parseShareSnapshot({ ...template, exercises: [noRange] }),
    ).toBeNull();
    expect(
      parseShareSnapshot({
        ...template,
        exercises: [{ ...template.exercises[0], repMin: 9, repMax: 8 }],
      }),
    ).toBeNull();
  });

  it("bounds sets, exercises, names, versions, and enums", () => {
    const ex = structure.exercises[0];
    const bad = [
      { ...structure, v: 2 },
      { ...structure, kind: "history" },
      { ...structure, title: "" },
      { ...structure, title: "x".repeat(81) },
      { ...structure, exercises: [] },
      { ...structure, exercises: Array.from({ length: 31 }, () => ex) },
      { ...structure, exercises: [{ ...ex, sets: 0 }] },
      { ...structure, exercises: [{ ...ex, sets: 21 }] },
      { ...structure, exercises: [{ ...ex, sets: 2.5 }] },
      { ...structure, exercises: [{ ...ex, primaryMuscle: "wings" }] },
      { ...structure, exercises: [{ ...ex, ref: { library: "nope" } }] },
      null,
      "string",
      [],
    ];
    for (const b of bad) expect(parseShareSnapshot(b)).toBeNull();
    expect(
      parseShareSnapshot({ ...structure, exercises: [{ ...ex, sets: 20 }] }),
    ).not.toBeNull();
  });

  it("has a key-order-independent canonical form", () => {
    const a = parseShareSnapshot(structure)!;
    const reordered = parseShareSnapshot({
      exercises: structure.exercises.map((e) => ({
        sets: e.sets,
        equipmentType: e.equipmentType,
        primaryMuscle: e.primaryMuscle,
        name: e.name,
        ref: e.ref,
      })),
      title: structure.title,
      kind: structure.kind,
      v: 1,
    })!;
    expect(canonicalSnapshot(a)).toBe(canonicalSnapshot(reordered));
  });

  it("keys custom exercises by definition, ignoring case", () => {
    expect(
      shareRefKey({
        custom: {
          name: " Cable FLY ",
          primaryMuscle: "chest",
          equipmentType: "cable",
        },
      }),
    ).toBe(
      shareRefKey({
        custom: {
          name: "cable fly",
          primaryMuscle: "chest",
          equipmentType: "cable",
        },
      }),
    );
  });
});

describe("share words", () => {
  it("say what is shared, by kind", () => {
    expect(shareExplanation("structure")).toMatch(
      /^Your weights, reps, and RIR aren't shared\./,
    );
    expect(shareExplanation("template")).not.toMatch(/weights/);
    expect(shareSummaryLine("template", 5)).toBe(
      "5 exercises · sets and rep ranges",
    );
    expect(shareSummaryLine("structure", 1)).toBe(
      "1 exercise · set counts only",
    );
  });

  it("write a row's scheme and spoken label", () => {
    expect(sharedSchemeLine({ sets: 3, repRange: { min: 6, max: 8 } })).toBe(
      "3 × 6–8",
    );
    expect(sharedSchemeLine({ sets: 3, repRange: { min: 10, max: 10 } })).toBe(
      "3 × 10",
    );
    expect(sharedSchemeLine({ sets: 1, repRange: null })).toBe("1 set");
    expect(
      sharedRowLabel({
        name: "Cable Fly",
        sets: 2,
        repRange: { min: 12, max: 15 },
        custom: true,
      }),
    ).toBe("Cable Fly, custom exercise, 2 sets of 12 to 15 reps");
  });
});
