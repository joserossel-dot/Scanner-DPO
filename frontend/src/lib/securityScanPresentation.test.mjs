import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeSecurityScanResult } from './securityScanPresentation.js';

test('100 points and no findings is presented as limited favorable checks, not an alert', () => {
  const summary = summarizeSecurityScanResult({ score: 100, vulnerabilities: [] });
  assert.equal(summary.tone, 'success');
  assert.match(summary.headline, /Sin hallazgos en las comprobaciones ejecutadas/);
  assert.match(summary.headline, /100%/);
  assert.match(summary.limitation, /no es un pentest integral/i);
  assert.match(summary.limitation, /no garantiza/i);
});

test('detected findings remain an alert and include the finding count', () => {
  const summary = summarizeSecurityScanResult({
    score: 70,
    vulnerabilities: [{ id: 'csp_missing' }, { id: 'hsts_missing' }]
  });
  assert.equal(summary.tone, 'alert');
  assert.match(summary.headline, /Hallazgos técnicos detectados: 2/);
  assert.match(summary.headline, /70%/);
});

test('incomplete responses are not presented as successful scans', () => {
  const summary = summarizeSecurityScanResult({ score: 100 });
  assert.equal(summary.tone, 'unknown');
  assert.equal(summary.headline, 'Resultado de auditoría incompleto');
});
