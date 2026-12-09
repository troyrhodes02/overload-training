import {
  BadgeCheck,
  CircleQuestionMark,
  Clock,
  Compass,
  Download,
  FileText,
  LogOut,
  MessageSquare,
  Palette,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash,
  User,
  type LucideIcon,
} from "lucide-react";
import type { Appearance } from "@overload/shared/appearance/appearance";
import type { IconConcept } from "@overload/shared/design/icons";
import {
  settingsGroupsFor,
  settingsRowTitle,
  timeZoneCity,
  type SettingsRowDef,
} from "@overload/shared/settings/rows";
import { signOutAction } from "@/app/login/actions";
import {
  GroupedList,
  IconTile,
  ROW_INTERACTIVE,
  ROW_SHELL,
  ROW_TITLE,
  Row,
} from "@/components/layered/grouped-list";
import { SectionLabel } from "@/components/layered/section-label";
import { AppearanceSetting } from "@/components/settings/appearance-setting";
import { ExportRow } from "@/components/settings/data-export-section";
import { TakeTourRow } from "@/components/settings/take-tour-row";
import { cn } from "@/lib/utils";

/** Each row's icon, by its concept in the shared icon map (design.md §6). */
const ICONS: Partial<Record<IconConcept, LucideIcon>> = {
  accountDetails: User,
  profilePrivacy: ShieldCheck,
  timeZone: Clock,
  planAccess: BadgeCheck,
  appearance: Palette,
  whatsNew: Sparkles,
  tour: Compass,
  help: CircleQuestionMark,
  feedback: MessageSquare,
  export: Download,
  privacyPolicy: FileText,
  admin: Shield,
  signOut: LogOut,
  deleteAccount: Trash,
};

/** Where each plain link row goes. Every URL is one that already shipped. */
const HREFS = {
  accountDetails: "/settings/account",
  profilePrivacy: "/settings/privacy",
  // RD-A4-18: the zone is edited and saved with the profile, as shipped.
  timeZone: "/settings/account#time-zone",
  plan: "/settings/billing",
  whatsNew: "/settings/whats-new",
  help: "/you/help",
  feedback: "/feedback",
  privacyPolicy: "/privacy",
  admin: "/admin",
  deleteAccount: "/settings/delete-account",
} as const;

export type SettingsListProps = {
  /**
   * Whether the server resolved the account as an allowlisted admin. Showing
   * the row is courtesy only: every admin route re-checks on the server and
   * answers not-found to anyone else (CLAUDE.md admin boundary).
   */
  isAdmin: boolean;
  /** The Profile & privacy subtitle; undefined when the read failed. */
  privacySubtitle?: string;
  /** The account's IANA zone (its city is the row's value). */
  timeZone: string;
  /** The plan's short label (`billingCopy`). */
  /** Null when the plan read failed: the row shows without a label. */
  planLabel: string | null;
  appearance: Appearance;
};

/**
 * S1 Settings on the web (Overload 2.0 A4 design.md §9 S1, `p3s-settings-*`,
 * preview `SettingsList web`; RD-A4-17 to RD-A4-20): the grouped list in the
 * shared SETTINGS_ROWS order, with Appearance inline, the Take a tour row
 * (a link to Help's Guided tours since A5), the shipped export as a row, the
 * Privacy Policy, Admin for an allowlisted account only, Sign out (this
 * browser only), and Delete account apart and last. Every row opens a page
 * that already shipped; nothing here writes except Appearance, the export
 * download and sign-out, through their shipped actions.
 */
export function SettingsList({
  isAdmin,
  privacySubtitle,
  timeZone,
  planLabel,
  appearance,
}: SettingsListProps) {
  const groups = settingsGroupsFor("web").filter(
    (g) => g.id !== "admin" || isAdmin,
  );
  const row = (def: SettingsRowDef) => {
    const title = settingsRowTitle(def.id, "web");
    const icon = ICONS[def.icon] as LucideIcon;
    const destructive = def.id === "signOut" || def.id === "deleteAccount";
    const lead = (
      <IconTile icon={icon} tone={destructive ? "destructive" : "neutral"} />
    );
    switch (def.id) {
      case "appearance":
        return <AppearanceSetting key={def.id} initial={appearance} />;
      case "tour":
        return <TakeTourRow key={def.id} />;
      case "export":
        return <ExportRow key={def.id} />;
      case "signOut":
        // Ends this browser's auth session only (scope "local", as shipped).
        return (
          <li key={def.id}>
            <form action={signOutAction}>
              <button
                type="submit"
                className={cn(ROW_SHELL, ROW_INTERACTIVE, "w-full text-left")}
              >
                <span className="shrink-0">{lead}</span>
                <span className={cn(ROW_TITLE, "text-destructive-text")}>
                  {title}
                </span>
              </button>
            </form>
          </li>
        );
      case "accountDetails":
      case "profilePrivacy":
      case "timeZone":
      case "plan":
      case "whatsNew":
      case "help":
      case "feedback":
      case "privacyPolicy":
      case "admin":
      case "deleteAccount": {
        const subtitle =
          def.id === "profilePrivacy"
            ? privacySubtitle
            : def.id === "plan"
              ? (planLabel ?? undefined)
              : def.subtitle;
        return (
          <Row
            key={def.id}
            href={HREFS[def.id]}
            lead={lead}
            title={title}
            subtitle={subtitle}
            external={def.id === "privacyPolicy"}
            tone={destructive ? "destructive" : "default"}
            trail={
              def.id === "timeZone" ? (
                <span className="text-[15px] text-text-secondary">
                  {timeZoneCity(timeZone)}
                </span>
              ) : undefined
            }
          />
        );
      }
      default:
        // iPhone-only rows (About, Diagnostics) never reach the web list.
        return null;
    }
  };

  return (
    <div className="grid gap-6">
      {groups.map((g) => (
        <div
          key={g.id}
          data-settings-group={g.id}
          className={cn("grid gap-2", g.id === "delete" && "mt-4")}
        >
          {g.label ? <SectionLabel>{g.label}</SectionLabel> : null}
          <GroupedList>{g.rows.map(row)}</GroupedList>
        </div>
      ))}
    </div>
  );
}
