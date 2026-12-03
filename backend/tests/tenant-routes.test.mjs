import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const routePath = (name) => new URL(`../src/routes/${name}.ts`, import.meta.url);

test('private compliance routers resolve an active organization', async () => {
  for (const name of ['ropa', 'transfers', 'incidents', 'reports', 'remediation', 'dpoSuite', 'ai', 'serviceWorkspace']) {
    const source = await readFile(routePath(name), 'utf8');
    assert.match(source, /router\.use\(authenticateToken\);/);
    assert.match(source, /router\.use\(resolveActiveOrganization\);/);
    assert.match(source, /requireOrganizationPermission\('/);
    assert.doesNotMatch(source, /import cors from 'cors'/);
    assert.doesNotMatch(source, /adminCors/);
  }
});
test('tenant-owned CRUD routes filter and write organization_id', async () => {
  for (const name of ['ropa', 'transfers', 'incidents', 'reports', 'remediation', 'dpoSuite', 'serviceWorkspace']) {
    const source = await readFile(routePath(name), 'utf8');
    assert.match(source, /organization_id/);
    assert.match(source, /req\.organization\.id/);
  }
});

test('public ARCO intake resolves organization ownership and creates an operational task', async () => {
  const source = await readFile(routePath('api'), 'utf8');
  assert.match(source, /INSERT INTO arco_requests[\s\S]*organization_id, engagement_id/);
  assert.match(source, /FROM site_configs sc[\s\S]*WHERE sc\.domain = \$1/);
  assert.match(source, /INSERT INTO compliance_tasks[\s\S]*activity_code/);
});

test('managed documents require tenant permissions and professional review', async () => {
  const source = await readFile(routePath('serviceWorkspace'), 'utf8');
  assert.match(source, /documents\/generate', requireOrganizationPermission\('compliance\.write'\)/);
  assert.match(source, /documents\/:id\/review', requireOrganizationPermission\('service\.review'\)/);
  assert.match(source, /workflow_status = \$1/);
  assert.match(source, /INSERT INTO compliance_reviews/);
});

test('eligibility endpoint rejects incomplete answers instead of defaulting to a standard profile', async () => {
  const source = await readFile(routePath('serviceWorkspace'), 'utf8');
  assert.match(source, /typeof operatesInChile !== 'boolean'/);
  assert.match(source, /industries\.length === 0/);
  assert.match(source, /riskAssessmentStatus !== 'CONFIRMED' && riskAssessmentStatus !== 'UNKNOWN'/);
  assert.match(source, /risk_assessment_status: riskAssessmentStatus/);
  assert.doesNotMatch(source, /operates_in_chile !== false/);
});

test('eligibility review and activation require the current rules version', async () => {
  const source = await readFile(routePath('serviceWorkspace'), 'utf8');
  assert.match(source, /eligibility_assessments WHERE organization_id = \$1 ORDER BY created_at DESC, id DESC/);
  assert.match(source, /existingAssessment\.rows\[0\]\.rules_version !== ELIGIBILITY_RULES_VERSION/);
  assert.match(source, /latest_assessment\.rules_version = \$2/);
  assert.match(source, /latest_assessment\.decision IN \('STANDARD', 'STANDARD_WITH_ADDON'\)/);
});

test('special assessments can request a tenant-scoped, idempotent personalized consultation without rejection or standard activation', async () => {
  const source = await readFile(routePath('serviceWorkspace'), 'utf8');
  const frontend = await readFile(new URL('../../frontend/src/pages/dashboard/components/ServiceWorkspaceView.tsx', import.meta.url), 'utf8');
  const requestRoute = source.match(/router\.post\('\/engagement\/personalized-consultation'[\s\S]*?\n\}\);/)?.[0];
  const eligibilityReviewRoute = source.match(/router\.post\('\/eligibility\/:id\/review'[\s\S]*?\n\}\);/)?.[0];
  const activationRoute = source.match(/router\.post\('\/engagement\/activate'[\s\S]*?\n\}\);/)?.[0];
  assert.ok(requestRoute, 'personalized consultation route exists');
  assert.ok(eligibilityReviewRoute, 'eligibility review route exists');
  assert.ok(activationRoute, 'standard activation route exists');
  assert.match(requestRoute, /requireOrganizationPermission\('service\.manage'\)/);
  assert.match(requestRoute, /WHERE organization_id = \$1[\s\S]*?\[req\.organization\.id\]/);
  assert.match(requestRoute, /WHERE id = \$1 AND organization_id = \$2 FOR UPDATE/);
  assert.match(requestRoute, /assessment\.decision !== 'SPECIAL_ASSESSMENT'/);
  assert.match(requestRoute, /decision = 'ESCALATED'[\s\S]*?PERSONALIZED_CONSULTATION_REQUEST:%/);
  assert.match(requestRoute, /INSERT INTO compliance_reviews[\s\S]*VALUES \(\$1, 'ELIGIBILITY', \$2, 'ESCALATED', \$3, NULL, \$4\)/);
  assert.match(requestRoute, /existingRequest\.rowCount\s*\?\s*existingRequest\s*:\s*await client\.query/);
  assert.match(requestRoute, /existingRequest\.rowCount \? 200 : 201/);
  assert.match(requestRoute, /service_tier = 'SPECIAL'/);
  assert.doesNotMatch(requestRoute, /INSERT INTO (compliance_tasks|periodic_reviews)/);
  assert.match(eligibilityReviewRoute, /!\['APPROVED', 'CHANGES_REQUESTED'\]\.includes\(professionalStatus\)/);
  assert.doesNotMatch(eligibilityReviewRoute, /professionalStatus === 'REJECTED'/);
  assert.match(activationRoute, /latest_assessment\.decision IN \('STANDARD', 'STANDARD_WITH_ADDON'\)/);
  assert.match(frontend, /Solicitar asesoría personalizada/);
  assert.match(frontend, /!personalizedConsulting && <section className="card col-12">\s*<h3><ClipboardList[^\n]*Próximas tareas/);
  assert.match(frontend, /!personalizedConsulting && <section className="card col-12">\s*<h3><CalendarDays[^\n]*Calendario de revisiones/);
  assert.match(frontend, /!personalizedConsulting && <section className="card col-12">\s*<h3><FileText[^\n]*Paquete documental/);
});

test('historical eligibility reviews cannot confirm risk factors added by a newer rules version', async () => {
  const source = await readFile(new URL('../../frontend/src/pages/dashboard/components/ServiceWorkspaceView.tsx', import.meta.url), 'utf8');
  assert.match(source, /workspaceData\.eligibility\?\.rules_version === workspaceData\.currentEligibilityRulesVersion/);
  assert.match(source, /setRiskAssessmentStatus\(hasCurrentEligibilityRules &&/);
});

test('discovery session recovery returns tenant-owned processes and only edits unmapped ones', async () => {
  const source = await readFile(routePath('discovery'), 'utf8');
  assert.match(source, /import \{ withOrganizationTransaction \}/);
  assert.equal((source.match(/withOrganizationTransaction\(/g) || []).length, 6);
  assert.match(source, /set_config\('app\.organization_id', \$1, true\)/);
  assert.match(source, /pg_advisory_xact_lock\(2107038, hashtext\(\$1\)\)/);
  assert.match(source, /SELECT \* FROM discovery_sessions WHERE organization_id = \$1 AND status = 'IN_PROGRESS'/);
  assert.match(source, /Error fetching current discovery session/);
  assert.match(source, /router\.get\('\/sessions\/:id'[\s\S]*discovered_processes WHERE session_id = \$1 AND organization_id = \$2/);
  assert.match(source, /router\.put\('\/processes\/:id\/answers'/);
  assert.match(source, /mapped_flow_id IS NULL/);
});

test('saving a new discovery process promotes it to an editable persisted record', async () => {
  const source = await readFile(new URL('../../frontend/src/pages/dashboard/components/BusinessDiscoveryQuestionnaire.tsx', import.meta.url), 'utf8');
  assert.match(source, /sessions\/\$\{started\.id\}/);
  assert.match(source, /setProcesses\(Array\.isArray\(activeSession\.processes\)/);
  assert.match(source, /if \(!isEditing\) setSelected\(\(current(?::\s*any)?\) => current && current\.code === selected\.code \? \{ \.\.\.current, id: saved\.id \} : current\)/);
});

test('RoPA writes the expanded data-flow fields within the active organization', async () => {
  const source = await readFile(routePath('ropa'), 'utf8');
  for (const field of [
    'systems', 'data_sources', 'data_subject_categories', 'recipients', 'deletion_method',
    'contains_sensitive_data', 'legal_basis_rationale', 'retention_legal_basis',
    'security_measures', 'review_due_at', 'automated_decisions'
  ]) {
    assert.match(source, new RegExp(field));
  }
  assert.match(source, /service_engagements WHERE organization_id = \$2/);
});

test('risk, transfer, control and evidence links validate tenant ownership', async () => {
  const dpo = await readFile(routePath('dpoSuite'), 'utf8');
  const transfers = await readFile(routePath('transfers'), 'utf8');
  const service = await readFile(routePath('serviceWorkspace'), 'utf8');
  assert.match(dpo, /ropa_inventory WHERE id = \$1 AND organization_id = \$2/);
  assert.match(dpo, /control_assessments/);
  assert.match(transfers, /ropa_inventory WHERE id = \$1 AND organization_id = \$2/);
  assert.match(service, /El registro asociado no pertenece a la organización/);
});

test('superadmin can assign only defined managed-service roles transactionally', async () => {
  const source = await readFile(routePath('admin'), 'utf8');
  assert.match(source, /service_consultant', 'legal_reviewer', 'arco_operator/);
  assert.match(source, /INSERT INTO organization_memberships/);
  assert.match(source, /INSERT INTO membership_roles/);
  assert.match(source, /client\.query\('BEGIN'\)/);
  assert.match(source, /client\.query\('ROLLBACK'\)/);
});

test('registration provisions a complete organization owner transactionally', async () => {
  const source = await readFile(routePath('auth'), 'utf8');
  assert.match(source, /client\.query\('BEGIN'\)/);
  assert.match(source, /provisionOrganizationForUser\(client/);
  assert.match(source, /client\.query\('COMMIT'\)/);
  assert.match(source, /client\.query\('ROLLBACK'\)/);
  assert.match(source, /client\.release\(\)/);
});
