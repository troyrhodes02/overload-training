import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { resolveRequestEntitlement } from "@/lib/entitlements/resolve";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";

/**
 * GET /api/mobile/v1/history/exercises (Overload 2.0 A4 spec §6.2): every
 * lift the account has logged, for History → Exercises. Owner-only and
 * computed on read. The Pro call tags come from the gated
 * `getExerciseListCalls`; a Free account's body has no `calls` field. This
 * static segment takes precedence over `history/[loggedSessionId]`.
 */
export const GET = mobileRoute(async ({ account }) =>
  apiJson(
    await listLoggedExercises(account, {
      entitlement: await resolveRequestEntitlement(account),
    }),
  ),
);
