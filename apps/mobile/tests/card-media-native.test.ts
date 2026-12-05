/**
 * Pitch 28 R1 (spec §21.3, RD-31 to RD-34): the camera, microphone, and
 * photo strings are the same on both targets and say what Overload does
 * with them; the native video module is optional at runtime, so a build
 * without it hides video instead of failing.
 */
import fs from "node:fs";
import path from "node:path";
import { PRODUCTION_SUPABASE_REF } from "@overload/shared/mobile/production-environment";
import {
  cardVideoErrorCode,
  cardVideoModule,
} from "../modules/overload-card-video";

type Config = {
  ios: { infoPlist?: Record<string, unknown> };
  plugins: (string | [string, Record<string, unknown>])[];
};

function load(env: Record<string, string>): Config {
  const saved = { ...process.env };
  for (const k of Object.keys(process.env))
    if (k.startsWith("EXPO_PUBLIC_") || k.startsWith("EAS_"))
      delete process.env[k];
  Object.assign(process.env, env);
  let config: Config | undefined;
  try {
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("../app.config");
      config = (mod.default ?? mod)({ config: {} });
    });
  } finally {
    process.env = saved;
  }
  return config!;
}

const PROD_KEY = [
  "e30",
  Buffer.from(
    JSON.stringify({ ref: PRODUCTION_SUPABASE_REF, role: "anon" }),
  ).toString("base64url"),
  "sig",
].join(".");

describe("photo, camera, and video permissions", () => {
  const staging = load({
    EXPO_PUBLIC_OVERLOAD_ENV: "staging",
    EAS_BUILD_PROFILE: "development",
  });

  it("the picker asks for the camera and microphone with plain reasons", () => {
    const picker = staging.plugins.find(
      (p) => Array.isArray(p) && p[0] === "expo-image-picker",
    ) as [string, Record<string, string>];
    expect(picker[1].cameraPermission).toBe(
      "Overload uses the camera only when you take a photo or video for a progress card.",
    );
    expect(picker[1].microphonePermission).toMatch(/without sound/);
    expect(picker[1].photosPermission).toMatch(/feedback.*progress card/);
    expect(staging.ios.infoPlist?.NSPhotoLibraryAddUsageDescription).toMatch(
      /only when you choose Save Image or Save Video/,
    );
  });

  it("expo-video has no background playback or picture in picture", () => {
    expect(
      staging.plugins.find((p) => Array.isArray(p) && p[0] === "expo-video"),
    ).toEqual([
      "expo-video",
      { supportsBackgroundPlayback: false, supportsPictureInPicture: false },
    ]);
  });

  it("Production uses exactly the same media plugins and strings", () => {
    const production = load({
      EXPO_PUBLIC_OVERLOAD_ENV: "production",
      EAS_BUILD_PROFILE: "production",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: PROD_KEY,
    });
    const media = (c: Config) =>
      c.plugins.filter(
        (p) =>
          Array.isArray(p) &&
          (p[0] === "expo-image-picker" || p[0] === "expo-video"),
      );
    expect(media(production)).toEqual(media(staging));
    expect(production.ios.infoPlist?.NSPhotoLibraryAddUsageDescription).toBe(
      staging.ios.infoPlist?.NSPhotoLibraryAddUsageDescription,
    );
  });
});

describe("the native video module", () => {
  it("is absent here (no native build), so the app treats video as unavailable", () => {
    expect(cardVideoModule()).toBeNull();
  });

  it("recognizes only its own error codes", () => {
    expect(cardVideoErrorCode({ code: "ERR_CARD_VIDEO_CANCELLED" })).toBe(
      "ERR_CARD_VIDEO_CANCELLED",
    );
    expect(cardVideoErrorCode({ code: "ERR_CARD_VIDEO_TOO_SHORT" })).toBe(
      "ERR_CARD_VIDEO_TOO_SHORT",
    );
    expect(cardVideoErrorCode({ code: "E_OTHER" })).toBeNull();
    expect(cardVideoErrorCode(new Error("x"))).toBeNull();
    expect(cardVideoErrorCode(null)).toBeNull();
  });

  it("the Swift module refuses anything but a local file, and adds no audio", () => {
    const swift = fs.readFileSync(
      path.resolve(
        __dirname,
        "../modules/overload-card-video/ios/OverloadCardVideoModule.swift",
      ),
      "utf8",
    );
    expect(swift).toMatch(/url\.isFileURL/);
    const composer = fs.readFileSync(
      path.resolve(
        __dirname,
        "../modules/overload-card-video/ios/CardVideoComposer.swift",
      ),
      "utf8",
    );
    expect(composer).not.toMatch(/withMediaType: \.audio/);
    expect(composer).not.toMatch(/URLSession|http/);
    expect(swift).not.toMatch(/URLSession|https?:/);
  });

  it("asks the device for a camera before the picker opens one (no-camera case)", () => {
    const swift = fs.readFileSync(
      path.resolve(
        __dirname,
        "../modules/overload-card-video/ios/OverloadCardVideoModule.swift",
      ),
      "utf8",
    );
    expect(swift).toMatch(
      /AsyncFunction\("cameraAvailable"\)[\s\S]*isSourceTypeAvailable\(\.camera\)[\s\S]*runOnQueue\(\.main\)/,
    );
  });
});

describe("the card code on the iPhone uploads nothing (RD-36, RD-40)", () => {
  const dir = path.resolve(__dirname, "../src/cards");
  const files = fs
    .readdirSync(dir)
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .map((f) => [f, fs.readFileSync(path.join(dir, f), "utf8")] as const);

  it("covers the media, video, and share modules", () => {
    expect(files.map(([f]) => f)).toEqual(
      expect.arrayContaining([
        "card-media.ts",
        "card-video.ts",
        "card-share.ts",
        "CardCanvas.tsx",
        "CardVideoLayer.tsx",
        "ProgressCardScreen.tsx",
      ]),
    );
  });

  it("no fetch, upload, storage client, or remote URL in any card module", () => {
    const NETWORK =
      /\bfetch\s*\(|XMLHttpRequest|FormData|sendBeacon|WebSocket|uploadAsync|createUploadTask|@supabase|supabase\.storage|https?:\/\//;
    expect(
      files.filter(([, code]) => NETWORK.test(code)).map(([f]) => f),
    ).toEqual([]);
  });
});
