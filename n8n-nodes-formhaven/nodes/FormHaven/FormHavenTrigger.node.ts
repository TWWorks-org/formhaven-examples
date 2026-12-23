import type {
  IDataObject,
  IHookFunctions,
  INodeType,
  INodeTypeDescription,
  IWebhookFunctions,
  IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import { normalizeBaseUrl, resolveFormId, searchForms } from './helpers';
import { verifyFormHavenSignature } from './signature';

export class FormHavenTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'FormHaven Trigger',
    name: 'formHavenTrigger',
    icon: { light: 'file:formhaven.svg', dark: 'file:formhaven.dark.svg' },
    group: ['trigger'],
    version: 1,
    subtitle: '={{$parameter["event"]}}',
    description: 'Starts a workflow when FormHaven sends a signed submission or delivery alert webhook',
    defaults: {
      name: 'FormHaven Trigger',
    },
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: 'formHavenApi',
        required: true,
      },
    ],
    webhooks: [
      {
        name: 'default',
        httpMethod: 'POST',
        responseMode: 'onReceived',
        path: 'formhaven',
      },
    ],
    properties: [
      {
        displayName: 'Form',
        name: 'formId',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        required: true,
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            placeholder: 'Select a FormHaven form...',
            typeOptions: {
              searchListMethod: 'searchForms',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            placeholder: 'e.g. abc123def4567890',
          },
        ],
        description: 'The FormHaven form whose webhooks trigger this workflow',
      },
      {
        displayName: 'Event Filter',
        name: 'event',
        type: 'options',
        default: 'all',
        required: true,
        options: [
          { name: 'All Events', value: 'all' },
          { name: 'Delivery Failed Alert', value: 'delivery.failed' },
          { name: 'Quiet Form Alert', value: 'form.quiet' },
          { name: 'Submission Created', value: 'submission.created' },
        ],
        description: 'Only trigger on the selected FormHaven webhook event',
      },
      {
        displayName: 'Additional Options',
        name: 'additionalOptions',
        type: 'collection',
        placeholder: 'Add Option',
        default: {},
        options: [
          {
            displayName: 'Webhook Signing Secret',
            name: 'webhookSecret',
            type: 'string',
            typeOptions: { password: true },
            default: '',
            description: 'Optional override for the FormHaven-Signature HMAC-SHA256 signing secret',
          },
        ],
      },
    ],
  };

  methods = {
    listSearch: {
      searchForms,
    },
  };

  webhookMethods = {
    default: {
      async checkExists(this: IHookFunctions): Promise<boolean> {
        const creds = await this.getCredentials('formHavenApi');
        const baseUrl = normalizeBaseUrl(creds);
        const formId = resolveFormId(this.getNodeParameter('formId'));
        const webhookUrl = this.getNodeWebhookUrl('default');
        const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'formHavenApi', {
          method: 'GET',
          url: `${baseUrl}/api/v1/forms/${encodeURIComponent(formId)}`,
          json: true,
        })) as IDataObject;
        const form = (response.data || response) as IDataObject;
        return form.webhook_url === webhookUrl;
      },

      async create(this: IHookFunctions): Promise<boolean> {
        const creds = await this.getCredentials('formHavenApi');
        const baseUrl = normalizeBaseUrl(creds);
        const formId = resolveFormId(this.getNodeParameter('formId'));
        const webhookUrl = this.getNodeWebhookUrl('default');
        const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'formHavenApi', {
          method: 'PATCH',
          url: `${baseUrl}/api/v1/forms/${encodeURIComponent(formId)}`,
          body: { webhook_url: webhookUrl, webhook_format: 'json' },
          json: true,
        })) as IDataObject;
        const form = (response.data || response) as IDataObject;
        const secret =
          (typeof response.webhook_signing_secret === 'string' && response.webhook_signing_secret) ||
          (typeof form.webhook_signing_secret === 'string' && form.webhook_signing_secret) ||
          '';
        if (secret) {
          const staticData = this.getWorkflowStaticData('node');
          staticData.webhookSigningSecret = secret;
        }
        return true;
      },

      async delete(this: IHookFunctions): Promise<boolean> {
        const creds = await this.getCredentials('formHavenApi');
        const baseUrl = normalizeBaseUrl(creds);
        const formId = resolveFormId(this.getNodeParameter('formId'));
        await this.helpers.httpRequestWithAuthentication.call(this, 'formHavenApi', {
          method: 'PATCH',
          url: `${baseUrl}/api/v1/forms/${encodeURIComponent(formId)}`,
          body: { webhook_url: '' },
          json: true,
        });
        const staticData = this.getWorkflowStaticData('node');
        delete staticData.webhookSigningSecret;
        return true;
      },
    },
  };

  async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
    const req = this.getRequestObject();
    const res = this.getResponseObject();
    const body = this.getBodyData() as IDataObject;
    const eventFilter = this.getNodeParameter('event', 'all') as string;
    const additional = this.getNodeParameter('additionalOptions', {}) as IDataObject;
    const staticData = this.getWorkflowStaticData('node');
    const secret = String(additional.webhookSecret || staticData.webhookSigningSecret || '').trim();

    if (secret) {
      const header = req.header('formhaven-signature') || req.header('FormHaven-Signature');
      const rawBody =
        typeof (req as unknown as { rawBody?: Buffer | string }).rawBody !== 'undefined'
          ? String((req as unknown as { rawBody?: Buffer | string }).rawBody)
          : JSON.stringify(body);
      const check = verifyFormHavenSignature(header, rawBody, secret);
      if (!check.valid) {
        res.status(401).json({ ok: false, message: check.reason || 'Invalid signature' });
        return { noWebhookResponse: true };
      }
    }

    const incomingEvent = typeof body.event === 'string' ? body.event : '';
    if (eventFilter !== 'all' && incomingEvent !== eventFilter) {
      return { workflowData: [] };
    }

    return {
      workflowData: [this.helpers.returnJsonArray(body)],
    };
  }
}
