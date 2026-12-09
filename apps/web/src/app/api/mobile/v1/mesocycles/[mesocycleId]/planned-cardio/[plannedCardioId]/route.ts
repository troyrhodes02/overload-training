import { mobileRoute } from "@/lib/api/mobile/pipeline";
import {
  removePlannedCardioFromRequest,
  updatePlannedCardioFromRequest,
} from "@/lib/api/mobile/plan-builder";

type Path = { mesocycleId: string; plannedCardioId: string };

/**
 * PUT /api/mobile/v1/mesocycles/{mesocycleId}/planned-cardio/{plannedCardioId},
 * with an `Idempotency-Key` (Overload 2.0 A4b spec §10 E14): the activity,
 * minutes, or day. A day change replaces the row, so the answer carries the
 * new id. Logged cardio is never touched. 200 `{ id }`.
 */
export const PUT = mobileRoute<Path>(async ({ account, request }, path) =>
  updatePlannedCardioFromRequest(account, path, request),
);

/** DELETE, with an `Idempotency-Key` (A4b E15): take it off the plan. */
export const DELETE = mobileRoute<Path>(async ({ account, request }, path) =>
  removePlannedCardioFromRequest(account, path, request),
);
