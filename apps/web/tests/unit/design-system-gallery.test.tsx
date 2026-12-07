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
  const saved = process.env.VERCEL_ENV;
  afterEach(() => {
    process.env.VERCEL_ENV = saved;
    notFound.mockClear();
  });

  it("answers not-found on a Production deployment", async () => {
    process.env.VERCEL_ENV = "production";
    const { default: Page } = await import("@/app/design-system/page");
    expect(() => Page()).toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("renders on Preview (staging) and locally", async () => {
    process.env.VERCEL_ENV = "preview";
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
