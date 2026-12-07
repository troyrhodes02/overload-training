/**
 * The colors apps/mobile/app.config.ts reads (the splash background), kept in
 * their own module on purpose (Overload 2.0 A1): Expo hashes every file
 * app.config.ts imports into the runtime fingerprint, so an edit here cuts
 * installed builds off from over-the-air updates until a new native build.
 * apps/mobile/tests/fingerprint-inputs.test.ts pins these bytes. Keeping them
 * apart lets tokens.ts change by OTA. A test keeps them equal to the canvas
 * tokens.
 */
export const splashBackground = {
  light: "#eef1f6",
  dark: "#090a0d",
} as const;
