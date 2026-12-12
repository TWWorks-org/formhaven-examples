# FormHaven AI Workflow Starter (Zero-Dashboard Intake & Self-Hardening Anti-Spam)

A minimal, dependency-free TypeScript worker that connects to FormHaven's REST API so you can run contact forms, support intake, and AI spam defense without opening a dashboard or maintaining an external triage database.

## What this starter does

1. **Polls the cross-form inbox in ascending cursor order** (`GET /api/v1/submissions?spam=0&triage_status=new&order=asc`).
2. **Runs a deterministic pre-filter** before spending any LLM tokens.
3. **Fences untrusted visitor input** inside `<untrusted_content>...</untrusted_content>` tags so prompt-injection text inside a form submission cannot hijack the classifier.
4. **Classifies and drafts a reply** using any OpenAI-compatible chat completions endpoint (OpenAI, Anthropic proxy, OpenRouter, or a local Ollama/vLLM server).
5. **Writes triage state directly back to FormHaven** (`PATCH /api/v1/forms/{id}/submissions/{submission}` with `triage_status`, `triage_category`, and `triage_note`). No separate triage database needed.
6. **Hardens every form on your account automatically**: when a high-confidence AI spam pitch slips past static filters, the worker marks it spam, blocks the sender across the whole account (`block_sender`, `scope: "account"`), and appends any suggested pattern (`POST /api/v1/spam-rules`) without clobbering existing rules.
7. **Routes real leads and P1 billing/legal issues to chat** (Mattermost, Slack, or Discord incoming webhook) so humans review and reply without logging into a dashboard.

## Requirements

- Node.js 22+ (uses built-in `fetch` and native TypeScript execution via `node --experimental-strip-types`, or `tsx`)
- A FormHaven API key (from your FormHaven API keys page)
- Any OpenAI-compatible LLM endpoint (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`)
- Optional: a Mattermost, Slack, or Discord incoming webhook URL (`CHAT_WEBHOOK_URL`)

## Quick start

```bash
export FORMHAVEN_BASE_URL="https://formhaven.net"
export FORMHAVEN_API_KEY="fh_live_your_key_here"
export LLM_BASE_URL="https://api.openai.com/v1"
export LLM_API_KEY="sk-your-key-here"
export LLM_MODEL="gpt-4o-mini"
export CHAT_WEBHOOK_URL="https://chat.example.com/hooks/your-hook-id"

# Optional: run in shadow mode first (prints decisions, writes nothing)
export SHADOW_MODE="true"

node --experimental-strip-types examples/ai-workflow-starter/worker.ts
```

When you are happy with shadow mode output, set `SHADOW_MODE="false"` and run it on a 1-5 minute cron or systemd timer.

## Safety rails built in

- **Reversible auto-spam:** High-confidence spam (`>= 0.95`) is moved to FormHaven's Spam tab, never deleted. Restore any false positive with `not_spam`.
- **Prompt-injection fencing:** Untrusted form fields are stripped of control characters and closing tags before entering `<untrusted_content>`.
- **Shadow mode:** Preview every classification and rule update before turning writes on.
- **No spam quota burn:** Submissions caught by FormHaven's Layer 1 filters (`_gotcha`, invisible SHA-256 `bot_check`, `allowed_domains`, paste-host blocklist, cross-form wave filter) never enter this worker and never count toward your monthly quota.
