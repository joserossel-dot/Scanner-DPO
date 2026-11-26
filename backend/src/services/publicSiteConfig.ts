export interface PublicSiteConfig {
  domain: string;
  company_name: string;
  policy_version: string;
  policy_content: unknown;
  banner_title: string;
  banner_description: string;
}

/**
 * Return only fields required by the public CMP widget.
 * Stored API keys, tenant identifiers, and internal ownership metadata must
 * never be serialized by the public configuration endpoint.
 */
export function serializePublicSiteConfig(config: Record<string, unknown>): PublicSiteConfig {
  return {
    domain: typeof config.domain === 'string' ? config.domain : '',
    company_name: typeof config.company_name === 'string' ? config.company_name : '',
    policy_version: typeof config.policy_version === 'string' ? config.policy_version : '',
    policy_content: config.policy_content ?? null,
    banner_title: typeof config.banner_title === 'string' ? config.banner_title : '',
    banner_description: typeof config.banner_description === 'string' ? config.banner_description : ''
  };
}
