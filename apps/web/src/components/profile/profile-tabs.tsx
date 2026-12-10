"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarCheck, Layers, Star, type LucideIcon } from "lucide-react";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const PROFILE_TABS = ["highlights", "blocks", "workouts"] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

/** `?tab=`: highlights (the default), blocks or workouts; anything else is highlights. */
export function parseProfileTab(raw: unknown): ProfileTab {
  return typeof raw === "string" &&
    (PROFILE_TABS as readonly string[]).includes(raw)
    ? (raw as ProfileTab)
    : "highlights";
}

/** The tabs' icons (design §6.1 item 4; icon map `highlights`, `blocks`, `workouts`; RD-B-44). */
const TAB_ICON: Record<ProfileTab, LucideIcon> = {
  highlights: Star,
  blocks: Layers,
  workouts: CalendarCheck,
};

/** The tabs' anchor: the Workouts count scrolls here (design §6.1). */
export const PROFILE_TABS_ID = "profile-sections";

/**
 * Highlights · Blocks · Workouts (design §4 "Tabs", §6.1, §10; `p3s-me-*`,
 * `p3w-dProfile-*`; RD-B-25 as amended by RD-B-69): the shadcn Tabs (Radix),
 * a `tablist` with roving focus (← and → move and choose, Home and End
 * jump), each tab 46 tall with its map icon, the selected one in `text`
 * over a 2 px `accent` underline, a hairline `edge` under the strip. No
 * slide: the panel changes at once, so Reduce Motion needs nothing more.
 *
 * Every panel is rendered on the server and stays mounted (hidden when not
 * selected), so choosing a tab requests nothing and loses nothing.
 */
export function ProfileTabsView({
  id,
  value,
  onValueChange,
  panels,
}: {
  /** The page's tabs carry PROFILE_TABS_ID, the Workouts count's target. */
  id?: string;
  value: ProfileTab;
  onValueChange: (tab: ProfileTab) => void;
  panels: Record<ProfileTab, ReactNode>;
}) {
  return (
    <Tabs
      id={id}
      value={value}
      onValueChange={(v) => onValueChange(parseProfileTab(v))}
      className="scroll-mt-4 gap-0"
    >
      <TabsList
        variant="line"
        aria-label={PROFILE_COPY.tabsLabel}
        className="w-full gap-0 border-b border-edge p-0 group-data-[orientation=horizontal]/tabs:h-[46px]"
      >
        {PROFILE_TABS.map((tab) => {
          const Icon = TAB_ICON[tab];
          return (
            <TabsTrigger
              key={tab}
              value={tab}
              className="h-full min-h-11 gap-2 rounded-none border-0 px-1 text-[15px] leading-5 font-semibold text-text-secondary transition-colors after:bg-primary group-data-[orientation=horizontal]/tabs:after:bottom-[-1px] hover:text-foreground motion-reduce:transition-none motion-reduce:after:transition-none data-[state=active]:text-foreground dark:text-text-secondary dark:hover:text-foreground dark:data-[state=active]:text-foreground [&_svg:not([class*='size-'])]:size-[18px]"
            >
              <Icon aria-hidden strokeWidth={1.75} />
              {PROFILE_COPY.tabs[tab]}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {PROFILE_TABS.map((tab) => (
        <TabsContent
          key={tab}
          value={tab}
          // Every panel stays mounted (RD-B-80): each tab's aria-controls
          // resolves, and a panel keeps its state (Show all) across tabs.
          forceMount
          className="grid gap-5 pt-4 data-[state=inactive]:hidden"
        >
          {panels[tab]}
        </TabsContent>
      ))}
    </Tabs>
  );
}

/**
 * The page's tabs: the choice lives in the URL (`?tab=`), so a reload, Back
 * and the Workouts count all land on the same tab. Choosing a tab replaces
 * the URL in place (the History API, which the App Router follows) and
 * keeps `through`; nothing is fetched.
 */
export function ProfileTabs({
  panels,
}: {
  panels: Record<ProfileTab, ReactNode>;
}) {
  const params = useSearchParams();
  const value = parseProfileTab(params.get("tab"));
  return (
    <ProfileTabsView
      id={PROFILE_TABS_ID}
      value={value}
      onValueChange={(tab) => {
        const next = new URLSearchParams(params.toString());
        if (tab === "highlights") next.delete("tab");
        else next.set("tab", tab);
        const query = next.toString();
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${query ? `?${query}` : ""}`,
        );
      }}
      panels={panels}
    />
  );
}

/** The gallery's tabs: the same view with the choice held on the page. */
export function ProfileTabsLocal({
  initial = "highlights",
  panels,
}: {
  initial?: ProfileTab;
  panels: Record<ProfileTab, ReactNode>;
}) {
  const [value, setValue] = useState<ProfileTab>(initial);
  return (
    <ProfileTabsView value={value} onValueChange={setValue} panels={panels} />
  );
}
