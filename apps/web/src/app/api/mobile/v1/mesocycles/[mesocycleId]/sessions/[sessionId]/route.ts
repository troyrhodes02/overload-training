import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readPlanSession } from "@/lib/api/mobile/resources";
import {
  removeSessionFromRequest,
  renameSessionFromRequest,
} from "@/lib/api/mobile/plan-builder";

/**
 * GET /api/mobile/v1/mesocycles/{mesocycleId}/sessions/{sessionId} (Pitch 21h
 * spec §6 E2): one authored session — its exercises in plan order with their
 * planned sets and rep targets, and its weekday's planned cardio. Another
 * account's ids, or ids that don't belong together, are a 404 like missing
 * ones. Read-only and Free.
 */
export const GET = mobileRoute<{ mesocycleId: string; sessionId: string }>(
  async ({ account }, { mesocycleId, sessionId }) =>
    apiJson(await readPlanSession(account, mesocycleId, sessionId)),
);

/**
 * PATCH (Overload 2.0 A4b spec §10 E4): rename the session. Names need not
 * be unique.
 */
export const PATCH = mobileRoute<{ mesocycleId: string; sessionId: string }>(
  async ({ account, request }, path) =>
    renameSessionFromRequest(account, path, request),
);

/**
 * DELETE, with an `Idempotency-Key` (A4b E5): remove the session and its
 * planned exercises. A session with logged workouts can't be removed.
 */
export const DELETE = mobileRoute<{ mesocycleId: string; sessionId: string }>(
  async ({ account, request }, path) =>
    removeSessionFromRequest(account, path, request),
);
