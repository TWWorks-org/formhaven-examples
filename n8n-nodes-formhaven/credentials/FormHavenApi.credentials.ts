import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
  Icon,
} from 'n8n-workflow';

export class FormHavenApi implements ICredentialType {
  name = 'formHavenApi';
  displayName = 'FormHaven API';
  icon: Icon = { light: 'file:formhaven.svg', dark: 'file:formhaven.dark.svg' };
  documentationUrl = 'https://formhaven.net/guides/form-backend-for-ai-agents';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      description: 'API key from your FormHaven dashboard or a setup_key from POST /api/v1/start',
    },
    {
      displayName: 'Base URL',
      name: 'baseUrl',
      type: 'string',
      default: 'https://formhaven.net',
      required: true,
      description: 'FormHaven base URL',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiKey}}',
        Accept: 'application/json',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.baseUrl}}',
      url: '/api/v1/forms',
      method: 'GET',
    },
  };
}
