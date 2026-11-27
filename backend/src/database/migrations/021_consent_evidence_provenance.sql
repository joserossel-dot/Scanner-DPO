ALTER TABLE consent_logs
  ADD COLUMN IF NOT EXISTS declared_policy_version VARCHAR(50),
  ADD COLUMN IF NOT EXISTS declared_policy_version_matches_config BOOLEAN,
  ADD COLUMN IF NOT EXISTS evidence_source VARCHAR(30) NOT NULL DEFAULT 'legacy_unclassified'
    CHECK (evidence_source IN ('browser_declared', 'legacy_unclassified')),
  ADD COLUMN IF NOT EXISTS policy_version_source VARCHAR(30) NOT NULL DEFAULT 'legacy_unclassified'
    CHECK (policy_version_source IN ('server_config', 'legacy_unclassified'));

ALTER TABLE form_consent_logs
  ADD COLUMN IF NOT EXISTS declared_policy_version VARCHAR(50),
  ADD COLUMN IF NOT EXISTS declared_policy_version_matches_config BOOLEAN,
  ADD COLUMN IF NOT EXISTS evidence_source VARCHAR(30) NOT NULL DEFAULT 'legacy_unclassified'
    CHECK (evidence_source IN ('browser_declared', 'legacy_unclassified')),
  ADD COLUMN IF NOT EXISTS policy_version_source VARCHAR(30) NOT NULL DEFAULT 'legacy_unclassified'
    CHECK (policy_version_source IN ('server_config', 'legacy_unclassified'));
