// Pitch 27 Production release: read-only audit (aggregates only).
//
//   node docs/releases/pitch-27/prod-audit.cjs baseline   # data counts and hashes
//   node docs/releases/pitch-27/prod-audit.cjs verify     # migrations, schema, privacy, RLS
//
// Reads DIRECT_URL (or DATABASE_URL) from the environment and refuses anything
// that is not the overload-prod project (ref ycxvdiklpefyhdclxyau). Every query
// runs inside BEGIN TRANSACTION READ ONLY and ends with ROLLBACK. Prints counts,
// md5 hashes, and schema names only: never a row, a name, an email, or the
// connection string. `baseline` output is stable across the migration, so the
// before and after files can be compared with `diff`.
const { Client } = require("pg");

const PROD = "ycxvdiklpefyhdclxyau";
const DEV = "vdxrmfadikwzodjljbdi";
const mode = process.argv[2] || "verify";
if (!["baseline", "verify"].includes(mode)) {
  console.error("usage: prod-audit.cjs baseline|verify");
  process.exit(2);
}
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

const BASELINE = {
  logged_sets: `SELECT count(*) AS n,
      md5(string_agg(id::text||':'||coalesce(weight_lbs::text,'')||':'||reps::text||':'||coalesce(rir::text,''), ',' ORDER BY id)) AS sets_hash,
      md5(string_agg(id::text||':'||logged_exercise_id::text||':'||set_number::text, ',' ORDER BY id)) AS links_hash
    FROM logged_sets`,
  logged_sessions: `SELECT count(*) AS n, count(*) FILTER (WHERE completed_at IS NOT NULL) AS complete,
      md5(string_agg(id::text||':'||coalesce(session_id::text,'')||':'||coalesce(mesocycle_id::text,'')||':'||scheduled_for::text||':'||coalesce(completed_at::text,''), ',' ORDER BY id)) AS hash
    FROM logged_sessions`,
  logged_exercises: `SELECT count(*) AS n,
      md5(string_agg(id::text||':'||logged_session_id::text||':'||exercise_id::text||':'||coalesce(gym_id::text,'')||':'||coalesce(planned_sets::text,'')||':'||coalesce(target_rep_min::text,'')||':'||coalesce(target_rep_max::text,''), ',' ORDER BY id)) AS hash
    FROM logged_exercises`,
  gym_baselines: `SELECT count(*) AS n,
      md5(string_agg(id::text||':'||gym_id::text||':'||exercise_id::text||':'||weight_lbs::text, ',' ORDER BY id)) AS hash
    FROM gym_exercise_baselines`,
  mesocycles: `SELECT count(*) AS n, count(*) FILTER (WHERE status='active') AS active,
      count(*) FILTER (WHERE status='draft') AS drafts, count(*) FILTER (WHERE status='archived') AS archived,
      (SELECT count(*) FROM (SELECT user_id FROM mesocycles WHERE status='active' GROUP BY user_id HAVING count(*) > 1) x) AS accounts_with_two_active,
      md5(string_agg(id::text||':'||status::text||':'||coalesce(start_date::text,''), ',' ORDER BY id)) AS hash
    FROM mesocycles`,
  counts: `SELECT (SELECT count(*) FROM profiles) AS profiles, (SELECT count(*) FROM gyms) AS gyms,
      (SELECT count(*) FROM goals) AS goals, (SELECT count(*) FROM cardio_logs) AS cardio_logs,
      (SELECT count(*) FROM billing_accounts) AS billing_accounts,
      (SELECT count(*) FROM entitlements WHERE source='comp' AND revoked_at IS NULL AND (ends_at IS NULL OR ends_at > now())) AS open_comps`,
};

const VERIFY = {
  server: `SELECT current_setting('server_version') AS postgres`,
  migrations: `SELECT count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL) AS applied,
      count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL) AS unfinished,
      string_agg(migration_name, ',' ORDER BY migration_name) FILTER (WHERE migration_name >= '9t' AND finished_at IS NOT NULL AND rolled_back_at IS NULL) AS applied_from_9t
    FROM _prisma_migrations`,
  public_tables: `SELECT count(*) AS tables, count(*) FILTER (WHERE NOT c.relrowsecurity) AS rls_off,
      (SELECT count(*) FROM pg_policies WHERE schemaname='public') AS policies
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r'`,
  new_tables: `SELECT relname AS table_name, relrowsecurity AS rls FROM pg_class
    WHERE relname IN ('workout_shares','friendships','user_blocks','share_invitations') AND relkind='r' ORDER BY 1`,
  new_columns: `SELECT table_name, column_name, data_type, column_default FROM information_schema.columns
    WHERE table_schema='public' AND ((table_name='logged_exercises' AND column_name='prepared_sets')
      OR (table_name='profiles' AND column_name IN ('display_name','bio','discoverable','incoming_shares','privacy_chosen_at'))
      OR (table_name='workout_shares' AND column_name='source_mesocycle_id')) ORDER BY 1,2`,
  privacy: `SELECT discoverable, incoming_shares::text AS incoming_shares, (privacy_chosen_at IS NOT NULL) AS chosen, count(*) AS n
    FROM profiles GROUP BY 1,2,3 ORDER BY 1,2,3`,
  new_rows: `SELECT (SELECT count(*) FROM workout_shares) AS workout_shares, (SELECT count(*) FROM friendships) AS friendships,
      (SELECT count(*) FROM user_blocks) AS user_blocks, (SELECT count(*) FROM share_invitations) AS share_invitations,
      (SELECT count(*) FROM logged_exercises WHERE prepared_sets IS NOT NULL) AS prepared_sets_not_null,
      (SELECT count(*) FROM profiles WHERE display_name IS NOT NULL OR bio IS NOT NULL) AS profiles_with_display_name_or_bio`,
  constraints: `SELECT count(*) AS n, string_agg(conname, ',' ORDER BY conname) AS names FROM pg_constraint WHERE conname IN (
      'workout_shares_code_check','workout_shares_title_check','workout_shares_snapshot_check','workout_shares_kind_source_check',
      'logged_exercises_prepared_sets_check','profiles_display_name_check','profiles_bio_check','friendships_order_check',
      'friendships_requested_by_check','friendships_accepted_check','user_blocks_not_self_check','share_invitations_not_self_check',
      'share_invitations_title_check','share_invitations_snapshot_check','share_invitations_responded_check')`,
  foreign_keys: `SELECT count(*) AS n, string_agg(conname||'='||confdeltype::text, ',' ORDER BY conname) AS names FROM pg_constraint
    WHERE contype='f' AND conrelid::regclass::text IN ('workout_shares','friendships','user_blocks','share_invitations')`,
  indexes: `SELECT count(*) AS n, string_agg(indexname, ',' ORDER BY indexname) AS names FROM pg_indexes WHERE indexname IN (
      'workout_shares_code_key','workout_shares_one_live_per_session','workout_shares_one_live_per_logged_session',
      'workout_shares_one_live_per_mesocycle','friendships_pair_key','user_blocks_user_id_blocked_user_id_key',
      'share_invitations_one_pending','mesocycles_single_active_per_user')`,
  triggers: `SELECT count(*) AS n, string_agg(tgname, ',' ORDER BY tgname) AS names FROM pg_trigger WHERE NOT tgisinternal AND tgname IN (
      'workout_shares_user_id_immutable','workout_shares_same_owner_source_session_id',
      'workout_shares_same_owner_source_logged_session_id','workout_shares_same_owner_source_mesocycle_id',
      'user_blocks_user_id_immutable','share_invitations_user_id_immutable')`,
  enums: `SELECT t.typname AS enum, string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) AS labels FROM pg_type t
    JOIN pg_enum e ON e.enumtypid=t.oid
    WHERE t.typname IN ('WorkoutShareKind','IncomingSharePolicy','FriendshipStatus','ShareInvitationStatus','auth_throttle_action')
    GROUP BY 1 ORDER BY 1`,
};

(async () => {
  const c = new Client({
    connectionString: raw,
    ssl: { rejectUnauthorized: false },
  });
  await c.connect();
  await c.query("BEGIN TRANSACTION READ ONLY");
  const out = { project: PROD, mode };
  const queries = mode === "baseline" ? BASELINE : VERIFY;
  for (const [key, sql] of Object.entries(queries)) {
    try {
      const rows = (await c.query(sql)).rows;
      out[key] = rows.length === 1 ? rows[0] : rows;
    } catch (error) {
      // A table that does not exist yet (before the migration) is reported, not fatal.
      out[key] = {
        unavailable:
          error.code === "42P01" ? "table does not exist yet" : error.code,
      };
      await c.query("ROLLBACK");
      await c.query("BEGIN TRANSACTION READ ONLY");
    }
  }
  await c.query("ROLLBACK");
  await c.end();
  console.log(JSON.stringify(out, null, 2));
})().catch((error) => {
  console.error("audit failed:", error.code || error.message);
  process.exit(1);
});
