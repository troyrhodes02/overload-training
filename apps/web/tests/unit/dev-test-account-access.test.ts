/**
 * Overload 2.0 A6 (spec §14, RD-A6-34): the dev test account's plan switch,
 * `--access trial` with the shipped `free` and `pro`, over an in-memory
 * stand-in for the two tables it reads (no database). What it would do, what
 * it refuses, that it writes in one transaction, and that the account then
 * reads "Pro — trial · 9 days left" through the real resolver and the shared
 * plan words. The command's target guards still refuse Production with the
 * new flags.
 */
import fs from "node:fs";
import path from "node:path";
import type { BillingAccount, Entitlement } from "@prisma/client";
import { billingCopy } from "@overload/shared/billing/copy";
import { TRIAL_DURATION_DAYS } from "@overload/shared/billing/plans";
import { computeEntitlement } from "@/lib/entitlements/resolve";
import {
  executeAccess,
  planAccess,
} from "../../scripts/dev-test-account/access";
import {
  DEFAULT_TRIAL_DAYS,
  MAX_TRIAL_DAYS,
} from "../../scripts/dev-test-account/profiles";
import { guardProvisionTarget } from "../../scripts/operator/provision-dev-test-user/cli";
import { DEV_PROJECT_REF } from "../../scripts/operator/provision-dev-test-user/provision";
import {
  TargetRefused,
  assertOperatorTarget,
} from "../../scripts/operator/target-identity";

const USER = "00000000-0000-4000-8000-0000000000a6";
const OTHER = "00000000-0000-4000-8000-0000000000b6";
const NOW = new Date("2026-12-10T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

type Row = Pick<
  Entitlement,
  | "userId"
  | "source"
  | "plan"
  | "startedAt"
  | "endsAt"
  | "revokedAt"
  | "compReason"
  | "compNote"
>;

/** The `where` shapes access.ts uses, and nothing more. */
type Where = {
  userId?: string;
  source?: string;
  revokedAt?: null;
  endsAt?: { gt: Date } | null;
  OR?: Where[];
};
function matches(row: Row, w: Where): boolean {
  if (w.userId !== undefined && row.userId !== w.userId) return false;
  if (w.source !== undefined && row.source !== w.source) return false;
  if ("revokedAt" in w && row.revokedAt !== null) return false;
  if (w.endsAt && !(row.endsAt !== null && row.endsAt > w.endsAt.gt))
    return false;
  if (
    w.OR &&
    !w.OR.some((o) =>
      o.endsAt === null ? row.endsAt === null : matches(row, o),
    )
  )
    return false;
  return true;
}

/**
 * The two tables, with the migration's one-trial-per-account index, and a
 * transaction that keeps nothing of a callback that throws.
 */
function fakeDb(rows: Row[], billing: Pick<BillingAccount, "userId">[] = []) {
  let failCreate = false;
  const entitlement = {
    count: jest.fn(
      async ({ where }: { where: Where }) =>
        rows.filter((r) => matches(r, where)).length,
    ),
    updateMany: jest.fn(
      async ({ where, data }: { where: Where; data: Partial<Row> }) => {
        const hit = rows.filter((r) => matches(r, where));
        for (const r of hit) Object.assign(r, data);
        return { count: hit.length };
      },
    ),
    create: jest.fn(async ({ data }: { data: Partial<Row> }) => {
      if (failCreate) throw new Error("write failed");
      const row: Row = {
        revokedAt: null,
        compReason: null,
        compNote: null,
        endsAt: null,
        plan: "pro",
        ...data,
      } as Row;
      if (
        row.source === "trial" &&
        rows.some((r) => r.userId === row.userId && r.source === "trial")
      ) {
        throw new Error("entitlements_one_trial_per_account");
      }
      rows.push(row);
      return row;
    }),
  };
  const db: {
    entitlement: typeof entitlement;
    billingAccount: { count: jest.Mock };
    $transaction: jest.Mock;
  } = {
    entitlement,
    billingAccount: {
      count: jest.fn(
        async ({ where }: { where: { userId: string } }) =>
          billing.filter((b) => b.userId === where.userId).length,
      ),
    },
    $transaction: jest.fn(
      async (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => {
        const snapshot = rows.map((r) => ({ ...r }));
        try {
          return await fn(db);
        } catch (error) {
          rows.splice(0, rows.length, ...snapshot);
          throw error;
        }
      },
    ),
  };
  return {
    db: db as unknown as Parameters<typeof planAccess>[0],
    raw: db,
    rows,
    failNextCreate: () => {
      failCreate = true;
    },
  };
}

/** A tool-made account: one open comp row (reason "tester"), no trial. */
const comp = (userId = USER): Row => ({
  userId,
  source: "comp",
  plan: "pro",
  startedAt: new Date(NOW.getTime() - 3 * DAY),
  endsAt: null,
  revokedAt: null,
  compReason: "tester",
  compNote: "Development test account",
});

const trialRow = (over: Partial<Row> = {}): Row => ({
  userId: USER,
  source: "trial",
  plan: "pro",
  startedAt: new Date(NOW.getTime() - 20 * DAY),
  endsAt: new Date(NOW.getTime() - 6 * DAY),
  revokedAt: null,
  compReason: null,
  compNote: null,
  ...over,
});

/** How the account's plan reads after the switch, through the real rules. */
const label = (rows: Row[], at = NOW) => {
  const resolved = computeEntitlement(
    rows.filter((r) => r.userId === USER) as Entitlement[],
    null,
    at,
  );
  return {
    displayState: resolved.displayState,
    label: billingCopy(resolved.displayState, {
      trialDaysLeft: resolved.trialDaysLeft,
      endsOn: null,
    }).label,
  };
};

describe("--access trial: what it would do (RD-A6-34)", () => {
  it("plans to end the comp and start a trial of the given length", async () => {
    const { db, rows } = fakeDb([comp()]);
    const plan = await planAccess(db, USER, "trial", NOW, { trialDays: 9 });
    expect(plan).toEqual({
      activeComps: 1,
      activeTrial: false,
      trialRows: 0,
      billingRows: 0,
      action: "start-trial",
      trialDays: 9,
      refusal: null,
    });
    // Planning writes nothing.
    expect(rows).toEqual([comp()]);
  });

  it("needs a whole number of days", async () => {
    const { db } = fakeDb([comp()]);
    for (const trialDays of [undefined, 0, -1, 2.5, Number.NaN]) {
      await expect(
        planAccess(db, USER, "trial", NOW, { trialDays }),
      ).rejects.toThrow(/whole number of days/);
    }
  });

  it("refuses an account that already has a trial of any kind (one per account)", async () => {
    for (const existing of [
      trialRow({ endsAt: new Date(NOW.getTime() + 5 * DAY) }), // active
      trialRow(), // ended
      trialRow({ revokedAt: new Date(NOW.getTime() - 7 * DAY) }), // revoked
    ]) {
      const { db, rows } = fakeDb([comp(), existing]);
      const plan = await planAccess(db, USER, "trial", NOW, { trialDays: 9 });
      expect(plan.trialRows).toBe(1);
      expect(plan.refusal).toMatch(/already has a trial/);
      await expect(executeAccess(db, USER, plan, NOW)).rejects.toThrow(
        /already has a trial/,
      );
      // Nothing was written.
      expect(rows).toEqual([comp(), existing]);
    }
  });

  it("refuses an account with a billing record: only Stripe webhooks write it", async () => {
    const { db, rows, raw } = fakeDb([comp()], [{ userId: USER }]);
    const plan = await planAccess(db, USER, "trial", NOW, { trialDays: 9 });
    expect(plan.refusal).toMatch(/billing record/);
    await expect(executeAccess(db, USER, plan, NOW)).rejects.toThrow(
      /billing record/,
    );
    expect(raw.$transaction).not.toHaveBeenCalled();
    expect(rows).toEqual([comp()]);
  });

  it("reads only the named account: another account's trial or billing changes nothing", async () => {
    const { db } = fakeDb(
      [comp(), comp(OTHER), { ...trialRow(), userId: OTHER }],
      [{ userId: OTHER }],
    );
    const plan = await planAccess(db, USER, "trial", NOW, { trialDays: 9 });
    expect(plan.refusal).toBeNull();
    expect(plan.activeComps).toBe(1);
  });
});

describe("--access trial: what --execute does", () => {
  it("ends the comp (never deletes it) and adds one trial row, in one transaction", async () => {
    const { db, rows, raw } = fakeDb([comp(), comp(OTHER)]);
    const plan = await planAccess(db, USER, "trial", NOW, { trialDays: 9 });
    expect(await executeAccess(db, USER, plan, NOW)).toBe("start-trial");
    expect(raw.$transaction).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([
      { ...comp(), revokedAt: NOW },
      comp(OTHER),
      {
        userId: USER,
        source: "trial",
        plan: "pro",
        startedAt: NOW,
        endsAt: new Date(NOW.getTime() + 9 * DAY),
        revokedAt: null,
        compReason: null,
        compNote: null,
      },
    ]);
    // Only this account's comp was ended.
    expect(raw.entitlement.updateMany).toHaveBeenCalledWith({
      where: { userId: USER, source: "comp", revokedAt: null },
      data: { revokedAt: NOW },
    });
  });

  it("the account then reads 'Pro — trial · 9 days left', as the boards draw it", async () => {
    const { db, rows } = fakeDb([comp()]);
    expect(label(rows)).toEqual({
      displayState: "comp",
      label: "Pro — complimentary",
    });
    await executeAccess(
      db,
      USER,
      await planAccess(db, USER, "trial", NOW, {
        trialDays: DEFAULT_TRIAL_DAYS,
      }),
      NOW,
    );
    expect(label(rows)).toEqual({
      displayState: "trial",
      label: "Pro — trial · 9 days left",
    });
    // A minute later the label still counts 9 (whole days, rounded up).
    expect(label(rows, new Date(NOW.getTime() + 60_000)).label).toBe(
      "Pro — trial · 9 days left",
    );
    // When the trial ends, the account is Free: nothing else gives it Pro.
    expect(label(rows, new Date(NOW.getTime() + 9 * DAY)).displayState).toBe(
      "free",
    );
  });

  it("a one-day trial counts 1 day left; an account with no comp just gains the trial", async () => {
    const { db, rows, raw } = fakeDb([]);
    const plan = await planAccess(db, USER, "trial", NOW, { trialDays: 1 });
    expect(plan.activeComps).toBe(0);
    await executeAccess(db, USER, plan, NOW);
    expect(label(rows).label).toBe("Pro — trial · 1 days left");
    expect(raw.entitlement.create).toHaveBeenCalledTimes(1);
  });

  it("a failed trial write leaves the comp as it was (nothing partial)", async () => {
    const { db, rows, failNextCreate } = fakeDb([comp()]);
    const plan = await planAccess(db, USER, "trial", NOW, { trialDays: 9 });
    failNextCreate();
    await expect(executeAccess(db, USER, plan, NOW)).rejects.toThrow(
      /write failed/,
    );
    expect(rows).toEqual([comp()]);
  });

  it("a second run is refused, and the one-trial index backs it", async () => {
    const { db } = fakeDb([comp()]);
    const first = await planAccess(db, USER, "trial", NOW, { trialDays: 9 });
    await executeAccess(db, USER, first, NOW);
    const again = await planAccess(db, USER, "trial", NOW, { trialDays: 9 });
    expect(again.refusal).toMatch(/already has a trial/);
    // Even a stale plan that skipped the check can't add a second trial.
    await expect(executeAccess(db, USER, first, NOW)).rejects.toThrow(
      /one_trial_per_account/,
    );
  });

  it("refuses a start-trial plan with no length", async () => {
    const { db, raw } = fakeDb([comp()]);
    const plan = await planAccess(db, USER, "trial", NOW, { trialDays: 9 });
    await expect(
      executeAccess(db, USER, { ...plan, trialDays: null }, NOW),
    ).rejects.toThrow(/length in days/);
    expect(raw.$transaction).not.toHaveBeenCalled();
  });
});

describe("--access free and pro are unchanged", () => {
  it("free ends the comp; pro grants a new one; both say nothing about a trial", async () => {
    const { db, rows } = fakeDb([comp()]);
    const toFree = await planAccess(db, USER, "free", NOW);
    expect(toFree).toMatchObject({
      action: "revoke-comp",
      trialDays: null,
      refusal: null,
    });
    await executeAccess(db, USER, toFree, NOW);
    expect(label(rows).displayState).toBe("free");
    const toPro = await planAccess(db, USER, "pro", NOW);
    expect(toPro.action).toBe("grant-comp");
    await executeAccess(db, USER, toPro, NOW);
    expect(label(rows).displayState).toBe("comp");
  });

  it("still refuse an active trial (comp would not change the plan), but not an ended one", async () => {
    const active = fakeDb([
      comp(),
      trialRow({ endsAt: new Date(NOW.getTime() + 5 * DAY) }),
    ]);
    for (const target of ["free", "pro"] as const) {
      expect((await planAccess(active.db, USER, target, NOW)).refusal).toMatch(
        /active trial/,
      );
    }
    const ended = fakeDb([comp(), trialRow()]);
    expect((await planAccess(ended.db, USER, "free", NOW)).refusal).toBeNull();
  });
});

describe("the switch's own writes", () => {
  it("touch only Entitlement rows: never the billing mirror, never a delete, never Stripe", () => {
    const src = fs
      .readFileSync(
        path.resolve(__dirname, "../../scripts/dev-test-account/access.ts"),
        "utf8",
      )
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1");
    expect(src).not.toMatch(/billingAccount\.(create|update|upsert|delete)/);
    expect(src).not.toMatch(/\.delete(Many)?\(|\$executeRaw|\$queryRaw/);
    expect(src).not.toMatch(/["']stripe["']|\bstripe\./i);
    expect(src).not.toMatch(/process\.env/);
  });
});

describe("the trial's length", () => {
  it("defaults to the boards' 9 days and is at most the real trial", () => {
    expect(DEFAULT_TRIAL_DAYS).toBe(9);
    expect(MAX_TRIAL_DAYS).toBe(TRIAL_DURATION_DAYS);
    expect(MAX_TRIAL_DAYS).toBe(14);
  });
});

describe("the target guards still refuse Production (unchanged by A6)", () => {
  const PROD = "ycxvdiklpefyhdclxyau";
  const POOLER = "aws-0-us-east-1.pooler.supabase.com";
  const jwt = (ref: string) =>
    `h.${Buffer.from(JSON.stringify({ ref, role: "service_role" })).toString("base64url")}.s`;
  const envFor = (ref: string) => ({
    DATABASE_URL: `postgresql://postgres.${ref}:pw@${POOLER}:6543/postgres`,
    DIRECT_URL: `postgresql://postgres.${ref}:pw@${POOLER}:5432/postgres`,
    NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co`,
    SUPABASE_SERVICE_ROLE_KEY: jwt(ref),
  });

  it("the command's two guards refuse a Production target for --access trial, with any confirmation", () => {
    for (const confirmRef of [undefined, PROD, DEV_PROJECT_REF]) {
      expect(() =>
        assertOperatorTarget({
          env: envFor(PROD),
          uses: ["DATABASE_URL", "DIRECT_URL", "NEXT_PUBLIC_SUPABASE_URL"],
          confirmRef,
          production: "refuse",
          allowLocal: false,
        }),
      ).toThrow(TargetRefused);
      expect(() => guardProvisionTarget(envFor(PROD), { confirmRef })).toThrow(
        TargetRefused,
      );
    }
  });

  it("a development target with a Production service-role key is refused", () => {
    expect(() =>
      guardProvisionTarget(
        { ...envFor(DEV_PROJECT_REF), SUPABASE_SERVICE_ROLE_KEY: jwt(PROD) },
        { confirmRef: DEV_PROJECT_REF },
      ),
    ).toThrow(/PRODUCTION/);
  });
});
