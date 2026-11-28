import type { CalendarEntryDto, HistoryWeekView } from "../contracts/history";

/**
 * THE one flattening of a History week into dates (Pitch 26, spec RD-16).
 * The server's month read builds each History week with the list's own
 * builders and passes it through this function, so a calendar date holds
 * exactly the rows the list shows for it: the same names, states, and
 * logged-workout ids, in the list's order (planned days, then Wing-It
 * workouts, then cardio — web `groupByDay`, native `historyRows`).
 *
 * Context fields the week doesn't carry (gymName, exerciseCount) are null
 * here; the server adds them afterwards without changing an entry's identity.
 */
export function weekEntriesByDate(
  view: HistoryWeekView,
): Map<string, CalendarEntryDto[]> {
  const byDate = new Map<string, CalendarEntryDto[]>();
  const push = (dateIso: string, entry: CalendarEntryDto) => {
    const list = byDate.get(dateIso);
    if (list) list.push(entry);
    else byDate.set(dateIso, [entry]);
  };
  if (view.kind === "active") {
    const lifting = new Map<string, CalendarEntryDto[]>();
    const lift = (dateIso: string, entry: CalendarEntryDto) => {
      const list = lifting.get(dateIso);
      if (list) list.push(entry);
      else lifting.set(dateIso, [entry]);
    };
    for (const d of view.days) {
      lift(d.dateIso, {
        type: "workout",
        loggedSessionId: d.loggedSessionId,
        sessionName: d.sessionName,
        kind: "planned",
        state: d.state,
        blockName: view.blockName,
        gymName: null,
        exerciseCount: null,
      });
    }
    for (const w of view.wingItWorkouts ?? []) {
      lift(w.dateIso, {
        type: "workout",
        loggedSessionId: w.loggedSessionId,
        sessionName: w.sessionName,
        kind: "wing_it",
        state: w.state,
        blockName: null,
        gymName: null,
        exerciseCount: null,
      });
    }
    for (const [dateIso, entries] of lifting)
      for (const e of entries) push(dateIso, e);
    for (const c of view.cardio) {
      const shown = c.log ?? c.planned;
      push(c.dateIso, {
        type: "cardio",
        cardioLogId: c.log?.id ?? null,
        activity: shown.type,
        durationMin: shown.durationMin,
        state: c.state,
      });
    }
  } else {
    for (const day of view.days) {
      for (const w of day.workouts) {
        const kind = w.kind ?? "planned";
        push(day.dateIso, {
          type: "workout",
          loggedSessionId: w.loggedSessionId,
          sessionName: w.sessionName,
          kind,
          state: w.state,
          blockName: kind === "planned" && w.name ? w.name : null,
          gymName: null,
          exerciseCount: null,
        });
      }
      for (const c of day.cardio) {
        push(day.dateIso, {
          type: "cardio",
          cardioLogId: c.cardioLogId,
          activity: c.type,
          durationMin: c.durationMin,
          state: "complete",
        });
      }
    }
  }
  return byDate;
}
