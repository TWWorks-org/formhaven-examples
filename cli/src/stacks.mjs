import fs from 'node:fs';
import path from 'node:path';

export const SUPPORTED_STACKS = ['astro', 'next', 'react', 'hugo', 'html'];

export function detectStack(cwd) {
  const hasFile = (name) => fs.existsSync(path.join(cwd, name));

  if (
    hasFile('astro.config.mjs') ||
    hasFile('astro.config.ts') ||
    hasFile('astro.config.js') ||
    hasFile('astro.config.cjs')
  ) {
    return 'astro';
  }

  if (
    hasFile('next.config.mjs') ||
    hasFile('next.config.ts') ||
    hasFile('next.config.js') ||
    hasFile('next.config.cjs')
  ) {
    return 'next';
  }

  if (hasFile('hugo.toml') || hasFile('hugo.yaml') || hasFile('hugo.json') || hasFile('config.toml')) {
    return 'hugo';
  }

  const pkgPath = path.join(cwd, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.astro) return 'astro';
      if (deps.next) return 'next';
      if (deps.react) return 'react';
    } catch {
      // Ignore malformed package.json and fall back to html.
    }
  }

  return 'html';
}

export function inferFormName(cwd) {
  const pkgPath = path.join(cwd, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (typeof pkg.name === 'string' && pkg.name.trim()) {
        const clean = pkg.name.replace(/^@[^/]+\//, '').replace(/[-_]+/g, ' ').trim();
        if (clean) return `${clean} contact form`;
      }
    } catch {
      // Fall back to directory name.
    }
  }

  const base = path.basename(path.resolve(cwd)).replace(/[-_]+/g, ' ').trim();
  return base ? `${base} contact form` : 'Contact form';
}

export function defaultOutPath(stack, cwd) {
  switch (stack) {
    case 'astro':
      return 'src/components/ContactForm.astro';
    case 'next':
      return fs.existsSync(path.join(cwd, 'src'))
        ? 'src/components/ContactForm.tsx'
        : 'components/ContactForm.tsx';
    case 'react':
      return 'src/components/ContactForm.tsx';
    case 'hugo':
      return 'layouts/partials/contact-form.html';
    case 'html':
    default:
      return 'contact-form.html';
  }
}

export function renderSnippet(stack, endpoint) {
  const botCheck = '<script src="https://formhaven.net/bot-check.js" defer></script>';

  if (stack === 'astro') {
    return `---
// FormHaven EU contact form (100% EU: Hetzner DE, Bunny SI, Scaleway FR)
const endpoint = ${JSON.stringify(endpoint)};
---

${botCheck}
<form action={endpoint} method="POST">
  <label>
    Email
    <input type="email" name="email" required />
  </label>
  <label>
    Message
    <textarea name="message" required></textarea>
  </label>
  <input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off" />
  <button type="submit">Send</button>
</form>
`;
  }

  if (stack === 'next' || stack === 'react') {
    const directive = stack === 'next' ? "'use client';\n\n" : '';
    return `${directive}import { useState, type FormEvent } from 'react';

const ENDPOINT = ${JSON.stringify(endpoint)};

export function ContactForm() {
  const [status, setStatus] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new FormData(form),
    });
    const data = await response.json();
    setStatus(data.ok ? 'Thanks, your message is on its way.' : (data.message || 'Could not send message.'));
    if (data.ok) form.reset();
  }

  return (
    <form action={ENDPOINT} method="POST" onSubmit={handleSubmit}>
      <input type="email" name="email" placeholder="you@example.com" required />
      <textarea name="message" placeholder="Your message" required />
      <input type="text" name="_gotcha" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />
      <button type="submit">Send</button>
      {status && <p role="status">{status}</p>}
    </form>
  );
}
`;
  }

  // hugo and plain html share clean standard HTML5 markup
  return `${botCheck}
<form action="${endpoint}" method="POST">
  <label>
    Email
    <input type="email" name="email" required>
  </label>
  <label>
    Message
    <textarea name="message" required></textarea>
  </label>
  <input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off">
  <button type="submit">Send</button>
</form>
`;
}
