/**
 * Create one disposable development test account, ready for one scenario
 * (Pitch 21f spec §11, RD-26). Operator tooling for the ONE development
 * project (`overload-dev`): never Production, never imported by `src/`, no
 * route. It provisions the account and seeds it in one go:
 *
 *   # Export the DEVELOPMENT values in this shell first (never from .env):
 *   #   DATABASE_URL  DIRECT_URL  NEXT_PUBLIC_SUPABASE_URL  SUPABASE_SERVICE_ROLE_KEY
 *   npm run dev:test-account -- --email 21f-gym@example.com --profile gym \
 *     --confirm-ref vdxrmfadikwzodjljbdi             # DRY RUN (default), writes nothing
 *   … --execute                                      # creates and seeds
 *   … --username <name>                              # optional (default: from the email)
 *
 * Profiles (profiles.ts): standard, gym, bodyweight, cardio, missed (21f), and
 * the Pitch 21g insight scenarios: progress, hold, reactive-deload, rir,
 * scheduled-deload, post-deload, insufficient, edit, free, entitlement,
 * summary, recovery, isolation-a, isolation-b. After seeding, an ENGINE
 * CHECK prints today's calls as the gated server reader states them and
 * compares them with the profile's promise (exit code 2 on a mismatch).
 *
 *   … --overload2-invite                             # Overload 2.0 A5 (RD-A5-35):
 *     a NEW account dated one day before the Overload 2.0 cutover, its tour
 *     offered then and unanswered, What's New caught up: Today shows the
 *     one-time "Overload 2.0 is here" invitation. Refused for an existing
 *     account (it never backdates one) and with --access.
 *
 *   … --email <existing test account> --access free|pro --confirm-ref …
 *     switches that account's comp Pro off or on (21g RD-16; access.ts),
 *     then prints its plan and the engine check again.
 *
 *   … --email <test account> --access trial [--trial-days N] --confirm-ref …
 *     Overload 2.0 A6 (§14, RD-A6-34): ends the account's comp Pro and
 *     starts its one trial, ending in N days (default 9, at most 14), so the
 *     plan reads "Pro — trial · N days left". Refused for an account that
 *     already has a trial or any billing record. Paid, canceling and
 *     past-due states are never seeded: only verified Stripe webhooks write
 *     the billing mirror.
 *
 * It adds no write path of its own. The account is created by the
 * provisioning tool's own module (a confirmed auth user, its profile, comp
 * Pro), and its training data by the demo seed (the application's own write
 * modules, one transaction). The story is anchored to the account's own
 * today when the command runs (yesterday for `missed`).
 *
 * Guards, before any connection: Production is refused with no override, only
 * the development project is accepted, the service-role key must belong to
 * it, the email must be on a reserved test domain, and the database's
 * identity marker must match. Never loads .env. Create-only: an account that
 * already holds this fixture is left alone, and one holding anything else is
 * refused. It never edits, merges, resets, or deletes.
 *
 * The password is written ONLY to an owner-only file outside the repository
 * (~/.overload-dev/accounts/<email>.txt) and is never printed.
 */
import fs from "node:fs";
import {
  TargetRefused,
  assertOperatorTarget,
  describeTarget,
  verifyTargetMarker,
  type VerifiedTarget,
} from "../operator/target-identity";
import {
  guardProvisionTarget,
  supabaseAdmin,
  writeCredentialsFile,
} from "../operator/provision-dev-test-user/cli";
import {
  DEFAULT_TIME_ZONE,
  DEV_PROJECT_REF,
  ProvisionRefused,
  executeProvision,
  generatePassword,
  planProvision,
} from "../operator/provision-dev-test-user/provision";
import {
  anchorFor,
  argsProblem,
  credentialsFileFor,
  parseArgs,
  profileOf,
  overload2InviteSetup,
  trialDaysFrom,
  usernameFor,
  type AccessValue,
  type ProfileName,
} from "./profiles";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const problem = argsProblem(args);
  if (problem) fail(problem);
  const email = args.email!;
  const access = args.access as AccessValue | undefined;
  // A6: the trial's length, already checked by argsProblem.
  const trialDays = access === "trial" ? trialDaysFrom(args.trialDays)! : null;
  const profile = (args.profile ?? "standard") as ProfileName;
  const username = args.username ?? usernameFor(email);
  const spec = profileOf(profile);
  const { variant } = spec;
  // Overload 2.0 A5 (RD-A5-35): pure, read from the release notes.
  const invitation = args.overload2Invite ? overload2InviteSetup() : undefined;
  if (args.overload2Invite && !invitation)
    fail(
      "Refusing: the Overload 2.0 cutover can't be read (OVERLOAD_2_NOTE_ID names no release note).",
    );

  // Guards FIRST, before any module that could open a connection is loaded.
  let target: VerifiedTarget;
  try {
    target = assertOperatorTarget({
      env: process.env,
      uses: ["DATABASE_URL", "DIRECT_URL", "NEXT_PUBLIC_SUPABASE_URL"],
      confirmRef: args.confirmRef,
      production: "refuse",
      allowLocal: false,
    });
    // The provisioning tool's own guard: this project only, and a service
    // role key that belongs to it.
    guardProvisionTarget(process.env, args);
  } catch (error) {
    if (error instanceof TargetRefused) fail(error.message);
    throw error;
  }
  if (target.kind !== "hosted" || target.ref !== DEV_PROJECT_REF) {
    fail(
      `Refusing: this tool writes only to the development project ${DEV_PROJECT_REF}.`,
    );
  }

  const [{ PrismaClient }, { PrismaPg }] = await Promise.all([
    import("@prisma/client"),
    import("@prisma/adapter-pg"),
  ]);
  const { accountFor } = await import("@/lib/data/operator");
  const { todayIso } = await import("@overload/shared/plan/calendar");
  const { executeDemoSeed, formatInspection, inspectDemoTarget } =
    await import("../demo/seed");
  const { engineReport, planLabel } = await import("./engine-report");
  const { applyResources, resourceReport } = await import("./resources");
  const { executeAccess, planAccess } = await import("./access");

  // The provisioner uses the direct connection; the seed, like the demo seed,
  // the runtime (pooled) one.
  const direct = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }),
  });
  const pooled = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  });
  try {
    for (const db of [direct, pooled]) {
      await verifyTargetMarker(target, (sql) => db.$queryRawUnsafe(sql));
    }
    const auth = supabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
    const input = {
      email,
      username,
      timeZone: DEFAULT_TIME_ZONE,
      grantPro: spec.access === "pro",
      ...(invitation ? { invitation } : {}),
    };
    const file = credentialsFileFor(email);

    /** Print today's calls as the server says them; mismatch → exit 2. */
    const check = async (userId: string) => {
      const account = await accountFor(userId, pooled);
      console.log(`  plan:     ${await planLabel(account)}`);
      const report = await engineReport(
        account,
        access ? { expect: [], deloadWeek: null } : spec,
      );
      console.log("\nEngine check (the gated server reader, read-only):");
      for (const line of report.lines) console.log(line);
      // Pitch 21h: the plan, library, and gyms as the app now reads them.
      const resources = await resourceReport(
        account,
        access ? null : spec.resources,
      );
      console.log("\nResource check (the app's own reads, read-only):");
      for (const line of resources.lines) console.log(line);
      report.problems.push(...resources.problems);
      if (report.problems.length > 0) {
        console.log("\nENGINE CHECK MISMATCH:");
        for (const p of report.problems) console.log(`  - ${p}`);
        console.log(
          "The data is real and was kept. Use a NEW email for a fresh account, and report this.",
        );
        process.exitCode = 2;
      } else if (
        !access &&
        (spec.expect.length > 0 ||
          spec.unfinished !== null ||
          spec.resources !== null ||
          !spec.seed)
      ) {
        console.log("ENGINE CHECK PASSED");
      }
    };

    console.log(
      `Overload dev test account — ${args.execute ? "EXECUTE" : "DRY RUN (no changes)"}  target=${describeTarget(target)}`,
    );
    console.log(`  email:    ${email}`);

    if (access) {
      // Switch an EXISTING test account's plan (Pitch 21g RD-16), or start
      // its trial (A6, RD-A6-34).
      const userId = await auth.findUserIdByEmail(email);
      if (!userId)
        fail("\nRefusing: no account has that email. Nothing was changed.");
      const before = await accountFor(userId, pooled);
      console.log(`  plan now: ${await planLabel(before)}`);
      const plan = await planAccess(
        direct,
        userId,
        access,
        new Date(),
        trialDays === null ? {} : { trialDays },
      );
      if (plan.refusal) fail(`\nREFUSED. ${plan.refusal} Nothing was changed.`);
      const verb = args.execute ? "" : "would ";
      console.log(
        `  switch:   ${plan.action === "nothing" ? `already ${access === "pro" ? "Pro" : "Free"}: nothing to do` : plan.action === "revoke-comp" ? `${verb}end its comp Pro (Free)` : plan.action === "start-trial" ? `${verb}end its comp Pro and start a ${plan.trialDays}-day trial (no Stripe)` : `${verb}grant comp Pro (no Stripe)`}`,
      );
      if (!args.execute) {
        console.log("\nNothing written. Re-run with --execute to switch it.");
        return;
      }
      await executeAccess(direct, userId, plan);
      console.log("\nSwitched. The next read of any screen uses the new plan.");
      await check(userId);
      return;
    }

    console.log(
      `  profile:  ${profile} (fixture: ${spec.seed ? variant : "none — no training data"}; ${spec.access === "free" ? "Free plan" : "Pro, comp"})`,
    );
    if (spec.resources) {
      const r = spec.resources;
      console.log(
        `  extras:   ${[
          r.customExercises?.length
            ? `${r.customExercises.length} own exercise(s)`
            : null,
          r.favorites?.length ? `${r.favorites.length} favorite(s)` : null,
          r.gyms?.length ? `${r.gyms.length} gym(s)` : null,
          r.archiveGyms?.length ? `archive ${r.archiveGyms.join(", ")}` : null,
          r.finishWithCustom
            ? `finish the open workout with ${r.finishWithCustom.custom}`
            : null,
        ]
          .filter(Boolean)
          .join("; ")} (through the app's write modules, one transaction)`,
      );
    }

    const plan = await planProvision(direct, auth, input);
    if (invitation) {
      if (plan.profile === "exists") {
        fail(
          "\nRefusing: --overload2-invite needs a NEW account (it never backdates an existing one). Use a new email. Nothing was changed.",
        );
      }
      console.log(
        `  2.0:      invited: created ${invitation.createdAt.toISOString()}, one day before the Overload 2.0 cutover; tour offered then, no outcome; What's New caught up`,
      );
    }
    // The Free scenario needs an account with no Pro at all (review #9): an
    // existing account's comp, trial, or billing would leave it Pro.
    if (spec.access === "free" && plan.userId) {
      const free = await planAccess(direct, plan.userId, "free");
      if (free.activeComps > 0 || free.activeTrial || free.billingRows > 0) {
        fail(
          `\nRefusing: this account already has Pro (${free.activeComps > 0 ? "comp" : free.activeTrial ? "a trial" : "a billing record"}), so it can't be the Free scenario. Use a new email${free.activeComps > 0 && !free.activeTrial && free.billingRows === 0 ? ", or run --access free first" : ""}. Nothing was changed.`,
        );
      }
    }
    console.log(
      `  account:  ${plan.authUser === "exists" ? `exists (${plan.userId}); its password is not changed` : `would be created (email pre-confirmed, no email sent, ${spec.access === "free" ? "Free: no comp" : "comp Pro"})`}`,
    );

    if (!args.execute) {
      if (plan.userId && plan.profile === "exists" && spec.seed) {
        const account = await accountFor(plan.userId, pooled);
        console.log(
          `  anchor:   ${anchorFor(profile, todayIso(account.timeZone))} (${account.timeZone})`,
        );
        console.log(
          formatInspection(await inspectDemoTarget(account, variant)),
        );
      } else {
        console.log("  training: would seed the fixture into the new account");
      }
      console.log("\nNothing written. Re-run with --execute to create it.");
      return;
    }

    if (plan.authUser === "will-create" && fs.existsSync(file)) {
      fail(
        `\nRefusing: ${file} already exists but that account does not. Move the file aside first. Nothing was changed.`,
      );
    }
    // The password is written to its file BEFORE the auth user exists, so it
    // can never be lost; if provisioning then fails, the file is removed.
    let wroteFile = false;
    let provisioned;
    try {
      provisioned = await executeProvision(direct, auth, input, () => {
        const password = generatePassword();
        writeCredentialsFile(email, password, file);
        wroteFile = true;
        return password;
      });
    } catch (error) {
      if (wroteFile) fs.rmSync(file, { force: true });
      throw error;
    }

    const account = await accountFor(provisioned.userId, pooled);
    const anchor = anchorFor(profile, todayIso(account.timeZone));
    console.log(`  user id:  ${provisioned.userId} (${provisioned.status})`);
    console.log(`  anchor:   ${anchor} (${account.timeZone})`);

    const inspection = await inspectDemoTarget(account, variant);
    if (!spec.seed) {
      // Pitch 21h no-plan: a fresh account stays empty.
      console.log(
        inspection.state === "empty"
          ? "\nNo training data, by design: no plan, no gyms, no workouts."
          : "\nThis account already holds training data, so it can't be the no-plan scenario. Use a new email.",
      );
      if (inspection.state !== "empty") process.exitCode = 2;
    } else if (inspection.state === "conflict") {
      console.log(formatInspection(inspection));
      fail(
        "\nREFUSED. This account holds other training data; nothing was seeded. Use a new email for a fresh account.",
      );
    } else if (inspection.state === "seeded") {
      console.log(
        "\nAlready seeded with this fixture. Nothing written. Its dates are from the day it was seeded: use a new email for a fresh one.",
      );
    } else {
      const result = await executeDemoSeed(account, anchor, variant);
      console.log(
        `\nSeeded in one transaction: ${result.created.gyms} gyms, ${result.created.loggedSessions} workouts, ${result.created.loggedSets} sets, ${result.created.plannedCardio} planned cardio, ${result.created.cardioLogs} cardio logs.`,
      );
      if (spec.resources) {
        // The seed has committed; the extras are their own transaction. If
        // they fail, nothing of them is written and the seeded account can't
        // become this scenario (a re-run skips a seeded account): say so.
        const extras = await applyResources(account, spec.resources).catch(
          (error: unknown) => {
            fail(
              `\nThe story was seeded, but its extras were not added (nothing of them was written): ${error instanceof Error ? error.message : String(error)}\nThis account can't become the ${profile} scenario. Use a new email.`,
            );
          },
        );
        console.log(`Added in one transaction: ${extras.created.join(", ")}.`);
      }
    }
    console.log(
      fs.existsSync(file)
        ? `Password file (owner-only, never printed): ${file}`
        : "No password file for this account on this Mac (it was created elsewhere).",
    );
    await check(provisioned.userId);
  } catch (error) {
    if (error instanceof TargetRefused || error instanceof ProvisionRefused)
      fail(`\n${error.message}`);
    throw error;
  } finally {
    await Promise.all([direct.$disconnect(), pooled.$disconnect()]);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
