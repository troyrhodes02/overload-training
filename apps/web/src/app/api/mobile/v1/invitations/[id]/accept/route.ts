import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { acceptFromRequest } from "@/lib/api/mobile/social";

/**
 * POST /api/mobile/v1/invitations/{id}/accept, with an `Idempotency-Key`
 * (Pitch 27B RD-12, RD-30): import the recipient's own copy — the 27A plan
 * or record input for a workout, `{ version }` for a block.
 */
export const POST = mobileRoute<{ id: string }>(
  async ({ account, request }, { id }) =>
    acceptFromRequest(account, id, request),
);
