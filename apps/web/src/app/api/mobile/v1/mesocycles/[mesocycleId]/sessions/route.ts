import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { addSessionFromRequest } from "@/lib/api/mobile/plan-builder";

/**
 * POST /api/mobile/v1/mesocycles/{mesocycleId}/sessions, with an
 * `Idempotency-Key` (Overload 2.0 A4b spec §10 E3): a new, empty session on a
 * day or not on the schedule. An occupied day is a 409 naming the session
 * there; `replace` moves it off the schedule on a draft and is refused on the
 * active block (RD-2). 201 `{ id }`.
 */
export const POST = mobileRoute<{ mesocycleId: string }>(
  async ({ account, request }, { mesocycleId }) =>
    addSessionFromRequest(account, { mesocycleId }, request),
);
