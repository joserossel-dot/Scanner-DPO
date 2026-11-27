export type ConsentAction = 'PREFERENCES_SAVED' | 'REVOKED';

export interface PublicConsentSubmission {
  domain: string;
  preferences: {
    essential: true;
    analytical: boolean;
    analytics: boolean;
    marketing: boolean;
  };
  action: ConsentAction;
  consentToken: string | null;
  declaredPolicyVersion: string | null;
  userAgent: string | null;
}

export interface PublicFormConsentSubmission {
  clientId: string;
  userIdentifier: string;
  privacyPolicyAccepted: boolean;
  marketingOptIn: boolean;
  formId: string;
  action: ConsentAction;
  declaredPolicyVersion: string | null;
}

export type ValidationResult<T> =
  | { valid: true; value: T }
  | { valid: false; error: string };

const INVALID_CONSENT = 'Los datos de consentimiento no son válidos.';
const INVALID_FORM_CONSENT = 'Los datos de consentimiento del formulario no son válidos.';
const VERSION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:+/-]{0,49}$/u;
const DOMAIN_PATTERN = /^(?=.{1,255}$)(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)(?:\.(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?))*$/u;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function boundedText(value: unknown, maximumLength: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maximumLength || /[\u0000-\u001f\u007f]/u.test(trimmed)) return null;
  return trimmed;
}

function optionalPolicyVersion(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === '') return null;
  const version = boundedText(value, 50);
  if (!version || !VERSION_PATTERN.test(version)) return undefined;
  return version;
}

function validateDomain(value: unknown): string | null {
  const domain = boundedText(value, 255);
  return domain && DOMAIN_PATTERN.test(domain) ? domain : null;
}

function validateAction(value: unknown): ConsentAction | null {
  if (value === undefined) return 'PREFERENCES_SAVED';
  if (value === 'PREFERENCES_SAVED' || value === 'REVOKED') return value;
  return null;
}

export function validatePublicConsentSubmission(input: unknown): ValidationResult<PublicConsentSubmission> {
  if (!isRecord(input)) return { valid: false, error: INVALID_CONSENT };

  const domain = validateDomain(input.domain ?? input.client_id);
  const clientId = input.client_id === undefined ? domain : validateDomain(input.client_id);
  const explicitDomain = input.domain === undefined ? domain : validateDomain(input.domain);
  const action = validateAction(input.action);
  const consentToken = input.consent_token === undefined || input.consent_token === null || input.consent_token === ''
    ? null
    : boundedText(input.consent_token, 255);
  const declaredPolicyVersion = optionalPolicyVersion(input.policyVersion ?? input.policy_version);
  const userAgent = input.userAgent === undefined || input.userAgent === null
    ? null
    : boundedText(input.userAgent, 500);
  const rawPreferences = input.preferences ?? input.consentTypes;

  if (!domain || !clientId || !explicitDomain || clientId !== explicitDomain || !action ||
      (input.consent_token !== undefined && input.consent_token !== null && input.consent_token !== '' && !consentToken) ||
      declaredPolicyVersion === undefined ||
      (input.userAgent !== undefined && input.userAgent !== null && !userAgent) ||
      !isRecord(rawPreferences)) {
    return { valid: false, error: INVALID_CONSENT };
  }

  const allowedKeys = new Set(['essential', 'analytical', 'analytics', 'marketing']);
  if (Object.keys(rawPreferences).some(key => !allowedKeys.has(key))) {
    return { valid: false, error: INVALID_CONSENT };
  }
  const analytical = rawPreferences.analytical ?? rawPreferences.analytics;
  if (rawPreferences.essential !== true || typeof rawPreferences.marketing !== 'boolean' ||
      typeof analytical !== 'boolean' ||
      (rawPreferences.analytical !== undefined && typeof rawPreferences.analytical !== 'boolean') ||
      (rawPreferences.analytics !== undefined && typeof rawPreferences.analytics !== 'boolean') ||
      (rawPreferences.analytical !== undefined && rawPreferences.analytics !== undefined &&
        rawPreferences.analytical !== rawPreferences.analytics)) {
    return { valid: false, error: INVALID_CONSENT };
  }

  return {
    valid: true,
    value: {
      domain,
      preferences: {
        essential: true,
        analytical,
        analytics: analytical,
        marketing: rawPreferences.marketing
      },
      action,
      consentToken,
      declaredPolicyVersion,
      userAgent
    }
  };
}

export function validatePublicFormConsentSubmission(input: unknown): ValidationResult<PublicFormConsentSubmission> {
  if (!isRecord(input)) return { valid: false, error: INVALID_FORM_CONSENT };

  const clientId = validateDomain(input.client_id);
  const userIdentifier = boundedText(input.user_identifier, 255);
  const formId = input.form_id === undefined || input.form_id === null || input.form_id === ''
    ? 'default_contact_form'
    : boundedText(input.form_id, 255);
  const action = validateAction(input.action);
  const declaredPolicyVersion = optionalPolicyVersion(input.privacy_policy_version);

  if (!clientId || !userIdentifier || typeof input.privacy_policy_accepted !== 'boolean' ||
      typeof input.marketing_opt_in !== 'boolean' || !formId || !action || declaredPolicyVersion === undefined) {
    return { valid: false, error: INVALID_FORM_CONSENT };
  }

  return {
    valid: true,
    value: {
      clientId,
      userIdentifier,
      privacyPolicyAccepted: input.privacy_policy_accepted,
      marketingOptIn: input.marketing_opt_in,
      formId,
      action,
      declaredPolicyVersion
    }
  };
}

export function validateConfiguredPolicyVersion(value: unknown): string | null {
  const version = boundedText(value, 50);
  return version && VERSION_PATTERN.test(version) ? version : null;
}
