/**
 * Pitch 21e (RD-17, OVE-209): files that app.config.ts imports are part of
 * Expo's runtime fingerprint. Changing one cuts the installed development
 * build off from over-the-air updates until a new native build. tokens.ts is
 * one (the splash background), so its bytes are pinned here. New shared colors
 * go in packages/shared/src/design/status-colors.ts until the next native
 * rebuild; then move them into tokens.ts and update this hash together with
 * the new build.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const SPLASH = path.resolve(
  __dirname,
  "../../../packages/shared/src/design/splash.ts",
);

const ENVIRONMENT = path.resolve(
  __dirname,
  "../../../packages/shared/src/mobile/environment.ts",
);

describe("native fingerprint inputs", () => {
  it("the evaluated staging config is unchanged (it is hashed into the runtime; changed for the Overload 2.0 A1 build: Layered splash colors)", () => {
    const saved = { ...process.env };
    for (const k of Object.keys(process.env))
      if (k.startsWith("EXPO_PUBLIC_") || k.startsWith("EAS_"))
        delete process.env[k];
    Object.assign(process.env, {
      EXPO_PUBLIC_OVERLOAD_ENV: "staging",
      EAS_BUILD_PROFILE: "development",
    });
    let config: unknown;
    try {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mod = require("../app.config");
        config = (mod.default ?? mod)({ config: {} });
      });
    } finally {
      process.env = saved;
    }
    const sorted = (v: unknown): unknown =>
      Array.isArray(v)
        ? v.map(sorted)
        : v && typeof v === "object"
          ? Object.fromEntries(
              Object.keys(v as object)
                .sort()
                .map((k) => [k, sorted((v as Record<string, unknown>)[k])]),
            )
          : v;
    const hash = crypto
      .createHash("sha256")
      .update(JSON.stringify(sorted(config)))
      .digest("hex");
    expect(hash).toBe(
      "342b9b37c7f238af96205b7680b602aaf83b72992a0f67a304438de61dc82dad",
    );
  });

  it("environment.ts is byte-identical to installed build c22ac9a0's input (runtime 2e4a65d9cd; 21l RD-19)", () => {
    // app.config.ts loads it for every staging build and update, so any
    // change moves the staging runtime and cuts the installed development
    // build off from staging updates. Production rules go in
    // production-environment.ts, which the config loads only for Production.
    const hash = crypto
      .createHash("sha256")
      .update(fs.readFileSync(ENVIRONMENT))
      .digest("hex");
    expect(hash).toBe(
      "f46a5039255a64d25a0bbf75b48bb60e67950ef46b42996cd1ef3f965b92b5a4",
    );
  });

  it("app.config.ts imports only environment.ts and splash.ts at the top, and loads the Production module only for a Production target", () => {
    const config = fs.readFileSync(
      path.resolve(__dirname, "../app.config.ts"),
      "utf8",
    );
    const imports = [...config.matchAll(/^import [^;]*? from "([^"]+)";/gms)]
      .map((m) => m[1])
      .filter((p) => !p.startsWith("expo/"));
    expect(imports).toEqual([
      "../../packages/shared/src/mobile/environment.ts",
      "../../packages/shared/src/design/splash.ts",
    ]);
    const requires = [...config.matchAll(/require\("([^"]+)"\)/g)].map(
      (m) => m[1],
    );
    expect(requires).toEqual([
      "../../packages/shared/src/mobile/production-environment.ts",
    ]);
    const body = config.slice(config.indexOf("function productionConfig"));
    expect(body.indexOf("require(")).toBeLessThan(
      body.indexOf("export default"),
    );
  });

  it("splash.ts is unchanged since the Overload 2.0 A1 build (tokens.ts is no longer a fingerprint input)", () => {
    const hash = crypto
      .createHash("sha256")
      .update(fs.readFileSync(SPLASH))
      .digest("hex");
    expect(hash).toBe(
      "319b1d2fd30faef845c0ae2fce09752ec65a2ce656a16de5e082f4a5c71370d0",
    );
  });

  it("app.config.ts reads only the two splash colors", () => {
    const config = fs.readFileSync(
      path.resolve(__dirname, "../app.config.ts"),
      "utf8",
    );
    // Both targets (staging and, since 21l, Production) use the same two.
    expect([...new Set(config.match(/splashBackground\.[a-z]+/g))]).toEqual([
      "splashBackground.light",
      "splashBackground.dark",
    ]);
    expect(config).not.toMatch(/design\/tokens/);
  });

  it("expo-file-system is declared at exactly the range expo itself links (Pitch 21j RD-8)", () => {
    const mobile = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, "../package.json"), "utf8"),
    ) as { dependencies: Record<string, string> };
    const expo = JSON.parse(
      fs.readFileSync(require.resolve("expo/package.json"), "utf8"),
    ) as { dependencies: Record<string, string> };
    // A different range could resolve another version and move the runtime.
    expect(mobile.dependencies["expo-file-system"]).toBe(
      expo.dependencies["expo-file-system"],
    );
  });
});
