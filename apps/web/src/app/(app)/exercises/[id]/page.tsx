import { notFound } from "next/navigation";
import { ExerciseHistoryPage } from "@/components/exercises/history/exercise-history-page";
import { requireAccount } from "@/lib/data/account";
import {
  libraryQueryString,
  parseLibraryParams,
} from "@/lib/exercises/library-params";
import { getExercise } from "@/lib/exercises/queries";
import { getExerciseGoals } from "@/lib/goals/queries";
import { getExerciseHistory } from "@/lib/progression/history-queries";

export const metadata = { title: "Exercise · Overload" };

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

/** Rebuild the library URL the lifter came from, from known params only (no open redirect). */
function backHref(from: string | string[] | undefined): string {
  const raw = first(from);
  if (!raw) return "/exercises";
  const params = Object.fromEntries(
    new URLSearchParams(raw.replace(/^\?/, "")),
  );
  return `/exercises${libraryQueryString(parseLibraryParams(params))}`;
}

/**
 * The exercise page from the library (Overload 2.0 A4, RD-A4-11: the same
 * page as `/history/exercises/[id]`, with the library's back link).
 * The exercise's history (Exercise History & PR Intelligence design doc §7,
 * Screens 1–6; preview §01–§08; spec §7.1): what to do next, the records, the
 * trend, every session with the call it led to, and the goals on the lift.
 * Everything is computed on this read from the logged sets — nothing is
 * stored and nothing here writes (the only actions are the existing favourite
 * and archive-custom-exercise controls). A machine or cable shows one gym's
 * book at a time (`?gym=`); `?sessions=all` lists every session.
 */
export default async function ExerciseDetailPage({
  params,
  searchParams,
}: PageProps) {
  const account = await requireAccount();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // Resolves archived exercises too: history and direct links must still work.
  const exercise = await getExercise(account, id);
  if (!exercise) notFound();
  const back = backHref(sp.from);
  const scopeParam = first(sp.gym) ?? null;
  const allSessions = first(sp.sessions) === "all";

  const [history, goals] = await Promise.all([
    getExerciseHistory(account, exercise.id, {
      scope: scopeParam,
      allSessions,
    }),
    getExerciseGoals(account, exercise.id),
  ]);
  if (!history) notFound();

  return (
    <ExerciseHistoryPage
      exercise={exercise}
      history={history}
      goals={goals}
      sp={sp}
      basePath={`/exercises/${exercise.id}`}
      back={{ href: back, label: "Exercises" }}
      archiveBackHref={back}
    />
  );
}
