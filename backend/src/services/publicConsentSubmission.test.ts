import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {
  validateConfiguredPolicyVersion,
  validatePublicConsentSubmission,
  validatePublicFormConsentSubmission
} from './publicConsentSubmission.js';

const validConsent = {
  client_id: 'empresa.example',
  domain: 'empresa.example',
  preferences: { essential: true, analytical: false, marketing: true },
  policyVersion: 'v2.1.0',
  userAgent: 'Example Browser'
};

const validFormConsent = {
  client_id: 'empresa.example',
  user_identifier: 'persona@example.cl',
  privacy_policy_accepted: true,
  marketing_opt_in: false,
  privacy_policy_version: 'v2.1.0',
  form_id: 'contacto'
};

test('CMP consent validation normalizes the analytics alias and preserves declared action and version', () => {
  const result = validatePublicConsentSubmission({
    ...validConsent,
    preferences: { essential: true, analytics: true, marketing: false },
    action: 'REVOKED'
  });
  assert.equal(result.valid, true);
  if (!result.valid) return;
  assert.deepEqual(result.value.preferences, {
    essential: true,
    analytical: true,
    analytics: true,
    marketing: false
  });
  assert.equal(result.value.action, 'REVOKED');
  assert.equal(result.value.declaredPolicyVersion, 'v2.1.0');
});

test('CMP consent accepts explicit saved, rejected preferences and omitted action defaults to saved', () => {
  const accepted = validatePublicConsentSubmission(validConsent);
  assert.equal(accepted.valid, true);
  if (accepted.valid) assert.equal(accepted.value.action, 'PREFERENCES_SAVED');
  assert.equal(validatePublicConsentSubmission({
    ...validConsent,
    preferences: { essential: true, analytical: true, marketing: true }
  }).valid, true);
  assert.equal(validatePublicConsentSubmission({
    ...validConsent,
    action: 'PREFERENCES_SAVED'
  }).valid, true);
});

test('CMP consent rejects malformed domain, preference schemas, versions, and user-agent length', () => {
  for (const patch of [
    { domain: 'https://empresa.example' },
    { client_id: 'otro.example' },
    { preferences: { essential: false, analytical: true, marketing: false } },
    { preferences: { essential: true, analytical: 'true', marketing: false } },
    { preferences: { essential: true, analytical: true, analytics: false, marketing: false } },
    { preferences: { essential: true, analytical: true, marketing: false, extra: true } },
    { action: 'accepted' },
    { policyVersion: 'versión con espacios' },
    { userAgent: 'x'.repeat(501) }
  ]) {
    assert.equal(validatePublicConsentSubmission({ ...validConsent, ...patch }).valid, false);
  }
});

test('form consent validation accepts affirmative and negative choices and keeps optional form defaults', () => {
  const accepted = validatePublicFormConsentSubmission(validFormConsent);
  assert.equal(accepted.valid, true);
  if (accepted.valid) {
    assert.equal(accepted.value.privacyPolicyAccepted, true);
    assert.equal(accepted.value.marketingOptIn, false);
    assert.equal(accepted.value.declaredPolicyVersion, 'v2.1.0');
  }

  const rejected = validatePublicFormConsentSubmission({
    ...validFormConsent,
    privacy_policy_accepted: false,
    marketing_opt_in: true,
    action: 'REVOKED',
    form_id: undefined,
    privacy_policy_version: undefined
  });
  assert.equal(rejected.valid, true);
  if (rejected.valid) {
    assert.equal(rejected.value.formId, 'default_contact_form');
    assert.equal(rejected.value.action, 'REVOKED');
    assert.equal(rejected.value.declaredPolicyVersion, null);
  }
});

test('form consent rejects missing, mistyped, oversized and control-character input', () => {
  for (const patch of [
    { client_id: undefined },
    { user_identifier: '' },
    { user_identifier: 'x'.repeat(256) },
    { user_identifier: 'persona\n@example.cl' },
    { privacy_policy_accepted: 'true' },
    { marketing_opt_in: 0 },
    { form_id: 'f'.repeat(256) },
    { privacy_policy_version: 'bad version' },
    { action: 'reject' }
  ]) {
    assert.equal(validatePublicFormConsentSubmission({ ...validFormConsent, ...patch }).valid, false);
  }
});

test('configured policy versions must be present, bounded and syntactically valid', () => {
  assert.equal(validateConfiguredPolicyVersion('v2.1.0'), 'v2.1.0');
  assert.equal(validateConfiguredPolicyVersion(''), null);
  assert.equal(validateConfiguredPolicyVersion('x'.repeat(51)), null);
  assert.equal(validateConfiguredPolicyVersion('version with spaces'), null);
});

test('public consent handlers use validators, server policy versions, trusted request IPs and bounded rate limits', async () => {
  const source = await readFile(path.resolve(process.cwd(), 'src/routes/api.ts'), 'utf8');
  const consentStart = source.indexOf("router.post('/consent/collect'");
  const logsStart = source.indexOf("router.get('/consent/logs'", consentStart);
  const formStart = source.indexOf("router.post('/consent/form-collect'");
  const formLogsStart = source.indexOf("router.get('/consent/form-logs'", formStart);
  assert.notEqual(consentStart, -1);
  assert.notEqual(logsStart, -1);
  assert.notEqual(formStart, -1);
  assert.notEqual(formLogsStart, -1);

  const consentRoute = source.slice(consentStart, logsStart);
  const formRoute = source.slice(formStart, formLogsStart);
  assert.match(consentRoute, /validatePublicConsentSubmission\(req\.body\)/);
  assert.match(source, /store:\s*createRateLimitStore\('public-consent'\)/);
  assert.match(consentRoute, /validateConfiguredPolicyVersion\(configRes\.rows\[0\]\.policy_version\)/);
  assert.match(consentRoute, /policy_version_source/);
  assert.match(consentRoute, /evidence_source/);
  assert.match(consentRoute, /req\.ip/);
  assert.doesNotMatch(consentRoute, /x-forwarded-for/);
  assert.doesNotMatch(consentRoute, /RETURNING\s+\*/i);
  assert.doesNotMatch(consentRoute, /log:\s*result\.rows\[0\]/i);

  assert.match(formRoute, /validatePublicFormConsentSubmission\(req\.body\)/);
  assert.match(source, /store:\s*createRateLimitStore\('public-form-consent'\)/);
  assert.match(formRoute, /validateConfiguredPolicyVersion\(configRes\.rows\[0\]\.policy_version\)/);
  assert.match(formRoute, /policy_version_source/);
  assert.match(formRoute, /evidence_source/);
  assert.match(formRoute, /req\.ip/);
  assert.doesNotMatch(formRoute, /x-forwarded-for/);
  assert.doesNotMatch(formRoute, /RETURNING\s+\*/i);
  assert.doesNotMatch(formRoute, /log:\s*result\.rows\[0\]/i);

  assert.match(source, /router\.post\('\/consent\/collect', publicConsentLimiter/);
  assert.match(source, /router\.post\('\/consent\/form-collect', publicFormConsentLimiter/);
});
