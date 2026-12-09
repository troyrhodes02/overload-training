import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  PlanWriteResponseDto,
  RemovePlannedCardioResponseDto,
  RemovePlannedExerciseResponseDto,
  RemoveSessionResponseDto,
  ReorderPlannedExercisesResponseDto,
  SetSessionDayResponseDto,
} from "@overload/shared/contracts/plan";
import type {
  AddPlannedExerciseRequest,
  AddSessionRequest,
  CreateBlockRequest,
  DuplicateSessionRequest,
  PlannedCardioRequest,
  PlannedExercisePrescriptionRequest,
  RenameSessionRequest,
  ReorderPlannedExercisesRequest,
  ReplacePlannedExerciseRequest,
  SetSessionDayRequest,
  UpdateBlockDetailsRequest,
} from "@overload/shared/contracts/requests";
import { useApi } from "./ApiProvider";
import type { ApiClient } from "./client";
import { ApiError } from "./errors";

/**
 * Overload 2.0 A4b — the plan builder's writes on the phone (spec §10, §12
 * "Data layer"), E1 to E15. Creates and removes carry the intent's
 * `Idempotency-Key` (`useIntentKey`), so a retry of the same intent answers
 * with the first result; edits send absolute values (RD-4). Every write
 * answers ids only, and the app re-reads (RD-9): after a success every cached
 * read is refreshed, because the active block drives Today, Plan, and
 * History (27C `useRefreshAll`). A refusal that means the plan changed under
 * the screen (a conflict, a state change, a missing row) re-reads too.
 *
 * Nothing here reads or writes logged history: these are plan writes only.
 */

const enc = encodeURIComponent;
const block = (m: string) => `/mesocycles/${enc(m)}`;
const session = (m: string, s: string) => `${block(m)}/sessions/${enc(s)}`;
const slot = (m: string, s: string, e: string) =>
  `${session(m, s)}/exercises/${enc(e)}`;
const cardio = (m: string, c: string) => `${block(m)}/planned-cardio/${enc(c)}`;
const keyed = (key: string) => ({ "Idempotency-Key": key });

type Keyed = { key: string };

function useBuilderWrite<V, R>(send: (api: ApiClient, v: V) => Promise<R>) {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<R, ApiError, V>({
    mutationFn: (v) => send(api, v),
    onSuccess: () => void client.invalidateQueries(),
    onError: (error) => {
      if (
        error instanceof ApiError &&
        (error.code === "conflict" ||
          error.code === "invalid_state_transition" ||
          error.code === "not_found")
      ) {
        void client.invalidateQueries();
      }
    },
  });
}

/** E1 `POST /mesocycles` (keyed): a new draft. */
export function useCreateBlock() {
  return useBuilderWrite<
    Keyed & { body: CreateBlockRequest },
    PlanWriteResponseDto
  >((api, { key, body }) =>
    api.request("/mesocycles", {
      method: "POST",
      body,
      headers: keyed(key),
    }),
  );
}

/** E2 `PUT /mesocycles/{m}/details`: the whole details (absolute). */
export function useUpdateBlockDetails() {
  return useBuilderWrite<
    { mesocycleId: string; body: UpdateBlockDetailsRequest },
    PlanWriteResponseDto
  >((api, { mesocycleId, body }) =>
    api.request(`${block(mesocycleId)}/details`, { method: "PUT", body }),
  );
}

/** E3 `POST /mesocycles/{m}/sessions` (keyed). */
export function useAddSession() {
  return useBuilderWrite<
    Keyed & { mesocycleId: string; body: AddSessionRequest },
    PlanWriteResponseDto
  >((api, { key, mesocycleId, body }) =>
    api.request(`${block(mesocycleId)}/sessions`, {
      method: "POST",
      body,
      headers: keyed(key),
    }),
  );
}

/** E4 `PATCH /mesocycles/{m}/sessions/{s}`. */
export function useRenameSession() {
  return useBuilderWrite<
    { mesocycleId: string; sessionId: string; body: RenameSessionRequest },
    PlanWriteResponseDto
  >((api, { mesocycleId, sessionId, body }) =>
    api.request(session(mesocycleId, sessionId), { method: "PATCH", body }),
  );
}

/** E5 `DELETE /mesocycles/{m}/sessions/{s}` (keyed). */
export function useRemoveSession() {
  return useBuilderWrite<
    Keyed & { mesocycleId: string; sessionId: string },
    RemoveSessionResponseDto
  >((api, { key, mesocycleId, sessionId }) =>
    api.request(session(mesocycleId, sessionId), {
      method: "DELETE",
      headers: keyed(key),
    }),
  );
}

/** E6 `PUT /mesocycles/{m}/sessions/{s}/day` (drafts; absolute). */
export function useSetSessionDay() {
  return useBuilderWrite<
    { mesocycleId: string; sessionId: string; body: SetSessionDayRequest },
    SetSessionDayResponseDto
  >((api, { mesocycleId, sessionId, body }) =>
    api.request(`${session(mesocycleId, sessionId)}/day`, {
      method: "PUT",
      body,
    }),
  );
}

/** E7 `POST /mesocycles/{m}/sessions/{s}/duplicate` (keyed). */
export function useDuplicateSession() {
  return useBuilderWrite<
    Keyed & {
      mesocycleId: string;
      sessionId: string;
      body: DuplicateSessionRequest;
    },
    PlanWriteResponseDto
  >((api, { key, mesocycleId, sessionId, body }) =>
    api.request(`${session(mesocycleId, sessionId)}/duplicate`, {
      method: "POST",
      body,
      headers: keyed(key),
    }),
  );
}

/** E8 `POST …/sessions/{s}/exercises` (keyed). */
export function useAddPlannedExercise() {
  return useBuilderWrite<
    Keyed & {
      mesocycleId: string;
      sessionId: string;
      body: AddPlannedExerciseRequest;
    },
    PlanWriteResponseDto
  >((api, { key, mesocycleId, sessionId, body }) =>
    api.request(`${session(mesocycleId, sessionId)}/exercises`, {
      method: "POST",
      body,
      headers: keyed(key),
    }),
  );
}

/** E9 `PUT …/exercises/order`: the whole new order (absolute, RD-3). */
export function useReorderPlannedExercises() {
  return useBuilderWrite<
    {
      mesocycleId: string;
      sessionId: string;
      body: ReorderPlannedExercisesRequest;
    },
    ReorderPlannedExercisesResponseDto
  >((api, { mesocycleId, sessionId, body }) =>
    api.request(`${session(mesocycleId, sessionId)}/exercises/order`, {
      method: "PUT",
      body,
    }),
  );
}

/** E10 `PATCH …/exercises/{e}`: sets and rep target (absolute). */
export function useUpdatePlannedExercise() {
  return useBuilderWrite<
    {
      mesocycleId: string;
      sessionId: string;
      slotId: string;
      body: PlannedExercisePrescriptionRequest;
    },
    PlanWriteResponseDto
  >((api, { mesocycleId, sessionId, slotId, body }) =>
    api.request(slot(mesocycleId, sessionId, slotId), {
      method: "PATCH",
      body,
    }),
  );
}

/** E11 `PUT …/exercises/{e}/exercise`: sets and reps are kept. */
export function useReplacePlannedExercise() {
  return useBuilderWrite<
    {
      mesocycleId: string;
      sessionId: string;
      slotId: string;
      body: ReplacePlannedExerciseRequest;
    },
    PlanWriteResponseDto
  >((api, { mesocycleId, sessionId, slotId, body }) =>
    api.request(`${slot(mesocycleId, sessionId, slotId)}/exercise`, {
      method: "PUT",
      body,
    }),
  );
}

/** E12 `DELETE …/exercises/{e}` (keyed). */
export function useRemovePlannedExercise() {
  return useBuilderWrite<
    Keyed & { mesocycleId: string; sessionId: string; slotId: string },
    RemovePlannedExerciseResponseDto
  >((api, { key, mesocycleId, sessionId, slotId }) =>
    api.request(slot(mesocycleId, sessionId, slotId), {
      method: "DELETE",
      headers: keyed(key),
    }),
  );
}

/** E13 `POST /mesocycles/{m}/planned-cardio` (keyed). */
export function useAddPlannedCardio() {
  return useBuilderWrite<
    Keyed & { mesocycleId: string; body: PlannedCardioRequest },
    PlanWriteResponseDto
  >((api, { key, mesocycleId, body }) =>
    api.request(`${block(mesocycleId)}/planned-cardio`, {
      method: "POST",
      body,
      headers: keyed(key),
    }),
  );
}

/**
 * E14 `PUT …/planned-cardio/{c}` (keyed: a day change replaces the row, so a
 * by-id retry would miss it).
 */
export function useUpdatePlannedCardio() {
  return useBuilderWrite<
    Keyed & {
      mesocycleId: string;
      cardioId: string;
      body: PlannedCardioRequest;
    },
    PlanWriteResponseDto
  >((api, { key, mesocycleId, cardioId, body }) =>
    api.request(cardio(mesocycleId, cardioId), {
      method: "PUT",
      body,
      headers: keyed(key),
    }),
  );
}

/** E15 `DELETE …/planned-cardio/{c}` (keyed). */
export function useRemovePlannedCardio() {
  return useBuilderWrite<
    Keyed & { mesocycleId: string; cardioId: string },
    RemovePlannedCardioResponseDto
  >((api, { key, mesocycleId, cardioId }) =>
    api.request(cardio(mesocycleId, cardioId), {
      method: "DELETE",
      headers: keyed(key),
    }),
  );
}
