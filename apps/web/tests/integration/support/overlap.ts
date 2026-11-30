import type { Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import { getTestPrisma } from "./db";

/**
 * Deterministic overlap of two writes (OVE-220; reused for the schedule
 * serialization tests). Polling the clock can't prove two requests overlapped;
 * this holds the first write's transaction OPEN and watches Postgres for the
 * second one waiting on a lock.
 */

/** Is any connection to this test database waiting on a lock right now? */
export async function someoneWaitsOnALock(): Promise<boolean> {
  const rows = await getTestPrisma().$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'`;
  return (rows[0]?.n ?? 0) > 0;
}

export type Overlap =
  | { ok: true; waited: boolean; settledWhileOpen: boolean }
  | { ok: false; error: unknown; waited: boolean; settledWhileOpen: boolean };

/**
 * Run `first` inside one of `account`'s transactions that stays open while
 * `second` is sent. It is released as soon as `second` either settles (it
 * didn't wait: no serialization) or is SEEN waiting on a lock in Postgres (it
 * did), or after 10 s. Returns how `second` settled, whether it was seen
 * waiting on a lock, and whether it settled while `first` was still open.
 */
export async function overlapWrites(
  account: Account,
  first: (tx: AccountTx) => Promise<unknown>,
  second: () => Promise<unknown>,
): Promise<Overlap> {
  let release!: () => void;
  const held = new Promise<void>((r) => {
    release = r;
  });
  let ready!: () => void;
  const firstDone = new Promise<void>((r) => {
    ready = r;
  });
  const firstTx = account.db.$transaction(
    async (tx) => {
      try {
        await first(tx);
      } finally {
        // Even if `first` throws, so its error surfaces below.
        ready();
      }
      await held;
    },
    { timeout: 30_000 },
  );
  await firstDone;
  let settled = false;
  const outcome = second().then(
    () => {
      settled = true;
      return { ok: true as const };
    },
    (error: unknown) => {
      settled = true;
      return { ok: false as const, error };
    },
  );
  let waited = false;
  const deadline = Date.now() + 10_000;
  while (!settled && !waited && Date.now() < deadline) {
    waited = await someoneWaitsOnALock();
    if (!waited) await new Promise((r) => setTimeout(r, 25));
  }
  const settledWhileOpen = settled;
  release();
  await firstTx;
  return { ...(await outcome), waited, settledWhileOpen };
}

/** "ok", or the DomainError code the second write was refused with. */
export const outcomeCode = (r: { ok: boolean; error?: unknown }) =>
  r.ok ? "ok" : (r.error as { code?: string }).code;
