import { HelpHomeScreen } from "../../../../help/HelpHomeScreen";

/**
 * HC1 Help & guides (Overload 2.0 A5, spec §11.1): pushed from You's "?" and
 * Settings → Help & guides. Was `more/help.tsx` (21j A7 Get help); the URL
 * `/more/help` is unchanged, so every link and older build still lands here.
 */
export default function Route() {
  return <HelpHomeScreen />;
}
