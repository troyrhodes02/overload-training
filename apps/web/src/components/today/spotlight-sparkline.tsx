"use client";

import {
  Area,
  ComposedChart,
  Line,
  ResponsiveContainer,
  YAxis,
} from "recharts";
import type { SpotlightDto } from "@overload/shared/contracts/views";

type Point = NonNullable<SpotlightDto["sparkline"]>[number];

/**
 * The Spotlight's sparkline (design.md §10.3; RD-A3-35): the server's last
 * trend points, no axes and no tooltip, drawn with Recharts (the one web
 * chart library). A flat `accent-soft` area under the line, scheduled-deload
 * points hollow, the latest point a plain filled dot with no halo (OD-15).
 * Drawn at its final state (no animation), which is also the Reduce Motion
 * behaviour. Hidden from assistive technology: the card's sentence says it.
 */
export function SpotlightSparkline({ points }: { points: Point[] }) {
  const data = points.map((p, i) => ({ i, v: p.value, d: p.scheduledDeload }));
  const last = data.length - 1;
  return (
    <div
      aria-hidden
      data-testid="spotlight-sparkline"
      data-points={points.length}
      className="h-[84px] w-full"
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top: 8, right: 6, bottom: 2, left: 6 }}
        >
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Area
            type="linear"
            dataKey="v"
            stroke="none"
            fill="var(--color-accent-soft)"
            fillOpacity={1}
            isAnimationActive={false}
            baseValue="dataMin"
          />
          <Line
            type="linear"
            dataKey="v"
            stroke="var(--color-primary)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            isAnimationActive={false}
            activeDot={false}
            dot={(props: {
              cx?: number;
              cy?: number;
              index?: number;
              payload?: { d: boolean };
            }) => {
              const { cx, cy, index, payload } = props;
              const key = `dot-${index}`;
              if (cx === undefined || cy === undefined) return <g key={key} />;
              if (index === last)
                return (
                  <circle
                    key={key}
                    cx={cx}
                    cy={cy}
                    r={4.5}
                    fill="var(--color-primary)"
                  />
                );
              if (payload?.d)
                return (
                  <circle
                    key={key}
                    cx={cx}
                    cy={cy}
                    r={3.5}
                    fill="var(--color-surface)"
                    stroke="var(--color-primary)"
                    strokeWidth={1.5}
                  />
                );
              return <g key={key} />;
            }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
