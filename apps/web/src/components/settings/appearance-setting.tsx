"use client";

import { startTransition, useState } from "react";
import { Palette } from "lucide-react";
import { updateAppearanceAction } from "@/app/(app)/settings/actions";
import { IconTile } from "@/components/layered/grouped-list";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { applyAppearance } from "@/lib/appearance/apply";
import {
  isAppearance,
  type Appearance,
} from "@overload/shared/appearance/appearance";
import { createChoiceTracker } from "@overload/shared/appearance/choices";
import { APPEARANCE_LABELS } from "@overload/shared/settings/rows";
import { cn } from "@/lib/utils";

/** The boards' order (`p3s-settings-*`): System · Light · Dark. */
const OPTIONS: { value: Appearance; label: string }[] = [
  { value: "system", label: APPEARANCE_LABELS.system },
  { value: "light", label: APPEARANCE_LABELS.light },
  { value: "dark", label: APPEARANCE_LABELS.dark },
];

const SPOKEN: Record<Appearance, string> = {
  light: "Appearance: Light.",
  dark: "Appearance: Dark.",
  system: "Appearance: System.",
};

/**
 * Settings → Appearance (Personalization & Navigation Polish, design doc
 * Screen 2), inline in its Settings row as System · Light · Dark (Overload
 * 2.0 A4 design.md §9 S1: the only place it lives). It renders the row's
 * `<li>`. The segments keep radio semantics, so a keyboard moves the choice
 * with the arrow keys. Choosing a segment is the commit: the whole app switches at once,
 * then the choice is saved to the account in the background. The last choice
 * wins — an earlier tap's response never overrides a newer choice — and a
 * failed save puts the screen and the tile back to the value the account
 * actually holds, with an inline error. No Save button, no toast. Ordering
 * lives in createChoiceTracker (unit-tested).
 */
export function AppearanceSetting({ initial }: { initial: Appearance }) {
  const [selected, setSelected] = useState<Appearance>(initial);
  const [failed, setFailed] = useState(false);
  const [spoken, setSpoken] = useState("");
  const [choices] = useState(() => createChoiceTracker(initial));

  function choose(value: string) {
    if (!isAppearance(value)) return;
    const seq = choices.begin();
    setSelected(value);
    setFailed(false);
    applyAppearance(value);
    startTransition(async () => {
      let ok = false;
      try {
        ok = (await updateAppearanceAction(value)).ok;
      } catch {
        ok = false; // the request itself failed (offline, server down)
      }
      const { isLatest, revertTo } = choices.settle(seq, value, ok);
      if (!isLatest) return; // a newer choice decides what the screen shows
      if (revertTo) {
        setSelected(revertTo);
        applyAppearance(revertTo);
        setFailed(true);
      } else {
        setSpoken(SPOKEN[value]);
      }
    });
  }

  return (
    <li>
      <div className="grid gap-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <IconTile icon={Palette} />
          <h2
            id="appearance-heading"
            className="min-w-0 flex-1 text-base leading-[22px] font-semibold"
          >
            Appearance
          </h2>
          <RadioGroup
            value={selected}
            onValueChange={choose}
            aria-labelledby="appearance-heading"
            className="flex min-h-11 w-full items-center gap-1 rounded-control bg-surface-raised p-1 ring-1 ring-edge ring-inset sm:w-[232px]"
          >
            {OPTIONS.map(({ value, label }) => {
              const on = selected === value;
              return (
                <Label
                  key={value}
                  className={cn(
                    "relative inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center rounded-[10px] px-2 text-[15px] leading-5 font-semibold whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
                    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                    on
                      ? "bg-surface text-foreground ring-1 ring-edge-strong"
                      : "text-text-secondary hover:text-foreground",
                  )}
                >
                  <RadioGroupItem value={value} className="sr-only" />
                  {label}
                </Label>
              );
            })}
          </RadioGroup>
        </div>
        <p className="text-[13px] leading-[18px] text-text-secondary">
          System follows your device&apos;s light or dark setting.
        </p>
        {failed ? (
          <p
            role="alert"
            className="text-[13px] leading-[18px] text-destructive-text"
          >
            Couldn&apos;t save your appearance. Try again.
          </p>
        ) : null}
        <p aria-live="polite" className="sr-only">
          {spoken}
        </p>
      </div>
    </li>
  );
}
