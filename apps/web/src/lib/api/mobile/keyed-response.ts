import "server-only";
import { DomainError } from "@/lib/actions/result";
import type { ErrorCode } from "@overload/shared/contracts/errors";
import { parseIdempotencyKey } from "./idempotency";
import { ApiFailure } from "./errors";

/**
 * Web server actions that reuse a mobile keyed import (27A pattern: the
 * Idempotency-Key mechanism and scope, with a per-form key) turn the keyed
 * Response back into a value or a DomainError. An unexpected failure stays
 * generic.
 */
export function requireFormKey(raw: unknown): string {
  const key = parseIdempotencyKey(typeof raw === "string" ? raw : null);
  if (key instanceof ApiFailure) {
    throw new DomainError(
      "validation_error",
      "Reload the page and try again. Nothing was added.",
    );
  }
  return key;
}

export async function fromKeyedResponse<T>(res: Response): Promise<T> {
  const body = (await res.json()) as
    | T
    | {
        error: {
          code: ErrorCode | "internal_error" | "unauthorized";
          message: string;
          details?: Record<string, string>;
        };
      };
  if (body && typeof body === "object" && "error" in body) {
    const c = body.error.code;
    if (c === "internal_error" || c === "unauthorized") {
      throw new Error("The keyed request failed.");
    }
    throw new DomainError(c, body.error.message, body.error.details);
  }
  return body as T;
}
