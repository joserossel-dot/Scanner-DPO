import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPLEX_RISK_FACTORS, ELIGIBILITY_RULES_VERSION, evaluateEligibility } from './eligibilityService.js';

const noRiskFactors = Object.fromEntries(COMPLEX_RISK_FACTORS.map(factor => [factor, false])) as Record<string, boolean>;
const standardInput = {
  employeeCount: 50,
  operatesInChile: true,
  industries: ['PROFESSIONAL_SERVICES'],
  riskFactors: noRiskFactors,
  riskAssessmentStatus: 'CONFIRMED' as const
};

test('accepts a standard SME profile only with explicit screening answers', () => {
  const result = evaluateEligibility(standardInput);
  assert.equal(result.decision, 'STANDARD');
  assert.equal(result.rulesVersion, ELIGIBILITY_RULES_VERSION);
  assert.equal(result.rulesVersion, 'SME_SCOPE_V4');
});

test('routes excluded industries and declared complex processing to special assessment', () => {
  const result = evaluateEligibility({
    ...standardInput,
    industries: ['healthcare'],
    riskFactors: { ...noRiskFactors, biometrics: true }
  });
  assert.equal(result.decision, 'SPECIAL_ASSESSMENT');
  assert.equal(result.reasons.length, 3);
});

test('routes an unknown risk review to a professional instead of treating it as negative', () => {
  const result = evaluateEligibility({ ...standardInput, riskAssessmentStatus: 'UNKNOWN' });
  assert.equal(result.decision, 'SPECIAL_ASSESSMENT');
  assert.ok(result.reasons.some(reason => reason.includes('No fue posible confirmar')));
});

test('routes industries outside the initial target segment to manual scope review', () => {
  const result = evaluateEligibility({ ...standardInput, industries: ['RETAIL'] });
  assert.equal(result.decision, 'SPECIAL_ASSESSMENT');
  assert.ok(result.reasons.some(reason => reason.includes('fuera del segmento inicial')));
});

test('routes profiles outside the base package to separately scoped assessment', () => {
  assert.equal(evaluateEligibility({ ...standardInput, employeeCount: 150 }).decision, 'STANDARD_WITH_ADDON');
  assert.equal(evaluateEligibility({ ...standardInput, employeeCount: 251 }).decision, 'SPECIAL_ASSESSMENT');
  assert.equal(evaluateEligibility({ ...standardInput, operatesInChile: false }).decision, 'SPECIAL_ASSESSMENT');
});

test('routes high data volume and sensitive data to additional-advice review, not automatic exclusion', () => {
  for (const factor of ['highVolumePersonalData', 'sensitivePersonalData'] as const) {
    const result = evaluateEligibility({ ...standardInput, riskFactors: { ...noRiskFactors, [factor]: true } });
    assert.equal(result.decision, 'SPECIAL_ASSESSMENT');
    assert.ok(result.reasons.some(reason => reason.includes('asesoría adicional')));
  }
});

test('rejects missing, malformed, or implicit eligibility answers', () => {
  assert.throws(() => evaluateEligibility({ ...standardInput, employeeCount: -1 }));
  assert.throws(() => evaluateEligibility({ ...standardInput, employeeCount: 4.5 }));
  assert.throws(() => evaluateEligibility({ ...standardInput, operatesInChile: undefined as unknown as boolean }));
  assert.throws(() => evaluateEligibility({ ...standardInput, industries: [] }));
  assert.throws(() => evaluateEligibility({ ...standardInput, industries: ['UNKNOWN_CODE'] }));
  assert.throws(() => evaluateEligibility({ ...standardInput, riskFactors: {} }));
  assert.throws(() => evaluateEligibility({ ...standardInput, riskFactors: { ...noRiskFactors, biometrics: undefined as unknown as boolean } }));
  assert.throws(() => evaluateEligibility({ ...standardInput, riskAssessmentStatus: undefined as unknown as 'CONFIRMED' }));
});
