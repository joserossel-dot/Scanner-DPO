import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { gradePublicTrainingAnswers, validatePublicTrainingSubmission } from './publicTrainingSubmission.js';

const validPayload = {
  client_id: 'empresa.example',
  employee_name: '  Ana Pérez  ',
  employee_email: ' Ana.Perez@Example.COM ',
  declaration_accepted: true,
  answers: [1, 0, 1, 1, 1]
};

test('training submission validation trims bounded fields and normalizes email', () => {
  const result = validatePublicTrainingSubmission(validPayload);
  assert.equal(result.valid, true);
  if (!result.valid) return;
  assert.deepEqual(result.value, {
    clientId: 'empresa.example',
    employeeName: 'Ana Pérez',
    employeeEmail: 'ana.perez@example.com',
    declarationAccepted: true,
    answers: [1, 0, 1, 1, 1]
  });
});

test('training submission accepts the third answer option shown by the public form', () => {
  assert.equal(validatePublicTrainingSubmission({
    ...validPayload,
    answers: [2, 2, 2, 2, 2]
  }).valid, true);
});

test('training submission rejects invalid email, long text, non-boolean declaration and malformed answers', () => {
  for (const patch of [
    { employee_email: 'not-an-email' },
    { employee_name: 'x'.repeat(151) },
    { declaration_accepted: 'true' },
    { answers: [1, 0, 1, 1] },
    { answers: [1, 0, 1, 1, 3] },
    { answers: [1, 0, 1, 1, '1'] }
  ]) {
    assert.equal(validatePublicTrainingSubmission({ ...validPayload, ...patch }).valid, false);
  }
});

test('training quiz grading preserves the configured five-answer score', () => {
  assert.equal(gradePublicTrainingAnswers([1, 0, 1, 1, 1]), 5);
  assert.equal(gradePublicTrainingAnswers([0, 0, 1, 0, 1]), 3);
});

test('public training handlers bind submissions to server-side tenant and limit returned material fields', async () => {
  const source = await readFile(path.resolve(process.cwd(), 'src/routes/api.ts'), 'utf8');
  const submitStart = source.indexOf("router.post('/training/submit'");
  const reportsStart = source.indexOf("router.get('/training/reports'", submitStart);
  const materialsStart = source.indexOf("router.get('/training/materials/:client_id'");
  const updateStart = source.indexOf("router.put('/training/materials/:client_id'", materialsStart);
  assert.notEqual(submitStart, -1);
  assert.notEqual(reportsStart, -1);
  assert.notEqual(materialsStart, -1);
  assert.notEqual(updateStart, -1);

  const submitRoute = source.slice(submitStart, reportsStart);
  assert.match(submitRoute, /validatePublicTrainingSubmission\(req\.body\)/);
  assert.match(submitRoute, /publicTrainingLimiter/);
  assert.match(submitRoute, /SELECT\s+DISTINCT\s+organization_id\s+FROM\s+site_configs\s+WHERE\s+domain\s*=\s*\$1/i);
  assert.match(submitRoute, /INSERT INTO employee_trainings\s*\(client_id,\s*employee_name,\s*employee_email,\s*declaration_accepted,\s*quiz_score,\s*status,\s*organization_id\)/i);
  assert.doesNotMatch(submitRoute, /RETURNING\s+\*/i);
  assert.doesNotMatch(submitRoute, /log:\s*result\.rows\[0\]/i);

  const materialsRoute = source.slice(materialsStart, updateStart);
  assert.match(materialsRoute, /SELECT\s+client_id,\s*presentation_url,\s*policy_text\s+FROM\s+training_materials/i);
  assert.doesNotMatch(materialsRoute, /SELECT\s+\*/i);
});
