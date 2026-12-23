import type {
  IDataObject,
  IExecuteFunctions,
  IHttpRequestMethods,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { normalizeBaseUrl, resolveFormId, searchForms } from './helpers';

export class FormHaven implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'FormHaven',
    name: 'formHaven',
    icon: { light: 'file:formhaven.svg', dark: 'file:formhaven.dark.svg' },
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description: 'Manage EU-hosted GDPR forms, submissions, recipients, delivery retries, and site form audits in FormHaven',
    defaults: {
      name: 'FormHaven',
    },
    usableAsTool: true,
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
        displayName: 'Resource',
        name: 'resource',
        type: 'options',
        noDataExpression: true,
        default: 'form',
        options: [
          { name: 'Delivery & Audit', value: 'delivery' },
          { name: 'Form', value: 'form' },
          { name: 'Recipient', value: 'recipient' },
          { name: 'Submission', value: 'submission' },
        ],
      },

      // --- FORM OPERATIONS ---
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['form'] } },
        default: 'getMany',
        options: [
          { name: 'Create', value: 'create', action: 'Create a form' },
          { name: 'Delete', value: 'delete', action: 'Delete a form' },
          { name: 'Get', value: 'get', action: 'Get a form' },
          { name: 'Get GDPR Privacy Text', value: 'getPrivacyText', action: 'Get generated GDPR privacy text for a form' },
          { name: 'Get Many', value: 'getMany', action: 'Get many forms' },
          { name: 'Test Webhook', value: 'testWebhook', action: 'Send a signed test webhook for a form' },
          { name: 'Update', value: 'update', action: 'Update a form' },
        ],
      },

      // --- SUBMISSION OPERATIONS ---
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['submission'] } },
        default: 'getMany',
        options: [
          { name: 'Get All Across Forms', value: 'getAll', action: 'Get submissions across all forms' },
          { name: 'Get Many', value: 'getMany', action: 'Get submissions for a form' },
          { name: 'Moderate', value: 'moderate', action: 'Moderate submissions (spam, important, block sender, delete)' },
          { name: 'Triage', value: 'triage', action: 'Update triage status, category, or note on a submission' },
        ],
      },

      // --- RECIPIENT OPERATIONS ---
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['recipient'] } },
        default: 'add',
        options: [
          { name: 'Add', value: 'add', action: 'Add a notification recipient to a form' },
          { name: 'Remove', value: 'remove', action: 'Remove a notification recipient from a form' },
          { name: 'Resend Confirmation', value: 'resendConfirmation', action: 'Resend confirmation email to a recipient' },
        ],
      },

      // --- DELIVERY & AUDIT OPERATIONS ---
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['delivery'] } },
        default: 'retry',
        options: [
          { name: 'Audit Site Contact Form', value: 'auditSite', action: 'Audit a live site contact form for EU processors and SPF/DMARC' },
          { name: 'Rehearse Delivery Refusal', value: 'rehearse', action: 'Start a delivery refusal rehearsal for a form' },
          { name: 'Retry Undelivered Emails', value: 'retry', action: 'Retry undelivered emails for a form' },
        ],
      },

      // --- SHARED FORM RESOURCE LOCATOR ---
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
        displayOptions: {
          show: {
            resource: ['form', 'submission', 'recipient', 'delivery'],
          },
          hide: {
            operation: ['create', 'getMany', 'getAll', 'auditSite'],
          },
        },
        description: 'The FormHaven form to operate on',
      },
      {
        displayName: 'Form',
        name: 'submissionFormId',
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
        displayOptions: {
          show: {
            resource: ['submission'],
            operation: ['getMany'],
          },
        },
        description: 'The FormHaven form whose submissions to fetch',
      },

      // --- FORM: CREATE ---
      {
        displayName: 'Form Name',
        name: 'name',
        type: 'string',
        required: true,
        default: '',
        displayOptions: { show: { resource: ['form'], operation: ['create'] } },
        description: 'Human-readable name for the form (e.g. "Contact form on example.eu")',
      },
      {
        displayName: 'Additional Fields',
        name: 'createFields',
        type: 'collection',
        placeholder: 'Add Field',
        default: {},
        displayOptions: { show: { resource: ['form'], operation: ['create'] } },
        options: [
          {
            displayName: 'Redirect URL',
            name: 'redirect_url',
            type: 'string',
            default: '',
            description: 'Optional URL visitors are sent to after a successful form POST',
          },
          {
            displayName: 'Retention Days',
            name: 'retention_days',
            type: 'number',
            default: 90,
            typeOptions: { minValue: 0, maxValue: 365 },
            description: 'Days to keep submissions in Germany (0 = delete immediately after emailing)',
          },
          {
            displayName: 'Site URL',
            name: 'site_url',
            type: 'string',
            default: '',
            description: 'Public website URL where this form is embedded',
          },
        ],
      },

      // --- FORM: UPDATE ---
      {
        displayName: 'Update Fields',
        name: 'updateFields',
        type: 'collection',
        placeholder: 'Add Field',
        default: {},
        displayOptions: { show: { resource: ['form'], operation: ['update'] } },
        options: [
          {
            displayName: 'Alert URL',
            name: 'alert_url',
            type: 'string',
            default: '',
            description: 'Webhook or Slack URL for delivery-failure and quiet-form alerts',
          },
          {
            displayName: 'Bot Check Enabled',
            name: 'bot_check',
            type: 'boolean',
            default: true,
            description: 'Whether to require FormHaven EU proof-of-work bot-check.js on submissions',
          },
          {
            displayName: 'Name',
            name: 'name',
            type: 'string',
            default: '',
            description: 'Updated form name',
          },
          {
            displayName: 'Redirect URL',
            name: 'redirect_url',
            type: 'string',
            default: '',
            description: 'Updated redirect URL after submission',
          },
          {
            displayName: 'Retention Days',
            name: 'retention_days',
            type: 'number',
            default: 90,
            typeOptions: { minValue: 0, maxValue: 365 },
            description: 'Days to retain submissions in Germany (0 to 365)',
          },
          {
            displayName: 'Site URL',
            name: 'site_url',
            type: 'string',
            default: '',
            description: 'Updated website URL',
          },
          {
            displayName: 'Webhook URL',
            name: 'webhook_url',
            type: 'string',
            default: '',
            description: 'HTTPS endpoint to receive signed submission webhooks',
          },
        ],
      },

      // --- FORM: DELETE ---
      {
        displayName: 'Confirm Form Name',
        name: 'confirmName',
        type: 'string',
        required: true,
        default: '',
        displayOptions: { show: { resource: ['form'], operation: ['delete'] } },
        description: 'Repeat the exact form name to confirm permanent deletion of the form and its submissions',
      },

      // --- FORM: PRIVACY TEXT ---
      {
        displayName: 'Language',
        name: 'lang',
        type: 'options',
        default: 'en',
        required: true,
        displayOptions: { show: { resource: ['form'], operation: ['getPrivacyText'] } },
        options: [
          { name: 'Dutch', value: 'nl' },
          { name: 'English', value: 'en' },
          { name: 'French', value: 'fr' },
          { name: 'German', value: 'de' },
          { name: 'Italian', value: 'it' },
          { name: 'Polish', value: 'pl' },
          { name: 'Portuguese', value: 'pt' },
          { name: 'Spanish', value: 'es' },
        ],
      },

      // --- SUBMISSION: GET MANY / GET ALL ---
      {
        displayName: 'Return All',
        name: 'returnAll',
        type: 'boolean',
        default: false,
        displayOptions: { show: { resource: ['submission'], operation: ['getMany', 'getAll'] } },
        description: 'Whether to return all matching submissions across all pages or limit results',
      },
      {
        displayName: 'Limit',
        name: 'limit',
        type: 'number',
        default: 25,
        typeOptions: { minValue: 1, maxValue: 500 },
        displayOptions: {
          show: { resource: ['submission'], operation: ['getMany', 'getAll'], returnAll: [false] },
        },
        description: 'Maximum number of submissions to return',
      },
      {
        displayName: 'Filters',
        name: 'submissionFilters',
        type: 'collection',
        placeholder: 'Add Filter',
        default: {},
        displayOptions: { show: { resource: ['submission'], operation: ['getMany', 'getAll'] } },
        options: [
          {
            displayName: 'Important Only',
            name: 'important',
            type: 'boolean',
            default: false,
            description: 'Whether to return only submissions flagged as important',
          },
          {
            displayName: 'Order',
            name: 'order',
            type: 'options',
            default: 'desc',
            options: [
              { name: 'Newest First', value: 'desc' },
              { name: 'Oldest First', value: 'asc' },
            ],
          },
          {
            displayName: 'Spam Only',
            name: 'spam',
            type: 'boolean',
            default: false,
            description: 'Whether to fetch caught spam instead of legitimate submissions',
          },
          {
            displayName: 'Triage Category',
            name: 'triage_category',
            type: 'string',
            default: '',
            description: 'Filter by triage category (e.g. support, sales, spam)',
          },
          {
            displayName: 'Triage Status',
            name: 'triage_status',
            type: 'options',
            default: '',
            options: [
              { name: 'Any', value: '' },
              { name: 'Actioned', value: 'actioned' },
              { name: 'New', value: 'new' },
              { name: 'Reviewed', value: 'reviewed' },
              { name: 'Snoozed', value: 'snoozed' },
            ],
          },
        ],
      },

      // --- SUBMISSION: MODERATE ---
      {
        displayName: 'Moderation Action',
        name: 'moderationAction',
        type: 'options',
        required: true,
        default: 'spam',
        displayOptions: { show: { resource: ['submission'], operation: ['moderate'] } },
        options: [
          { name: 'Block Sender', value: 'block_sender' },
          { name: 'Delete Permanently', value: 'delete' },
          { name: 'Mark as Important', value: 'important' },
          { name: 'Mark as Not Important', value: 'not_important' },
          { name: 'Mark as Not Spam', value: 'not_spam' },
          { name: 'Mark as Spam', value: 'spam' },
        ],
      },
      {
        displayName: 'Submission IDs',
        name: 'submissionIds',
        type: 'string',
        required: true,
        default: '',
        displayOptions: { show: { resource: ['submission'], operation: ['moderate'] } },
        description: 'Comma-separated numeric submission IDs (e.g. "101, 102")',
      },
      {
        displayName: 'Block Scope',
        name: 'blockScope',
        type: 'options',
        default: 'form',
        displayOptions: {
          show: { resource: ['submission'], operation: ['moderate'], moderationAction: ['block_sender'] },
        },
        options: [
          { name: 'This Form Only', value: 'form' },
          { name: 'Whole Account', value: 'account' },
        ],
      },

      // --- SUBMISSION: TRIAGE ---
      {
        displayName: 'Submission ID',
        name: 'submissionId',
        type: 'number',
        required: true,
        default: 0,
        displayOptions: { show: { resource: ['submission'], operation: ['triage'] } },
        description: 'Numeric ID of the submission to update',
      },
      {
        displayName: 'Triage Fields',
        name: 'triageFields',
        type: 'collection',
        placeholder: 'Add Field',
        default: {},
        displayOptions: { show: { resource: ['submission'], operation: ['triage'] } },
        options: [
          {
            displayName: 'Triage Category',
            name: 'triage_category',
            type: 'string',
            default: '',
            description: 'Category tag (e.g. lead, support, partnership)',
          },
          {
            displayName: 'Triage Note',
            name: 'triage_note',
            type: 'string',
            default: '',
            description: 'Internal triage note attached to the submission',
          },
          {
            displayName: 'Triage Status',
            name: 'triage_status',
            type: 'options',
            default: 'reviewed',
            options: [
              { name: 'Actioned', value: 'actioned' },
              { name: 'New', value: 'new' },
              { name: 'Reviewed', value: 'reviewed' },
              { name: 'Snoozed', value: 'snoozed' },
            ],
          },
        ],
      },

      // --- RECIPIENT: EMAIL ---
      {
        displayName: 'Recipient Email',
        name: 'recipientEmail',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'client@company.eu',
        displayOptions: { show: { resource: ['recipient'] } },
        description: 'Email address of the form notification recipient',
      },

      // --- DELIVERY: AUDIT SITE ---
      {
        displayName: 'Target Site URL',
        name: 'auditUrl',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'https://example.eu/contact',
        displayOptions: { show: { resource: ['delivery'], operation: ['auditSite'] } },
        description: 'Public contact page URL to inspect read-only for US form processors, captcha scripts, and MX/SPF/DMARC delivery gaps',
      },
    ],
  };

  methods = {
    listSearch: {
      searchForms,
    },
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];
    const creds = await this.getCredentials('formHavenApi');
    const baseUrl = normalizeBaseUrl(creds);

    for (let i = 0; i < items.length; i++) {
      try {
        const resource = this.getNodeParameter('resource', i) as string;
        const operation = this.getNodeParameter('operation', i) as string;

        // Paginated submission listing
        if (resource === 'submission' && (operation === 'getMany' || operation === 'getAll')) {
          const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
          const limit = returnAll ? Infinity : (this.getNodeParameter('limit', i, 25) as number);
          const filters = this.getNodeParameter('submissionFilters', i, {}) as IDataObject;

          let endpoint = `${baseUrl}/api/v1/submissions`;
          if (operation === 'getMany') {
            const formId = resolveFormId(this.getNodeParameter('submissionFormId', i));
            if (!formId) {
              throw new NodeOperationError(this.getNode(), 'Form ID is required.', { itemIndex: i });
            }
            endpoint = `${baseUrl}/api/v1/forms/${encodeURIComponent(formId)}/submissions`;
          }

          let page = 1;
          let collected = 0;
          let lastPage = 1;

          do {
            const perPage = returnAll ? 100 : Math.min(100, Math.max(1, limit - collected));
            const qs: IDataObject = {
              page,
              per_page: perPage,
              spam: filters.spam ? 1 : 0,
            };
            if (filters.important) qs.important = 1;
            if (filters.order) qs.order = String(filters.order);
            if (filters.triage_status) qs.triage_status = String(filters.triage_status);
            if (filters.triage_category) qs.triage_category = String(filters.triage_category);

            const res = (await this.helpers.httpRequestWithAuthentication.call(this, 'formHavenApi', {
              method: 'GET',
              url: endpoint,
              qs,
              json: true,
            })) as IDataObject;

            const rows = Array.isArray(res.data) ? (res.data as IDataObject[]) : [];
            for (const row of rows) {
              if (collected >= limit) break;
              returnData.push({ json: row, pairedItem: { item: i } });
              collected++;
            }

            lastPage = Number(res.last_page || 1);
            page++;
          } while (page <= lastPage && collected < limit);

          continue;
        }

        let method: IHttpRequestMethods = 'GET';
        let url = `${baseUrl}/api/v1/forms`;
        let body: IDataObject | undefined;
        let qs: IDataObject | undefined;

        const requireFormId = (): string => {
          const id = resolveFormId(this.getNodeParameter('formId', i));
          if (!id) {
            throw new NodeOperationError(this.getNode(), 'Form ID is required.', { itemIndex: i });
          }
          return encodeURIComponent(id);
        };

        if (resource === 'form') {
          if (operation === 'getMany') {
            method = 'GET';
            url = `${baseUrl}/api/v1/forms`;
          } else if (operation === 'create') {
            method = 'POST';
            url = `${baseUrl}/api/v1/forms`;
            const name = (this.getNodeParameter('name', i) as string).trim();
            const extra = this.getNodeParameter('createFields', i, {}) as IDataObject;
            body = { name, ...extra };
          } else if (operation === 'get') {
            url = `${baseUrl}/api/v1/forms/${requireFormId()}`;
          } else if (operation === 'update') {
            method = 'PATCH';
            url = `${baseUrl}/api/v1/forms/${requireFormId()}`;
            body = this.getNodeParameter('updateFields', i, {}) as IDataObject;
          } else if (operation === 'delete') {
            method = 'DELETE';
            url = `${baseUrl}/api/v1/forms/${requireFormId()}`;
            body = { confirm: (this.getNodeParameter('confirmName', i) as string).trim() };
          } else if (operation === 'getPrivacyText') {
            const lang = this.getNodeParameter('lang', i, 'en') as string;
            url = `${baseUrl}/api/v1/forms/${requireFormId()}/privacy-text`;
            qs = { lang };
          } else if (operation === 'testWebhook') {
            method = 'POST';
            url = `${baseUrl}/api/v1/forms/${requireFormId()}/webhooks/test`;
          }
        } else if (resource === 'submission') {
          const enc = requireFormId();
          if (operation === 'moderate') {
            method = 'POST';
            url = `${baseUrl}/api/v1/forms/${enc}/submissions/moderate`;
            const action = this.getNodeParameter('moderationAction', i) as string;
            const rawIds = (this.getNodeParameter('submissionIds', i) as string)
              .split(',')
              .map((s) => Number(s.trim()))
              .filter((n) => Number.isInteger(n) && n > 0);
            if (rawIds.length === 0) {
              throw new NodeOperationError(this.getNode(), 'Provide at least one valid numeric submission ID.', { itemIndex: i });
            }
            body = { action, ids: rawIds };
            if (action === 'block_sender') {
              body.scope = this.getNodeParameter('blockScope', i, 'form') as string;
            }
          } else if (operation === 'triage') {
            method = 'PATCH';
            const submissionId = this.getNodeParameter('submissionId', i) as number;
            url = `${baseUrl}/api/v1/forms/${enc}/submissions/${submissionId}`;
            body = this.getNodeParameter('triageFields', i, {}) as IDataObject;
          }
        } else if (resource === 'recipient') {
          const enc = requireFormId();
          const email = (this.getNodeParameter('recipientEmail', i) as string).trim();
          if (!email) {
            throw new NodeOperationError(this.getNode(), 'Recipient Email is required.', { itemIndex: i });
          }
          if (operation === 'add') {
            method = 'POST';
            url = `${baseUrl}/api/v1/forms/${enc}/recipients`;
            body = { email };
          } else if (operation === 'remove') {
            method = 'DELETE';
            url = `${baseUrl}/api/v1/forms/${enc}/recipients/${encodeURIComponent(email)}`;
          } else if (operation === 'resendConfirmation') {
            method = 'POST';
            url = `${baseUrl}/api/v1/forms/${enc}/recipients/${encodeURIComponent(email)}/resend`;
          }
        } else if (resource === 'delivery') {
          if (operation === 'retry') {
            method = 'POST';
            url = `${baseUrl}/api/v1/forms/${requireFormId()}/deliveries/retry`;
          } else if (operation === 'rehearse') {
            method = 'POST';
            url = `${baseUrl}/api/v1/forms/${requireFormId()}/deliveries/rehearsal`;
          } else if (operation === 'auditSite') {
            method = 'GET';
            url = `${baseUrl}/api/v1/check`;
            qs = { url: (this.getNodeParameter('auditUrl', i) as string).trim() };
          }
        }

        const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'formHavenApi', {
          method,
          url,
          ...(qs ? { qs } : {}),
          ...(body ? { body } : {}),
          json: true,
        })) as IDataObject;

        const data = response.data;
        if (Array.isArray(data)) {
          for (const entry of data) {
            returnData.push({ json: entry as IDataObject, pairedItem: { item: i } });
          }
        } else if (data && typeof data === 'object') {
          returnData.push({ json: data as IDataObject, pairedItem: { item: i } });
        } else {
          returnData.push({ json: response, pairedItem: { item: i } });
        }
      } catch (error) {
        if (this.continueOnFail()) {
          returnData.push({
            json: { error: error instanceof Error ? error.message : String(error) },
            pairedItem: { item: i },
          });
          continue;
        }
        throw error;
      }
    }

    return [returnData];
  }
}
