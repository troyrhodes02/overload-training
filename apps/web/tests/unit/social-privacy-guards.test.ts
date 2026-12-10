/**
 * Overload 2.0 B — Profile & Friends privacy guards (spec §14.4; RD-B-2,
 * RD-B-5, RD-B-42, RD-B-43). Static pins plus the serialized key sets of the
 * three shipped responses about another account, so no PR can widen what a
 * friend, requester, stranger or blocked account receives.
 */
jest.mock("@/lib/db", () => ({ prisma: {} }));
jest.mock("@/lib/accounts/throttle", () => ({
  throttleRequest: async () => ({ allowed: true }),
}));
jest.mock("@/lib/data/social-access", () => ({
  resolvePerson: jest.fn(),
  listInvitations: jest.fn(),
  searchPeople: jest.fn(),
  invitationForRecipient: jest.fn(),
  invitationForSender: jest.fn(),
  settleInvitation: jest.fn(),
  socialCounts: jest.fn(),
  upsertInvitation: jest.fn(),
}));

import fs from "node:fs";
import path from "node:path";
import type { Account } from "@/lib/data/account";
import * as socialAccess from "@/lib/data/social-access";
import { personDto } from "@/lib/social/shared";
import { getProfile } from "@/lib/social/profiles";
import { listInvitations } from "@/lib/social/invitations";

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "src");
const MOBILE_SRC = path.resolve(ROOT, "..", "mobile", "src");

function walk(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(e.name)) acc.push(full);
  }
  return acc;
}
const rel = (f: string) => path.relative(ROOT, f).replace(/\\/g, "/");
const read = (f: string) => fs.readFileSync(f, "utf8");
/** Source without comments, so a guard never trips on (or hides behind) prose. */
const code = (f: string) =>
  read(f)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("social-access.ts touches only the social tables", () => {
  const src = code(path.join(SRC, "lib/data/social-access.ts"));

  it("its SQL names only profiles, friendships, user_blocks and share_invitations", () => {
    const named = new Set(
      [...src.matchAll(/\b(?:FROM|JOIN|INTO|UPDATE)\s+"([a-z_]+)"/g)].map(
        (m) => m[1],
      ),
    );
    expect(named.size).toBeGreaterThan(0);
    for (const t of named) {
      expect([
        "profiles",
        "friendships",
        "user_blocks",
        "share_invitations",
      ]).toContain(t);
    }
  });

  it("it never names a training or share-link table, even inside a string", () => {
    for (const table of [
      "logged_",
      "goals",
      "mesocycles",
      "sessions",
      "session_exercises",
      "gyms",
      "gym_exercise_baselines",
      "exercises",
      "cardio_logs",
      "planned_cardio",
      "workout_shares",
    ]) {
      expect({ table, hit: src.includes(`"${table}`) }).toEqual({
        table,
        hit: false,
      });
    }
  });

  it("names no other table of the schema anywhere, bare or quoted (review fix)", () => {
    // Every table the schema maps, read from the schema itself, so a table
    // added later is covered with no edit here. Matched as a whole word, so a
    // bare `FROM logged_sets` (no quotes) or a table inside a string trips it.
    const schema = read(path.join(ROOT, "prisma/schema.prisma"));
    const tables = [...schema.matchAll(/@@map\("([a-z_]+)"\)/g)].map(
      (m) => m[1],
    );
    expect(tables).toEqual(
      expect.arrayContaining(["logged_sets", "goals", "mesocycles"]),
    );
    const allowed = new Set([
      "profiles",
      "friendships",
      "user_blocks",
      "share_invitations",
    ]);
    const hits = tables
      .filter((t) => !allowed.has(t))
      .filter((t) => new RegExp(`\\b${t}\\b`).test(src));
    expect(hits).toEqual([]);
  });

  it("builds no SQL from a raw string: no Prisma.raw and no unsafe raw query", () => {
    expect(src).not.toMatch(/\bPrisma\s*\.\s*raw\b/);
    expect(src).not.toMatch(/\$(queryRawUnsafe|executeRawUnsafe)\b/);
    expect(src).not.toMatch(/\braw\s*\(/);
  });

  it("countFriends returns a number from a count, and reads no profile field", () => {
    const start = src.indexOf("export async function countFriends");
    expect(start).toBeGreaterThan(-1);
    const fn = src.slice(
      start,
      src.indexOf("export async function", start + 1),
    );
    expect(fn).toMatch(/SELECT count\(\*\)::int AS "n"/);
    expect(fn).not.toMatch(/display_name|"bio"|discoverable|incoming_shares/);
    expect(fn).toMatch(/Promise<number>/);
  });
});

describe("lib/profile/** stays owner-only", () => {
  const files = walk(path.join(SRC, "lib/profile"));

  it("exists and holds the summary and the send sources", () => {
    expect(files.map(rel).sort()).toEqual(
      expect.arrayContaining([
        "src/lib/profile/send-sources.ts",
        "src/lib/profile/summary.ts",
      ]),
    );
  });

  it("never imports the raw Prisma client or the share-link reader", () => {
    for (const f of files) {
      const src = code(f);
      expect({
        f: rel(f),
        raw: /["']@\/lib\/db["']|lib\/db\.ts/.test(src),
      }).toEqual({ f: rel(f), raw: false });
      // Every module specifier (static, dynamic import() and require()),
      // resolved, so a relative "../db" or "../../lib/db" is caught too.
      const db = path.join(SRC, "lib/db");
      const specifiers = [
        ...src.matchAll(
          /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)["'`]([^"'`]+)["'`]/gm,
        ),
      ].map((m) => m[1]);
      const resolved = specifiers.map((spec) =>
        spec.startsWith("@/")
          ? path.join(SRC, spec.slice(2))
          : spec.startsWith(".")
            ? path.resolve(path.dirname(f), spec)
            : spec,
      );
      expect({
        f: rel(f),
        db: resolved.filter((r) => r.replace(/\.(ts|js)$/, "") === db),
      }).toEqual({ f: rel(f), db: [] });
      // A computed import can't be resolved statically: none are allowed.
      expect({
        f: rel(f),
        dynamic: /\b(?:import|require)\s*\(\s*[^"'`\s]/.test(src),
      }).toEqual({ f: rel(f), dynamic: false });
      expect({ f: rel(f), share: /workout-share-access/.test(src) }).toEqual({
        f: rel(f),
        share: false,
      });
      expect({ f: rel(f), raw: /\$(queryRaw|executeRaw)/.test(src) }).toEqual({
        f: rel(f),
        raw: false,
      });
    }
  });

  it("imports from social-access only countFriends", () => {
    const imports: string[] = [];
    for (const f of files) {
      for (const m of code(f).matchAll(
        /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+["']@\/lib\/data\/social-access["']/g,
      )) {
        imports.push(
          ...m[1]
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        );
      }
      // No namespace or default import that would reach everything.
      expect(code(f)).not.toMatch(
        /import\s+(?:\*\s+as\s+\w+|\w+)\s+from\s+["']@\/lib\/data\/social-access["']/,
      );
    }
    expect(imports).toEqual(["countFriends"]);
  });
});

describe("sendToPersonAction takes the sender from the auth session only (§8.6)", () => {
  const src = code(path.join(SRC, "app/(app)/people/actions.ts"));
  const start = src.indexOf("export async function sendToPersonAction(");
  const end = src.indexOf("\nexport ", start + 1);
  const fn = src.slice(start, end === -1 ? undefined : end);
  const bodyStart = fn.indexOf("{", fn.indexOf("): Promise<"));
  const body = fn.slice(bodyStart + 1);

  it("exists, and its arguments are only username, kind and sourceId", () => {
    expect(start).toBeGreaterThan(-1);
    expect(fn).toMatch(
      /sendToPersonAction\(\s*username: string,\s*kind: string,\s*sourceId: string,?\s*\)/,
    );
  });

  it("calls requireAccount() first, before any argument is used", () => {
    const auth = body.indexOf("await requireAccount()");
    expect(auth).toBeGreaterThan(-1);
    const firstUse = Math.min(
      ...["username", "kind", "sourceId"]
        .map((a) => body.search(new RegExp(`\\b${a}\\b`)))
        .filter((i) => i > -1),
    );
    expect(firstUse).toBeGreaterThan(auth);
    // Nothing runs before it: it is the body's first statement.
    expect(body.trimStart()).toMatch(
      /^const account = await requireAccount\(\);/,
    );
  });

  it("passes the session account, never an id from the arguments, to sendInvitation", () => {
    expect(body).toMatch(
      /sendInvitation\(account, \{ username, kind, sourceId \}\)/,
    );
    expect(body).not.toMatch(/userId|personId|recipientId/);
  });
});

describe("no UI reads another person's sharing choice (RD-B-42)", () => {
  const uiFiles = [
    ...walk(path.join(SRC, "app/(app)/people")),
    ...walk(path.join(SRC, "components/social")),
    ...walk(path.join(MOBILE_SRC, "social")),
  ];

  it("finds the UI directories", () => {
    expect(uiFiles.length).toBeGreaterThan(5);
  });

  it("never reads canSend", () => {
    const offenders = uiFiles
      .filter((f) => /\bcanSend\b/.test(code(f)))
      .map(rel);
    expect(offenders).toEqual([]);
  });

  it("references no field outside ProfileDto and PersonDto for another person", () => {
    // spec §14.4 (RD-B-61): the server-only person types and an account's
    // identity fields never reach these components; the person shapes they
    // receive are the shipped ProfileDto and PersonDto, whose keys are pinned
    // below.
    const offenders = uiFiles
      .filter((f) =>
        /\b(personId|policyRefuses|PersonView|PersonRef|userId|firstName|lastName|email)\b/.test(
          code(f),
        ),
      )
      .map(rel);
    expect(offenders).toEqual([]);
    const importsSocialAccess = uiFiles
      .filter((f) => /lib\/data\/social-access/.test(code(f)))
      .map(rel);
    expect(importsSocialAccess).toEqual([]);
  });
});

describe("responses about another account keep exactly their shipped keys (RD-B-2)", () => {
  const account = { userId: "me", timeZone: "UTC" } as unknown as Account;
  const person = {
    username: "jordan",
    displayName: "Jordan Lee",
    relationship: "friends" as const,
  };

  it("PersonDto: username, displayName, relationship", () => {
    const dto = personDto({ ...person, extra: "x" } as typeof person);
    expect(Object.keys(JSON.parse(JSON.stringify(dto))).sort()).toEqual([
      "displayName",
      "relationship",
      "username",
    ]);
  });

  it("ProfileDto: PersonDto plus bio and canSend, never an id or a policy", async () => {
    jest.mocked(socialAccess.resolvePerson).mockResolvedValue({
      personId: "secret-user-id",
      ...person,
      bio: "Lifts.",
      canSend: true,
      policyRefuses: false,
    });
    const dto = await getProfile(account, "jordan");
    const json = JSON.stringify(dto);
    expect(Object.keys(JSON.parse(json)).sort()).toEqual([
      "bio",
      "canSend",
      "displayName",
      "relationship",
      "username",
    ]);
    expect(json).not.toContain("secret-user-id");
  });

  it("InvitationSummaryDto: the shipped eight keys, its person a PersonDto", async () => {
    const row = {
      id: "inv-1",
      kind: "template" as const,
      title: "Upper A",
      snapshot: null,
      status: "pending" as const,
      createdAt: new Date("2026-12-01T12:00:00Z"),
      respondedAt: null,
      person: { ...person, personId: "secret-user-id" },
      eligible: true,
    };
    jest
      .mocked(socialAccess.listInvitations)
      .mockResolvedValue({ incoming: [row], outgoing: [row] });
    const res = await listInvitations(account);
    for (const dto of [...res.incoming, ...res.outgoing]) {
      const parsed = JSON.parse(JSON.stringify(dto));
      expect(Object.keys(parsed).sort()).toEqual([
        "createdAt",
        "id",
        "kind",
        "person",
        "respondedAt",
        "status",
        "summary",
        "title",
      ]);
      expect(Object.keys(parsed.person).sort()).toEqual([
        "displayName",
        "relationship",
        "username",
      ]);
    }
    expect(JSON.stringify(res)).not.toContain("secret-user-id");
  });
});
