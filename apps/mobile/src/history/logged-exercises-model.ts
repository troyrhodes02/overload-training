import type { LoggedExerciseListDto } from "@overload/shared/contracts/exercise-history";

/**
 * History → Exercises when its latest read failed or is waiting for a
 * connection (Overload 2.0 A6 spec §6.3, §9.1; RD-A6-42). Pure, no I/O.
 *
 * The cached list itself is Free (names, last-done facts, New best, the
 * archived mark), so it stays. The Pro parts do not: `calls` is removed, so
 * no row has a tag, and `locked` is cleared, so no Pro note shows. Every row
 * is kept, in the server's order. The screen shows the `listCalls` line in
 * the note's place instead.
 */
export function withoutCalls(
  data: LoggedExerciseListDto,
): LoggedExerciseListDto {
  return { exercises: data.exercises, locked: null };
}

/** The list's read could not answer: failed, or waiting for a connection. */
export function listReadUnconfirmed(read: {
  isError: boolean;
  isPaused: boolean;
}): boolean {
  return read.isError || read.isPaused;
}
