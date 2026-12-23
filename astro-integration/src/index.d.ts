import type { AstroIntegration } from 'astro';

export interface FormHavenIntegrationOptions {
  /** Full FormHaven endpoint URL (e.g. https://formhaven.net/f/YOUR_FORM_ID). Falls back to PUBLIC_FORMHAVEN_ENDPOINT. */
  endpoint?: string;
  /** Override FormHaven base URL. Defaults to https://formhaven.net. */
  baseUrl?: string;
  /** Inject the 2.2 KB EU proof-of-work bot-check script globally on every page. Defaults to false (loaded per-form by Form.astro). */
  injectBotCheck?: boolean;
}

export interface ReserveFormInput {
  name: string;
  siteUrl?: string;
  redirectUrl?: string;
  retentionDays?: number;
  baseUrl?: string;
}

export interface ReserveFormResponse {
  data: {
    id: string;
    endpoint: string;
    status: 'waiting_for_owner';
    claim_url: string;
    setup_key: string;
    expires_at: string;
  };
  html: string;
  next: string;
}

export default function formhaven(options?: FormHavenIntegrationOptions): AstroIntegration;
export function reserveForm(input: ReserveFormInput): Promise<ReserveFormResponse>;
