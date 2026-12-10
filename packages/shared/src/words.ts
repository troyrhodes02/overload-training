/**
 * Small shared word helpers. Pure; no locale beyond English counts.
 */

/** "1 set", "0 sets", "14 sets": the count with its singular only at 1. */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
