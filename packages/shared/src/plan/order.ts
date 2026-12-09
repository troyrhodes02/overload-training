/**
 * Overload 2.0 A4b — the absolute order of a session's planned exercises
 * (spec §9.4, RD-3). The app computes the next whole order with
 * `moveInOrder` and sends it; the server checks it is exactly the session's
 * current slots (`sameMembers`) before writing it, so a retry is safe and a
 * stale list is refused instead of half-applied.
 *
 * Pure module: no Prisma import.
 */

/**
 * `ids` with `id` swapped with its neighbor in `direction`. The same array
 * (not a copy) when the move is impossible: `id` is first and moves up, is
 * last and moves down, or isn't in the list.
 */
export function moveInOrder(
  ids: readonly string[],
  id: string,
  direction: "up" | "down",
): string[] {
  const i = ids.indexOf(id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return ids as string[];
  const next = [...ids];
  next[i] = ids[j];
  next[j] = ids[i];
  return next;
}

/**
 * Whether `a` and `b` hold exactly the same ids, each as many times, in any
 * order: `b` is a permutation of `a`.
 */
export function sameMembers(
  a: readonly string[],
  b: readonly string[],
): boolean {
  if (a.length !== b.length) return false;
  const counts = new Map<string, number>();
  for (const id of a) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const id of b) {
    const n = counts.get(id);
    if (!n) return false;
    counts.set(id, n - 1);
  }
  return true;
}
