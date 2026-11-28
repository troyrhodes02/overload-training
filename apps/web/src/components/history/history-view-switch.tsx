import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * List / Calendar (Pitch 26, design Screen 1): two links styled as a
 * segmented control. The current view carries aria-current.
 */
export function HistoryViewSwitch({
  view,
  calendarHref,
}: {
  view: "list" | "calendar";
  calendarHref: string;
}) {
  const item = (v: "list" | "calendar", href: string, label: string) => (
    <Link
      href={href}
      aria-current={v === view ? "page" : undefined}
      className={cn(
        "inline-flex min-h-9 items-center rounded-md px-4 py-1.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        v === view
          ? "bg-card font-medium text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav
      aria-label="History view"
      className="inline-flex rounded-lg bg-muted p-0.5 text-sm"
    >
      {item("list", "/history", "List")}
      {item("calendar", calendarHref, "Calendar")}
    </nav>
  );
}
