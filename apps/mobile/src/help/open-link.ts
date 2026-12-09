import { Linking } from "react-native";
import { router, type Href } from "expo-router";
import type { ResolvedHelpLink } from "@overload/shared/help/destinations";

/**
 * Follow an article's link on iPhone (spec §8.5, design §15). An app route
 * opens in the tab and stack that owns it (History in History, Plan in Plan;
 * a form opens as its modal). The one page on the Overload website, the
 * Privacy Policy, opens in the browser, as Settings and sign-up already open
 * it (RD-A5-44); if it can't, nothing else happens.
 */
export function openHelpLink(link: ResolvedHelpLink): void {
  if (link.external) {
    void Linking.openURL(link.href).catch(() => {});
    return;
  }
  router.push(link.href as Href);
}
