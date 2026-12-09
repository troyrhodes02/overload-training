import fs from "node:fs";
import path from "node:path";
import { libFile, relToWeb, walkCode } from "../support/code-roots";

/**
 * Library & Gyms Setup — deliberate absences. This feature builds the exercise
 * catalog and gym directory ONLY. These guards prove nothing from later
 * pitches or the permanent non-goals slipped in.
 */
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(REPO_ROOT, "src");

// The web app's source and the shared package (Pitch 21b), so a module moved
// out of src/lib is still scanned. Shared files read
// "../../packages/shared/src/<domain>/…" relative to apps/web.
const files = walkCode().map((f) => ({
  rel: path.relative(REPO_ROOT, f).replace(/\\/g, "/"),
  src: fs.readFileSync(f, "utf8"),
}));

/** Whether a file belongs to a lib domain, in the web or the shared package. */
function inLib(rel: string, domain: string): boolean {
  return (
    rel.startsWith(`src/lib/${domain}/`) ||
    rel.startsWith(`../../packages/shared/src/${domain}/`)
  );
}

function offenders(re: RegExp): string[] {
  return files.filter((f) => re.test(f.src)).map((f) => f.rel);
}

/**
 * Write-path guards exempt the account-deletion module (Accounts, Pitch 9),
 * the one sanctioned destroyer of an account's rows. It may only deleteMany
 * through the scoped client — invariant-guards proves it never creates or
 * updates anything.
 */
const ACCOUNT_DELETION = "src/lib/accounts/deletion.ts";
function writersOutsideDeletion(re: RegExp): string[] {
  return offenders(re).filter((f) => f !== ACCOUNT_DELETION);
}

const pkg = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"),
) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
const schema = fs.readFileSync(
  path.join(REPO_ROOT, "prisma", "schema.prisma"),
  "utf8",
);

describe("no workout logging, plan building, or progression", () => {
  it("writes cardio logs only in the cardio write module, goal rows only in the Goal write module, and logged-history/baseline rows only in the logging modules", () => {
    // Cardio Logging (Pitch 7): CardioLog rows are written only through
    // src/lib/cardio/cardio-logs.ts (and never deleted — see invariant-guards).
    for (const file of writersOutsideDeletion(
      /\.\s*cardioLog\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/,
    )) {
      expect(file).toBe("src/lib/cardio/cardio-logs.ts");
    }
    // Goals (Pitch 6) are written only through src/lib/goals/goals.ts.
    for (const file of writersOutsideDeletion(
      /\.\s*goal\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/,
    )) {
      expect(file).toBe("src/lib/goals/goals.ts");
    }
    // Guided Workout Logging (Pitch 4) introduces logged-history/baseline writes,
    // but only inside the controlled logging modules. Wing-It Workouts (Pitch
    // 25) adds wing-it.ts, which writes workouts and their exercises — never a
    // LoggedSet (that stays logged-sets.ts only; invariant-guards.test.ts).
    // Workout Corrections & Recovery adds corrections.ts (repoints a logged
    // exercise) and workout-edits.ts (Edit workout's one save) — neither
    // writes a LoggedSet or a baseline.
    const loggedWriters = writersOutsideDeletion(
      /\.\s*(loggedSession|loggedExercise|loggedSet|gymExerciseBaseline)\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/,
    );
    for (const file of loggedWriters) {
      expect(file).toMatch(
        /^src\/lib\/(logging\/(logged-sets|sessions|wing-it|corrections|workout-edits)|gyms\/baselines)\.ts$/,
      );
    }
  });

  it("writes planned cardio only through the plan cardio module and clone-forward (Cardio Logging)", () => {
    const writers = writersOutsideDeletion(
      /\.\s*plannedCardio\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/,
    );
    expect(writers.length).toBeGreaterThan(0);
    for (const file of writers) {
      expect(file).toMatch(/^src\/lib\/plan\/(cardio|mesocycles)\.ts$/);
    }
  });

  it("writes plan rows only through the plan write modules (Split & Mesocycle Builder)", () => {
    const writers = writersOutsideDeletion(
      /\.\s*(mesocycle|session|sessionExercise)\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/,
    );
    expect(writers.length).toBeGreaterThan(0);
    for (const file of writers) {
      expect(file).toMatch(/^src\/lib\/plan\/(mesocycles|sessions)\.ts$/);
    }
  });

  it("the plan modules never touch logged history, goals, baselines, or cardio", () => {
    const touched = files
      .filter((f) => inLib(f.rel, "plan"))
      .filter((f) =>
        /\.\s*(loggedSession|loggedExercise|loggedSet|gymExerciseBaseline|goal|cardioLog)\s*\./.test(
          f.src,
        ),
      )
      .map((f) => f.rel);
    expect(touched).toEqual([]);
  });

  // (Progression/e1RM code is now legitimately present — this is Pitch 5. The
  // durable invariant that progression is DERIVED, NEVER STORED is enforced in
  // tests/unit/invariant-guards.test.ts: no progression/e1RM column, a single
  // e1RM formula, and read-only progression modules.)

  it("has exactly the app routes shipped so far (Accounts adds `settings`, Pitch 9)", () => {
    const appDir = path.join(SRC, "app", "(app)");
    const routes = fs
      .readdirSync(appDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    // Guided Workout Logging adds `log` and `history`; Goals adds `goals`;
    // Accounts adds `settings` (profile + account deletion); Admin Center &
    // Feedback adds `feedback` (the lifter's form — the admin area lives
    // outside the lifter shell, at src/app/admin). Friends & Workout Sharing
    // (Pitch 27) adds `share` (a code someone sent, and the code entry).
    // Shareable Progress Cards (Pitch 28) adds `cards` (the set picker and
    // the composer; nothing there is stored or public). Overload 2.0 A2 adds
    // `you` (the profile-first root of the You destination; existing fields
    // only).
    expect(routes).toEqual([
      "cards",
      "exercises",
      "feedback",
      "goals",
      "gyms",
      "history",
      "log",
      "people",
      "plan",
      "settings",
      "share",
      "shared",
      "you",
    ]);
  });
});

describe("the plan carries no weights, gyms, or performance (Split & Mesocycle Builder)", () => {
  const model = (name: string) => {
    const start = schema.indexOf(`model ${name} {`);
    return start < 0 ? "" : schema.slice(start, schema.indexOf("\n}", start));
  };

  it("a planned exercise has sets and a rep range, and no weight", () => {
    const se = model("SessionExercise");
    expect(se).toMatch(/plannedSets/);
    expect(se).not.toMatch(/weight|load|percent|e1rm|oneRep/i);
  });

  it("sessions and mesocycles are not tied to a gym and store no outcome", () => {
    for (const name of ["Session", "Mesocycle"]) {
      const m = model(name);
      expect(m).not.toBe("");
      expect(m).not.toMatch(/\bgym/i);
      expect(m).not.toMatch(/completed|skipped|shifted|progress|tag|e1rm/i);
    }
  });

  it("plan code never chooses exercises for the lifter (no favorites, no generation)", () => {
    const planCode = files.filter(
      (f) =>
        inLib(f.rel, "plan") ||
        f.rel.startsWith("src/app/(app)/plan/") ||
        f.rel.startsWith("src/components/plan/") ||
        // Overload 2.0 A4b: the plan builder's mobile adapters and routes.
        f.rel === "src/lib/api/mobile/plan-builder.ts",
    );
    expect(planCode.map((f) => f.rel)).toContain(
      "src/lib/api/mobile/plan-builder.ts",
    );
    expect(planCode.length).toBeGreaterThan(10);
    const offending = planCode
      .filter((f) =>
        /isFavorite|generate(Program|Plan|Mesocycle|Session)|suggest|recommend|defaultSets|defaultReps/i.test(
          // Code only: comments explain what must never happen.
          f.src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, ""),
        ),
      )
      .map((f) => f.rel);
    expect(offending).toEqual([]);
  });

  it("the iPhone plan builder never chooses exercises or numbers either (A4b)", () => {
    // Overload 2.0 A4b spec §12 "Guard": the native builder's screens, models
    // and hooks. Favorites are allowed here: the exercise picker shows the
    // lifter's own stars (design X1), which is not choosing for them.
    const mobile = path.resolve(REPO_ROOT, "..", "mobile");
    const planDir = path.join(mobile, "src", "plan");
    const walk = (dir: string): string[] =>
      fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((e) =>
          e.isDirectory()
            ? walk(path.join(dir, e.name))
            : /\.tsx?$/.test(e.name)
              ? [path.join(dir, e.name)]
              : [],
        );
    const targets = [
      ...walk(planDir),
      path.join(mobile, "src", "api", "plan-builder.ts"),
    ];
    const rel = (f: string) => path.relative(mobile, f);
    expect(targets.map(rel)).toEqual(
      expect.arrayContaining([
        "src/api/plan-builder.ts",
        "src/plan/builder-model.ts",
        "src/plan/SetsRepsScreen.tsx",
        "src/plan/NewBlockScreen.tsx",
      ]),
    );
    const offending = targets
      .filter((f) =>
        /generate(Program|Plan|Mesocycle|Session)|suggest|recommend|defaultSets|defaultReps/i.test(
          // Code only: comments explain what must never happen.
          fs
            .readFileSync(f, "utf8")
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .replace(/\/\/.*$/gm, "")
            // The cardio activity-name chips are the shared Cardio Logging
            // list (also on the web's cardio forms), not a plan suggestion.
            .replace(/CARDIO_TYPE_SUGGESTIONS/g, ""),
        ),
      )
      .map(rel);
    expect(offending).toEqual([]);
  });

  it("no missed-day, completion, or day-shift behavior in the PLAN modules", () => {
    // Guided Workout Logging owns this behavior in src/lib/logging/*; the plan
    // authoring modules must stay clear of it.
    const planOffenders = files
      .filter(
        (f) =>
          inLib(f.rel, "plan") ||
          f.rel.startsWith("src/app/(app)/plan/") ||
          f.rel.startsWith("src/components/plan/"),
      )
      .filter((f) =>
        /\b(missedDay|skipDay|shiftWeek|markComplete|completedAt)\b/.test(
          f.src,
        ),
      )
      .map((f) => f.rel);
    expect(planOffenders).toEqual([]);
  });
});

describe("no maps, geocoding, or location intelligence", () => {
  it("adds no map/geocoding dependency", () => {
    const mapLike =
      /(leaflet|mapbox|maplibre|google-?maps|react-map-gl|@vis\.gl|geocod|opencage|here-maps|turf|geolib|openlayers|^ol$)/i;
    expect(deps.filter((d) => mapLike.test(d))).toEqual([]);
  });

  it("uses no geolocation API, coordinates, or map links", () => {
    expect(
      offenders(
        /navigator\.geolocation|\b(latitude|longitude|geocode)\b|maps\.google|google\.com\/maps|openstreetmap|maps\.apple/i,
      ),
    ).toEqual([]);
  });

  it("stores no coordinates in the schema", () => {
    expect(schema).not.toMatch(
      /\b(latitude|longitude|lat|lng|geo\w*|coordinates?)\b/i,
    );
  });
});

describe("no automatic personalization or recommendations", () => {
  it("has no recently-used, most-used, suggestion, or recommendation code", () => {
    // Library & Gyms Setup bans exercise personalization. The one approved use
    // of the word is the progression call's recommendation (Smarter &
    // Explainable Progression, spec R31): exactly that vocabulary is set
    // aside, so any other "recommend" — a verb, recommended exercises, a
    // recommended program — still fails.
    const PROGRESSION_VOCABULARY =
      /\b(build)?recommendations?(dto|input|kind|state)?\b/gi;
    const re =
      /recently.?used|most.?used|recommend|suggest(ed)?Exercises?|autoFavorite/i;
    expect(
      files
        .filter((f) => re.test(f.src.replace(PROGRESSION_VOCABULARY, "")))
        .map((f) => f.rel),
    ).toEqual([]);
  });

  it("a progression recommendation never lists, ranks, or picks exercises", () => {
    const builder = files.find(
      (f) => f.rel === relToWeb(libFile("progression/recommendation.ts")),
    );
    expect(builder).toBeDefined();
    expect(builder!.src).not.toMatch(
      /(@\/lib\/|@overload\/shared\/|\.\.\/)(exercises|library|plan\/actions|goals)|exerciseId|favorite/i,
    );
  });

  it("never writes a favorite except from the lifter's explicit toggle", () => {
    // Multi-User Foundation (spec R12): favorites are per-account
    // ExerciseFavorite rows. The shared Exercise.isFavorite flag is never
    // written by anything (it would change every account's library).
    expect(offenders(/data\s*:\s*\{[^}]*isFavorite\s*:/)).toEqual([]);
    // The only favorite writes are the toggle's, in the exercise write module.
    expect(
      writersOutsideDeletion(
        /exerciseFavorite\s*\.\s*(create|createMany|upsert|update|updateMany|delete|deleteMany)\b/,
      ),
    ).toEqual(["src/lib/exercises/exercises.ts"]);
  });
});

describe("the sanctioned user upload paths are feedback screenshots and plan-import sources", () => {
  it("file inputs and Storage writes appear only in the feedback picker/store and the plan-import intake/store", () => {
    // Admin Center & Feedback: lifters may attach screenshots to a feedback
    // message. Workout Plan Import & Review (Pitch 22, RD-8): Pro lifters may
    // upload a plan's PDFs/photos. Those are the ONLY sanctioned user-upload
    // paths. In each case the bytes live in a PRIVATE bucket, written and signed
    // only by a server-only store module; the only file inputs are the two
    // pickers. No other image or file upload exists anywhere in the app.
    // Shareable Progress Cards (Pitch 28, RD-2/RD-10) adds a photo picker that
    // is NOT an upload: the photo is decoded on the device, drawn, and never
    // sent anywhere (tests/unit/cards-guards.test.ts forbids Storage, the raw
    // client, and uploads in card code); the Storage list below is unchanged.
    expect(offenders(/type=["']file["']/).sort()).toEqual([
      "src/components/cards/progress-card-composer.tsx",
      "src/components/plan/import/source-intake.tsx",
      "src/components/send-feedback/screenshot-picker.tsx",
    ]);
    expect(offenders(/\.upload\s*\(|\.storage\b|createBucket/).sort()).toEqual([
      "src/lib/feedback/screenshots.ts",
      "src/lib/import/storage.ts",
    ]);
  });
});
