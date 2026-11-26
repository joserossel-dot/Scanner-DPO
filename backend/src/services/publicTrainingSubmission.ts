export interface PublicTrainingSubmission {
  clientId: string;
  employeeName: string;
  employeeEmail: string;
  declarationAccepted: true;
  answers: [number, number, number, number, number];
}

export type PublicTrainingSubmissionResult =
  | { valid: true; value: PublicTrainingSubmission }
  | { valid: false; error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CORRECT_ANSWERS = [1, 0, 1, 1, 1] as const;
const INVALID_SUBMISSION = 'Los datos de capacitación no son válidos.';

function boundedText(value: unknown, maximumLength: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maximumLength || /[\u0000-\u001f\u007f]/u.test(trimmed)) return null;
  return trimmed;
}

export function validatePublicTrainingSubmission(input: unknown): PublicTrainingSubmissionResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, error: INVALID_SUBMISSION };
  }

  const body = input as Record<string, unknown>;
  const clientId = boundedText(body.client_id, 255);
  const employeeName = boundedText(body.employee_name, 150);
  const employeeEmail = boundedText(body.employee_email, 254)?.toLowerCase() ?? null;
  const answers = body.answers;

  if (!clientId || !employeeName || !employeeEmail || !EMAIL_PATTERN.test(employeeEmail)) {
    return { valid: false, error: INVALID_SUBMISSION };
  }
  if (body.declaration_accepted !== true) {
    return { valid: false, error: 'Debe aceptar la declaración jurada para completar la capacitación.' };
  }
  if (!Array.isArray(answers) || answers.length !== CORRECT_ANSWERS.length ||
      !answers.every(answer => Number.isInteger(answer) && answer >= 0 && answer <= 2)) {
    return { valid: false, error: 'Debe responder las cinco preguntas de capacitación.' };
  }

  return {
    valid: true,
    value: {
      clientId,
      employeeName,
      employeeEmail,
      declarationAccepted: true,
      answers: answers as PublicTrainingSubmission['answers']
    }
  };
}

export function gradePublicTrainingAnswers(answers: readonly number[]): number {
  return CORRECT_ANSWERS.reduce<number>((score, answer, index) => score + (answers[index] === answer ? 1 : 0), 0);
}
