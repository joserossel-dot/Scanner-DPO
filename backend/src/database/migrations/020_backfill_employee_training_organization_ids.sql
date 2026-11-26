-- The original public training submission stored the configured domain in
-- client_id but did not set organization_id. Backfill only when the domain maps
-- to exactly one organization; ambiguous and unmatched rows remain untouched.
WITH unambiguous_domain_organizations AS (
  SELECT domain, MIN(organization_id::text)::uuid AS organization_id
  FROM site_configs
  WHERE organization_id IS NOT NULL
  GROUP BY domain
  HAVING COUNT(DISTINCT organization_id) = 1
)
UPDATE employee_trainings training
SET organization_id = domain_organization.organization_id
FROM unambiguous_domain_organizations domain_organization
WHERE training.organization_id IS NULL
  AND training.client_id = domain_organization.domain;

DO $$
DECLARE
  remaining INTEGER;
BEGIN
  SELECT count(*) INTO remaining
  FROM employee_trainings
  WHERE organization_id IS NULL;

  IF remaining > 0 THEN
    RAISE WARNING 'Quedan % registros de capacitación sin organization_id; revisar dominios sin configuración o asignación ambigua antes de depender de RLS.', remaining;
  END IF;
END $$;
