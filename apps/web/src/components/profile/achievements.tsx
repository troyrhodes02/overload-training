"use client";

import { useEffect, useRef, useState } from "react";
import { Medal } from "lucide-react";
import type { AchievementDto } from "@overload/shared/contracts/profile";
import {
  achievementDateLine,
  achievementLabel,
  achievementTitle,
} from "@overload/shared/profile/achievements";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { GroupedList, IconTile, Row } from "@/components/layered/grouped-list";

/** Rows shown before "Show all (N)" (design §6.3). */
export const ACHIEVEMENTS_SHOWN = 5;

/**
 * Where an achievement opens (design §6.3): the first workout in History,
 * a reached goal in Goals history, a finished block its block; a workout
 * milestone opens nothing and has no chevron.
 */
export function achievementHref(a: AchievementDto): string | undefined {
  switch (a.kind) {
    case "first_workout":
      return `/history/${a.loggedSessionId}`;
    case "goal_reached":
      return "/goals/history";
    case "block_finished":
      return `/plan/${a.mesocycleId}`;
    case "workouts":
      return undefined;
  }
}

function achievementKey(a: AchievementDto): string {
  switch (a.kind) {
    case "first_workout":
      return `first-${a.loggedSessionId}`;
    case "workouts":
      return `workouts-${a.count}`;
    case "goal_reached":
      return `goal-${a.goalId}`;
    case "block_finished":
      return `block-${a.mesocycleId}`;
  }
}

/** One achievement (design §6.3, §10): the medal tile, a title and a date line. */
export function AchievementRow({
  achievement,
  todayIso,
}: {
  achievement: AchievementDto;
  todayIso: string;
}) {
  return (
    <Row
      href={achievementHref(achievement)}
      lead={<IconTile icon={Medal} />}
      title={achievementTitle(achievement)}
      subtitle={achievementDateLine(achievement, todayIso)}
      label={achievementLabel(achievement, todayIso)}
    />
  );
}

/**
 * ACHIEVEMENTS (design §6.3; RD-B-8): quiet rows, newest first, five shown
 * and "Show all (N)" expanding the rest in place. Omitted when there are
 * none. No art, no progress toward the next one, no streak. Show all goes
 * away once pressed, so focus moves to the first row it revealed (its link)
 * or, for a milestone row that opens nothing, to the section's heading.
 */
export function AchievementsSection({
  achievements,
  todayIso,
}: {
  achievements: readonly AchievementDto[];
  todayIso: string;
}) {
  const [all, setAll] = useState(false);
  // Set by Show all, so focus moves once, after the rows it revealed render.
  const moveFocus = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!all || !moveFocus.current) return;
    moveFocus.current = false;
    const link = list.current?.querySelector<HTMLElement>(
      `ul > li:nth-child(${ACHIEVEMENTS_SHOWN + 1}) a`,
    );
    (link ?? heading.current)?.focus();
  }, [all]);

  if (achievements.length === 0) return null;
  const more = achievements.length > ACHIEVEMENTS_SHOWN;
  const shown = all ? achievements : achievements.slice(0, ACHIEVEMENTS_SHOWN);
  return (
    <section
      aria-labelledby="profile-achievements"
      data-testid="achievements"
      className="grid gap-2"
    >
      <div className="flex min-h-6 items-center justify-between gap-3">
        <h2
          ref={heading}
          id="profile-achievements"
          tabIndex={-1}
          className="text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
        >
          {PROFILE_COPY.achievements}
        </h2>
        {more && !all ? (
          <button
            type="button"
            aria-expanded={false}
            onClick={() => {
              moveFocus.current = true;
              setAll(true);
            }}
            className="relative min-h-6 rounded-sm text-[13.5px] font-semibold text-accent-text after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] hover:underline"
          >
            {PROFILE_COPY.showAll(achievements.length)}
          </button>
        ) : null}
      </div>
      <div ref={list}>
        <GroupedList>
          {shown.map((a) => (
            <AchievementRow
              key={achievementKey(a)}
              achievement={a}
              todayIso={todayIso}
            />
          ))}
        </GroupedList>
      </div>
    </section>
  );
}
