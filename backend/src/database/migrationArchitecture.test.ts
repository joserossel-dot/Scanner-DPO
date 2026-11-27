import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

test('startup delegates all schema changes to the migration runner', async () => {
  const source = await readFile(path.resolve(process.cwd(), 'src/database/db.ts'), 'utf8');
  assert.match(source, /runMigrations\(pool\)/);
  assert.doesNotMatch(source, /CREATE\s+TABLE|ALTER\s+TABLE|INSERT\s+INTO|UPDATE\s+/i);
});

test('baseline migration is additive and defines migration 005 dependencies', async () => {
  const sql = await readFile(path.resolve(process.cwd(), 'src/database/migrations/001_legacy_baseline.sql'), 'utf8');
  for (const table of ['users', 'site_configs', 'audit_reports', 'arco_requests', 'ropa_inventory', 'documents']) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, 'i'));
  }
  assert.doesNotMatch(sql, /^\s*(?:DROP|TRUNCATE|DELETE)\b/im);
});

test('security incidents do not require an unrelated CMP site configuration', async () => {
  const sql = await readFile(path.resolve(process.cwd(), 'src/database/migrations/016_security_incident_domain_independence.sql'), 'utf8');
  assert.match(sql, /ALTER TABLE security_incidents\s+DROP CONSTRAINT IF EXISTS security_incidents_domain_fkey/i);
  assert.match(sql, /CREATE INDEX IF NOT EXISTS idx_incidents_domain/i);
  assert.doesNotMatch(sql, /DELETE\s+FROM|TRUNCATE\s+/i);
});

test('employee training backfill only assigns unambiguous domain ownership', async () => {
  const sql = await readFile(path.resolve(process.cwd(), 'src/database/migrations/020_backfill_employee_training_organization_ids.sql'), 'utf8');
  assert.match(sql, /GROUP BY domain\s+HAVING COUNT\(DISTINCT organization_id\) = 1/i);
  assert.match(sql, /UPDATE employee_trainings training\s+SET organization_id = domain_organization\.organization_id/i);
  assert.match(sql, /training\.organization_id IS NULL\s+AND training\.client_id = domain_organization\.domain/i);
  assert.match(sql, /RAISE WARNING/i);
  assert.doesNotMatch(sql, /^\s*(?:DROP|TRUNCATE|DELETE)\b/im);
});

test('consent evidence provenance separates browser declarations from server configuration', async () => {
  const sql = await readFile(path.resolve(process.cwd(), 'src/database/migrations/021_consent_evidence_provenance.sql'), 'utf8');
  for (const table of ['consent_logs', 'form_consent_logs']) {
    assert.match(sql, new RegExp(`ALTER TABLE ${table}[\\s\\S]*?declared_policy_version VARCHAR\\(50\\)`, 'i'));
    assert.match(sql, new RegExp(`ALTER TABLE ${table}[\\s\\S]*?declared_policy_version_matches_config BOOLEAN`, 'i'));
    assert.match(sql, new RegExp(`evidence_source VARCHAR\\(30\\) NOT NULL DEFAULT 'legacy_unclassified'`, 'i'));
    assert.match(sql, new RegExp(`policy_version_source VARCHAR\\(30\\) NOT NULL DEFAULT 'legacy_unclassified'`, 'i'));
  }
  assert.doesNotMatch(sql, /^\s*(?:DROP|TRUNCATE|DELETE)\b/im);
});
