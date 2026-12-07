import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

/**
 * Overload 2.0 visual regression (RD-8, design.md §11): screenshot baselines
 * of the Layered component gallery (and, from later slices, seeded screens)
 * at 390, 768, 1024 and 1440 px, in light and dark, with reduced motion.
 * Baselines live in e2e/visual/__screenshots__ and are reviewed against the
 * visual acceptance references (overload-visual-review) before they change.
 *
 * The server is the same local production build as playwright.config.ts,
 * with the same unroutable database and dummy public Supabase values: the
 * gallery reads no data.
 */
const WIDTHS = [390, 768, 1024, 1440] as const;
const SCHEMES = ["light", "dark"] as const;

export default defineConfig({
  testDir: "./e2e/visual",
  snapshotPathTemplate:
    "{testDir}/__screenshots__/{testFilePath}/{arg}-{projectName}{ext}",
  timeout: 60_000,
  fullyParallel: true,
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: "disabled" },
  },
  use: {
    baseURL: BASE_URL,
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome",
  },
  projects: WIDTHS.flatMap((width) =>
    SCHEMES.map((scheme) => ({
      name: `${width}-${scheme}`,
      use: {
        ...devices["Desktop Chrome"],
        channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome",
        viewport: { width, height: 900 },
        deviceScaleFactor: 1,
        colorScheme: scheme,
        reducedMotion: "reduce" as const,
      },
    })),
  ),
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `${BASE_URL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
      OVERLOAD_SIGNUP_OPEN: "",
      DATABASE_URL: "postgresql://e2e:e2e@127.0.0.1:1/unused",
      DIRECT_URL: "postgresql://e2e:e2e@127.0.0.1:1/unused",
      SUPABASE_SERVICE_ROLE_KEY: "",
    },
  },
});
