import { use } from "react";
// The context expo-router's own `useIsFocused` reads (A6 RD-A6-120). That
// hook throws outside a route tree; this reads the same context and treats
// "no screen" as focused, so a component rendered on its own (a sheet's
// content in a test, a preview) still behaves. `iphone-a11y.test.tsx` pins
// that this is the context `useIsFocused` reads, so an SDK move fails a test
// rather than silently speaking on hidden screens.
import { IsFocusedContext } from "expo-router/build/react-navigation/core/useIsFocused";

/** True while the screen holding this component is the focused one. */
export function useScreenFocused(): boolean {
  return use(IsFocusedContext) ?? true;
}
