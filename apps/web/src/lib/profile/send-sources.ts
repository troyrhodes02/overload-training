import "server-only";
import type { Account } from "@/lib/data/account";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { getMesocycleWeek, listMesocyclesForHome } from "@/lib/plan/queries";
import type { WorkoutShareKindValue } from "@overload/shared/enums";
import type { HistoryMonthDto } from "@overload/shared/contracts/history";
import type { SessionSummaryDto } from "@overload/shared/contracts/plan";
import { blockMetaLine, orderBlocks } from "@overload/shared/profile/blocks";
import { formatPlanDate, todayIso } from "@overload/shared/plan/calendar";
import { plural } from "@overload/shared/words";

/** One thing the lifter can send from a friend's profile (design §6.10). */
export type SendSourceItem = {
  /** The shipped invitation kind it is sent as. */
  kind: WorkoutShareKindValue;
  /** The acting account's own session, logged workout or block id. */
  sourceId: string;
  title: string;
  subtitle: string;
};

/** The send picker's three sections; an empty one is omitted by the UI. */
export type SendSources = {
  /** The active block's sessions, sent as a workout (template). */
  thisBlock: SendSourceItem[];
  /** Finished workouts of this and last month, newest first, sent as the structure. */
  recent: SendSourceItem[];
  /** Active, draft and archived blocks, sent as a block. */
  blocks: SendSourceItem[];
};

/** At most ten recent workouts (design §6.10). */
export const RECENT_SEND_MAX = 10;

/**
 * Overload 2.0 B — the send picker's sources (spec §8.4; RD-B-16, RD-B-42,
 * RD-B-51). Owner-only: every item comes from a shipped read of the acting
 * account's own rows (the plan library, the active block's week and the
 * History month). It never reads anything about the recipient, so the list
 * is the same for every person the lifter can open: whether that person
 * accepts workouts shows only as the shipped refusal after a send. Sending
 * goes through the unchanged `sendInvitation`, which re-reads the chosen
 * source through the sender's scoped client.
 */
export async function listSendSources(account: Account): Promise<SendSources> {
  const today = todayIso(account.timeZone);
  const [home, thisMonth] = await Promise.all([
    listMesocyclesForHome(account),
    getHistoryMonth(account),
  ]);
  const [activeWeek, lastMonth] = await Promise.all([
    home.active ? getMesocycleWeek(account, home.active.id) : null,
    // prevMonth is null when the account has no earlier history, so the
    // clamp to the first month never reads this month twice.
    thisMonth.prevMonth ? getHistoryMonth(account, thisMonth.prevMonth) : null,
  ]);

  // Scheduled days Monday → Sunday, then the unscheduled sessions. A session
  // with no exercises can't be sent (the shipped snapshot refuses it), so it
  // is not offered (RD-B-60).
  const sessions: SessionSummaryDto[] = activeWeek
    ? [
        ...activeWeek.week.filter((s): s is SessionSummaryDto => s !== null),
        ...activeWeek.unscheduled,
      ]
    : [];
  const thisBlock = sessions
    .filter((s) => s.exerciseCount > 0)
    .map((s) => ({
      kind: "template" as const,
      sourceId: s.id,
      title: s.name,
      subtitle: plural(s.exerciseCount, "exercise", "exercises"),
    }));

  const recent = finishedWorkouts([thisMonth, lastMonth])
    .slice(0, RECENT_SEND_MAX)
    .map((w) => ({
      kind: "structure" as const,
      sourceId: w.loggedSessionId,
      title: w.sessionName,
      subtitle: formatPlanDate(w.dateIso),
    }));

  const blocks = orderBlocks({
    today,
    active: home.active,
    drafts: home.drafts,
    archived: home.previous,
  }).map((b) => ({
    kind: "block" as const,
    sourceId: b.id,
    title: b.name,
    subtitle: blockMetaLine(b, today, undefined),
  }));

  return { thisBlock, recent, blocks };
}

/** The months' finished workouts, newest first, each once. */
function finishedWorkouts(months: (HistoryMonthDto | null)[]): {
  loggedSessionId: string;
  sessionName: string;
  dateIso: string;
}[] {
  const seen = new Set<string>();
  const out: {
    loggedSessionId: string;
    sessionName: string;
    dateIso: string;
  }[] = [];
  for (const m of months) {
    if (!m) continue;
    for (const day of m.days) {
      for (const e of day.entries) {
        if (e.type !== "workout" || e.loggedSessionId === null) continue;
        if (e.state !== "complete" || seen.has(e.loggedSessionId)) continue;
        seen.add(e.loggedSessionId);
        out.push({
          loggedSessionId: e.loggedSessionId,
          sessionName: e.sessionName,
          dateIso: day.dateIso,
        });
      }
    }
  }
  // Stable: within a date, the calendar's own order is kept.
  return out.sort((a, b) =>
    a.dateIso === b.dateIso ? 0 : a.dateIso < b.dateIso ? 1 : -1,
  );
}
