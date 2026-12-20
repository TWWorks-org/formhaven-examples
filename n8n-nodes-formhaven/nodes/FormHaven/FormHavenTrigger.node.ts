import type {
  IDataObject,
  INodeType,
  INodeTypeDescription,
  IWebhookFunctions,
  IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import { verifyFormHavenSignature } from './signature';

export class FormHavenTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'FormHaven Trigger',
    name: 'formHavenTrigger',
    icon: 'file:formhaven.svg',
    group: ['trigger'],
    version: 1,
    subtitle: '={{$parameter["event"]}}',
    description: 'Starts a workflow when FormHaven sends a signed submission or delivery alert webhook.',
    defaults: {
      name: 'FormHaven Trigger',
    },
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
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
        displayName: 'Event Filter',
        name: 'event',
        type: 'options',
        default: 'all',
        options: [
          { name: 'All Events', value: 'all' },
          { name: 'Submission Created', value: 'submission.created' },
          { name: 'Delivery Failed Alert', value: 'delivery.failed' },
          { name: 'Quiet Form Alert', value: 'form.quiet' },
        ],
        description: 'Only trigger on the selected FormHaven webhook event.',
      },
      {
        displayName: 'Webhook Signing Secret',
        name: 'webhookSecret',
        type: 'string',
        typeOptions: { password: true },
        default: '',
        description: 'Optional. Paste your FormHaven webhook signing secret to verify the FormHaven-Signature HMAC-SHA256 header.',
      },
    ],
  };

  async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
    const req = this.getRequestObject();
    const res = this.getResponseObject();
    const body = this.getBodyData() as IDataObject;
    const eventFilter = this.getNodeParameter('event', 'all') as string;
    const secret = (this.getNodeParameter('webhookSecret', '') as string).trim();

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
