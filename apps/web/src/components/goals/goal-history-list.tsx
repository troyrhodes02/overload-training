import type { GoalHistoryDto } from "@overload/shared/contracts/goals";
import {
  GOALS_COPY,
  goalContextArchived,
  goalHistoryRow,
} from "@overload/shared/goals/goal-card";
import { EmptyState } from "@/components/feedback/empty-state";
import { GroupedList, Row } from "@/components/layered/grouped-list";
import { Tag } from "@/components/layered/tag";

/**
 * Goal history's rows (design Screen 5; Overload 2.0 A4 design.md G2):
 * "Exercise · target · outcome", most recently archived first. An archived
 * exercise or gym is named and marked with one neutral tag, never hidden;
 * outcomes are words, no status color.
 */
export function GoalHistoryList({ goals }: { goals: GoalHistoryDto[] }) {
  if (goals.length === 0) {
    return (
      <EmptyState
        title={GOALS_COPY.historyEmptyTitle}
        description={GOALS_COPY.historyEmptyBody}
      />
    );
  }
  return (
    <GroupedList label={GOALS_COPY.history}>
      {goals.map((g) => {
        const row = goalHistoryRow(g);
        const archived = goalContextArchived(g);
        return (
          <Row
            key={g.goalId}
            href={`/goals/${g.goalId}`}
            title={row.title}
            subtitle={row.subtitle}
            label={`${row.title}, ${row.subtitle}${archived ? ", archived" : ""}`}
            trail={archived ? <Tag>{GOALS_COPY.archived}</Tag> : undefined}
          />
        );
      })}
    </GroupedList>
  );
}
