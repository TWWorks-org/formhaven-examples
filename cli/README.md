# formhaven

Zero-dependency CLI for [FormHaven](https://formhaven.net): the 100% EU GDPR contact form backend (Hetzner Germany, Bunny.net Slovenia, Scaleway France; no US processors).

Reserve a working form endpoint without creating an account first, generate a copy-paste component for Astro, Next.js, React, Hugo, or plain HTML, and fetch the GDPR privacy-policy paragraph from the form's live settings.

## Quick start

Audit any existing contact page for US form/captcha processors and MX/SPF/DMARC delivery gaps (read-only, no account needed):

```bash
npx formhaven check https://example.eu/contact
```

Reserve a new EU form endpoint:

```bash
npx formhaven init
```

Reserve a form and write the detected framework component to disk:

```bash
npx formhaven init --write
```

Machine-readable JSON output for AI coding agents (Claude Code, Cursor, Lovable, Codex):

```bash
npx formhaven init --stack astro --site https://example.eu --json
```

## Commands

| Command | What it does |
|---|---|
| `npx formhaven check <url> [--json]` | Calls `GET https://formhaven.net/api/v1/check?url=...` (no account required), flags US form/captcha processors and missing MX/SPF/DMARC, and prints a copy-ready Markdown client audit. |
| `npx formhaven init [options]` | Calls `POST https://formhaven.net/api/v1/start` (no account required), prints the endpoint, 1-click activation link, setup key, and stack snippet. |
| `npx formhaven status <id> --key <setup_key>` | Checks whether the site owner has activated the form (`waiting_for_owner` vs `active`). |
| `npx formhaven privacy <id> --key <setup_key> --lang en` | Fetches the dated GDPR privacy-policy paragraph in `en`, `nl`, `de`, `fr`, `es`, `it`, `pt`, or `pl` (after activation). |
| `npx formhaven mcp` | Prints the Claude Code and Cursor remote MCP configuration for `https://formhaven.net/mcp`. |

## Init options

- `--name <name>`: Form name (defaults to `package.json` name or folder name + `contact form`).
- `--site <url>`: Optional site URL (e.g. `https://example.eu`).
- `--stack <auto|astro|next|react|hugo|html>`: Framework snippet to generate (default: `auto`).
- `--write`: Write the generated component to the default path for your stack.
- `--out <path>`: Write to a custom path (implies `--write`).
- `--json`: Output JSON for scripts and AI coding agents.

## Remote MCP server

```bash
claude mcp add --transport http formhaven https://formhaven.net/mcp
```

Full REST and MCP reference: [https://formhaven.net/guides/form-backend-for-ai-agents](https://formhaven.net/guides/form-backend-for-ai-agents)
