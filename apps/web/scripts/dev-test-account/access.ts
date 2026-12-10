/**
 * The plan switch for a disposable development test account (Pitch 21g
 * spec §11, RD-16; Overload 2.0 A6 §14, RD-A6-34). Operator tooling for
 * `overload-dev` only (the CLI's guards run before this module is reached);
 * never imported by `src/`.
 *
 * The account's plan comes only from Overload's own entitlement rows here:
 *   - `free` sets `revokedAt` on its active comp row(s), the same column the
 *     admin center's revoke sets (an operator action: `revokedByUserId` null);
 *   - `pro` adds a new comp row (reason "tester"), as provisioning does;
 *   - `trial` (A6) ends the active comp row(s) and adds the account's one
 *     trial row, ending in N days, so the plan reads "Pro — trial · N days
 *     left" (the trial is then the only source of Pro).
 * Nothing is deleted and Stripe is never touched: the billing mirror is
 * written only by verified Stripe webhooks, so paid, canceling and past-due
 * states are never seeded (they stay fixture-only, RD-A6-34). `free` and
 * `pro` refuse an account with an active trial or any billing mirror row,
 * where comp would not be the only source of the plan (the switch would then
 * not do what it says). `trial` refuses an account that already has a trial
 * row of any kind (one per account, enforced by a partial unique index) or
 * any billing mirror row.
 */
import type { PrismaClient } from "@prisma/client";

export type AccessTarget = "pro" | "free" | "trial";

type Db = Pick<PrismaClient, "entitlement" | "billingAccount" | "$transaction">;

const DAY_MS = 24 * 60 * 60 * 1000;

export type AccessPlan = {
  activeComps: number;
  activeTrial: boolean;
  /** Trial rows of any kind (active, ended or revoked); at most one exists. */
  trialRows: number;
  billingRows: number;
  /** What --execute would do. */
  action: "revoke-comp" | "grant-comp" | "start-trial" | "nothing";
  /** With `start-trial`: the trial's length in days; null otherwise. */
  trialDays: number | null;
  refusal: string | null;
};

const BILLING_REFUSAL =
  "This account has a billing record. This tool never touches billing; use a test account created by this tool.";

export async function planAccess(
  db: Db,
  userId: string,
  target: AccessTarget,
  now = new Date(),
  opts: { trialDays?: number } = {},
): Promise<AccessPlan> {
  const [activeComps, trials, trialRows, billingRows] = await Promise.all([
    db.entitlement.count({
      where: {
        userId,
        source: "comp",
        revokedAt: null,
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
    }),
    db.entitlement.count({
      where: {
        userId,
        source: "trial",
        revokedAt: null,
        endsAt: { gt: now },
      },
    }),
    db.entitlement.count({ where: { userId, source: "trial" } }),
    db.billingAccount.count({ where: { userId } }),
  ]);
  const base = {
    activeComps,
    activeTrial: trials > 0,
    trialRows,
    billingRows,
  };
  if (target === "trial") {
    const days = opts.trialDays;
    if (days === undefined || !Number.isInteger(days) || days < 1) {
      throw new Error("A trial needs a whole number of days, 1 or more.");
    }
    return {
      ...base,
      action: "start-trial",
      trialDays: days,
      refusal:
        trialRows > 0
          ? "This account already has a trial (one per account), so another can't be started. Use a new test account created by this tool."
          : billingRows > 0
            ? BILLING_REFUSAL
            : null,
    };
  }
  const refusal =
    trials > 0
      ? "This account has an active trial, so switching comp would not change its plan. Use a test account created by this tool."
      : billingRows > 0
        ? BILLING_REFUSAL
        : null;
  const action =
    target === "free"
      ? activeComps > 0
        ? "revoke-comp"
        : "nothing"
      : activeComps > 0
        ? "nothing"
        : "grant-comp";
  return { ...base, action, trialDays: null, refusal };
}

/** Apply the plan in one transaction; returns what was done. */
export async function executeAccess(
  db: Db,
  userId: string,
  plan: AccessPlan,
  now = new Date(),
): Promise<AccessPlan["action"]> {
  if (plan.refusal) throw new Error(plan.refusal);
  if (plan.action === "nothing") return "nothing";
  if (plan.action === "start-trial" && !plan.trialDays) {
    throw new Error("A trial needs its length in days.");
  }
  await db.$transaction(async (tx) => {
    if (plan.action === "revoke-comp" || plan.action === "start-trial") {
      // The trial must be the only source of Pro, or the plan would read
      // "complimentary" (comp outranks a trial in the display state).
      await tx.entitlement.updateMany({
        where: { userId, source: "comp", revokedAt: null },
        data: { revokedAt: now },
      });
    }
    if (plan.action === "start-trial") {
      // Exactly the row signup writes (src/lib/data/account.ts), with the
      // chosen length instead of the full trial.
      await tx.entitlement.create({
        data: {
          userId,
          source: "trial",
          plan: "pro",
          startedAt: now,
          endsAt: new Date(now.getTime() + plan.trialDays! * DAY_MS),
        },
      });
    } else if (plan.action === "grant-comp") {
      await tx.entitlement.create({
        data: {
          userId,
          source: "comp",
          plan: "pro",
          startedAt: now,
          endsAt: null,
          compReason: "tester",
          compNote:
            "Development test account: Pro switched on (dev:test-account --access pro)",
        },
      });
    }
  });
  return plan.action;
}
