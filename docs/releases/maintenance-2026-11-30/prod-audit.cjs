// Post-TestFlight maintenance release (#406, #407, #408): read-only Production audit.
//
//   vercel env run --environment production -- node docs/releases/maintenance-2026-11-30/prod-audit.cjs
//   (copy to a scratch folder with an absolute `pg` require when run outside the repo root)
//
// Refuses anything but overload-prod; every query runs in BEGIN TRANSACTION READ ONLY
// and ends with ROLLBACK. Prints counts and hashes only: never a row, a name, an email,
// or the connection string.
const { Client } = require("pg");

const PROD = "ycxvdiklpefyhdclxyau";
const DEV = "vdxrmfadikwzodjljbdi";
const raw = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!raw) {
  console.error("STOP: DIRECT_URL is not set");
  process.exit(1);
}
const url = new URL(raw);
const who = `${url.hostname} ${decodeURIComponent(url.username)}`;
if (!who.includes(PROD) || who.includes(DEV)) {
  console.error("STOP: this connection is not overload-prod");
  process.exit(1);
}

const Q = {
  identity: `SELECT current_database() AS db, current_setting('server_version') AS postgres,
      current_setting('transaction_read_only') AS read_only,
      (SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL) AS migrations_applied,
      (SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL) AS migrations_unfinished,
      (SELECT max(migration_name) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL) AS latest_migration`,
  // §3A: a planned day both skipped (or shifted) and trained on the same block.
  skipped_and_trained: `SELECT r.outcome::text AS outcome, count(*) AS pairs,
      count(DISTINCT r.user_id) AS accounts,
      count(*) FILTER (WHERE ls.status = 'complete') AS workouts_completed,
      count(*) FILTER (WHERE ls.status <> 'complete') AS workouts_open,
      count(*) FILTER (WHERE ls.created_at >= r.created_at) AS workout_after_resolution,
      count(*) FILTER (WHERE abs(extract(epoch FROM ls.created_at - r.created_at)) < 5) AS within_5s,
      (SELECT count(*) FROM logged_sets s JOIN logged_exercises le ON le.id = s.logged_exercise_id
        WHERE le.logged_session_id = ANY(array_agg(ls.id))) AS sets_in_those_workouts
    FROM missed_day_resolutions r
    JOIN logged_sessions ls ON ls.mesocycle_id = r.mesocycle_id AND ls.scheduled_for = r.missed_on
    WHERE r.outcome IN ('skipped','shifted') AND ls.kind = 'planned'
    GROUP BY 1 ORDER BY 1`,
  // A planned workout started after its block's last change while the block is archived
  // (an approximation of "started on a block being archived": archive time isn't stored).
  workouts_on_archived_blocks: `SELECT count(*) AS planned_on_archived,
      count(*) FILTER (WHERE ls.created_at > m.updated_at) AS created_after_block_last_change,
      count(*) FILTER (WHERE ls.status = 'in_progress') AS open_on_archived
    FROM logged_sessions ls JOIN mesocycles m ON m.id = ls.mesocycle_id
    WHERE ls.kind = 'planned' AND m.status = 'archived'`,
  resolutions: `SELECT outcome::text AS outcome, count(*) AS n FROM missed_day_resolutions GROUP BY 1 ORDER BY 1`,
  schedule_moves: `SELECT count(*) AS n FROM schedule_moves`,
  idempotency: `SELECT count(*) AS n,
      count(*) FILTER (WHERE created_at < now() - interval '7 days') AS older_than_7_days,
      count(*) FILTER (WHERE response_status IS NULL) AS unfinished,
      floor(extract(epoch FROM now() - min(created_at)) / 86400) AS oldest_age_days,
      count(DISTINCT user_id) AS accounts
    FROM api_idempotency_keys`,
  privacy: `SELECT discoverable, incoming_shares::text AS incoming_shares, (privacy_chosen_at IS NOT NULL) AS chosen, count(*) AS n
    FROM profiles GROUP BY 1,2,3 ORDER BY 1,2,3`,
  data_baseline: `SELECT (SELECT count(*) FROM logged_sets) AS logged_sets,
      (SELECT md5(string_agg(id::text||':'||coalesce(weight_lbs::text,'')||':'||reps::text||':'||coalesce(rir::text,''), ',' ORDER BY id)) FROM logged_sets) AS sets_hash,
      (SELECT count(*) FROM logged_sessions) AS logged_sessions,
      (SELECT count(*) FROM logged_exercises) AS logged_exercises,
      (SELECT count(*) FROM gym_exercise_baselines) AS gym_baselines,
      (SELECT count(*) FROM profiles) AS profiles,
      (SELECT count(*) FROM mesocycles WHERE status='active') AS active_blocks,
      (SELECT count(*) FROM (SELECT user_id FROM mesocycles WHERE status='active' GROUP BY user_id HAVING count(*) > 1) x) AS accounts_with_two_active`,
  rls: `SELECT count(*) AS tables, count(*) FILTER (WHERE NOT c.relrowsecurity) AS rls_off,
      (SELECT count(*) FROM pg_policies WHERE schemaname='public') AS policies
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r'`,
};

(async () => {
  const c = new Client({
    connectionString: raw,
    ssl: { rejectUnauthorized: false },
  });
  await c.connect();
  await c.query("BEGIN TRANSACTION READ ONLY");
  const out = { project: PROD, at: new Date().toISOString() };
  for (const [key, sql] of Object.entries(Q)) {
    try {
      const rows = (await c.query(sql)).rows;
      out[key] = rows.length === 1 ? rows[0] : rows;
    } catch (error) {
      out[key] = { failed: error.code || error.message };
      await c.query("ROLLBACK");
      await c.query("BEGIN TRANSACTION READ ONLY");
    }
  }
  await c.query("ROLLBACK");
  await c.end();
  const on = (v) =>
    String(v ?? "")
      .trim()
      .toLowerCase() === "true";
  out.switches = {
    free_pro_period: on(process.env.OVERLOAD_FREE_PRO_PERIOD),
    stripe_billing_enabled: on(process.env.STRIPE_BILLING_ENABLED),
    tour_auto_start: on(process.env.MOBILE_TOUR_AUTO_START),
    min_app_version_set: Boolean(process.env.MOBILE_MIN_APP_VERSION),
    min_app_version: process.env.MOBILE_MIN_APP_VERSION || null,
    latest_app_version: process.env.MOBILE_LATEST_APP_VERSION || null,
    maintenance: process.env.MOBILE_MAINTENANCE || null,
  };
  console.log(JSON.stringify(out, null, 2));
})().catch((error) => {
  console.error("audit failed:", error.code || error.message);
  process.exit(1);
});
