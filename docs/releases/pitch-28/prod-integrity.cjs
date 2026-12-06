// Pitch 28 release: read-only integrity fingerprint of every training table.
// Usage: CUTOFF=<iso> node integrity.cjs  (under vercel env run, production)
const { Client } = require("pg");
const PROD = "ycxvdiklpefyhdclxyau";
const raw = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!raw) {
  console.error("STOP: no DIRECT_URL");
  process.exit(1);
}
const u = new URL(raw);
if (!(u.hostname + decodeURIComponent(u.username)).includes(PROD)) {
  console.error("STOP: not overload-prod");
  process.exit(1);
}
const CUTOFF = process.env.CUTOFF;
if (!CUTOFF) {
  console.error("STOP: CUTOFF");
  process.exit(1);
}
const TABLES = [
  "logged_sets",
  "logged_exercises",
  "logged_sessions",
  "goals",
  "mesocycles",
  "sessions",
  "session_exercises",
  "gyms",
  "gym_exercise_baselines",
  "cardio_logs",
  "missed_day_resolutions",
  "schedule_moves",
  "exercises",
  "profiles",
  "entitlements",
];
(async () => {
  const c = new Client({
    connectionString: raw,
    ssl: { rejectUnauthorized: false },
  });
  await c.connect();
  await c.query("BEGIN TRANSACTION READ ONLY");
  const out = {
    cutoff: CUTOFF,
    at: new Date().toISOString(),
    ro: (await c.query("SELECT current_setting('transaction_read_only') r"))
      .rows[0].r,
    tables: {},
  };
  for (const t of TABLES) {
    const cols = (
      await c.query(
        "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1",
        [t],
      )
    ).rows.map((r) => r.column_name);
    if (!cols.length) {
      out.tables[t] = "missing";
      continue;
    }
    const hasC = cols.includes("created_at"),
      hasU = cols.includes("updated_at");
    const before = hasC ? "created_at <= $1::timestamptz" : "true";
    const q = `SELECT count(*) AS total,
       count(*) FILTER (WHERE ${before}) AS existed,
       ${hasU ? `count(*) FILTER (WHERE ${before} AND updated_at > $1::timestamptz)` : "NULL"} AS changed_since,
       md5(coalesce(string_agg(row_to_json(x)::text, '|' ORDER BY row_to_json(x)::text) FILTER (WHERE ${before.replace(/created_at/g, "x.created_at")}), '')) AS existed_hash
       FROM ${t} x`;
    const r = (await c.query(q.replace(/\$1/g, "'" + CUTOFF + "'"))).rows[0];
    out.tables[t] = r;
  }
  await c.query("ROLLBACK");
  await c.end();
  console.log(JSON.stringify(out, null, 1));
})().catch((e) => {
  console.error("failed:", e.code || e.message);
  process.exit(1);
});
