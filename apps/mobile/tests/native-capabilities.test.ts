/**
 * Pitch 28 R1, OVE-304 (spec RD-53): Diagnostics names why the card
 * composer says "Update Overload to use the camera and video": an older
 * development build running newer JavaScript from Metro lacks the card
 * modules. Pure, read-only, and never claims a mismatch it can't see.
 */
import {
  formatAppBuild,
  CARD_NATIVE_MODULES,
  describeNativeCapabilities,
  readCardNativeModules,
  runtimeOf,
} from "../src/diagnostics/native-capabilities";

const R1 = "a2f8b0386b99686a4b0c8cdebb713942ac6217da";
const PRE_R1 = "2e4a65d9cd0000000000000000000000000000aa";
const all = {
  photoPicker: true,
  imageManipulator: true,
  cardVideo: true,
  videoPlayer: true,
};
const value = (rows: { title: string; value: string }[], title: string) =>
  rows.find((r) => r.title === title)?.value;

describe("formatAppBuild (OVE-307)", () => {
  it("names the version and the build number, so two builds never look alike", () => {
    expect(formatAppBuild("0.1.0", "12")).toBe("0.1.0 (12)");
    expect(formatAppBuild("0.1.0", null)).toBe("0.1.0");
    expect(formatAppBuild(null, "3")).toBe("— (3)");
    expect(formatAppBuild(" ", " ")).toBe("—");
  });
});

describe("the owner's iPhone on 2026-12-05 (OVE-307)", () => {
  it("a pre-R1 binary running R1 JavaScript from Metro: camera and video missing, install named", () => {
    // What Diagnostics showed: build runtime 2e4a65d9cd, photo picker
    // Available, card camera and video not; Metro's JavaScript is R1's.
    const d = describeNativeCapabilities({
      nativeRuntime: "2e4a65d9cd2b8f4c0f2b3c1d1e1f1a1b1c1d1e1f",
      bundleRuntime: R1,
      modules: {
        photoPicker: true,
        imageManipulator: true,
        cardVideo: false,
        videoPlayer: false,
      },
    });
    expect(value(d.rows, "Build runtime")).toBe("2e4a65d9cd");
    expect(value(d.rows, "Photo picker")).toBe("Available");
    expect(value(d.rows, "Card camera and video")).toBe("Not in this build");
    expect(value(d.rows, "Video playback")).toBe("Not in this build");
    expect(d.mismatch).toMatch(/^This build is for runtime 2e4a65d9cd/);
    expect(d.footer).toMatch(/Install the latest Overload Dev build\.$/);
  });

  it("the same binary with no JavaScript runtime to compare still says to install", () => {
    const d = describeNativeCapabilities({
      nativeRuntime: "2e4a65d9cd2b8f4c0f2b3c1d1e1f1a1b1c1d1e1f",
      bundleRuntime: null,
      modules: {
        photoPicker: true,
        imageManipulator: true,
        cardVideo: false,
        videoPlayer: false,
      },
    });
    expect(d.mismatch).toBeNull();
    expect(d.footer).toBe(
      "A capability is missing from this build. Install the latest Overload Dev build.",
    );
  });
});

describe("describeNativeCapabilities", () => {
  it("an older build running R1 JavaScript: names both runtimes and says to install", () => {
    const d = describeNativeCapabilities({
      nativeRuntime: PRE_R1,
      bundleRuntime: R1,
      modules: { ...all, cardVideo: false, videoPlayer: false },
    });
    expect(d.mismatch).toBe(
      "This build is for runtime 2e4a65d9cd, but the JavaScript it is running needs a2f8b0386b. Install the latest Overload Dev build.",
    );
    expect(value(d.rows, "Build runtime")).toBe("2e4a65d9cd");
    expect(value(d.rows, "JavaScript runtime")).toBe("a2f8b0386b");
    expect(value(d.rows, "Card camera and video")).toBe("Not in this build");
    expect(value(d.rows, "Video playback")).toBe("Not in this build");
    expect(value(d.rows, "Photo picker")).toBe("Available");
  });

  it("the right build: no mismatch and every card capability available", () => {
    const d = describeNativeCapabilities({
      nativeRuntime: R1,
      bundleRuntime: R1,
      modules: all,
    });
    expect(d.mismatch).toBeNull();
    for (const t of [
      "Photo picker",
      "Card camera and video",
      "Video playback",
    ]) {
      expect(value(d.rows, t)).toBe("Available");
    }
  });

  it("runtimes that differ with every capability present: says no build is needed (review)", () => {
    // Metro computes its runtime from the working tree, so a JavaScript-only
    // change to a fingerprint input can differ harmlessly.
    const d = describeNativeCapabilities({
      nativeRuntime: R1,
      bundleRuntime: PRE_R1,
      modules: all,
    });
    expect(d.mismatch).toBe(
      "The JavaScript's runtime (2e4a65d9cd) differs from this build's (a2f8b0386b), but every card capability is available, so no new build is needed for cards.",
    );
    expect(d.mismatch).not.toMatch(/Install/);
    expect(d.footer).toBe(d.mismatch);
  });

  it("the footer: everything present, or a capability missing with no runtime to compare", () => {
    expect(
      describeNativeCapabilities({
        nativeRuntime: R1,
        bundleRuntime: R1,
        modules: all,
      }).footer,
    ).toBe("This build has everything the progress cards need.");
    expect(
      describeNativeCapabilities({
        nativeRuntime: R1,
        bundleRuntime: null,
        modules: { ...all, cardVideo: false },
      }).footer,
    ).toBe(
      "A capability is missing from this build. Install the latest Overload Dev build.",
    );
  });

  it("card camera and video uses the composer's rule: the pickers and the video module", () => {
    // cardMediaSupport(): camera/video = pickers && OverloadCardVideo.
    const d = describeNativeCapabilities({
      nativeRuntime: R1,
      bundleRuntime: R1,
      modules: { ...all, photoPicker: false },
    });
    expect(value(d.rows, "Card camera and video")).toBe("Not in this build");
    expect(value(d.rows, "Photo picker")).toBe("Not in this build");
  });

  it("never claims a mismatch when either runtime is unknown", () => {
    for (const [nativeRuntime, bundleRuntime] of [
      [null, R1],
      [R1, null],
      [null, null],
      ["  ", R1],
    ] as const) {
      const d = describeNativeCapabilities({
        nativeRuntime,
        bundleRuntime,
        modules: all,
      });
      expect(d.mismatch).toBeNull();
    }
    const d = describeNativeCapabilities({
      nativeRuntime: null,
      bundleRuntime: null,
      modules: all,
    });
    expect(value(d.rows, "Build runtime")).toBe("—");
  });

  it("the photo picker needs both the picker and the manipulator", () => {
    const d = describeNativeCapabilities({
      nativeRuntime: R1,
      bundleRuntime: R1,
      modules: { ...all, imageManipulator: false },
    });
    expect(value(d.rows, "Photo picker")).toBe("Not in this build");
  });
});

describe("runtimeOf", () => {
  it("reads a manifest's resolved runtime string, and nothing else", () => {
    expect(runtimeOf({ runtimeVersion: R1 })).toBe(R1);
    // The config's policy object is not a runtime.
    expect(runtimeOf({ runtimeVersion: { policy: "fingerprint" } })).toBeNull();
    expect(runtimeOf({ metadata: {} })).toBeNull();
    expect(runtimeOf(null)).toBeNull();
    expect(runtimeOf("a2f8")).toBeNull();
  });
});

describe("readCardNativeModules", () => {
  it("looks up exactly the modules the card composer requires, by their registered names", () => {
    expect(CARD_NATIVE_MODULES).toEqual({
      photoPicker: "ExponentImagePicker",
      imageManipulator: "ExpoImageManipulator",
      cardVideo: "OverloadCardVideo",
      videoPlayer: "ExpoVideo",
    });
    const asked: string[] = [];
    const found = readCardNativeModules((name) => {
      asked.push(name);
      return name === "OverloadCardVideo" ? null : {};
    });
    expect(asked.sort()).toEqual(Object.values(CARD_NATIVE_MODULES).sort());
    expect(found).toEqual({ ...all, cardVideo: false });
  });

  it("a lookup that throws counts as missing, never a crash", () => {
    expect(
      readCardNativeModules(() => {
        throw new Error("boom");
      }),
    ).toEqual({
      photoPicker: false,
      imageManipulator: false,
      cardVideo: false,
      videoPlayer: false,
    });
  });

  it("the card composer and Diagnostics ask for the same module name", () => {
    const fs = jest.requireActual<typeof import("fs")>("fs");
    const path = jest.requireActual<typeof import("path")>("path");
    const root = path.join(__dirname, "..");
    const loader = fs.readFileSync(
      path.join(root, "modules/overload-card-video/index.ts"),
      "utf8",
    );
    const swift = fs.readFileSync(
      path.join(
        root,
        "modules/overload-card-video/ios/OverloadCardVideoModule.swift",
      ),
      "utf8",
    );
    expect(loader).toContain(`"${CARD_NATIVE_MODULES.cardVideo}"`);
    expect(swift).toContain(`Name("${CARD_NATIVE_MODULES.cardVideo}")`);
  });
});
