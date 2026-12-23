import type {
  IDataObject,
  ILoadOptionsFunctions,
  INodeListSearchItems,
  INodeListSearchResult,
} from 'n8n-workflow';

export function normalizeBaseUrl(creds: IDataObject): string {
  return String(creds.baseUrl || 'https://formhaven.net').replace(/\/+$/, '');
}

export function resolveFormId(raw: unknown): string {
  if (typeof raw === 'string') {
    return raw.trim();
  }
  if (raw && typeof raw === 'object' && 'value' in raw) {
    return String((raw as { value?: unknown }).value ?? '').trim();
  }
  return '';
}

export async function searchForms(
  this: ILoadOptionsFunctions,
  filter?: string,
): Promise<INodeListSearchResult> {
  const creds = await this.getCredentials('formHavenApi');
  const baseUrl = normalizeBaseUrl(creds);

  const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'formHavenApi', {
    method: 'GET',
    url: `${baseUrl}/api/v1/forms`,
    json: true,
  })) as IDataObject;

  const forms = Array.isArray(response.data) ? (response.data as IDataObject[]) : [];
  const needle = (filter || '').trim().toLowerCase();

  const results: INodeListSearchItems[] = forms
    .filter((form) => {
      if (!needle) return true;
      const name = String(form.name || '').toLowerCase();
      const id = String(form.id || '').toLowerCase();
      return name.includes(needle) || id.includes(needle);
    })
    .map((form) => {
      const id = String(form.id || '');
      const name = String(form.name || id);
      return {
        name: `${name} (${id})`,
        value: id,
        url: `${baseUrl}/forms/${encodeURIComponent(id)}`,
      };
    });

  return { results };
}
