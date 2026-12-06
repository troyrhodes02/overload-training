import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import {
  CARD_DEFAULT_SELECTION,
  cardLines,
} from "@overload/shared/cards/content";
import { drawProgressCard } from "@overload/shared/cards/render";
import type {
  GoalCardSourceDto,
  SetCardSourceDto,
} from "@overload/shared/contracts/cards";

/**
 * Pitch 28 R4 (RD-68, review #3): with no position, every card draws exactly
 * what R3 drew. The hashes below were recorded from R3's own renderer (the
 * `staging` copy of render.ts at 8ac6937), call for call and property for
 * property, on a canvas that measures text by a fixed rule. A change to any
 * default drawing changes its hash.
 */

type Log = string[];

/** A canvas that logs every call and every property set, in order. */
function recorder(log: Log) {
  const gradient = (kind: string, args: unknown[]) => ({
    addColorStop: (o: number, c: string) =>
      log.push(`${kind}${JSON.stringify(args)}.stop(${o},${c})`),
  });
  const state: Record<string, unknown> = { font: "10px sans-serif" };
  const size = () => Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1]);
  const target: Record<string, unknown> = {
    measureText: (t: string) => {
      log.push(`measure(${t})`);
      return { width: t.length * size() * 0.56 };
    },
    createLinearGradient: (...a: unknown[]) => {
      log.push(`linear${JSON.stringify(a)}`);
      return gradient("linear", a);
    },
    createRadialGradient: (...a: unknown[]) => {
      log.push(`radial${JSON.stringify(a)}`);
      return gradient("radial", a);
    },
  };
  return new Proxy(target, {
    get(t, key: string) {
      if (key in t) return t[key];
      if (key in state) return state[key];
      if (key === "letterSpacing") return "0px";
      return (...args: unknown[]) => {
        log.push(
          `${key}(${args
            .map((a) =>
              typeof a === "object" && a !== null
                ? ((a as { name?: string }).name ?? "obj")
                : String(a),
            )
            .join(",")})`,
        );
      };
    },
    set(_t, key: string, value: unknown) {
      state[key] = value;
      log.push(
        `${key}=${typeof value === "object" ? "gradient" : String(value)}`,
      );
      return true;
    },
    has: (t, key) => key in t || key === "letterSpacing",
  });
}

const goal: GoalCardSourceDto = {
  kind: "goal",
  goalId: "g",
  exerciseName: "Barbell Bench Press",
  targetWeightLbs: 315,
  targetReps: 1,
  achieved: { weightLbs: 320, reps: 1 },
  reachedOnIso: "2026-11-29",
  identity: { displayName: "Troy R", username: "troy" },
};
const bodyweight: SetCardSourceDto = {
  kind: "set",
  loggedSetId: "s",
  loggedSessionId: "w",
  exerciseName: "Pullup",
  weightLbs: null,
  reps: 12,
  performedOnIso: "2026-11-27",
  identity: { displayName: null, username: null },
};
const longName: SetCardSourceDto = {
  ...bodyweight,
  exerciseName:
    "Single-Arm Half-Kneeling Landmine Press With Pause and Isometric Hold",
  weightLbs: 1234.75,
  reps: 100,
};
const ALL_ON = {
  date: true,
  achieved: true,
  displayName: true,
  username: true,
};
const CASES = {
  goal: cardLines(goal, ALL_ON),
  bodyweight: cardLines(bodyweight, CARD_DEFAULT_SELECTION),
  longName: cardLines(longName, ALL_ON),
};
const mark = { name: "mark", width: 128, height: 128 };
const photo = { name: "photo", width: 1600, height: 900 };

function hashOf(
  lines: (typeof CASES)[keyof typeof CASES],
  template: string,
  background: string,
) {
  const log: Log = [];
  drawProgressCard(
    recorder(log) as never,
    lines,
    { template, background } as never,
    { mark, photo, fontFamily: "Inter" } as never,
  );
  return createHash("sha256").update(log.join("\n")).digest("hex").slice(0, 16);
}

function currentHashes(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, lines] of Object.entries(CASES)) {
    for (const template of ["classic", "spotlight", "panel"]) {
      for (const background of ["dark", "light", "photo", "video"]) {
        out[`${name}/${template}/${background}`] = hashOf(
          lines,
          template,
          background,
        );
      }
    }
  }
  return out;
}

const R3: Record<string, string> = {
  "goal/classic/dark": "bcb4b7124bd509e8",
  "goal/classic/light": "6d34870a92d72e8d",
  "goal/classic/photo": "3bf3ed3dde10ab4a",
  "goal/classic/video": "7620f1137496a4e4",
  "goal/spotlight/dark": "8e98c2321ae941f7",
  "goal/spotlight/light": "1cb624f792f97f2f",
  "goal/spotlight/photo": "ab0f5b06b8df7d71",
  "goal/spotlight/video": "83969950a42cf5c8",
  "goal/panel/dark": "11fb2aed3fd1abee",
  "goal/panel/light": "bf8d8ad5cf74bcaf",
  "goal/panel/photo": "39d5c929ed400c63",
  "goal/panel/video": "88998f08d6d58a80",
  "bodyweight/classic/dark": "ec9ebe03278fbae7",
  "bodyweight/classic/light": "62dc61ff7110b98b",
  "bodyweight/classic/photo": "6c516ae6c00a97ad",
  "bodyweight/classic/video": "abcaf2536a18bc5c",
  "bodyweight/spotlight/dark": "8a7f69ea4df35fe2",
  "bodyweight/spotlight/light": "46cbd08166fab5e7",
  "bodyweight/spotlight/photo": "2d015b461a0fb549",
  "bodyweight/spotlight/video": "a166e9d7e90fce81",
  "bodyweight/panel/dark": "9a50b98eb713343c",
  "bodyweight/panel/light": "1ad322ba40c8fcfb",
  "bodyweight/panel/photo": "1ac30244a8b73f1d",
  "bodyweight/panel/video": "c5a32ba84c8ed860",
  "longName/classic/dark": "30155a9f301dfaf2",
  "longName/classic/light": "7ee543a1848d9bf1",
  "longName/classic/photo": "e26968ad1332dab0",
  "longName/classic/video": "0f71647a5a648e79",
  "longName/spotlight/dark": "44226e8309c82dc6",
  "longName/spotlight/light": "732bbd46d348bc70",
  "longName/spotlight/photo": "92a242d08942b2ac",
  "longName/spotlight/video": "6d2bfd12859b736d",
  "longName/panel/dark": "cd1de22e9e1e10aa",
  "longName/panel/light": "ebcf64f44d07f27b",
  "longName/panel/photo": "b913faa35330fced",
  "longName/panel/video": "b44f122fb1386871",
};

describe("R4 leaves R3's cards alone", () => {
  it("every default drawing hashes to what R3's renderer drew", () => {
    const now = currentHashes();
    // To re-record against another renderer: R3_HASHES_OUT=<file> npm test.
    if (process.env.R3_HASHES_OUT) {
      writeFileSync(process.env.R3_HASHES_OUT, JSON.stringify(now, null, 2));
    }
    expect(Object.keys(now)).toHaveLength(36);
    expect(now).toEqual(R3);
  });
});

describe("letter-spaced rows align by their ink (review R4 #7)", () => {
  it("a right-aligned eyebrow ends at the safe edge; a centered one is centered", () => {
    const at = (position: string) => {
      const calls: {
        text: string;
        x: number;
        spacing: number;
        size: number;
      }[] = [];
      const state: Record<string, unknown> = {
        font: "10px sans-serif",
        letterSpacing: "0px",
      };
      const size = () =>
        Number(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1]);
      const spacing = () => parseFloat(String(state.letterSpacing));
      const ctx = new Proxy(
        {
          // A real canvas counts the spacing after every letter, the last too.
          measureText: (t: string) => ({
            width: t.length * size() * 0.56 + t.length * spacing(),
          }),
          fillText: (t: string, x: number) =>
            calls.push({ text: t, x, spacing: spacing(), size: size() }),
          createLinearGradient: () => ({ addColorStop() {} }),
          createRadialGradient: () => ({ addColorStop() {} }),
        } as Record<string, unknown>,
        {
          get: (t, k: string) =>
            k in t ? t[k] : k in state ? state[k] : () => undefined,
          set: (_t, k: string, v) => {
            state[k] = v;
            return true;
          },
          has: (t, k) => k in t || k === "letterSpacing",
        },
      );
      const lines = CASES.bodyweight;
      drawProgressCard(
        ctx as never,
        lines,
        { template: "classic", background: "dark", position } as never,
        { mark, photo: null, fontFamily: "Inter" } as never,
      );
      const e = calls.find((c) => c.text === lines.eyebrow)!;
      const ink =
        e.text.length * e.size * 0.56 + (e.text.length - 1) * e.spacing;
      expect(e.spacing).toBeGreaterThan(0);
      return { left: e.x, right: e.x + ink };
    };
    expect(at("bottom-right").right).toBeCloseTo(984, 6);
    const c = at("top-center");
    expect((c.left + c.right) / 2).toBeCloseTo(540, 6);
  });
});
