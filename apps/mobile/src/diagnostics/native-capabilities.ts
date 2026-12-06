import { requireOptionalNativeModule } from "expo";

/**
 * Native capabilities, for Diagnostics (Pitch 28 R1, OVE-304, spec RD-53).
 *
 * A development build loads whatever JavaScript Metro serves, without
 * checking that the binary was built for it. An older Overload Dev build
 * running newer JavaScript then lacks the native modules that JavaScript
 * expects, and the progress-card composer correctly says "Update Overload
 * to use the camera and video." This names the cause on the iPhone: the
 * runtime the binary was built for, the runtime the JavaScript was built
 * for, and which card modules the binary has. Read-only, public facts.
 */

/** The native modules the progress-card media needs (spec §21.3). */
export const CARD_NATIVE_MODULES = {
  photoPicker: "ExponentImagePicker",
  imageManipulator: "ExpoImageManipulator",
  cardVideo: "OverloadCardVideo",
  videoPlayer: "ExpoVideo",
} as const;

export type CardNativeModules = Record<
  keyof typeof CARD_NATIVE_MODULES,
  boolean
>;

export type NativeCapabilityInput = {
  /** `Updates.runtimeVersion`: what the binary was built for. */
  nativeRuntime: string | null;
  /** The running manifest's `runtimeVersion`: what the JavaScript needs. */
  bundleRuntime: string | null;
  modules: CardNativeModules;
};

export type NativeCapabilities = {
  rows: { title: string; value: string }[];
  /**
   * Set only when both runtimes are known and differ. It advises installing
   * a build only when a card capability is actually missing: Metro computes
   * its runtime from the working tree, so a JavaScript-only change to a
   * fingerprint input (tokens, app config) can differ harmlessly (review).
   */
  mismatch: string | null;
  /** The section footer. */
  footer: string;
};

const NONE = "—";
const short = (r: string | null) => (r ? r.slice(0, 10) : NONE);
const has = (ok: boolean) => (ok ? "Available" : "Not in this build");

/** The `runtimeVersion` string of a manifest (Metro's or an update's). */
export function runtimeOf(manifest: unknown): string | null {
  if (typeof manifest !== "object" || manifest === null) return null;
  const rt = (manifest as { runtimeVersion?: unknown }).runtimeVersion;
  return typeof rt === "string" && rt.trim() ? rt.trim() : null;
}

/** Which card modules this binary registered (never throws). */
export function readCardNativeModules(
  lookup: (name: string) => unknown = requireOptionalNativeModule,
): CardNativeModules {
  const present = (name: string) => {
    try {
      return lookup(name) != null;
    } catch {
      return false;
    }
  };
  return {
    photoPicker: present(CARD_NATIVE_MODULES.photoPicker),
    imageManipulator: present(CARD_NATIVE_MODULES.imageManipulator),
    cardVideo: present(CARD_NATIVE_MODULES.cardVideo),
    videoPlayer: present(CARD_NATIVE_MODULES.videoPlayer),
  };
}

/**
 * "0.1.0 (12)": the installed binary's version and build number (OVE-307).
 * Every Overload Dev build before R3 was "0.1.0 (1)", so a pre-R1 binary and
 * the R1 build looked the same; each development build now has its own
 * number (eas.json `autoIncrement`).
 */
export function formatAppBuild(
  version: string | null | undefined,
  build: string | null | undefined,
): string {
  const v = version?.trim() || "—";
  const b = build?.trim();
  return b ? `${v} (${b})` : v;
}

export function describeNativeCapabilities(
  i: NativeCapabilityInput,
): NativeCapabilities {
  const m = i.modules;
  const native = i.nativeRuntime?.trim() || null;
  const bundle = i.bundleRuntime?.trim() || null;
  // The same rules the composer uses (`cardMediaSupport`).
  const photo = m.photoPicker && m.imageManipulator;
  const cameraVideo = photo && m.cardVideo;
  const missing = !photo || !cameraVideo || !m.videoPlayer;
  const differ = !!native && !!bundle && native !== bundle;
  const mismatch = !differ
    ? null
    : missing
      ? `This build is for runtime ${short(native)}, but the JavaScript it is running needs ${short(bundle)}. Install the latest Overload Dev build.`
      : `The JavaScript's runtime (${short(bundle)}) differs from this build's (${short(native)}), but every card capability is available, so no new build is needed for cards.`;
  return {
    rows: [
      { title: "Build runtime", value: short(native) },
      { title: "JavaScript runtime", value: short(bundle) },
      { title: "Photo picker", value: has(photo) },
      { title: "Card camera and video", value: has(cameraVideo) },
      { title: "Video playback", value: has(m.videoPlayer) },
    ],
    mismatch,
    footer:
      mismatch ??
      (missing
        ? "A capability is missing from this build. Install the latest Overload Dev build."
        : "This build has everything the progress cards need."),
  };
}
