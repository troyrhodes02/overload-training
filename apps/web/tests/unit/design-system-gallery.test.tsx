/**
 * Overload 2.0 A1: the Layered component gallery is static (no account data,
 * no data layer) and does not exist on a Production deployment.
 */
import fs from "node:fs";
import path from "node:path";
import { WEB_SRC } from "../support/code-roots";

const notFound = jest.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
jest.mock("next/navigation", () => ({ notFound: () => notFound() }));

const PAGE = path.join(WEB_SRC, "app", "design-system", "page.tsx");

describe("the design-system gallery", () => {
  const saved = {
    VERCEL_ENV: process.env.VERCEL_ENV,
    VERCEL: process.env.VERCEL,
  };
  const setEnv = (vars: { VERCEL_ENV?: string; VERCEL?: string }) => {
    for (const k of ["VERCEL_ENV", "VERCEL"] as const) {
      if (vars[k] === undefined) delete process.env[k];
      else process.env[k] = vars[k];
    }
  };
  afterEach(() => {
    setEnv(saved);
    notFound.mockClear();
  });

  it("answers not-found on a Production deployment", async () => {
    setEnv({ VERCEL: "1", VERCEL_ENV: "production" });
    const { default: Page } = await import("@/app/design-system/page");
    expect(() => Page()).toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("fails closed on a Vercel build without VERCEL_ENV (A1 review)", async () => {
    setEnv({ VERCEL: "1" });
    const { default: Page } = await import("@/app/design-system/page");
    expect(() => Page()).toThrow("NEXT_NOT_FOUND");
  });

  it.each([
    ["Preview (staging)", { VERCEL: "1", VERCEL_ENV: "preview" }],
    ["a local build", {}],
  ])("renders on %s", async (_name, vars) => {
    setEnv(vars);
    const { default: Page } = await import("@/app/design-system/page");
    expect(Page()).toBeTruthy();
    expect(notFound).not.toHaveBeenCalled();
  });

  it("imports no data, auth, or server module", () => {
    const src = fs.readFileSync(PAGE, "utf8");
    const imports = [...src.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    for (const i of imports) {
      expect(i).not.toMatch(
        /@\/lib\/(data|db|supabase|auth|entitlements)|prisma|server-only/,
      );
    }
    expect(src).toMatch(/robots: \{ index: false/);
  });
});
