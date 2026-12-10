/**
 * Pins `Date` (and only `Date`) to `at`, then lets it run on in real time, so
 * a write the code stamps "now" lands where a test needs it whatever today's
 * date is. Timers, microtasks and the database are untouched. Undo with
 * `jest.useRealTimers()`.
 *
 * Overload 2.0 A5 (OVE-366): the invitation's cutover is a release-note date
 * that is re-dated at Production, so its tests never rely on "now" being on
 * either side of it.
 */
export function pinDateTo(at: Date): void {
  jest.useFakeTimers({
    now: at,
    advanceTimers: true,
    doNotFake: [
      "hrtime",
      "nextTick",
      "performance",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "requestIdleCallback",
      "cancelIdleCallback",
      "setImmediate",
      "clearImmediate",
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
    ],
  });
}
