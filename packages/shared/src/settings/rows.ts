/**
 * Overload 2.0 A4 S1 Settings (design.md §9 S1; spec §11 `SETTINGS_ROWS`,
 * RD-A4-16 to RD-A4-20): the grouped list's rows, their words, icons and
 * order, shared so the web and the iPhone say the same thing. Pure: every
 * value a row shows (the plan label, the zone, the privacy choices) comes
 * from the server's reads, and nothing here decides access. The Admin row
 * is web-only and shown only for an allowlisted account, which the server
 * re-checks on every admin route (CLAUDE.md admin boundary).
 */
import type { IncomingSharePolicyValue } from "../enums";
import type { IconConcept } from "../design/icons";

export type SettingsClient = "web" | "ios";

export type SettingsRowId =
  | "accountDetails"
  | "profilePrivacy"
  | "timeZone"
  | "plan"
  | "appearance"
  | "whatsNew"
  | "tour"
  | "help"
  | "feedback"
  | "export"
  | "privacyPolicy"
  | "about"
  | "diagnostics"
  | "admin"
  | "signOut"
  | "deleteAccount";

export type SettingsRowDef = {
  readonly id: SettingsRowId;
  readonly title: string;
  /** The web's title where it differs (Plan & Billing). */
  readonly webTitle?: string;
  readonly subtitle?: string;
  readonly icon: IconConcept;
  /** The clients that show the row. */
  readonly clients: readonly SettingsClient[];
};

export type SettingsGroupId =
  | "account"
  | "plan"
  | "app"
  | "help"
  | "data"
  | "about"
  | "admin"
  | "signOut"
  | "delete";

export type SettingsGroupDef = {
  readonly id: SettingsGroupId;
  /** The section label; null for the unlabelled Sign out and Delete groups. */
  readonly label: string | null;
  readonly rows: readonly SettingsRowDef[];
};

const BOTH = ["web", "ios"] as const;

/** The groups in order (design.md §9 S1): Delete account apart and last. */
export const SETTINGS_ROWS: readonly SettingsGroupDef[] = [
  {
    id: "account",
    label: "Account",
    rows: [
      {
        id: "accountDetails",
        title: "Account details",
        subtitle: "Name and email",
        icon: "accountDetails",
        clients: BOTH,
      },
      {
        id: "profilePrivacy",
        title: "Profile & privacy",
        icon: "profilePrivacy",
        clients: BOTH,
      },
      { id: "timeZone", title: "Time zone", icon: "timeZone", clients: BOTH },
    ],
  },
  {
    id: "plan",
    label: "Plan",
    rows: [
      {
        id: "plan",
        title: "Plan & access",
        webTitle: "Plan & Billing",
        icon: "planAccess",
        clients: BOTH,
      },
    ],
  },
  {
    id: "app",
    label: "App",
    rows: [
      {
        id: "appearance",
        title: "Appearance",
        icon: "appearance",
        clients: BOTH,
      },
      { id: "whatsNew", title: "What's New", icon: "whatsNew", clients: BOTH },
      { id: "tour", title: "Take a tour", icon: "tour", clients: BOTH },
    ],
  },
  {
    id: "help",
    label: "Help",
    rows: [
      { id: "help", title: "Help & guides", icon: "help", clients: BOTH },
      {
        id: "feedback",
        title: "Send feedback",
        icon: "feedback",
        clients: BOTH,
      },
    ],
  },
  {
    id: "data",
    label: "Your data",
    rows: [
      {
        id: "export",
        title: "Export your data",
        icon: "export",
        clients: BOTH,
      },
      {
        id: "privacyPolicy",
        title: "Privacy Policy",
        icon: "privacyPolicy",
        clients: BOTH,
      },
    ],
  },
  {
    id: "about",
    label: "About",
    rows: [
      { id: "about", title: "About this app", icon: "about", clients: ["ios"] },
      {
        id: "diagnostics",
        title: "Diagnostics",
        subtitle: "Development and staging builds only",
        icon: "diagnostics",
        clients: ["ios"],
      },
    ],
  },
  {
    id: "admin",
    label: "Admin",
    rows: [{ id: "admin", title: "Admin", icon: "admin", clients: ["web"] }],
  },
  {
    id: "signOut",
    label: null,
    rows: [
      { id: "signOut", title: "Sign out", icon: "signOut", clients: BOTH },
    ],
  },
  {
    id: "delete",
    label: null,
    rows: [
      {
        id: "deleteAccount",
        title: "Delete account",
        icon: "deleteAccount",
        clients: BOTH,
      },
    ],
  },
];

/** One row's definition, by id (every id exists, so this never misses). */
export function settingsRow(id: SettingsRowId): SettingsRowDef {
  for (const group of SETTINGS_ROWS) {
    const row = group.rows.find((r) => r.id === id);
    if (row) return row;
  }
  throw new Error(`Unknown settings row: ${id}`);
}

/** A row's title on a client (the web calls the plan row Plan & Billing). */
export function settingsRowTitle(
  id: SettingsRowId,
  client: SettingsClient,
): string {
  const row = settingsRow(id);
  return client === "web" ? (row.webTitle ?? row.title) : row.title;
}

/**
 * The groups one client shows, in order, each with only its rows; a group
 * left with no row is dropped (the web has no About group, the iPhone no
 * Admin group).
 */
export function settingsGroupsFor(
  client: SettingsClient,
): readonly SettingsGroupDef[] {
  return SETTINGS_ROWS.map((g) => ({
    ...g,
    rows: g.rows.filter((r) => r.clients.includes(client)),
  })).filter((g) => g.rows.length > 0);
}

/** The Profile & privacy row's subtitle: the two shipped choices, short. */
export function profilePrivacySubtitle(
  discoverable: boolean,
  incomingShares: IncomingSharePolicyValue,
): string {
  const found = discoverable ? "Findable by username" : "Hidden from search";
  const from =
    incomingShares === "anyone"
      ? "Workouts from anyone"
      : incomingShares === "friends"
        ? "Workouts from friends"
        : "Workouts from nobody";
  return `${found} · ${from}`;
}

/**
 * The Time zone row's value: the IANA zone's city ("America/Chicago" →
 * "Chicago", "America/Argentina/Buenos_Aires" → "Buenos Aires"); a zone with
 * no region part ("UTC") reads as itself. Display only: the zone itself is
 * edited and saved on Account details (RD-A4-18).
 */
export function timeZoneCity(zone: string): string {
  const last = zone.split("/").pop() ?? zone;
  return last.replace(/_/g, " ") || zone;
}

/** The Appearance row's value on iPhone, and the web's segment labels. */
export const APPEARANCE_LABELS = {
  system: "System",
  light: "Light",
  dark: "Dark",
} as const;

/** The sub-pages' and rows' remaining words. */
export const SETTINGS_COPY = {
  title: "Settings",
  back: "Settings",
  accountTitle: "Account details",
  privacyTitle: "Profile & privacy",
  privacyIntro:
    "What other Overload users see: your username, and the name and bio you add here. Never your training.",
  exportPreparing: "Preparing…",
  exportFailed: "Couldn't prepare your export. Try again.",
} as const;
