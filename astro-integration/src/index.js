const VIRTUAL_MODULE_ID = 'virtual:formhaven/config';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;
const DEFAULT_BASE_URL = 'https://formhaven.net';
const PACKAGE_CLIENT_ID = 'formhaven-astro/0.1.0';

/**
 * FormHaven Astro integration.
 * Adds virtual config, optional global EU proof-of-work script injection,
 * and build-time endpoint checks for static and hybrid Astro sites.
 *
 * @param {import('./index.d.ts').FormHavenIntegrationOptions} [options]
 * @returns {import('astro').AstroIntegration}
 */
export default function formhaven(options = {}) {
  const endpoint = (options.endpoint ?? '').trim();
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  const injectBotCheck = options.injectBotCheck === true;

  return {
    name: '@formhaven/astro',
    hooks: {
      'astro:config:setup': ({ updateConfig, injectScript, logger }) => {
        const resolvedEndpoint = endpoint || (process.env.PUBLIC_FORMHAVEN_ENDPOINT ?? '').trim();

        updateConfig({
          vite: {
            plugins: [
              {
                name: 'formhaven-astro-virtual-config',
                resolveId(id) {
                  if (id === VIRTUAL_MODULE_ID) {
                    return RESOLVED_VIRTUAL_MODULE_ID;
                  }
                },
                load(id) {
                  if (id === RESOLVED_VIRTUAL_MODULE_ID) {
                    return [
                      `export const endpoint = ${JSON.stringify(resolvedEndpoint)};`,
                      `export const baseUrl = ${JSON.stringify(baseUrl)};`,
                      `export const botCheckUrl = ${JSON.stringify(`${baseUrl}/bot-check.js`)};`,
                    ].join('\n');
                  }
                },
              },
            ],
          },
        });

        if (injectBotCheck) {
          injectScript(
            'page',
            `if (!document.querySelector('script[src="${baseUrl}/bot-check.js"]')) { const s = document.createElement('script'); s.src = '${baseUrl}/bot-check.js'; s.defer = true; document.head.appendChild(s); }`,
          );
        }

        if (!resolvedEndpoint) {
          logger.info(
            'No FormHaven endpoint configured yet. Set PUBLIC_FORMHAVEN_ENDPOINT in .env or run `npx formhaven init` to reserve one with no account.',
          );
        }
      },
    },
  };
}

/**
 * Reserve a FormHaven endpoint without an account via POST /api/v1/start.
 * Returns { data: { id, endpoint, claim_url, setup_key, ... }, html, next }.
 *
 * @param {import('./index.d.ts').ReserveFormInput} input
 */
export async function reserveForm(input) {
  const baseUrl = (input.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}/api/v1/start`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-FormHaven-Client': PACKAGE_CLIENT_ID,
    },
    body: JSON.stringify({
      name: input.name,
      ...(input.siteUrl ? { site_url: input.siteUrl } : {}),
      ...(input.redirectUrl ? { redirect_url: input.redirectUrl } : {}),
      ...(input.retentionDays !== undefined ? { retention_days: input.retentionDays } : {}),
      client: PACKAGE_CLIENT_ID,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.message || `FormHaven /api/v1/start failed with HTTP ${response.status}`);
  }
  return payload;
}
