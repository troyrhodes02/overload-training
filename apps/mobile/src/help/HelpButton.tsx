import { useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, Pressable, type View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import {
  HELP_CONTEXTS,
  type CallHelpInput,
  type HelpContextId,
} from "@overload/shared/help/contextual";
import { Symbol } from "../ui/Symbol";
import { tint } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { HelpSheet, type HelpPlace } from "./HelpSheet";
import { HELP_PLATFORM } from "./platform";

/**
 * The "?" on iPhone (Overload 2.0 A5, design §12, §19, §21; spec §11.2): the
 * mapped `help` symbol (questionmark.circle) with a 44-point target, labelled
 * for its question ("Why this call?", "What is RIR?"), that opens its
 * context's help sheet over the current screen without touching the router.
 *
 * A call's "?" (`workout.call`, `exercise.call`) renders only with a call:
 * the caller passes the call the server already returned and gated, so a
 * Free account (whose call is withheld) and a lift with no call have no "?"
 * at all. Nothing here computes a call. A context not offered on iPhone
 * renders nothing. When the sheet has gone, VoiceOver focus returns here.
 */
export function HelpButton({
  context,
  call = null,
  place,
}: {
  context: HelpContextId;
  /** The call exactly as the screen shows it; required by a call's context. */
  call?: CallHelpInput | null;
  /** Inside a workout the sheet closes with "Back to the set". */
  place?: HelpPlace;
}) {
  const { colors, controlHeight, radius } = useTheme();
  const [open, setOpen] = useState(false);
  // The sheet stays mounted until iOS reports it gone, so its `onDismiss`
  // (which returns VoiceOver focus to this "?") runs after the slide.
  const [mounted, setMounted] = useState(false);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const ctx = HELP_CONTEXTS[context];
  if (!ctx.platforms.includes(HELP_PLATFORM)) return null;
  if (ctx.byCall && !call) return null;
  const where = place ?? (context.startsWith("workout.") ? "workout" : "page");
  return (
    <>
      <Pressable
        ref={ref}
        testID={`help-button-${context}`}
        accessibilityRole="button"
        accessibilityLabel={ctx.label}
        accessibilityHint="Opens help here"
        onPress={() => {
          setMounted(true);
          setOpen(true);
        }}
        hitSlop={4}
        style={({ pressed }) => ({
          width: controlHeight.touchMin,
          height: controlHeight.touchMin,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radius.full,
          backgroundColor: pressed
            ? tint(colors.primaryText, 0.08)
            : "transparent",
        })}
      >
        <Symbol
          name={icons.help.sf as never}
          size={22}
          color={colors.textSecondary}
        />
      </Pressable>
      {mounted ? (
        <HelpSheet
          visible={open}
          context={context}
          call={call}
          place={where}
          onClose={() => setOpen(false)}
          onDismiss={() => {
            setMounted(false);
            if (ref.current)
              AccessibilityInfo.sendAccessibilityEvent(ref.current, "focus");
          }}
        />
      ) : null}
    </>
  );
}
