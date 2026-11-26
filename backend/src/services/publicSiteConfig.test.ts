import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { serializePublicSiteConfig } from './publicSiteConfig.js';

test('public site config serializes only fields required by the widget', () => {
  const publicConfig = serializePublicSiteConfig({
    domain: 'empresa.example',
    company_name: 'Empresa Ejemplo',
    policy_version: 'v2',
    policy_content: { purposes: ['Atención de clientes'] },
    banner_title: 'Privacidad',
    banner_description: 'Configura tus preferencias',
    api_key: 'pt_live_never_return_this',
    organization_id: 'internal-tenant-id',
    user_id: 'internal-user-id',
    created_at: '2026-01-01T00:00:00.000Z'
  });

  assert.deepEqual(publicConfig, {
    domain: 'empresa.example',
    company_name: 'Empresa Ejemplo',
    policy_version: 'v2',
    policy_content: { purposes: ['Atención de clientes'] },
    banner_title: 'Privacidad',
    banner_description: 'Configura tus preferencias'
  });
  assert.doesNotMatch(JSON.stringify(publicConfig), /api_key|pt_live_|organization_id|user_id/);
});

test('public config route stays public but uses an explicit allowlist and safe serializer', async () => {
  const source = await readFile(path.resolve(process.cwd(), 'src/routes/api.ts'), 'utf8');
  const start = source.indexOf("router.get('/config/:domain'");
  const end = source.indexOf("router.post('/free-scan'", start);
  assert.notEqual(start, -1, 'public config route should exist');
  assert.notEqual(end, -1, 'public config route should end before the free scanner route');
  const route = source.slice(start, end);

  assert.match(route, /SELECT\s+domain,\s*company_name,\s*policy_version,\s*policy_content,\s*banner_title,\s*banner_description\s+FROM\s+site_configs/i);
  assert.doesNotMatch(route, /SELECT\s+\*/i);
  assert.doesNotMatch(route, /api_key|apiKey|organization_id|user_id/i);
  assert.doesNotMatch(route, /authenticateToken|requireOrganizationPermission/);
  assert.match(route, /serializePublicSiteConfig\(config\)/);
  assert.match(route, /Cache-Control',\s*'no-store'/i);
});
