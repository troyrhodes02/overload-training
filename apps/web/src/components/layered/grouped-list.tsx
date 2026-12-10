import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, ExternalLink, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The Layered grouped list (Overload 2.0 design.md §5.1; A4 §15): one card
 * of rows with hairline dividers inset to the text. Rows are links when they
 * open something, and read as one element.
 */
export function GroupedList({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  /** Names the list for assistive technology when it has no heading. */
  label?: string;
}) {
  return (
    <ul
      aria-label={label}
      className={cn(
        "layered-card overflow-hidden rounded-card p-0 text-card-foreground [&>li+li>*]:border-t [&>li+li>*]:border-edge",
        className,
      )}
    >
      {children}
    </ul>
  );
}

/**
 * A row's leading icon tile (design.md §5.1 `Row`; A4 §15): 36 px, radius
 * 10, the raised surface, the map icon in the secondary text color (or the
 * destructive text color for a destructive row). Decorative: the row's title
 * names it.
 */
export function IconTile({
  icon: Icon,
  tone = "neutral",
}: {
  icon: LucideIcon;
  tone?: "neutral" | "destructive";
}) {
  return (
    <span
      aria-hidden
      data-slot="icon-tile"
      className={cn(
        "grid size-9 place-items-center rounded-[10px] bg-surface-raised",
        tone === "destructive"
          ? "text-destructive-text"
          : "text-text-secondary",
      )}
    >
      <Icon strokeWidth={2} className="size-[18px]" />
    </span>
  );
}

/** A row's frame, for a row that is its own control (a form's submit). */
export const ROW_SHELL = "flex min-h-11 items-center gap-3 px-4 py-3";
/** A pressable row's hover and focus treatment. */
export const ROW_INTERACTIVE =
  "hover:bg-surface-raised focus-visible:-outline-offset-2";
/** A row title (bodyStrong at 16). */
export const ROW_TITLE = "text-base leading-[22px] font-semibold break-words";

/**
 * One row: an optional leading element (an icon tile or a date column), the
 * title and subtitle, a trailing element (a tag or a value) and a chevron
 * when it opens something. `selected` marks the row a desktop detail pane
 * shows (accentSoft with accentEdge): `true` when the row's page is the one
 * shown (`aria-current="page"`), `"wide"` when an index route's detail pane
 * shows it from 1024 px only (marked there, `aria-current="true"`). At
 * least 44 tall.
 */
export function Row({
  href,
  lead,
  title,
  titleClassName,
  subtitle,
  trail,
  chevron,
  selected = false,
  label,
  className,
  onClick,
  external = false,
  tone = "default",
  disabled = false,
  data,
  prefetch,
  current,
}: {
  href?: string;
  /** A row that opens something in place (a sheet): a button, not a link. */
  onClick?: () => void;
  lead?: ReactNode;
  title: ReactNode;
  titleClassName?: string;
  subtitle?: ReactNode;
  trail?: ReactNode;
  /** Defaults to whether the row is a link. */
  chevron?: boolean;
  selected?: boolean | "wide";
  /** The row's spoken sentence (design.md §17). */
  label?: string;
  className?: string;
  /**
   * A link that leaves the app (A4 S1: Privacy Policy): opens in a new tab
   * with the map's external mark instead of the chevron.
   */
  external?: boolean;
  /** `destructive`: the title in the destructive text color (Delete account). */
  tone?: "default" | "destructive";
  /** A button row that can't be pressed right now (Export while preparing). */
  disabled?: boolean;
  /** Data attributes for the interactive element (a tour anchor). */
  data?: Record<`data-${string}`, string>;
  /**
   * The link's prefetch (next/link's default when omitted). `false` for a
   * link whose URL must not be requested before a click.
   */
  prefetch?: boolean;
  /**
   * Overrides the `aria-current` that `selected` implies: `"true"` for a
   * selected row whose page is not the one shown (a topic while one of its
   * articles is open).
   */
  current?: "page" | "true" | "location";
}) {
  const body = (
    <>
      {lead ? <span className="shrink-0">{lead}</span> : null}
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span
          className={cn(
            ROW_TITLE,
            selected === true && "text-accent-text",
            selected === "wide" && "lg:text-accent-text",
            tone === "destructive" && "text-destructive-text",
            titleClassName,
          )}
        >
          {title}
          {external ? (
            <span className="sr-only"> (opens in a new tab)</span>
          ) : null}
        </span>
        {subtitle ? (
          <span className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
            {subtitle}
          </span>
        ) : null}
      </span>
      {trail ? <span className="shrink-0">{trail}</span> : null}
      {external ? (
        <ExternalLink
          aria-hidden
          strokeWidth={2}
          className="size-4 shrink-0 text-text-secondary"
        />
      ) : (chevron ?? (!!href || !!onClick)) ? (
        <ChevronRight
          aria-hidden
          strokeWidth={2}
          className="size-4 shrink-0 text-text-secondary"
        />
      ) : null}
    </>
  );
  const shell = cn(
    ROW_SHELL,
    // A focused selected row takes the hover fill, so its inset outline sits
    // on surfaceRaised (3:1) rather than the accent wash (2.78:1 at a dark
    // card's top; RD-A6-102).
    selected === true &&
      "bg-accent-soft ring-1 ring-accent-edge ring-inset focus-visible:bg-surface-raised",
    selected === "wide" &&
      "lg:bg-accent-soft lg:ring-1 lg:ring-accent-edge lg:ring-inset lg:focus-visible:bg-surface-raised",
    className,
  );
  const interactive = ROW_INTERACTIVE;
  return (
    <li>
      {onClick && !href ? (
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          disabled={disabled}
          className={cn(
            shell,
            "w-full text-left disabled:cursor-default",
            interactive,
          )}
          {...data}
        >
          {body}
        </button>
      ) : href ? (
        <Link
          href={href}
          {...(external
            ? { target: "_blank", rel: "noopener noreferrer" }
            : {})}
          {...(prefetch === undefined ? {} : { prefetch })}
          {...data}
          aria-label={label}
          aria-current={
            !selected
              ? undefined
              : (current ?? (selected === true ? "page" : "true"))
          }
          className={cn(
            shell,
            interactive,
            selected === true && "hover:bg-accent-soft",
          )}
        >
          {body}
        </Link>
      ) : (
        <div className={shell} aria-label={label}>
          {body}
        </div>
      )}
    </li>
  );
}
