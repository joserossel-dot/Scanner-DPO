export type SecurityScanPresentationTone = 'alert' | 'success' | 'unknown';

export interface SecurityScanPresentation {
  tone: SecurityScanPresentationTone;
  headline: string;
  limitation: string;
}

export function summarizeSecurityScanResult(result: {
  score?: unknown;
  vulnerabilities?: unknown;
} | null | undefined): SecurityScanPresentation;
