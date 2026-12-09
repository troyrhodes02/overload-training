import type {
  HistoryRowFactsDto,
  HistoryWeekDto,
} from "@overload/shared/contracts/history";
import type { CardioOccurrenceDto } from "@overload/shared/contracts/cardio";
import type { WeekDayState } from "@overload/shared/contracts/logging";
import { HISTORY_STATE_LABEL } from "@overload/shared/history/calendar";
import {
  historyRowChip,
  historyRowMeta,
  NEW_BEST_COPY,
  spokenDay,
} from "@overload/shared/progression/logged-exercise-list";

/**
 * One History week as Layered rows (A4 design.md §6 H1): newest date first,
 * and within a day its lifting rows (planned, then Wing-It) before its
 * cardio, as the shipped list orders a day. Pure; the server sent every
 * value, including the optional row facts (absent from an older server).
 */
export type WeekRow =
  | {
      kind: "workout";
      key: string;
      dateIso: string;
      firstOfDay: boolean;
      name: string;
      state: WeekDayState;
      loggedSessionId: string | null;
      isToday: boolean;
      meta: string | null;
      chip: string | null;
      newBest: boolean;
      openable: boolean;
      spoken: string;
    }
  | {
      kind: "cardio";
      key: string;
      dateIso: string;
      firstOfDay: boolean;
      /** Active-week cardio keeps its log and correct controls. */
      entry: CardioOccurrenceDto | null;
      type: string;
      durationMin: number;
    };

type Lifting = {
  dateIso: string;
  name: string;
  state: WeekDayState;
  loggedSessionId: string | null;
};

export function weekRows(week: HistoryWeekDto, todayIso: string): WeekRow[] {
  const facts = week.rowFacts ?? {};
  const byDay = new Map<
    string,
    {
      lifting: Lifting[];
      cardio: {
        entry: CardioOccurrenceDto | null;
        type: string;
        min: number;
      }[];
    }
  >();
  const day = (iso: string) => {
    let d = byDay.get(iso);
    if (!d) {
      d = { lifting: [], cardio: [] };
      byDay.set(iso, d);
    }
    return d;
  };
  const view = week.view;
  if (view.kind === "active") {
    for (const d of view.days) {
      day(d.dateIso).lifting.push({
        dateIso: d.dateIso,
        name: d.sessionName,
        state: d.state,
        loggedSessionId: d.loggedSessionId,
      });
    }
    for (const w of view.wingItWorkouts ?? []) {
      day(w.dateIso).lifting.push({
        dateIso: w.dateIso,
        name: w.sessionName,
        state: w.state,
        loggedSessionId: w.loggedSessionId,
      });
    }
    for (const c of view.cardio) {
      const shown = c.log ?? c.planned;
      day(c.dateIso).cardio.push({
        entry: c,
        type: shown.type,
        min: shown.durationMin,
      });
    }
  } else {
    for (const d of view.days) {
      for (const w of d.workouts) {
        day(d.dateIso).lifting.push({
          dateIso: d.dateIso,
          name: w.sessionName,
          state: w.state,
          loggedSessionId: w.loggedSessionId,
        });
      }
      for (const c of d.cardio) {
        day(d.dateIso).cardio.push({
          entry: null,
          type: c.type,
          min: c.durationMin,
        });
      }
    }
  }

  const rows: WeekRow[] = [];
  const dates = [...byDay.keys()].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  for (const dateIso of dates) {
    const d = byDay.get(dateIso)!;
    let first = true;
    d.lifting.forEach((l, i) => {
      const isToday = dateIso === todayIso;
      const f: HistoryRowFactsDto | undefined = l.loggedSessionId
        ? facts[l.loggedSessionId]
        : undefined;
      const meta = historyRowMeta({ state: l.state, facts: f, isToday });
      const chipState = historyRowChip(l.state, isToday);
      const chip = chipState ? HISTORY_STATE_LABEL[chipState] : null;
      const newBest = f?.newBest === true;
      const openable =
        l.loggedSessionId !== null &&
        (l.state === "complete" || l.state === "in_progress");
      rows.push({
        kind: "workout",
        key: `${dateIso}-w-${l.loggedSessionId ?? i}`,
        dateIso,
        firstOfDay: first,
        name: l.name,
        state: l.state,
        loggedSessionId: l.loggedSessionId,
        isToday,
        meta,
        chip,
        newBest,
        openable,
        spoken: [
          l.name,
          spokenDay(dateIso),
          meta?.replace(/ · /g, ", "),
          chip,
          newBest ? NEW_BEST_COPY.spoken : null,
        ]
          .filter(Boolean)
          .join(", "),
      });
      first = false;
    });
    d.cardio.forEach((c, i) => {
      rows.push({
        kind: "cardio",
        key: `${dateIso}-c-${i}`,
        dateIso,
        firstOfDay: first,
        entry: c.entry,
        type: c.type,
        durationMin: c.min,
      });
      first = false;
    });
  }
  return rows;
}

/** The most recent finished workout of a week: the desktop detail's default. */
export function latestFinished(rows: WeekRow[]): string | null {
  for (const r of rows) {
    if (r.kind === "workout" && r.state === "complete" && r.loggedSessionId) {
      return r.loggedSessionId;
    }
  }
  return null;
}
