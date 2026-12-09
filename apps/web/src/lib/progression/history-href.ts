/**
 * Where an exercise's history lives (a web route, so it stayed in the web when
 * history-format.ts moved to the shared package in Pitch 21b). A machine or
 * cable opens on the scope it was trained in — its gym, or the legacy "no gym
 * recorded" rows (`none`) — because its history is kept per gym (Exercise
 * History & PR Intelligence R5); anything else has one history and needs no
 * scope.
 *
 * Overload 2.0 A4 (spec §6.5, RD-A4-11): the page's home is History →
 * Exercises, `/history/exercises/{id}`. The Plan library's exercise detail
 * keeps `/exercises/{id}` (`exerciseLibraryHref`); both render one page. The
 * iPhone parses only `?gym=` from this href, so every installed app keeps
 * working.
 */
export function exerciseHistoryHref(
  exerciseId: string,
  machine: { gymId: string | null } | null = null,
): string {
  return withScope(`/history/exercises/${exerciseId}`, machine);
}

/** The same page under Plan → Exercises (the library's own link). */
export function exerciseLibraryHref(
  exerciseId: string,
  machine: { gymId: string | null } | null = null,
): string {
  return withScope(`/exercises/${exerciseId}`, machine);
}

function withScope(
  path: string,
  machine: { gymId: string | null } | null,
): string {
  return machine ? `${path}?gym=${machine.gymId ?? "none"}` : path;
}
