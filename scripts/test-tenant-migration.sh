#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
baseline="$repo_dir/backend/src/database/migrations/001_legacy_baseline.sql"
migration="$repo_dir/backend/src/database/migrations/005_organizations_and_tenant_isolation.sql"
activation="$repo_dir/backend/src/database/migrations/006_tenant_rls_activation.sql"
cluster_dir="$(mktemp -d "${TMPDIR:-/tmp}/scanner-dpo-pg.XXXXXX")"
port="${SCANNER_DPO_TEST_PG_PORT:-55432}"
db_superuser="$(id -un)"

# Debian and Ubuntu install versioned PostgreSQL binaries outside the default
# PATH used by GitHub Actions. pg_config provides the active installation path.
if ! command -v pg_config >/dev/null 2>&1; then
  echo "ERROR: pg_config not found; install the PostgreSQL server development runtime." >&2
  exit 1
fi
postgres_bin="$(pg_config --bindir)"
for postgres_command in initdb pg_ctl createdb psql; do
  if [[ ! -x "$postgres_bin/$postgres_command" ]]; then
    echo "ERROR: PostgreSQL command not found: $postgres_bin/$postgres_command" >&2
    exit 1
  fi
done
export PATH="$postgres_bin:$PATH"

cleanup() {
  pg_ctl -D "$cluster_dir" -m fast stop >/dev/null 2>&1 || true
  rm -rf "$cluster_dir"
}
trap cleanup EXIT

initdb -D "$cluster_dir" -U "$db_superuser" --auth=trust --no-locale --encoding=UTF8 >/dev/null
if ! pg_ctl -D "$cluster_dir" -l "$cluster_dir/postgres.log" \
  -o "-h 127.0.0.1 -p $port -k $cluster_dir" -w start >/dev/null; then
  cat "$cluster_dir/postgres.log" >&2
  exit 1
fi
createdb -U "$db_superuser" -h 127.0.0.1 -p "$port" scanner_dpo_migration_test
psql_cmd=(psql -X -v ON_ERROR_STOP=1 -U "$db_superuser" -h 127.0.0.1 -p "$port" -d scanner_dpo_migration_test)

# Exercise the application's complete initialization path against a genuinely
# empty database before testing a populated legacy contract separately.
createdb -U "$db_superuser" -h 127.0.0.1 -p "$port" scanner_dpo_empty_test
empty_psql_cmd=(psql -X -v ON_ERROR_STOP=1 -U "$db_superuser" -h 127.0.0.1 -p "$port" -d scanner_dpo_empty_test)
(
  cd "$repo_dir/backend"
  DATABASE_URL="postgresql://$db_superuser@127.0.0.1:$port/scanner_dpo_empty_test" \
  DATABASE_SSL_MODE=disable NODE_ENV=test \
    npx --no-install tsx -e \
      "import('./src/database/db.ts').then(async ({ initDb }) => { await initDb(); process.exit(0); }).catch((error) => { console.error(error); process.exit(1); })"
)

# Startup must be idempotent. A second execution must neither reapply nor
# duplicate migrations.
(
  cd "$repo_dir/backend"
  DATABASE_URL="postgresql://$db_superuser@127.0.0.1:$port/scanner_dpo_empty_test" \
  DATABASE_SSL_MODE=disable NODE_ENV=test \
    npx --no-install tsx -e \
      "import('./src/database/db.ts').then(async ({ initDb }) => { await initDb(); process.exit(0); }).catch((error) => { console.error(error); process.exit(1); })"
)

migration_count="$(find "$repo_dir/backend/src/database/migrations" -maxdepth 1 -type f -name '[0-9][0-9][0-9]_*.sql' | wc -l | tr -d ' ')"
psql -X -v ON_ERROR_STOP=1 -U "$db_superuser" -h 127.0.0.1 -p "$port" -d scanner_dpo_empty_test <<'SQL'
DO $$ BEGIN
 IF to_regclass('public.organizations') IS NULL THEN RAISE EXCEPTION 'empty initialization did not apply migration 005'; END IF;
 IF (SELECT count(*) FROM schema_migrations WHERE version = '005_organizations_and_tenant_isolation.sql') <> 1 THEN RAISE EXCEPTION 'migration runner did not record migration 005'; END IF;
END $$;
SQL
actual_migration_count="$(psql -X -A -t -v ON_ERROR_STOP=1 -U "$db_superuser" -h 127.0.0.1 -p "$port" -d scanner_dpo_empty_test -c 'SELECT count(*) FROM schema_migrations')"
if [[ "$actual_migration_count" != "$migration_count" ]]; then
  echo "ERROR: schema_migrations has $actual_migration_count records, expected $migration_count SQL files" >&2
  exit 1
fi

# Minimal schema produced by legacy initialization before migration 005.
"${psql_cmd[@]}" <<'SQL'
CREATE TABLE users (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email TEXT NOT NULL, company_name TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE site_configs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id), domain TEXT NOT NULL);
CREATE TABLE audit_reports (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id));
CREATE TABLE consent_logs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id), domain TEXT);
CREATE TABLE arco_requests (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id), domain TEXT);
CREATE TABLE international_transfers (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id), domain TEXT);
CREATE TABLE security_incidents (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id), domain TEXT);
CREATE TABLE privacy_policies (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id));
CREATE TABLE risk_matrix (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id));
CREATE TABLE whistleblower_reports (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id));
CREATE TABLE ropa_inventory (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id));
CREATE TABLE document_downloads (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id));
CREATE TABLE implementation_requests (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id));
CREATE TABLE documents (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_id UUID REFERENCES users(id));
CREATE TABLE form_consent_logs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_id TEXT);
CREATE TABLE employee_trainings (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_id TEXT);
CREATE TABLE training_materials (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), client_id TEXT);
INSERT INTO users (id, email, company_name) VALUES
 ('00000000-0000-0000-0000-000000000001', 'one@example.test', 'One'),
 ('00000000-0000-0000-0000-000000000002', 'two@example.test', 'Two');
INSERT INTO site_configs (user_id, domain) VALUES
 ('00000000-0000-0000-0000-000000000001', 'one.example'),
 ('00000000-0000-0000-0000-000000000001', 'shared.example'),
 ('00000000-0000-0000-0000-000000000002', 'shared.example');
INSERT INTO audit_reports (user_id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO documents (client_id) VALUES ('00000000-0000-0000-0000-000000000002');
INSERT INTO form_consent_logs (client_id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO consent_logs (domain) VALUES ('one.example'), ('shared.example'), ('unknown.example');
SQL

# The additive baseline must be safe on a populated installation that predates
# schema_migrations, and a repeated application must preserve every row.
"${psql_cmd[@]}" -f "$baseline" >/dev/null
"${psql_cmd[@]}" -f "$baseline" >/dev/null
legacy_user_count="$("${psql_cmd[@]}" -A -t -c 'SELECT count(*) FROM users')"
if [[ "$legacy_user_count" != "2" ]]; then
  echo "ERROR: baseline migration changed legacy user rows" >&2
  exit 1
fi

"${psql_cmd[@]}" -f "$migration" >/dev/null
"${psql_cmd[@]}" -f "$migration" >/dev/null

"${psql_cmd[@]}" <<'SQL'
DO $$
DECLARE org_one UUID; org_two UUID;
BEGIN
 SELECT default_organization_id INTO org_one FROM users WHERE email = 'one@example.test';
 SELECT default_organization_id INTO org_two FROM users WHERE email = 'two@example.test';
 IF org_one IS NULL OR org_two IS NULL OR org_one = org_two THEN RAISE EXCEPTION 'organization backfill failed'; END IF;
 IF (SELECT count(*) FROM organization_memberships) <> 2 THEN RAISE EXCEPTION 'membership idempotence failed'; END IF;
 IF (SELECT count(*) FROM membership_roles mr JOIN roles r ON r.id = mr.role_id WHERE r.code = 'organization_owner') <> 2 THEN RAISE EXCEPTION 'owner roles failed'; END IF;
 IF (SELECT organization_id FROM audit_reports LIMIT 1) <> org_one THEN RAISE EXCEPTION 'user_id backfill failed'; END IF;
 IF (SELECT organization_id FROM documents LIMIT 1) <> org_two THEN RAISE EXCEPTION 'UUID client_id backfill failed'; END IF;
 IF (SELECT organization_id FROM form_consent_logs LIMIT 1) <> org_one THEN RAISE EXCEPTION 'text client_id backfill failed'; END IF;
 IF (SELECT organization_id FROM consent_logs WHERE domain = 'one.example') <> org_one THEN RAISE EXCEPTION 'domain backfill failed'; END IF;
 IF (SELECT organization_id FROM consent_logs WHERE domain = 'shared.example') IS NOT NULL THEN RAISE EXCEPTION 'ambiguous domain assigned'; END IF;
 IF (SELECT organization_id FROM consent_logs WHERE domain = 'unknown.example') IS NOT NULL THEN RAISE EXCEPTION 'unknown domain assigned'; END IF;
END $$;
CREATE ROLE scanner_app NOLOGIN;
GRANT USAGE ON SCHEMA public TO scanner_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON site_configs TO scanner_app;
SQL

"${psql_cmd[@]}" -f "$activation" >/dev/null
"${psql_cmd[@]}" <<'SQL'
BEGIN;
SELECT set_config('app.organization_id', (SELECT default_organization_id::text FROM users WHERE email = 'one@example.test'), true);
SET LOCAL ROLE scanner_app;
DO $$ BEGIN
 IF (SELECT count(*) FROM site_configs) <> 2 THEN RAISE EXCEPTION 'tenant one row count failed'; END IF;
 IF EXISTS (SELECT 1 FROM site_configs WHERE user_id = '00000000-0000-0000-0000-000000000002') THEN RAISE EXCEPTION 'cross-tenant row visible'; END IF;
END $$;
ROLLBACK;
SQL

"${empty_psql_cmd[@]}" <<'SQL'
GRANT USAGE ON SCHEMA public TO scanner_app;
GRANT SELECT ON discovery_schema_versions TO scanner_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON discovery_sessions, discovered_processes TO scanner_app;
INSERT INTO organizations (id, name, slug) VALUES
  ('11110000-0000-4000-8000-000000000001', 'Tenant One', 'tenant-one-test'),
  ('11110000-0000-4000-8000-000000000002', 'Tenant Two', 'tenant-two-test');
DO $$
DECLARE schema_id UUID;
BEGIN
  SELECT id INTO schema_id FROM discovery_schema_versions
    WHERE schema_code = 'SME_DATA_DISCOVERY' AND locale = 'es-CL' AND status = 'ACTIVE';
  IF schema_id IS NULL THEN RAISE EXCEPTION 'active discovery schema was not seeded'; END IF;
  INSERT INTO discovery_sessions (id, organization_id, schema_version_id) VALUES
    ('22220000-0000-4000-8000-000000000001', '11110000-0000-4000-8000-000000000001', schema_id),
    ('22220000-0000-4000-8000-000000000002', '11110000-0000-4000-8000-000000000002', schema_id);
  INSERT INTO discovered_processes
    (id, organization_id, session_id, process_template_code, display_name, answers, unknown_fields, completeness_percent, review_status)
  VALUES
    ('33330000-0000-4000-8000-000000000001', '11110000-0000-4000-8000-000000000001', '22220000-0000-4000-8000-000000000001', 'OTHER', 'Tenant One process', '{}'::jsonb, '[]'::jsonb, 0, 'NEEDS_INFORMATION'),
    ('33330000-0000-4000-8000-000000000002', '11110000-0000-4000-8000-000000000002', '22220000-0000-4000-8000-000000000002', 'OTHER', 'Tenant Two process', '{}'::jsonb, '[]'::jsonb, 0, 'NEEDS_INFORMATION');
END $$;
BEGIN;
SELECT set_config('app.organization_id', '11110000-0000-4000-8000-000000000001', TRUE);
SET LOCAL ROLE scanner_app;
DO $$
DECLARE affected INTEGER;
BEGIN
  IF (SELECT count(*) FROM discovery_sessions) <> 1 THEN RAISE EXCEPTION 'discovery session RLS visibility failed'; END IF;
  IF (SELECT count(*) FROM discovered_processes) <> 1 THEN RAISE EXCEPTION 'discovery process RLS visibility failed'; END IF;
  IF EXISTS (SELECT 1 FROM discovered_processes WHERE id = '33330000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'cross-tenant discovery process visible';
  END IF;
  UPDATE discovered_processes SET display_name = 'Unauthorized change'
    WHERE id = '33330000-0000-4000-8000-000000000002';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 0 THEN RAISE EXCEPTION 'cross-tenant discovery update succeeded'; END IF;
  BEGIN
    INSERT INTO discovery_sessions (organization_id, schema_version_id)
      SELECT '11110000-0000-4000-8000-000000000002', id FROM discovery_schema_versions
      WHERE schema_code = 'SME_DATA_DISCOVERY' AND locale = 'es-CL' AND status = 'ACTIVE';
    RAISE EXCEPTION 'cross-tenant discovery insert unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
ROLLBACK;
BEGIN;
SET LOCAL ROLE scanner_app;
DO $$ BEGIN
  IF (SELECT count(*) FROM discovery_sessions) <> 0 THEN RAISE EXCEPTION 'organization context leaked between transactions'; END IF;
END $$;
ROLLBACK;
BEGIN;
SELECT set_config('app.organization_id', '11110000-0000-4000-8000-000000000001', TRUE);
SET LOCAL ROLE scanner_app;
COMMIT;
BEGIN;
SET LOCAL ROLE scanner_app;
DO $$ BEGIN
  IF (SELECT count(*) FROM discovery_sessions) <> 0 THEN RAISE EXCEPTION 'organization context leaked after commit'; END IF;
END $$;
ROLLBACK;
SQL

echo "PASS: empty initialization, legacy backfill, runner/direct idempotence, ambiguous ownership, and legacy/discovery RLS isolation"
