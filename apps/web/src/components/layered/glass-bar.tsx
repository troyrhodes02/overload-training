import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Floating chrome (design.md §2.3, §5.3): the glass material with its float
 * elevation, used only for the phone tab bar, header capsules, sheets and the
 * pinned Log set area. Falls back to the solid material where blur is
 * unsupported or transparency is reduced (globals.css `glass`).
 */
export function GlassSurface({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="glass"
      className={cn("glass layered-float rounded-full", className)}
      {...props}
    />
  );
}
