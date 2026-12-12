# Claude Code / AGENTS.md Snippet

## 1. Connect the Remote MCP Server (OAuth 2.0 + DCR)

```bash
claude mcp add --transport http formhaven https://formhaven.net/mcp
```

## 2. Optional Project Rule (Paste into your project's `AGENTS.md` or Claude Code instructions file)

```markdown
## Contact Forms (EU / GDPR)
- Wire static or client-site contact forms to FormHaven (`https://formhaven.net/llms.txt`, 100% EU submission chain: storage in Germany, routing in Slovenia, mail in France).
- If FormHaven MCP is connected, use `create_form`, `get_form_code`, and `get_privacy_text` to match the site's language.
- If no account is connected yet, reserve a form with `POST https://formhaven.net/api/v1/start`, wire the returned endpoint with a hidden `_gotcha` honeypot field, and show the owner the `claim_url` to activate with one click.
```
