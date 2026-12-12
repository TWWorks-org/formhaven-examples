import { useState, type FormEvent } from 'react';

interface ContactFormProps {
  endpoint?: string;
  privacyHref?: string;
}

export function ContactForm({
  endpoint = import.meta.env.VITE_FORMHAVEN_ENDPOINT ?? 'https://formhaven.net/f/YOUR_FORM_ID',
  privacyHref = '/privacy',
}: ContactFormProps) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('sending');
    setErrorMessage('');

    const form = event.currentTarget;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(form),
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok && data.ok !== false) {
        setStatus('sent');
        form.reset();
        return;
      }

      setStatus('error');
      setErrorMessage(data.message ?? 'Could not send your message. Please try again.');
    } catch {
      setStatus('error');
      setErrorMessage('Network error. Please try again.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="name" className="block text-sm font-medium">Name</label>
        <input id="name" name="name" type="text" required className="mt-1 w-full rounded-md border px-3 py-2" />
      </div>

      <div>
        <label htmlFor="email" className="block text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" required className="mt-1 w-full rounded-md border px-3 py-2" />
      </div>

      <div>
        <label htmlFor="message" className="block text-sm font-medium">Message</label>
        <textarea id="message" name="message" rows={5} required className="mt-1 w-full rounded-md border px-3 py-2" />
      </div>

      <input type="text" name="_gotcha" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />

      <button
        type="submit"
        disabled={status === 'sending'}
        className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {status === 'sending' ? 'Sending...' : 'Send message'}
      </button>

      <p className="text-xs text-neutral-500">
        We use your details only to answer your message.{' '}
        <a href={privacyHref} className="underline">How we handle your data</a>.
      </p>

      {status === 'sent' && <p role="status" className="text-sm text-emerald-700">Thanks, your message is on its way.</p>}
      {status === 'error' && <p role="alert" className="text-sm text-red-600">{errorMessage}</p>}
    </form>
  );
}
