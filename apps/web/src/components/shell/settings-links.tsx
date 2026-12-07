import Link from "next/link";
import {
  ChevronRight,
  CircleQuestionMark,
  CreditCard,
  LogOut,
  MessageSquare,
  Shield,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { signOutAction } from "@/app/login/actions";

type Row = { href: string; label: string; icon: LucideIcon };

const ROWS: readonly Row[] = [
  { href: "/settings/billing", label: "Plan & Billing", icon: CreditCard },
  { href: "/settings/whats-new", label: "What's New", icon: Sparkles },
  { href: "/support", label: "Help & guides", icon: CircleQuestionMark },
  { href: "/feedback", label: "Send feedback", icon: MessageSquare },
];

const rowClass =
  "flex min-h-12 w-full items-center gap-3 px-4 text-left text-[15px] hover:bg-surface-raised";

/**
 * Overload 2.0 A2 (design.md §1): the pages the old navigation sheet held,
 * now on Settings so every width reaches them — Plan & Billing, What's New, Help, Send feedback, Admin for an allowlisted account
 * only (hiding it is courtesy; requireAdmin() is the check), and Sign out
 * (this browser only).
 */
export function SettingsLinks({ isAdmin }: { isAdmin: boolean }) {
  const rows = isAdmin
    ? [...ROWS, { href: "/admin", label: "Admin", icon: Shield }]
    : ROWS;
  return (
    <div className="overflow-hidden rounded-card border border-edge-strong bg-card">
      <ul className="divide-y divide-edge">
        {rows.map((r) => {
          const Icon = r.icon;
          return (
            <li key={r.href}>
              <Link href={r.href} className={rowClass}>
                <Icon
                  aria-hidden
                  className="size-5 text-text-secondary"
                  strokeWidth={1.75}
                />
                <span className="flex-1">{r.label}</span>
                <ChevronRight
                  aria-hidden
                  className="size-4 text-text-secondary"
                />
              </Link>
            </li>
          );
        })}
        <li>
          <form action={signOutAction}>
            <button
              type="submit"
              className={`${rowClass} text-destructive-text`}
            >
              <LogOut aria-hidden className="size-5" strokeWidth={1.75} />
              <span className="flex-1">Sign out</span>
            </button>
          </form>
        </li>
      </ul>
    </div>
  );
}
