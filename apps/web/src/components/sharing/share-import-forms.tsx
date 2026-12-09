"use client";

import Link from "next/link";
import { acceptInvitationAction } from "@/app/(app)/shared/actions";
import type { ActionResult } from "@/lib/actions/result";
import type {
  AddSharedToPlanResponseDto,
  RecordSharedWorkoutResponseDto,
} from "@overload/shared/contracts/sharing";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import {
  addSharedToPlanAction,
  recordSharedWorkoutAction,
} from "@/app/(app)/share/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { dayName } from "@overload/shared/plan/calendar";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import { wingItBlockedResume } from "@overload/shared/logging/wing-it";
import type { ShareBlockOptionDto } from "@overload/shared/contracts/sharing";

const NEW_BLOCK = "new";
const NOT_SCHEDULED = "none";

function newRequestKey(): string {
  return `web:${crypto.randomUUID()}`;
}

function Problem({
  message,
  resume,
}: {
  message: string;
  resume?: { loggedSessionId: string; sessionName: string } | null;
}) {
  return (
    <div
      role="alert"
      className="layered-panel mt-4 flex gap-2 rounded-panel p-3.5 text-sm"
    >
      <AlertCircle
        aria-hidden
        className="mt-0.5 size-4 shrink-0 text-destructive"
      />
      <div>
        <p>{message}</p>
        {resume ? (
          <Button asChild variant="link" className="h-auto p-0">
            <Link href={`/log/${resume.loggedSessionId}`}>
              {wingItBlockedResume(resume.sessionName)}
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Pitch 27 S2, template: Add to my plan — a block and a free day. */
export function AddToPlanForm({
  code,
  invitationId,
  version,
  blocks,
  hasCustom,
  blockedReason,
}: {
  /** A 27A link's code, or (27B) a direct invitation's id. */
  code?: string;
  invitationId?: string;
  version: string;
  blocks: ShareBlockOptionDto[];
  hasCustom: boolean;
  blockedReason: string | null;
}) {
  const router = useRouter();
  const [blockId, setBlockId] = useState(blocks[0]?.id ?? NEW_BLOCK);
  const [day, setDay] = useState(NOT_SCHEDULED);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // One key per rendered form: a double submit answers with the first copy.
  const [requestKey, setRequestKey] = useState(newRequestKey);
  const block = blocks.find((b) => b.id === blockId) ?? null;
  const days = useMemo(
    () =>
      block?.days ??
      [1, 2, 3, 4, 5, 6, 7].map((d) => ({ dayOfWeek: d, occupiedBy: null })),
    [block],
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const target = {
        version,
        mesocycleId: blockId === NEW_BLOCK ? null : blockId,
        dayOfWeek: day === NOT_SCHEDULED ? null : Number(day),
      };
      const result = invitationId
        ? ((await acceptInvitationAction({
            id: invitationId,
            requestKey,
            body: target,
          })) as ActionResult<AddSharedToPlanResponseDto>)
        : await addSharedToPlanAction({
            code: code ?? "",
            requestKey,
            ...target,
          });
      if (result.ok) {
        router.push(
          `/plan/${result.data.mesocycleId}/sessions/${result.data.sessionId}?notice=shared`,
        );
        return;
      }
      setError(result.error.message);
      // A refused attempt changed nothing; the next one is a new request.
      setRequestKey(newRequestKey());
      if (
        result.error.code === "conflict" &&
        result.error.message === SHARE_COPY.changed
      ) {
        router.refresh();
      }
    });
  }

  return (
    <section
      aria-labelledby="add-heading"
      className="layered-card rounded-card p-4"
    >
      <h2 id="add-heading" className="text-[17px] leading-[22px] font-semibold">
        {SHARE_COPY.addToPlan}
      </h2>
      <p className="mt-1 text-sm text-text-secondary">
        {SHARE_COPY.addToPlanHelp}
        {hasCustom ? ` ${SHARE_COPY.customNote}` : ""}
      </p>
      <form onSubmit={submit}>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="share-block">{SHARE_COPY.block}</Label>
            <NativeSelect
              id="share-block"
              value={blockId}
              onChange={(e) => {
                setBlockId(e.target.value);
                setDay(NOT_SCHEDULED);
              }}
            >
              {blocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.status === "active" ? "active" : "draft"})
                </option>
              ))}
              <option value={NEW_BLOCK}>{SHARE_COPY.newBlock}</option>
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="share-day">{SHARE_COPY.day}</Label>
            <NativeSelect
              id="share-day"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            >
              <option value={NOT_SCHEDULED}>{SHARE_COPY.notScheduled}</option>
              {days.map((d) => (
                <option
                  key={d.dayOfWeek}
                  value={String(d.dayOfWeek)}
                  disabled={d.occupiedBy !== null}
                >
                  {d.occupiedBy
                    ? `${dayName(d.dayOfWeek)} — ${d.occupiedBy}`
                    : dayName(d.dayOfWeek)}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
        {error ? <Problem message={error} /> : null}
        {blockedReason ? (
          <p className="mt-4 text-sm text-text-secondary">{blockedReason}</p>
        ) : null}
        <div className="mt-4 flex justify-end">
          <Button
            type="submit"
            className="h-12 w-full rounded-full sm:w-auto sm:px-6"
            disabled={pending || blockedReason !== null}
          >
            {SHARE_COPY.addToPlan}
          </Button>
        </div>
      </form>
    </section>
  );
}

/** Pitch 27 S2, structure: Record my workout — the date and the gym. */
export function RecordWorkoutForm({
  code,
  invitationId,
  version,
  gyms,
  today,
  earliestDate,
  blockedReason,
}: {
  /** A 27A link's code, or (27B) a direct invitation's id. */
  code?: string;
  invitationId?: string;
  version: string;
  gyms: { id: string; name: string }[];
  today: string;
  earliestDate: string;
  blockedReason: string | null;
}) {
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [gymId, setGymId] = useState(gyms[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [resume, setResume] = useState<{
    loggedSessionId: string;
    sessionName: string;
  } | null>(null);
  const [pending, start] = useTransition();
  const noGym = gyms.length === 0;

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResume(null);
    start(async () => {
      const result = invitationId
        ? ((await acceptInvitationAction({
            id: invitationId,
            requestKey: `web:${crypto.randomUUID()}`,
            body: { version, date, gymId },
          })) as ActionResult<RecordSharedWorkoutResponseDto>)
        : await recordSharedWorkoutAction({
            code: code ?? "",
            version,
            date,
            gymId,
          });
      if (result.ok) {
        router.push(`/log/${result.data.loggedSessionId}`);
        return;
      }
      setError(result.error.message);
      const d = result.error.details;
      if (
        result.error.code === "conflict" &&
        d?.loggedSessionId &&
        d.sessionName
      ) {
        setResume({
          loggedSessionId: d.loggedSessionId,
          sessionName: d.sessionName,
        });
      }
      if (
        result.error.code === "conflict" &&
        result.error.message === SHARE_COPY.changed
      ) {
        router.refresh();
      }
    });
  }

  return (
    <section
      aria-labelledby="record-heading"
      className="layered-card rounded-card p-4"
    >
      <h2
        id="record-heading"
        className="text-[17px] leading-[22px] font-semibold"
      >
        {SHARE_COPY.record}
      </h2>
      <p className="mt-1 text-sm text-text-secondary">
        {SHARE_COPY.recordHelp}
      </p>
      <form onSubmit={submit}>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="share-date">{SHARE_COPY.date}</Label>
            <Input
              id="share-date"
              type="date"
              required
              value={date}
              min={earliestDate}
              max={today}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            {noGym ? (
              <>
                <p className="text-sm font-medium">{SHARE_COPY.gym}</p>
                <p className="pt-1 text-sm">
                  {SHARE_COPY.noGym}{" "}
                  <Link
                    href="/gyms"
                    className="font-medium text-accent-text underline-offset-4 hover:underline"
                  >
                    {SHARE_COPY.addGymFirst}
                  </Link>
                </p>
              </>
            ) : (
              <>
                <Label htmlFor="share-gym">{SHARE_COPY.gym}</Label>
                <NativeSelect
                  id="share-gym"
                  value={gymId}
                  onChange={(e) => setGymId(e.target.value)}
                >
                  {gyms.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </NativeSelect>
              </>
            )}
          </div>
        </div>
        {error ? <Problem message={error} resume={resume} /> : null}
        {blockedReason ? (
          <p className="mt-4 text-sm text-text-secondary">{blockedReason}</p>
        ) : null}
        <div className="mt-4 flex justify-end">
          <Button
            type="submit"
            className="h-12 w-full rounded-full sm:w-auto sm:px-6"
            disabled={pending || noGym || blockedReason !== null}
          >
            {SHARE_COPY.record}
          </Button>
        </div>
      </form>
    </section>
  );
}
