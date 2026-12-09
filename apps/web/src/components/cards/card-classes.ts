/**
 * The Layered classes the card screens share (Overload 2.0 A4 design §10;
 * RD-A4-31: the composer, the set picker and their notices are restyled
 * only). Tokens only; no glow (OD-15).
 */

/** A pushed screen's back link, in the accent text color. */
export const BACK_LINK =
  "inline-flex min-h-11 items-center gap-1 self-start text-[15px] font-medium text-accent-text hover:underline";
/** A pushed screen's title (title2). */
export const TITLE = "text-[22px] leading-7 font-semibold tracking-[-0.02em]";
/** A control group's label (the uppercase `label` role). */
export const CONTROL_LABEL =
  "text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase";
/**
 * A chip: 44 tall, a pill; selected is the accent wash and edge (no glow).
 * Disabled (an export running) turns its words secondary, never a fade, and
 * a selected chip keeps its wash so the choice stays visible (RD-A4-46).
 */
export const CHIP =
  "disabled:opacity-100 disabled:text-text-secondary data-[state=on]:disabled:text-text-secondary h-11 flex-none rounded-full border-0 bg-surface-raised px-4 text-[15px] font-medium text-foreground shadow-none ring-1 ring-edge ring-inset first:rounded-full last:rounded-full hover:bg-surface-inset hover:text-foreground data-[state=on]:bg-accent-soft data-[state=on]:text-accent-text data-[state=on]:ring-accent-edge data-[state=on]:hover:bg-accent-soft data-[state=on]:hover:text-accent-text";
/** An action beside the chips (Change, Remove, Adjust, Trim). */
export const ACTION_CHIP =
  "h-11 rounded-full border-0 bg-surface-raised px-4 text-[15px] font-medium text-foreground shadow-none ring-1 ring-edge ring-inset hover:bg-surface-inset aria-expanded:bg-accent-soft aria-expanded:text-accent-text aria-expanded:ring-accent-edge";
