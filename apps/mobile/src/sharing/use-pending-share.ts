import { useEffect } from "react";
import { Linking } from "react-native";
import { router } from "expo-router";
import {
  rememberPendingShare,
  sharedWorkoutHref,
  takePendingShare,
} from "./share-model";

/**
 * A share link opened while signed out (Pitch 27, "recipient signs in"): the
 * signed-out guard sends the app to Welcome and the link's path is lost, so
 * the link is remembered here (in memory, for this app session) and opened
 * once the lifter has signed in. Signed in, Expo Router opens the link itself.
 */
let launchUrlRead = false;

export function usePendingShare(signedIn: boolean): void {
  useEffect(() => {
    if (signedIn) return;
    let active = true;
    // The URL that launched the app, once per app session: after a later
    // sign-out it must not reopen an old link.
    if (!launchUrlRead) {
      launchUrlRead = true;
      void Linking.getInitialURL()
        .then((url) => {
          if (active) rememberPendingShare(url);
        })
        .catch(() => {});
    }
    const sub = Linking.addEventListener("url", ({ url }) => {
      rememberPendingShare(url);
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    const code = takePendingShare();
    if (code) router.push(sharedWorkoutHref(code));
  }, [signedIn]);
}
