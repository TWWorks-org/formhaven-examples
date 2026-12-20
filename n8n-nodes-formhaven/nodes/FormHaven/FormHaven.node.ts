import type {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

export class FormHaven implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'FormHaven',
    name: 'formHaven',
    icon: 'file:formhaven.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"]}}',
    description: 'Manage EU-hosted forms, read submissions, fetch GDPR privacy text, and retry failed deliveries in FormHaven.',
    defaults: {
      name: 'FormHaven',
    },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: 'formHavenApi',
        required: true,
      },
    ],
    properties: [
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        default: 'listForms',
        options: [
          { name: 'List Forms', value: 'listForms', action: 'List all forms' },
          { name: 'Get Form', value: 'getForm', action: 'Get a form by ID' },
          { name: 'List Submissions', value: 'listSubmissions', action: 'List submissions for a form' },
          { name: 'Get GDPR Privacy Text', value: 'getPrivacyText', action: 'Get generated GDPR privacy text' },
          { name: 'Retry Undelivered Emails', value: 'retryDeliveries', action: 'Retry undelivered emails for a form' },
          { name: 'Send Test Webhook', value: 'testWebhook', action: 'Send a test webhook event' },
        ],
      },
      {
        displayName: 'Form ID',
        name: 'formId',
        type: 'string',
        default: '',
        required: true,
        displayOptions: {
          show: {
            operation: ['getForm', 'listSubmissions', 'getPrivacyText', 'retryDeliveries', 'testWebhook'],
          },
        },
        description: 'The FormHaven public form ID (the segment after /f/).',
      },
      {
        displayName: 'Language',
        name: 'lang',
        type: 'options',
        default: 'en',
        displayOptions: {
          show: {
            operation: ['getPrivacyText'],
          },
        },
        options: [
          { name: 'English (en)', value: 'en' },
          { name: 'Dutch (nl)', value: 'nl' },
          { name: 'German (de)', value: 'de' },
          { name: 'French (fr)', value: 'fr' },
          { name: 'Spanish (es)', value: 'es' },
          { name: 'Italian (it)', value: 'it' },
          { name: 'Portuguese (pt)', value: 'pt' },
          { name: 'Polish (pl)', value: 'pl' },
        ],
      },
      {
        displayName: 'Per Page',
        name: 'perPage',
        type: 'number',
        default: 25,
        typeOptions: { minValue: 1, maxValue: 100 },
        displayOptions: {
          show: {
            operation: ['listSubmissions'],
          },
        },
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];
    const creds = await this.getCredentials('formHavenApi');
    const baseUrl = String(creds.baseUrl || 'https://formhaven.net').replace(/\/+$/, '');

    for (let i = 0; i < items.length; i++) {
      const operation = this.getNodeParameter('operation', i) as string;
      let method: 'GET' | 'POST' = 'GET';
      let url = `${baseUrl}/api/v1/forms`;

      if (operation === 'listForms') {
        method = 'GET';
        url = `${baseUrl}/api/v1/forms`;
      } else {
        const formId = (this.getNodeParameter('formId', i) as string).trim();
        if (!formId) {
          throw new NodeOperationError(this.getNode(), 'Form ID is required.', { itemIndex: i });
        }
        const enc = encodeURIComponent(formId);

        if (operation === 'getForm') {
          url = `${baseUrl}/api/v1/forms/${enc}`;
        } else if (operation === 'listSubmissions') {
          const perPage = this.getNodeParameter('perPage', i, 25) as number;
          url = `${baseUrl}/api/v1/forms/${enc}/submissions?spam=0&per_page=${perPage}`;
        } else if (operation === 'getPrivacyText') {
          const lang = this.getNodeParameter('lang', i, 'en') as string;
          url = `${baseUrl}/api/v1/forms/${enc}/privacy-text?lang=${encodeURIComponent(lang)}`;
        } else if (operation === 'retryDeliveries') {
          method = 'POST';
          url = `${baseUrl}/api/v1/forms/${enc}/deliveries/retry`;
        } else if (operation === 'testWebhook') {
          method = 'POST';
          url = `${baseUrl}/api/v1/forms/${enc}/webhooks/test`;
        }
      }

      const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'formHavenApi', {
        method,
        url,
        json: true,
      })) as IDataObject;

      const data = response.data;
      if (Array.isArray(data)) {
        for (const entry of data) {
          returnData.push({ json: entry as IDataObject, pairedItem: { item: i } });
        }
      } else {
        returnData.push({ json: (data && typeof data === 'object' ? data : response) as IDataObject, pairedItem: { item: i } });
      }
    }

    return [returnData];
  }
}
