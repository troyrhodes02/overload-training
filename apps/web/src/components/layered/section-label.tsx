import Link from "next/link";

/**
 * A Layered section label (design.md §5.1): the uppercase `label` role in the
 * secondary text color, with an optional trailing text link.
 */
export function SectionLabel({
  children,
  action,
  as: Tag = "h2",
}: {
  children: string;
  action?: { label: string; href: string };
  as?: "h2" | "h3";
}) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-3">
      <Tag className="text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
        {children}
      </Tag>
      {action ? (
        <Link
          href={action.href}
          className="text-[13.5px] font-medium text-accent-text hover:underline"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}
