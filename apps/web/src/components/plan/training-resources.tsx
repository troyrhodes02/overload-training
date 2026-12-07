import Link from "next/link";
import { BuildingComplex, ChevronRight, Dumbbell } from "lucide-react";

/**
 * Plan → Training resources (Overload 2.0 A2, design.md §6; `p3p-plan-*`):
 * Exercises and Gyms moved out of the top-level navigation and live here.
 * Plan library is this page, so it is not repeated. Their URLs are unchanged.
 */
export function TrainingResources() {
  const rows = [
    {
      href: "/exercises",
      label: "Exercises",
      hint: "The library, your own exercises, and each exercise's history",
      icon: Dumbbell,
    },
    {
      href: "/gyms",
      label: "Gyms",
      hint: "Where you train, and machine weights per gym",
      icon: BuildingComplex,
    },
  ];
  return (
    <section aria-labelledby="training-resources" className="space-y-2">
      <h2
        id="training-resources"
        className="text-[12px] leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
      >
        Training resources
      </h2>
      <ul className="divide-y divide-edge overflow-hidden rounded-card border border-edge-strong bg-card">
        {rows.map((r) => {
          const Icon = r.icon;
          return (
            <li key={r.href}>
              <Link
                href={r.href}
                className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-surface-raised"
              >
                <Icon
                  aria-hidden
                  className="size-5 shrink-0 text-text-secondary"
                  strokeWidth={1.75}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">
                    {r.label}
                  </span>
                  <span className="block truncate text-[13px] text-text-secondary">
                    {r.hint}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-4 shrink-0 text-text-secondary"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
