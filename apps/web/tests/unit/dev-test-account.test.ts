/**
 * Pitch 21f (OVE-219; spec §11): the disposable test-account command's pure
 * rules. Which accounts it may ever act on, what each profile seeds and for
 * which day, how its arguments are read, and where a password may be
 * written. The target guards themselves are the provisioning tool's and the
 * operator identity module's, covered by their own suites.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  ACCOUNTS_DIR,
  PROFILES,
  PROFILE_NAMES,
  profileOf,
  anchorFor,
  argsProblem,
  credentialsFileFor,
  overload2InviteSetup,
  parseArgs,
  trialDaysFrom,
  usernameFor,
} from "../../scripts/dev-test-account/profiles";
import {
  OVERLOAD_2_NOTE_ID,
  overload2Cutover,
  overload2InvitationEligible,
} from "@overload/shared/help/invitation";
import { RELEASE_NOTES } from "@overload/shared/release-notes/entries";
import { DEMO_VARIANTS, demoFixture } from "../../scripts/demo/fixture";
import {
  compareCall,
  observedState,
  type ObservedCall,
} from "../../scripts/dev-test-account/engine-check";
import { writeCredentialsFile } from "../../scripts/operator/provision-dev-test-user/cli";

const ROOT = path.resolve(__dirname, "..", "..");
const cli = () =>
  fs.readFileSync(path.join(ROOT, "scripts/dev-test-account/cli.ts"), "utf8");
/** Code only: comments may legitimately name what they forbid. */
const code = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const args = (...argv: string[]) => parseArgs(argv);
const ok = (...extra: string[]) =>
  args("--email", "21f-gym@example.com", "--profile", "gym", ...extra);

describe("profiles", () => {
  it("one per scenario, each a real fixture variant", () => {
    expect(PROFILE_NAMES).toEqual([
      "standard",
      "gym",
      "bodyweight",
      "cardio",
      "missed",
      // Pitch 21g insight scenarios.
      "progress",
      "hold",
      "reactive-deload",
      "rir",
      "scheduled-deload",
      "post-deload",
      "insufficient",
      "edit",
      "free",
      "entitlement",
      "summary",
      "recovery",
      "isolation-a",
      "isolation-b",
      // Pitch 21g final corrections.
      "unfinished",
      "multiple-unfinished",
      "weight-clarity",
      "deload-clarity",
      "parity-free",
      "parity-summary",
      // Pitch 21h.
      "no-plan",
      "session-detail",
      "library",
      "custom-exercises",
      "gyms",
      "isolation-resources-a",
      "isolation-resources-b",
      // Pitch 21i and OVE-241.
      "21i-combined",
      "21i-free",
      // Pitch 26: the owner's History Calendar checks.
      "26-history",
      "26-same-day",
    ]);
    for (const name of PROFILE_NAMES) {
      expect(DEMO_VARIANTS).toContain(PROFILES[name].variant);
    }
  });

  it("every profile is anchored to the account's today, except a missed day", () => {
    for (const name of ["standard", "gym", "bodyweight", "cardio"] as const) {
      expect(anchorFor(name, "2026-11-17")).toBe("2026-11-17");
    }
    // Yesterday's workout was never logged: a real missed day.
    expect(anchorFor("missed", "2026-11-17")).toBe("2026-11-16");
    expect(anchorFor("missed", "2026-12-01")).toBe("2026-11-30");
    expect(PROFILES.missed.variant).toBe("standard");
  });
});

describe("Pitch 21h profiles", () => {
  it("only no-plan skips the seed; the resource profiles name their plans", () => {
    for (const name of PROFILE_NAMES) {
      expect(profileOf(name).seed).toBe(name !== "no-plan");
    }
    expect(profileOf("library").resources?.favorites).toEqual([
      "BENCH",
      "SQUAT",
      "LATERAL",
    ]);
    expect(profileOf("custom-exercises")).toMatchObject({
      variant: "recovery",
      anchorOffsetDays: -1,
    });
    expect(profileOf("gyms").resources?.archiveGyms).toEqual([
      "Riverside Fitness",
    ]);
    expect(profileOf("standard").resources).toBeNull();
  });

  it("the isolation-resources accounts share no own exercise, favorite, or gym", () => {
    const a = profileOf("isolation-resources-a").resources!;
    const b = profileOf("isolation-resources-b").resources!;
    const names = (r: typeof a) => [
      ...(r.customExercises ?? []).map((c) => c.name),
      ...(r.gyms ?? []).map((g) => g.name),
      ...(r.favorites ?? []),
    ];
    expect(names(a).filter((n) => names(b).includes(n))).toEqual([]);
  });
});

describe("Pitch 21g profiles", () => {
  it("only `free` and `parity-free` start on the Free plan; every other profile is Pro", () => {
    for (const name of PROFILE_NAMES) {
      expect(profileOf(name).access).toBe(
        name === "free" || name === "parity-free" || name === "21i-free"
          ? "free"
          : "pro",
      );
    }
  });

  it("the unfinished-workout profiles are anchored back far enough that no workout is in the future", () => {
    expect(profileOf("unfinished")).toMatchObject({
      anchorOffsetDays: -1,
      unfinished: 1,
    });
    expect(profileOf("multiple-unfinished")).toMatchObject({
      anchorOffsetDays: -2,
      unfinished: 2,
    });
    for (const name of PROFILE_NAMES) {
      const p = profileOf(name);
      const reach = Math.max(
        0,
        ...demoFixture(p.variant).inProgress.map((w) => w.dayOffset ?? 0),
      );
      expect(p.anchorOffsetDays + reach).toBeLessThanOrEqual(0);
    }
  });

  it("every 21g profile is anchored to today and promises calls on lifts its fixture plans today", () => {
    for (const name of PROFILE_NAMES.slice(5)) {
      const p = profileOf(name);
      // Anchored before today: proven by their own integration tests.
      if (p.anchorOffsetDays !== 0) continue;
      const upperA = demoFixture(p.variant).sessions.find(
        (s) => s.key === "upperA",
      )!;
      for (const e of p.expect) {
        expect(upperA.slots.map((s) => s.ex)).toContain(e.ex);
      }
    }
  });

  it("isolation-a and isolation-b hold different training data", () => {
    const a = demoFixture(profileOf("isolation-a").variant);
    const b = demoFixture(profileOf("isolation-b").variant);
    expect(a.library).not.toEqual(b.library);
  });
});

describe("the engine check (pure)", () => {
  const call = (over: Partial<ObservedCall> = {}): ObservedCall => ({
    tag: null,
    rirEffect: null,
    suggestion: null,
    recommendation: null,
    locked: null,
    ...over,
  });
  it("reads the state from the server's fields only", () => {
    expect(observedState(call({ locked: "progression_insights" }))).toBe(
      "locked",
    );
    expect(observedState(call())).toBe("insufficient");
    expect(
      observedState(
        call({ suggestion: { lbs: 160, kind: "scheduled_deload" } }),
      ),
    ).toBe("deload_week");
    expect(
      observedState(
        call({ tag: "stalled", recommendation: { kind: "hold", action: "x" } }),
      ),
    ).toBe("stalled");
    expect(
      observedState(call({ recommendation: { kind: "hold", action: "x" } })),
    ).toBe("hold");
  });
  it("reports a wrong state, a wrong RIR effect, or a wrong sentence", () => {
    const progress = call({
      tag: "progress",
      recommendation: { kind: "progress", action: "Try 185 lb today (+5 lb)" },
    });
    expect(
      compareCall(
        { ex: "BENCH", call: "progress", action: "Try 185 lb today (+5 lb)" },
        progress,
      ),
    ).toBeNull();
    expect(compareCall({ ex: "BENCH", call: "hold" }, progress)).toMatch(
      /expected hold, engine says progress/,
    );
    expect(
      compareCall(
        { ex: "BENCH", call: "progress", rirEffect: "released_stall" },
        progress,
      ),
    ).toMatch(/RIR effect/);
    expect(
      compareCall(
        { ex: "BENCH", call: "progress", action: "Try 190" },
        progress,
      ),
    ).toMatch(/expected "Try 190"/);
  });
});

describe("arguments", () => {
  it("reads the email, profile, and flags; lowercases what is compared", () => {
    expect(
      args(
        "--email",
        " 21F-Gym@Example.com ",
        "--profile",
        "GYM",
        "--confirm-ref",
        "vdxrmfadikwzodjljbdi",
        "--execute",
      ),
    ).toEqual({
      email: "21f-gym@example.com",
      profile: "gym",
      username: undefined,
      confirmRef: "vdxrmfadikwzodjljbdi",
      overload2Invite: false,
      execute: true,
      unexpected: [],
    });
  });

  it("is a dry run unless --execute is given", () => {
    expect(ok().execute).toBe(false);
  });

  it("accepts a complete request", () => {
    expect(argsProblem(ok())).toBeNull();
    expect(argsProblem(ok("--username", "gym_tester"))).toBeNull();
  });

  it("always needs an explicit email and a known profile", () => {
    expect(argsProblem(args("--profile", "gym"))).toMatch(/--email/);
    expect(argsProblem(args("--email", "nope", "--profile", "gym"))).toMatch(
      /--email/,
    );
    expect(argsProblem(args("--email", "a@example.com"))).toMatch(/--profile/);
    expect(
      argsProblem(args("--email", "a@example.com", "--profile", "legs")),
    ).toMatch(/standard, gym, bodyweight, cardio, missed/);
  });

  it("refuses any email that isn't on a reserved test domain", () => {
    for (const email of [
      "someone@gmail.com",
      "owner@overloadtraining.app",
      "a@example.co",
      "a@notexample.com",
    ]) {
      expect(argsProblem(args("--email", email, "--profile", "gym"))).toMatch(
        /reserved test domain/,
      );
    }
    for (const email of [
      "tester@example.com",
      "tester@qa.test",
      "tester@x.example.org",
    ]) {
      expect(
        argsProblem(args("--email", email, "--profile", "gym")),
      ).toBeNull();
    }
  });

  it("refuses unknown flags, including any override", () => {
    for (const flag of ["--force", "--production", "--reset", "--delete"]) {
      expect(argsProblem(ok(flag))).toMatch(/Unexpected argument/);
    }
  });

  it("refuses a username the app would refuse", () => {
    expect(argsProblem(ok("--username", "x"))).toMatch(/--username/);
    expect(argsProblem(ok("--username", "has spaces"))).toMatch(/--username/);
    expect(
      argsProblem(args("--email", "a@example.com", "--profile", "gym")),
    ).toMatch(/--username/);
  });
});

describe("the username from an email", () => {
  it("keeps letters, digits, and underscores, within 20 characters", () => {
    expect(usernameFor("21f-gym@example.com")).toBe("21f_gym");
    expect(usernameFor("21f-isolation-a@example.com")).toBe("21f_isolation_a");
    expect(usernameFor("-Odd..Name+tag-@example.com")).toBe("odd_name_tag");
    expect(
      usernameFor("a-very-long-local-part-for-a-test@example.com"),
    ).toHaveLength(20);
  });
});

describe("the password file", () => {
  it("lives outside the repository, one per account", () => {
    expect(ACCOUNTS_DIR).toBe(
      path.join(os.homedir(), ".overload-dev", "accounts"),
    );
    expect(
      path.resolve(ACCOUNTS_DIR).startsWith(path.resolve(ROOT, "..", "..")),
    ).toBe(false);
    expect(credentialsFileFor("21f-gym@example.com")).toBe(
      path.join(ACCOUNTS_DIR, "21f-gym@example.com.txt"),
    );
  });

  it("a name can never leave the directory", () => {
    const dir = path.join(os.tmpdir(), "accounts");
    for (const email of ["../../etc/passwd@example.com", "a/b@example.com"]) {
      const file = credentialsFileFor(email, dir);
      expect(path.dirname(file)).toBe(dir);
    }
  });

  it("is owner-only and never overwritten", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "overload-accounts-"));
    try {
      const file = credentialsFileFor("21f-gym@example.com", dir);
      writeCredentialsFile("21f-gym@example.com", "first-password", file);
      expect(fs.statSync(file).mode & 0o777).toBe(0o600);
      expect(() =>
        writeCredentialsFile("21f-gym@example.com", "second", file),
      ).toThrow();
      expect(fs.readFileSync(file, "utf8")).toContain("first-password");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("--access (Pitch 21g RD-16)", () => {
  const access = (...extra: string[]) =>
    args("--email", "21g-entitlement@example.com", ...extra);
  it("switches an existing test account: needs pro or free, and no profile", () => {
    expect(argsProblem(access("--access", "free"))).toBeNull();
    expect(argsProblem(access("--access", "PRO"))).toBeNull();
    expect(argsProblem(access("--access", "admin"))).toMatch(
      /pro, free or trial/,
    );
    expect(
      argsProblem(access("--access", "free", "--profile", "progress")),
    ).toMatch(/takes no --profile/);
  });
  it("still refuses a non-test email", () => {
    expect(
      argsProblem(args("--email", "someone@gmail.com", "--access", "free")),
    ).toMatch(/reserved test domain/);
  });
});

describe("--access trial (Overload 2.0 A6, RD-A6-34)", () => {
  const access = (...extra: string[]) =>
    args("--email", "a6-trial@example.com", ...extra);

  it("parses --access trial and --trial-days, and is a dry run unless --execute", () => {
    const a = access("--access", "Trial", "--trial-days", " 3 ");
    expect(a).toMatchObject({
      email: "a6-trial@example.com",
      access: "trial",
      trialDays: "3",
      execute: false,
      unexpected: [],
    });
    expect(argsProblem(a)).toBeNull();
    expect(access("--access", "trial", "--execute").execute).toBe(true);
    // Without --trial-days the field is absent, and the default applies.
    expect("trialDays" in access("--access", "trial")).toBe(false);
    expect(argsProblem(access("--access", "trial"))).toBeNull();
  });

  it("--trial-days is a whole number from 1 to 14, default 9", () => {
    expect(trialDaysFrom(undefined)).toBe(9);
    expect(trialDaysFrom("1")).toBe(1);
    expect(trialDaysFrom("14")).toBe(14);
    for (const bad of ["0", "15", "-1", "2.5", "1e1", "nine", "", " 3"]) {
      expect(trialDaysFrom(bad)).toBeNull();
    }
    for (const bad of ["0", "15", "x"]) {
      expect(
        argsProblem(access("--access", "trial", "--trial-days", bad)),
      ).toMatch(/whole number of days from 1 to 14/);
    }
  });

  it("--trial-days goes only with --access trial", () => {
    for (const other of ["free", "pro"]) {
      expect(
        argsProblem(access("--access", other, "--trial-days", "3")),
      ).toMatch(/only with --access trial/);
    }
    expect(argsProblem(ok("--trial-days", "3"))).toMatch(
      /only with --access trial/,
    );
  });

  it("like every --access, it takes no profile, no username and no --overload2-invite", () => {
    expect(
      argsProblem(access("--access", "trial", "--profile", "standard")),
    ).toMatch(/takes no --profile/);
    expect(
      argsProblem(access("--access", "trial", "--username", "abc")),
    ).toMatch(/takes no --profile or --username/);
    expect(
      argsProblem(access("--access", "trial", "--overload2-invite")),
    ).toMatch(/--overload2-invite creates a new account/);
  });

  it("still refuses a non-test email, and any Production override flag", () => {
    expect(
      argsProblem(args("--email", "someone@gmail.com", "--access", "trial")),
    ).toMatch(/reserved test domain/);
    const prod = access("--access", "trial", "--production");
    expect(prod.unexpected).toEqual(["--production"]);
    expect(argsProblem(prod)).toMatch(/Unexpected argument/);
  });

  it("the command reads the trial's length before any connection and passes it to the switch", () => {
    const src = code(cli());
    expect(src).toMatch(
      /access === "trial" \? trialDaysFrom\(args\.trialDays\)!/,
    );
    expect(src.indexOf("trialDaysFrom(")).toBeLessThan(
      src.indexOf("new PrismaClient"),
    );
    expect(src).toMatch(/planAccess\(\s*direct,\s*userId,\s*access,/);
    expect(src).toMatch(/\{ trialDays \}/);
    // The access path still runs only after the guards and the marker check.
    expect(src.indexOf("verifyTargetMarker(")).toBeLessThan(
      src.indexOf("planAccess("),
    );
    // It never names the billing mirror's writer or Stripe.
    expect(src).not.toMatch(/billingAccount\.(create|update|upsert)/);
    expect(src).not.toMatch(/["']stripe["']|\bstripe\./i);
  });
});

describe("--overload2-invite (Overload 2.0 A5, RD-A5-35)", () => {
  it("is off unless given, and parses as a flag with any profile", () => {
    expect(ok().overload2Invite).toBe(false);
    const on = ok("--overload2-invite");
    expect(on.overload2Invite).toBe(true);
    expect(on.unexpected).toEqual([]);
    expect(argsProblem(on)).toBeNull();
    expect(
      argsProblem(
        args(
          "--email",
          "a5-invite@example.com",
          "--profile",
          "standard",
          "--overload2-invite",
          "--execute",
        ),
      ),
    ).toBeNull();
  });

  it("can't be combined with --access (it creates; --access changes an existing account)", () => {
    expect(
      argsProblem(
        args(
          "--email",
          "21g-entitlement@example.com",
          "--access",
          "free",
          "--overload2-invite",
        ),
      ),
    ).toMatch(/--overload2-invite creates a new account/);
  });

  it("still refuses a non-test email", () => {
    expect(
      argsProblem(
        args(
          "--email",
          "someone@gmail.com",
          "--profile",
          "gym",
          "--overload2-invite",
        ),
      ),
    ).toMatch(/reserved test domain/);
  });

  it("dates the account one day before the cutover and catches What's New up to the newest note", () => {
    const cutover = overload2Cutover()!;
    const setup = overload2InviteSetup()!;
    expect(cutover.toISOString()).toBe(
      `${RELEASE_NOTES.find((e) => e.id === OVERLOAD_2_NOTE_ID)!.date}T00:00:00.000Z`,
    );
    expect(cutover.getTime() - setup.createdAt.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(setup.seenReleaseId).toBe(RELEASE_NOTES[0].id);
    // Such an account, with no tour outcome and nothing pending, is eligible.
    expect(
      overload2InvitationEligible({
        createdAt: setup.createdAt,
        whatsNewPending: false,
        tourOutcomeAt: null,
        cutover,
      }),
    ).toBe(true);
  });

  it("follows a re-dated cutover, and refuses when the cutover can't be read", () => {
    const later = new Date("2027-01-15T00:00:00.000Z");
    expect(overload2InviteSetup(later, "x")?.createdAt.toISOString()).toBe(
      "2027-01-14T00:00:00.000Z",
    );
    expect(overload2InviteSetup(null, "x")).toBeNull();
    expect(overload2InviteSetup(later, "")).toBeNull();
  });

  it("the command refuses an existing account and never runs a missing cutover", () => {
    const src = code(cli());
    expect(src).toMatch(/args\.overload2Invite \? overload2InviteSetup\(\)/);
    expect(src).toMatch(/plan\.profile === "exists"/);
    expect(src).toMatch(/needs a NEW account/);
    expect(src.indexOf("overload2InviteSetup()")).toBeLessThan(
      src.indexOf("new PrismaClient"),
    );
  });
});

describe("the command itself", () => {
  it("never prints a password, a key, or a connection string", () => {
    const src = code(cli());
    const printed = [...src.matchAll(/console\.(log|error)\(([\s\S]*?)\);/g)]
      .map((m) => m[2])
      .join("\n");
    // No log line interpolates a password value.
    expect(printed).not.toMatch(/\$\{[^}]*password[^}]*\}/i);
    expect(printed).not.toMatch(/SERVICE_ROLE|DATABASE_URL|DIRECT_URL/);
    expect(src).not.toMatch(/console\.\w+\([^)]*provisioned\.password/);
  });

  it("has no delete, reset, or merge path, and reads no .env file", () => {
    const src = code(cli());
    expect(src).not.toMatch(/\.delete(Many)?\(|\$executeRaw|TRUNCATE|DROP /i);
    expect(src).not.toMatch(
      /ACCOUNT_DELETION_STEPS|deleteAccount|qa-fixture\/qa/,
    );
    // It reads only what the operator exported (process.env): it never
    // loads an env file, and never reads any file at all.
    expect(src).not.toMatch(/dotenv|loadEnvFile|readFile/);
  });

  it("refuses Production in the file itself, before any connection", () => {
    const src = code(cli());
    expect(src).toContain('production: "refuse"');
    expect(src).not.toMatch(/productionOptIn|--production/);
    expect(src.indexOf("assertOperatorTarget(")).toBeLessThan(
      src.indexOf("new PrismaClient"),
    );
    expect(src.indexOf("guardProvisionTarget(")).toBeLessThan(
      src.indexOf("new PrismaClient"),
    );
    expect(src).toMatch(/verifyTargetMarker\(/);
  });
});
