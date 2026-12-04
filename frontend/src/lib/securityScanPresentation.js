export function summarizeSecurityScanResult(result) {
  const hasScore = typeof result?.score === 'number' && Number.isFinite(result.score);
  const hasVulnerabilityList = Array.isArray(result?.vulnerabilities);

  if (!hasScore || !hasVulnerabilityList) {
    return {
      tone: 'unknown',
      headline: 'Resultado de auditoría incompleto',
      limitation: 'No se recibió una puntuación y una lista de hallazgos válidas. No interprete este resultado como una evaluación de seguridad.'
    };
  }

  const vulnerabilityCount = result.vulnerabilities.length;
  if (vulnerabilityCount > 0) {
    return {
      tone: 'alert',
      headline: `Hallazgos técnicos detectados: ${vulnerabilityCount} · Puntuación técnica: ${result.score}%`,
      limitation: 'El resultado cubre solo las comprobaciones configuradas; no es un pentest integral ni una auditoría exhaustiva.'
    };
  }

  return {
    tone: 'success',
    headline: `Sin hallazgos en las comprobaciones ejecutadas · Puntuación técnica: ${result.score}%`,
    limitation: 'El alcance se limita a las comprobaciones configuradas. No es un pentest integral y no garantiza que el sitio esté libre de vulnerabilidades.'
  };
}
