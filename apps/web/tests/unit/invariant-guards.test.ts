import fs from "node:fs";
import path from "node:path";
import { libFile, relToWeb, walkCode, walkLib } from "../support/code-roots";

const REPO_ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(REPO_ROOT, "src");

function walk(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

/**
 * The account-deletion module (Accounts, Pitch 9): the ONE sanctioned
 * destroyer of logged history (CLAUDE.md). Every "never deleted" guard below
 * exempts exactly this file, and only for deletes.
 */
const ACCOUNT_DELETION = "src/lib/accounts/deletion.ts";
const relPath = (f: string) => path.relative(REPO_ROOT, f).replace(/\\/g, "/");
const notDeletion = (f: string) => relPath(f) !== ACCOUNT_DELETION;

describe("logged-history write guard", () => {
  it("has no LoggedSet write outside lib/logging/logged-sets.ts", () => {
    const offenders: string[] = [];
    // Any receiver: the raw client, account.db, or a (scoped) transaction.
    const writeRe =
      /\.\s*loggedSet\s*\.\s*(create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert|delete|deleteMany)\b/;
    const createOrUpdateRe =
      /\.\s*loggedSet\s*\.\s*(create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert)\b/;
    for (const file of walkCode()) {
      const rel = relPath(file);
      if (rel === "src/lib/logging/logged-sets.ts") continue;
      const contents = fs.readFileSync(file, "utf8");
      // Account deletion may DELETE logged sets — never create or alter one.
      const re = rel === ACCOUNT_DELETION ? createOrUpdateRe : writeRe;
      if (re.test(contents)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  it("account deletion deletes only through the account-scoped client, in one transaction", () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, ACCOUNT_DELETION), "utf8");
    // No raw client, no raw SQL, no single-row deletes: only scoped deleteMany.
    expect(src).not.toMatch(/@\/lib\/db["']|\$executeRaw|\$queryRaw/);
    expect(src).not.toMatch(/\.\s*delete\s*\(/);
    expect(src).toMatch(/account\.db\.\$transaction\(/);
    // It only ever deletes: no create, update, or upsert of any model.
    expect(src).not.toMatch(
      /\.\s*(create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert)\s*\(/,
    );
  });

  it("no code outside the deletion module deletes a Profile or any logged-history row", () => {
    // (Plan authoring deleting a draft session/slot/planned cardio, and the
    // library un-starring a favorite, are their own reviewed paths.)
    const del =
      /\.\s*(profile|loggedExercise|loggedSession|missedDayResolution|gymExerciseBaseline|mesocycle)\s*\.\s*(delete|deleteMany)\s*\(/;
    const offenders = walkCode()
      .filter(notDeletion)
      .filter((f) => del.test(fs.readFileSync(f, "utf8")))
      .map(relPath);
    expect(offenders).toEqual([]);
  });
});

describe("progression is derived, never stored (Progressive Overload Engine)", () => {
  const rel = (f: string) => path.relative(REPO_ROOT, f).replace(/\\/g, "/");
  const read = (f: string) => fs.readFileSync(f, "utf8");

  it("schema.prisma declares no progression-tag / e1RM / recommendation column", () => {
    // Strip comment lines first — the schema legitimately *mentions* these names
    // in comments ("No progressionTag column and no e1RM column").
    const schema = read(path.join(REPO_ROOT, "prisma", "schema.prisma"))
      .split("\n")
      .filter((l) => !/^\s*\/\//.test(l))
      .join("\n");
    expect(schema).not.toMatch(
      /progressionTag|needsDeload|isStalled|latestE1rm|nextWeight|suggestedWeight/i,
    );
    expect(schema).not.toMatch(/\be1rm\b|one_rep_max|estimated_one_rep_max/i);
    // No new progression/trend table.
    expect(schema).not.toMatch(
      /model\s+(Progression|Trend|E1rm|ReactiveTag)\b/i,
    );
  });

  it("defines estimateOneRepMax exactly once (no second e1RM formula)", () => {
    const defs = walkCode().filter((f) =>
      /export function estimateOneRepMax/.test(read(f)),
    );
    const E1RM = relToWeb(libFile("progression/e1rm.ts"));
    expect(defs.map(rel)).toEqual([E1RM]);
    // No Epley arithmetic (`reps / 30`) anywhere else.
    const epley = walkCode()
      .filter((f) => rel(f) !== E1RM)
      .filter((f) => /\breps\s*\/\s*30\b/.test(read(f)));
    expect(epley.map(rel)).toEqual([]);
  });

  it("the e1RM module has no Prisma/React/chart/server-only import (Goals reuse)", () => {
    const src = read(libFile("progression/e1rm.ts"));
    expect(src).not.toMatch(
      /from\s+["'](@prisma\/client|react|recharts|@\/lib\/db|server-only)/,
    );
  });

  it("progression modules never write the database (engine is read-only)", () => {
    const writeRe =
      /\b(prisma|tx|t)\s*\.\s*\w+\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\b/;
    const baselineWrite =
      /gymExerciseBaseline\s*\.\s*(create|update|upsert|delete)/;
    const offenders = walkLib("progression").filter((f) => {
      const src = read(f);
      return writeRe.test(src) || baselineWrite.test(src);
    });
    expect(offenders.map(rel)).toEqual([]);
  });

  it("introduces no cron / scheduler / queue dependency", () => {
    const pkg = JSON.parse(read(path.join(REPO_ROOT, "package.json")));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const banned = [
      "cron",
      "node-cron",
      "node-schedule",
      "bullmq",
      "bull",
      "bee-queue",
      "agenda",
      "@vercel/cron",
    ];
    expect(banned.filter((b) => b in deps)).toEqual([]);
  });
});

describe("exercise and gym write guards (Library & Gyms Setup)", () => {
  const rel = (f: string) => path.relative(REPO_ROOT, f).replace(/\\/g, "/");

  it("never hard-deletes an Exercise or Gym outside the account-deletion module", () => {
    const hardDelete = /\.\s*(exercise|gym)\s*\.\s*(delete|deleteMany)\s*\(/;
    const offenders = walkCode()
      .filter(notDeletion)
      .filter((f) => hardDelete.test(fs.readFileSync(f, "utf8")));
    expect(offenders.map(rel)).toEqual([]);
  });

  it("writes Exercise rows only through src/lib/exercises/exercises.ts", () => {
    const write =
      /\.\s*exercise\s*\.\s*(create|createMany|update|updateMany|upsert)\s*\(/;
    const offenders = walkCode()
      .filter((f) => rel(f) !== "src/lib/exercises/exercises.ts")
      .filter((f) => write.test(fs.readFileSync(f, "utf8")));
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe("secret hygiene", () => {
  const dbSecretRe =
    /NEXT_PUBLIC_[A-Z0-9_]*(DATABASE_URL|DIRECT_URL|SERVICE_ROLE|SERVICE_KEY|INVITE|SMTP|SECRET)/;

  it("references no NEXT_PUBLIC_ database/service-role secret in source", () => {
    const offenders: string[] = [];
    for (const file of walkCode()) {
      const contents = fs.readFileSync(file, "utf8");
      if (dbSecretRe.test(contents))
        offenders.push(path.relative(REPO_ROOT, file));
    }
    expect(offenders).toEqual([]);
  });

  it("the .env.example never prefixes a DB/service-role secret with NEXT_PUBLIC_", () => {
    const envExample = fs.readFileSync(
      path.join(REPO_ROOT, ".env.example"),
      "utf8",
    );
    expect(dbSecretRe.test(envExample)).toBe(false);
  });
});

describe("seed imports the exercise catalog only (spec D37)", () => {
  // Library & Gyms Setup introduces the seed (CLAUDE.md: free-exercise-db is
  // "imported once by a Prisma seed script"). Foundation's intent — no demo or
  // training data — is preserved: the seed writes Exercise rows (and Storage
  // objects) only, and never user preference or archive state.
  const seedFiles = [
    path.join(REPO_ROOT, "prisma", "seed.ts"),
    ...walk(path.join(REPO_ROOT, "prisma", "seed")),
  ];

  it("the seed entry point and its modules exist", () => {
    expect(fs.existsSync(path.join(REPO_ROOT, "prisma", "seed.ts"))).toBe(true);
    expect(seedFiles.length).toBeGreaterThan(1);
  });

  it("writes no model other than Exercise", () => {
    const otherWrite =
      /\.\s*(mesocycle|session|sessionExercise|gym|gymExerciseBaseline|loggedSession|loggedExercise|loggedSet|goal|cardioLog)\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\b/;
    const offenders = seedFiles.filter((f) =>
      otherWrite.test(fs.readFileSync(f, "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("never deletes exercises and never writes favorites or archive state", () => {
    for (const f of seedFiles) {
      const src = fs.readFileSync(f, "utf8");
      expect(src).not.toMatch(/exercise\s*\.\s*(delete|deleteMany|upsert)\b/);
      expect(src).not.toMatch(/isFavorite\s*:/);
      expect(src).not.toMatch(/deletedAt\s*:/);
      expect(src).not.toMatch(/isCustom\s*:\s*true/);
    }
  });
});

describe("free-exercise-db is an ingest dependency, never a runtime one", () => {
  it("no application source references the source dataset or its host", () => {
    const offenders = walkCode().filter((f) =>
      /raw\.githubusercontent|yuhonas|from\s+["'][^"']*(prisma\/seed|exercises\.json)/.test(
        fs.readFileSync(f, "utf8"),
      ),
    );
    expect(offenders.map((f) => path.relative(REPO_ROOT, f))).toEqual([]);
  });

  it("only the auth-admin facade and the private-bucket Storage modules reference the service-role key (Accounts R4)", () => {
    // Library & Gyms kept the key out of src/ entirely. Accounts needs it on
    // the server for exactly two auth operations (create a signed-up user,
    // delete an account's identity); Admin Center & Feedback needs it to write
    // and sign the private feedback-screenshots bucket; and Workout Plan Import
    // & Review needs it to write and sign the private plan-import-sources bucket
    // (same posture: service-role only, deny-all, no public URL). The Supabase
    // client is for auth and Storage only. Each is one server-only module.
    const offenders = walkCode()
      .filter((f) =>
        /SUPABASE_SERVICE_ROLE_KEY|service_role|serviceRole/.test(
          fs.readFileSync(f, "utf8"),
        ),
      )
      .map((f) => path.relative(REPO_ROOT, f).replace(/\\/g, "/"))
      .sort();
    expect(offenders).toEqual([
      "src/lib/feedback/screenshots.ts",
      "src/lib/import/storage.ts",
      "src/lib/supabase/admin.ts",
    ]);
  });
});

describe("accounts: secrets and sanctioned capabilities (Accounts spec §14.7)", () => {
  const rel = (f: string) => path.relative(REPO_ROOT, f).replace(/\\/g, "/");
  const read = (f: string) => fs.readFileSync(f, "utf8");
  const ADMIN = "src/lib/supabase/admin.ts";
  const GATE = "src/lib/accounts/signup-gate.ts";
  const USERNAMES = "src/lib/data/usernames.ts";

  it("the admin facade, the signup switch, and the username check are server-only modules", () => {
    for (const file of [ADMIN, GATE, USERNAMES]) {
      expect([file, read(path.join(REPO_ROOT, file))]).toEqual([
        file,
        expect.stringMatching(/^import "server-only";/),
      ]);
    }
  });

  it("the admin facade is imported only by signup, account deletion, and the admin account directory", () => {
    const importers = walkCode()
      .filter((f) => /["']@\/lib\/supabase\/admin["']/.test(read(f)))
      .map(rel)
      .sort();
    for (const file of importers) {
      expect([
        "src/lib/accounts/deletion.ts",
        "src/lib/accounts/signup.ts",
        // Admin Center & Feedback (spec R16): emails for the directory, read-only.
        "src/lib/data/admin/emails.ts",
      ]).toContain(file);
    }
    expect(importers).toContain("src/lib/accounts/signup.ts");
  });

  it("only the signup gate reads the signup mode (and its deprecated alias)", () => {
    const readers = walkCode()
      .filter((f) => /OVERLOAD_SIGNUP_MODE|OVERLOAD_SIGNUP_OPEN/.test(read(f)))
      .map(rel);
    expect(readers).toEqual([GATE]);
  });

  it("only the signup gate reads the invite code (Public Accounts, R1)", () => {
    const readers = walkCode()
      .filter((f) => /OVERLOAD_INVITE_CODE/.test(read(f)))
      .map(rel);
    expect(readers).toEqual([GATE]);
  });

  it("the invite code is checked only in the gate; signup merely forwards the field", () => {
    // Beyond the gate, the only places that mention an invite code are signup
    // (which passes the raw `inviteCode` to isInviteValid) and the signup UI
    // (the form field + action). None reads OVERLOAD_INVITE_CODE directly.
    const SIGNUP_SURFACE = [
      "src/lib/accounts/signup.ts",
      "src/app/signup/actions.ts",
      "src/app/signup/signup-form.tsx",
      // Pitch 21d: native signup pins the code to null (the app has no invite
      // field; legacy invite mode reads as closed). Asserted below.
      "src/lib/api/mobile/accounts.ts",
    ];
    const mentioners = walkCode()
      .filter((f) => rel(f) !== GATE)
      .filter((f) => /\binviteCode\b/.test(read(f)))
      .map(rel)
      .sort();
    for (const file of mentioners) expect(SIGNUP_SURFACE).toContain(file);
    const mobile = read(path.join(REPO_ROOT, "src/lib/api/mobile/accounts.ts"));
    expect(mobile.match(/\binviteCode\b[^\n]*/g)).toEqual([
      "inviteCode: null,",
    ]);
  });

  it("only signup asks whether a username is free (the one cross-account question)", () => {
    const callers = walkCode()
      .filter((f) => rel(f) !== USERNAMES)
      .filter((f) =>
        /isUsernameAvailable|@\/lib\/data\/usernames/.test(read(f)),
      )
      .map(rel);
    expect(callers).toEqual(["src/lib/accounts/signup.ts"]);
  });

  it("only signup establishes a new account's profile", () => {
    const callers = walkCode()
      .filter((f) => !rel(f).startsWith("src/lib/data/"))
      .filter((f) => /\bestablishProfile\b/.test(read(f)))
      .map(rel);
    expect(callers).toEqual(["src/lib/accounts/signup.ts"]);
  });

  it("no client component imports the admin facade or the signup gate", () => {
    const offenders = walkCode()
      .filter((f) => /^["']use client["']/m.test(read(f)))
      .filter((f) =>
        /@\/lib\/(supabase\/admin|accounts\/(signup-gate|signup|deletion))["']/.test(
          read(f).replace(/import type[^;]+;/g, ""),
        ),
      )
      .map(rel);
    expect(offenders).toEqual([]);
  });

  // Email verification gates NOTHING (Public Accounts spec §9, R2; OVE-85).
  // `emailVerifiedAt` is written and read only by the verification module and
  // the Settings surface that shows the (non-blocking) nudge. Pinning its
  // callers here means a future checkout gate cannot quietly start branching
  // on it — the billing pitch that consumes it must update this allowlist
  // deliberately, and no Free screen may do so.
  it("emailVerifiedAt is referenced only by the verification module and its Settings surface", () => {
    const ALLOWED = [
      "src/lib/accounts/verification.ts",
      // OVE-121 (audit F-A1): the ONE writer — called by /auth/confirm in the
      // request that verified the token — and the read-only state behind the
      // display-only /verify-email page. Both moved here from the
      // verification module and the page; neither gates anything.
      "src/lib/data/email-verification.ts",
      "src/app/(app)/settings/page.tsx",
      "src/app/verify-email/page.tsx",
      // Public Accounts PA6 (spec §9, R7): the data export surfaces the whole
      // Profile row, emailVerifiedAt included (explicitly sanctioned — it is an
      // app-level fact, not a secret). It only names the field in a comment; it
      // never branches on it, so no Free screen gates on verification here.
      "src/lib/accounts/export.ts",
      // Plans, Billing & Promo Codes (spec RD-11): the first-checkout gate. This
      // is the sanctioned consumer the comment above anticipated — it reads
      // emailVerifiedAt to require a verified email before CHECKOUT only, never
      // to gate any Free feature. Added to this allowlist deliberately.
      "src/lib/billing/checkout.ts",
      // The Plan & Billing screen DTO surfaces `emailVerified` so the screen can
      // show the verify-before-checkout step. It never gates a Free feature.
      "src/lib/billing/screen.ts",
    ];
    const referrers = walkCode()
      .filter((f) => /\bemailVerifiedAt\b/.test(read(f)))
      .map(rel)
      .sort();
    for (const file of referrers) expect(ALLOWED).toContain(file);
  });

  it("no capability/entitlement branch sits in the verification code (it gates nothing)", () => {
    // The verification module and the surfaces that show the nudge must not
    // couple the verified state to any capability/entitlement/plan branch.
    // Comments are stripped first so the explanatory prose ("first-checkout
    // gate", "paid plans arrive") never trips the check — only real code does.
    const stripComments = (s: string) =>
      s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
    const GATE_CODE =
      /\b(requirePro|isPro|hasCapability|checkCapability|entitlement|capability|paywall)\b/i;
    const surfaces = [
      "src/lib/accounts/verification.ts",
      "src/lib/data/email-verification.ts",
      "src/app/auth/confirm/route.ts",
      "src/components/settings/verify-email-nudge.tsx",
      "src/app/verify-email/page.tsx",
      "src/app/verify-email/verify-email-confirmation.tsx",
    ];
    for (const file of surfaces) {
      const code = stripComments(read(path.join(REPO_ROOT, file)));
      expect([file, GATE_CODE.test(code)]).toEqual([file, false]);
    }
  });
});

describe("no seed data in migrations", () => {
  it("the initial migration contains no INSERT (no seeding during migrate)", () => {
    const migration = fs.readFileSync(
      path.join(REPO_ROOT, "prisma", "migrations", "0_init", "migration.sql"),
      "utf8",
    );
    expect(/\bINSERT\s+INTO\b/i.test(migration)).toBe(false);
  });
});

describe("migration safety (every migration after 0_init)", () => {
  const migrationsDir = path.join(REPO_ROOT, "prisma", "migrations");
  const later = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "0_init")
    .map((d) => ({
      name: d.name,
      sql: fs
        .readFileSync(path.join(migrationsDir, d.name, "migration.sql"), "utf8")
        // Ignore comment lines; only executable SQL matters.
        .replace(/^\s*--.*$/gm, ""),
    }));

  it("finds every migration after 0_init", () => {
    expect(later.map((m) => m.name)).toEqual(
      expect.arrayContaining([
        "1_library_gyms_setup",
        "2_mesocycle_draft_status",
        "3_split_mesocycle_builder",
      ]),
    );
  });

  it.each(later.map((m) => [m.name, m.sql]))(
    "%s drops/renames nothing, inserts nothing, cascades nothing, and adds no RLS policy",
    (_name, sql) => {
      expect(sql).not.toMatch(/\bDROP\s+(TABLE|COLUMN|SCHEMA)\b/i);
      expect(sql).not.toMatch(/\bRENAME\b/i);
      expect(sql).not.toMatch(/\bTRUNCATE\b/i);
      expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
      expect(sql).not.toMatch(/\bINSERT\s+INTO\b/i);
      expect(sql).not.toMatch(/ON\s+DELETE\s+CASCADE/i);
      expect(sql).not.toMatch(/\bCREATE\s+POLICY\b/i);
      expect(sql).not.toMatch(/DISABLE\s+ROW\s+LEVEL\s+SECURITY/i);
    },
  );

  it.each(later.map((m) => [m.name, m.sql]))(
    "%s enables RLS on every table it creates",
    (_name, sql) => {
      const created = [...sql.matchAll(/CREATE\s+TABLE\s+"([^"]+)"/gi)].map(
        (m) => m[1],
      );
      for (const table of created) {
        expect(sql).toMatch(
          new RegExp(
            `ALTER\\s+TABLE\\s+"${table}"\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
            "i",
          ),
        );
      }
    },
  );
});

describe("goals measure, never program (Goals, Pitch 6)", () => {
  const rel = (f: string) => path.relative(REPO_ROOT, f).replace(/\\/g, "/");
  const read = (f: string) => fs.readFileSync(f, "utf8");
  const goalModel = () => {
    const schema = read(path.join(REPO_ROOT, "prisma", "schema.prisma"))
      .split("\n")
      .filter((l) => !/^\s*\/\//.test(l) && !/^\s*\/\/\//.test(l))
      .join("\n");
    const start = schema.indexOf("model Goal {");
    return schema.slice(start, schema.indexOf("\n}", start));
  };

  it("writes Goal rows only in src/lib/goals/goals.ts", () => {
    const write =
      /\.\s*goal\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/;
    const offenders = walkCode()
      .filter((f) => rel(f) !== "src/lib/goals/goals.ts")
      .filter(notDeletion)
      .filter((f) => write.test(read(f)));
    expect(offenders.map(rel)).toEqual([]);
  });

  it("never deletes a goal outside account deletion (archive only)", () => {
    const del = /\.\s*goal\s*\.\s*(delete|deleteMany)\s*\(/;
    expect(
      walkCode()
        .filter(notDeletion)
        .filter((f) => del.test(read(f)))
        .map(rel),
    ).toEqual([]);
  });

  it("goal modules never write logged history, baselines, the plan, exercises, or gyms", () => {
    const write =
      /\.\s*(loggedSet|loggedExercise|loggedSession|gymExerciseBaseline|session|sessionExercise|mesocycle|exercise|gym|missedDayResolution|cardioLog)\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/;
    const goalCode = [
      ...walkLib("goals"),
      ...walk(path.join(SRC, "app", "(app)", "goals")),
      ...walk(path.join(SRC, "components", "goals")),
    ];
    expect(goalCode.length).toBeGreaterThan(0);
    expect(goalCode.filter((f) => write.test(read(f))).map(rel)).toEqual([]);
  });

  it("goal progress never reads gym baselines (a baseline is not demonstrated strength)", () => {
    const offenders = walkLib("goals").filter((f) =>
      /gymExerciseBaseline|lib\/gyms\/baselines|currentWorkingWeight/.test(
        read(f),
      ),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it("goal math reuses the canonical estimator and defines no formula of its own", () => {
    const progress = read(libFile("goals/progress.ts"));
    // The canonical module, by its web alias, its shared package path, or the
    // relative path between the two shared folders (Pitch 21b).
    expect(progress).toMatch(
      /import\s*\{[^}]*estimateOneRepMax[^}]*\}\s*from\s*["'](@\/lib\/progression\/e1rm|@overload\/shared\/progression\/e1rm|\.\.\/progression\/e1rm)["']/,
    );
    for (const f of walkLib("goals")) {
      expect(read(f)).not.toMatch(
        /\breps\s*\/\s*30\b|\/\s*30\s*\)|1\s*\+\s*\w+\s*\/\s*30/,
      );
      expect(read(f)).not.toMatch(/function\s+estimateOneRepMax/);
    }
  });

  it("the Goal model stores target, context, and lifecycle only — no progress, e1RM, or date target", () => {
    const m = goalModel();
    expect(m).not.toBe("");
    expect(m).not.toMatch(
      /progress|percent|e1rm|oneRep|bestE1rm|currentE1rm|targetE1rm|targetDate|deadline|dueDate|dueOn|targetOn|pace/i,
    );
    expect(m).toMatch(/targetWeightLbs/);
    expect(m).toMatch(/targetReps/);
    expect(m).toMatch(/gymId/);
    expect(m).toMatch(/archiveReason/);
  });

  it("goal UI computes no goal math (DTOs arrive derived)", () => {
    const ui = [
      ...walk(path.join(SRC, "components", "goals")),
      ...walk(path.join(SRC, "app", "(app)", "goals")),
    ];
    const offenders = ui.filter((f) =>
      /estimateOneRepMax|sessionE1rm|computeGoalProgress|goalTargetE1rm/.test(
        read(f),
      ),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it("goal code carries no dates, pacing, feasibility, gamification, or cardio", () => {
    const goalCode = [
      ...walkLib("goals"),
      ...walk(path.join(SRC, "app", "(app)", "goals")),
      ...walk(path.join(SRC, "components", "goals")),
    ];
    const forbidden =
      /deadline|due\s?date|target\s?date|targetOn|on track|behind pace|pacing|feasib|projected|confetti|streak|\bXP\b|achievement|level.?up|cardio/i;
    // Code and copy only — doc comments legitimately name what is excluded.
    // Shareable Progress Cards (Pitch 28, pitch §133; spec RD-22): a reached
    // goal's one "Share achievement" action is the approved, user-initiated
    // way to make an image of it. It is the only exemption: no achievement
    // system, badge, or count exists.
    const code = (f: string) =>
      read(f)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "")
        .replace(/CARD_COPY\.shareAchievement(Hint)?\b/g, "");
    expect(goalCode.filter((f) => forbidden.test(code(f))).map(rel)).toEqual(
      [],
    );
  });

  it("no goal is ever created except by the lifter's create action", () => {
    // The only goal.create call is inside createGoal, which only the
    // createGoalAction server action calls — completion never spawns a goal.
    const creators = walkCode().filter((f) =>
      /\.\s*goal\s*\.\s*(create|createMany|upsert)\s*\(/.test(read(f)),
    );
    expect(creators.map(rel)).toEqual(["src/lib/goals/goals.ts"]);
    const callers = walkCode().filter(
      (f) =>
        rel(f) !== "src/lib/goals/goals.ts" && /\bcreateGoal\(/.test(read(f)),
    );
    // The web form's action, and (Pitch 21i) the same create from the iPhone:
    // `POST /goals`, which the lifter sends from the goal form.
    expect(callers.map(rel).sort()).toEqual([
      "src/app/(app)/goals/actions.ts",
      "src/lib/api/mobile/goals.ts",
    ]);
  });

  it("adds no gamification, notification, or scheduling dependency", () => {
    const pkg = JSON.parse(read(path.join(REPO_ROOT, "package.json")));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(
      deps.filter((d) =>
        /confetti|canvas-confetti|party|fireworks|howler|use-sound|web-push|novu|onesignal|cron|schedule/i.test(
          d,
        ),
      ),
    ).toEqual([]);
  });
});

describe("cardio is recorded, never interpreted (Cardio Logging, Pitch 7)", () => {
  const rel = (f: string) => path.relative(REPO_ROOT, f).replace(/\\/g, "/");
  const read = (f: string) => fs.readFileSync(f, "utf8");
  const schemaModel = (name: string) => {
    const schema = read(path.join(REPO_ROOT, "prisma", "schema.prisma"))
      .split("\n")
      .filter((l) => !/^\s*\/\//.test(l))
      .join("\n");
    const start = schema.indexOf(`model ${name} {`);
    return start < 0 ? "" : schema.slice(start, schema.indexOf("\n}", start));
  };

  it("never deletes a cardio log outside account deletion (correction only, R33)", () => {
    const del = /\.\s*cardioLog\s*\.\s*(delete|deleteMany)\s*\(/;
    expect(
      walkCode()
        .filter(notDeletion)
        .filter((f) => del.test(read(f)))
        .map(rel),
    ).toEqual([]);
  });

  it("cardio models hold type + minutes only — no metric, gym, tag, or e1RM column", () => {
    for (const name of ["PlannedCardio", "CardioLog"]) {
      const m = schemaModel(name);
      expect(m).not.toBe("");
      expect(m).toMatch(/\btype\b/);
      expect(m).toMatch(/durationMin/);
      expect(m).not.toMatch(
        /distance|pace|speed|incline|resistance|watt|calor|heart|\bhr\b|zone|cadence|step|elevation|gps|route|latitude|longitude|rpe|rir|note|gym|exercise|session|tag|progress|deload|e1rm|trend|goal|streak/i,
      );
    }
  });

  it("planned cardio belongs to the day, never to a Session or SessionExercise", () => {
    expect(schemaModel("PlannedCardio")).not.toMatch(/sessionId|\bSession\b/);
    expect(schemaModel("SessionExercise")).not.toMatch(/cardio/i);
    expect(schemaModel("Session")).not.toMatch(/cardio/i);
  });

  it("cardio code never reaches progression, e1RM, goals, gym baselines, or strength history", () => {
    const cardioCode = [
      ...walkLib("cardio"),
      ...walk(path.join(SRC, "components", "cardio")),
    ];
    expect(cardioCode.length).toBeGreaterThan(3);
    const forbidden =
      /estimateOneRepMax|sessionE1rm|lib\/progression|lib\/goals|reconcileGoal|isGymVariable|gymExerciseBaseline|lib\/gyms|\bloggedSet\b|\.loggedSet\b|\.loggedExercise\b|\.sessionExercise\b|\.exercise\s*\.|\.goal\s*\./;
    const code = (f: string) =>
      read(f)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
    expect(cardioCode.filter((f) => forbidden.test(code(f))).map(rel)).toEqual(
      [],
    );
  });

  it("the strength engine and goals never know cardio exists (R42–R45)", () => {
    const strength = [
      ...walkLib("progression"),
      ...walk(path.join(SRC, "components", "progression")),
      ...walkLib("goals"),
      ...walkLib("gyms"),
      libFile("logging/logged-sets.ts"),
      libFile("logging/schedule.ts"),
      libFile("logging/missed-days.ts"),
    ];
    expect(strength.filter((f) => /cardio/i.test(read(f))).map(rel)).toEqual(
      [],
    );
  });

  it("writes cardio logs only in the cardio write module", () => {
    const write =
      /\.\s*cardioLog\s*\.\s*(create|createMany|update|updateMany|upsert)\s*\(/;
    expect(
      walkCode()
        .filter((f) => write.test(read(f)))
        .map(rel),
    ).toEqual(["src/lib/cardio/cardio-logs.ts"]);
  });

  it("adds no timer, health, wearable, or GPS dependency", () => {
    const pkg = JSON.parse(read(path.join(REPO_ROOT, "package.json")));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(
      deps.filter((d) =>
        /healthkit|apple-?health|strava|garmin|fitbit|wearable|stopwatch|timer|geolocation|gps/i.test(
          d,
        ),
      ),
    ).toEqual([]);
  });
});

describe("RIR is a recorded fact, never a load or a rep (RIR Logging & Autoregulation)", () => {
  const read = (f: string) => fs.readFileSync(f, "utf8");
  const rel = (f: string) => relPath(f);

  it("e1RM, gym baselines, goals, and the weight offer never read RIR (R16)", () => {
    const files = [
      libFile("progression/e1rm.ts"),
      libFile("gyms/baselines.ts"),
      libFile("logging/set-entry.ts"),
      ...walkLib("goals"),
    ];
    for (const f of files) expect(fs.existsSync(f)).toBe(true);
    expect(files.filter((f) => /\brir\b/i.test(read(f))).map(rel)).toEqual([]);
  });

  it("nothing adds RIR to reps, except the one sanctioned projection (R16; OVE-80)", () => {
    // Adding reserved reps to performed reps turns a reported fact into a
    // speculative load, and is banned on every surface that speaks with
    // authority (e1RM, the engine, goals, baselines, the weight offer). R16 is
    // narrowed to permit it in ONE place: the opt-in, presentation-only RIR
    // projection overlay. Its single arithmetic line carries the marker below
    // (on the line or directly above it), and the next test proves that place
    // stays isolated. The marker is the audit trail — grep it to find the one
    // exception. The pattern also catches parenthesised/cast forms, so the
    // exception cannot be taken silently by wrapping the arithmetic.
    const sum =
      /\breps\s*\+\s*[\w.?()\s]*\brir\b|\brir\b\s*\+\s*[\w.?()\s]*\breps\b/i;
    const SANCTION = "reps-to-failure-ok";
    const offenders = new Set<string>();
    for (const f of walkCode()) {
      const lines = read(f).split("\n");
      lines.forEach((line, i) => {
        if (!sum.test(line)) return;
        const sanctioned =
          line.includes(SANCTION) || (i > 0 && lines[i - 1].includes(SANCTION));
        if (!sanctioned) offenders.add(rel(f));
      });
    }
    expect([...offenders]).toEqual([]);
  });

  it("the RIR projection stays isolated: e1RM, the engine, goals, baselines, and the weight offer never import it (R16; OVE-80)", () => {
    // The projection folds RIR into reps; proving nothing authoritative reaches
    // it is what lets R16 be narrowed safely. The read/DTO layer (history.ts,
    // history-queries.ts) is its only caller.
    const forbidden = [
      libFile("progression/e1rm.ts"),
      libFile("progression/engine.ts"),
      libFile("progression/recommendation.ts"),
      libFile("gyms/baselines.ts"),
      libFile("logging/set-entry.ts"),
      ...walkLib("goals"),
    ];
    for (const f of forbidden) expect(fs.existsSync(f)).toBe(true);
    expect(
      forbidden.filter((f) => /projectedE1rm/i.test(read(f))).map(rel),
    ).toEqual([]);
  });

  it("LoggedSet.rir is optional in the schema (RIR is never required, R4)", () => {
    const schema = read(path.join(REPO_ROOT, "prisma", "schema.prisma"));
    const model = schema.slice(
      schema.indexOf("model LoggedSet {"),
      schema.indexOf("}", schema.indexOf("model LoggedSet {")),
    );
    expect(model).toMatch(/^\s*rir\s+Int\?/m);
  });

  it("migration 9f adds the column with no default and backfills nothing (R6)", () => {
    const sql = read(
      path.join(
        REPO_ROOT,
        "prisma",
        "migrations",
        "9f_logged_set_rir",
        "migration.sql",
      ),
    ).replace(/^\s*--.*$/gm, "");
    expect(sql).toMatch(/ADD\s+COLUMN\s+"rir"\s+INTEGER\s*;/i);
    expect(sql).not.toMatch(/\bDEFAULT\b|\bUPDATE\b|NOT\s+NULL/i);
    expect(sql).toMatch(/CHECK\s*\(\s*"rir"\s+IS\s+NULL\s+OR/i);
  });
});

describe("recommendations come from the engine, in one voice (Smarter & Explainable Progression)", () => {
  const read = (f: string) => fs.readFileSync(f, "utf8");
  const BUILDER = relToWeb(libFile("progression/recommendation.ts"));
  const stripComments = (s: string) =>
    s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  it("no page or component evaluates history: the engine is reached only through the read layer (R3)", () => {
    const offenders = walkCode()
      .filter((f) => /^src\/(app|components)\//.test(relPath(f)))
      .filter((f) =>
        /(@\/lib|@overload\/shared)\/progression\/engine["']|evaluateReactive(Decision)?\s*\(/.test(
          read(f),
        ),
      )
      .map(relPath);
    expect(offenders).toEqual([]);
  });

  it("every recommendation sentence lives only in the builder (R4)", () => {
    const phrases =
      /go past|Stay at \$?\{?|Lower the weight|Back off |Hold steady|sessions running|Ready to add weight|hasn't risen/;
    const offenders = walkCode()
      .filter((f) => relPath(f) !== BUILDER)
      .filter((f) => phrases.test(stripComments(read(f))))
      .map(relPath);
    expect(offenders).toEqual([]);
  });

  it("the builder is pure: no server-only, Prisma, data-layer, or engine import", () => {
    const src = read(path.join(REPO_ROOT, BUILDER));
    expect(src).not.toMatch(
      /server-only|@prisma\/client|@\/lib\/db["']|@\/lib\/data\/|\.\/engine["']|\.\/queries["']/,
    );
  });

  it("the builder hardcodes no figure: numbers come from constants and evidence (R6)", () => {
    const code = stripComments(read(path.join(REPO_ROOT, BUILDER)))
      // string contents are copy, checked by the catalog tests
      .replace(/`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"/g, '""');
    const literals = code.match(/\b\d+(\.\d+)?\b/g) ?? [];
    expect(literals.filter((n) => !["0", "1", "100"].includes(n))).toEqual([]);
  });

  it("the copy in the builder carries no digit: every figure is interpolated", () => {
    const strings =
      stripComments(read(path.join(REPO_ROOT, BUILDER))).match(
        /`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"/g,
      ) ?? [];
    const withDigits = strings
      // interpolations and the metric's own name (e1RM) are not figures
      .map((s) => s.replace(/\$\{[^}]*\}/g, "").replace(/e1RM/g, ""))
      .filter((s) => /\d/.test(s));
    expect(withDigits).toEqual([]);
  });

  it("recommendations are never stored: no recommendation, evidence, or advice column", () => {
    const schema = read(path.join(REPO_ROOT, "prisma", "schema.prisma"))
      // The pre-auth rate limiter's `action AuthThrottleAction` column (Public
      // Accounts, spec §7) is a signup/reset discriminator, NOT a stored
      // progression recommendation; the guard's concern is the latter. Drop
      // that one sanctioned line so the word "action" stays banned everywhere
      // else (AdminAuditEntry still uses `kind`, never `action`).
      .replace(/^\s*action\s+AuthThrottleAction\b.*$/im, "");
    expect(schema).not.toMatch(
      /^\s*(recommendation|evidence|advice|action|tag|e1rm)\w*\s+\w+/im,
    );
  });

  it("the retired RIR copy module is gone and nothing imports it (R32)", () => {
    expect(
      fs.existsSync(path.join(REPO_ROOT, "src/lib/progression/rir-copy.ts")),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          REPO_ROOT,
          "../../packages/shared/src/progression/rir-copy.ts",
        ),
      ),
    ).toBe(false);
    expect(
      walkCode()
        .filter((f) => /rir-copy|rirReason/.test(read(f)))
        .map(relPath),
    ).toEqual([]);
  });

  it("the read layer that builds recommendations performs no write", () => {
    const src = stripComments(
      read(path.join(REPO_ROOT, "src/lib/progression/queries.ts")),
    );
    expect(src).not.toMatch(
      /\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany|\$executeRaw)\s*\(/,
    );
  });
});
