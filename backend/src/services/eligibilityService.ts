export const ELIGIBILITY_RULES_VERSION = 'SME_SCOPE_V4';

const COMPLEX_INDUSTRIES = new Set([
  'HEALTHCARE',
  'EDUCATION_MINORS',
  'BANKING',
  'FINANCIAL_SERVICES',
  'INSURANCE'
]);

const ALLOWED_INDUSTRIES = new Set([
  'RETAIL', 'PROFESSIONAL_SERVICES', 'DIGITAL_SERVICES', 'TECHNOLOGY', 'MANUFACTURING',
  'HEALTHCARE', 'EDUCATION_MINORS', 'BANKING', 'FINANCIAL_SERVICES', 'INSURANCE', 'OTHER'
]);
const INITIAL_TARGET_INDUSTRIES = new Set(['PROFESSIONAL_SERVICES', 'DIGITAL_SERVICES']);

export const COMPLEX_RISK_FACTORS = [
  'biometrics',
  'highVolumePersonalData',
  'sensitivePersonalData',
  'largeScaleSensitiveData',
  'systematicMinorsData',
  'intensiveProfiling',
  'highImpactAutomatedDecisions',
  'systematicLargeScaleMonitoring',
  'activeRegulatoryProceeding'
] as const;

const RISK_FACTOR_LABELS: Record<(typeof COMPLEX_RISK_FACTORS)[number], string> = {
  biometrics: 'uso de biometría',
  highVolumePersonalData: 'volumen elevado de datos personales',
  sensitivePersonalData: 'tratamiento de datos sensibles',
  largeScaleSensitiveData: 'tratamiento a gran escala de datos sensibles',
  systematicMinorsData: 'tratamiento sistemático de datos de menores',
  intensiveProfiling: 'perfilamiento intensivo',
  highImpactAutomatedDecisions: 'decisiones automatizadas de alto impacto',
  systematicLargeScaleMonitoring: 'monitoreo sistemático a gran escala',
  activeRegulatoryProceeding: 'procedimiento regulatorio activo'
};

export type RiskAssessmentStatus = 'CONFIRMED' | 'UNKNOWN';

export interface EligibilityInput {
  employeeCount: number;
  operatesInChile: boolean;
  industries: string[];
  riskFactors: Record<string, boolean>;
  riskAssessmentStatus: RiskAssessmentStatus;
}

export interface EligibilityResult {
  decision: 'STANDARD' | 'STANDARD_WITH_ADDON' | 'SPECIAL_ASSESSMENT';
  reasons: string[];
  rulesVersion: string;
}

export function evaluateEligibility(input: EligibilityInput): EligibilityResult {
  const reasons: string[] = [];

  if (!Number.isInteger(input.employeeCount) || input.employeeCount < 0) {
    throw new Error('employeeCount must be a non-negative integer');
  }
  if (typeof input.operatesInChile !== 'boolean') {
    throw new Error('operatesInChile must be answered explicitly');
  }
  if (!Array.isArray(input.industries) || input.industries.length === 0 || input.industries.some(value => typeof value !== 'string' || !value.trim())) {
    throw new Error('At least one industry must be selected');
  }
  const normalizedIndustries = input.industries.map(value => value.trim().toUpperCase());
  const unknownIndustries = normalizedIndustries.filter(value => !ALLOWED_INDUSTRIES.has(value));
  if (unknownIndustries.length) {
    throw new Error(`Unknown industries: ${unknownIndustries.join(', ')}`);
  }
  if (!input.riskFactors || typeof input.riskFactors !== 'object' || Array.isArray(input.riskFactors)) {
    throw new Error('riskFactors must be provided');
  }
  const missingRiskFactors = COMPLEX_RISK_FACTORS.filter(factor => typeof input.riskFactors[factor] !== 'boolean');
  if (missingRiskFactors.length) {
    throw new Error(`Risk factors must be answered explicitly: ${missingRiskFactors.join(', ')}`);
  }
  const unexpectedRiskFactors = Object.keys(input.riskFactors).filter(factor => !COMPLEX_RISK_FACTORS.includes(factor as typeof COMPLEX_RISK_FACTORS[number]));
  if (unexpectedRiskFactors.length) {
    throw new Error(`Unknown risk factors: ${unexpectedRiskFactors.join(', ')}`);
  }
  if (input.riskAssessmentStatus !== 'CONFIRMED' && input.riskAssessmentStatus !== 'UNKNOWN') {
    throw new Error('riskAssessmentStatus must be CONFIRMED or UNKNOWN');
  }

  if (input.employeeCount > 100) reasons.push('La empresa supera el alcance base provisional de 100 trabajadores; podría requerir asesoría y actividades adicionales.');
  if (input.employeeCount > 250) reasons.push('La cantidad de trabajadores supera el umbral provisional de 250; se debe revisar el alcance y la asesoría necesaria.');
  if (!input.operatesInChile) reasons.push('La operación principal no está radicada en Chile y requiere evaluación jurisdiccional separada.');

  const complexIndustries = normalizedIndustries.filter(value => COMPLEX_INDUSTRIES.has(value));
  if (complexIndustries.length) {
    reasons.push(`Industria de evaluación especial: ${complexIndustries.join(', ')}.`);
  }
  const outsideTargetIndustries = normalizedIndustries.filter(value => !INITIAL_TARGET_INDUSTRIES.has(value));
  if (outsideTargetIndustries.length) {
    reasons.push(`La actividad declarada está fuera del segmento inicial; requiere revisión manual de encaje: ${outsideTargetIndustries.join(', ')}.`);
  }

  const activeFactors = COMPLEX_RISK_FACTORS.filter(factor => input.riskFactors[factor] === true);
  if (activeFactors.length) {
    reasons.push(`Señales que pueden requerir asesoría adicional: ${activeFactors.map(factor => RISK_FACTOR_LABELS[factor]).join(', ')}.`);
  }
  if (input.riskAssessmentStatus === 'UNKNOWN') {
    reasons.push('No fue posible confirmar todos los factores de complejidad; requiere revisión profesional.');
  }

  const requiresSpecialAssessment = input.employeeCount > 250 || !input.operatesInChile || complexIndustries.length > 0 || outsideTargetIndustries.length > 0 || activeFactors.length > 0 || input.riskAssessmentStatus === 'UNKNOWN';
  const requiresAddon = input.employeeCount > 100;
  return {
    decision: requiresSpecialAssessment ? 'SPECIAL_ASSESSMENT' : requiresAddon ? 'STANDARD_WITH_ADDON' : 'STANDARD',
    reasons: reasons.length ? reasons : ['Cumple los criterios declarados del paquete estándar para pymes.'],
    rulesVersion: ELIGIBILITY_RULES_VERSION
  };
}
