# FormHaven AI Workflow Starter

Plug-and-play, zero-dependency TypeScript worker (Node 22+) for headless AI form intake, P1 escalation, and self-hardening anti-spam. No dashboard to check, no database to host, no `npm install`.

## Option 1: Let your AI coding agent set it up (60 seconds)

Copy the prompt in [PROMPT.md](./PROMPT.md) into Claude Code, Cursor, Codex, or Windsurf inside your website repo. It copies the starter, fills `agent/prompt.md` from your real site copy, verifies your keys, runs a shadow preview, and wires up GitHub Actions or systemd.

## Option 2: Manual quick start (2 keys, 3 commands)

Requirements: Node.js 22+, a FormHaven API key (use a least-privilege **Support triage (no delete)** key from [formhaven.net/api-keys](https://formhaven.net/api-keys)), and any LLM key. For a 100% EU-hosted chain with no Cloudflare or US processors, use **Mistral AI** (`MISTRAL_API_KEY`), **Scaleway Generative APIs** (`SCALEWAY_AI_API_KEY`), or self-hosted Ollama/vLLM on an EU Linux VPS (`deploy/systemd.timer`). OpenAI, Anthropic, Gemini, and OpenRouter also work out of the box.

```bash
cd ai-workflow-starter
cp .env.example .env
# Edit .env: set FORMHAVEN_API_KEY and ONE LLM key (e.g. MISTRAL_API_KEY or SCALEWAY_AI_API_KEY for EU-only)

# 1. Verify keys and connectivity
node --experimental-strip-types worker.ts --check

# 2. Preview classifications in shadow mode (writes nothing)
node --experimental-strip-types worker.ts

# 3. Edit agent/prompt.md with your product facts, then set SHADOW_MODE=false in .env
```

## What is inside

```text
ai-workflow-starter/
├── worker.ts               # Zero-dependency Node 22+ worker (poll, watch, webhook, scorecard, check)
├── .env.example            # 2 required keys; auto-loaded if .env is present
├── PROMPT.md               # Copy-paste one-shot setup prompt for AI coding agents
├── agent/                  # Edit markdown instead of TypeScript to customize behavior
│   ├── prompt.md           # Your product facts, voice, and sign-off
│   ├── rules.md            # Standing guardrails and untrusted-input boundary
│   ├── triage.md           # 7-category rubric (spam, support, bug, feedback, billing, legal, lead)
│   └── reply-draft.md      # Plain-text reply template
└── deploy/
    ├── github-actions.yml  # Free 15-minute cron on GitHub Actions (no VPS needed)
    ├── systemd.service     # EU Linux VPS systemd unit (Hetzner, Scaleway, etc. - no Cloudflare needed)
    └── systemd.timer       # EU Linux VPS 2-minute timer
```

## Run modes

| Command | Use case |
|---|---|
| `node --experimental-strip-types worker.ts --check` | Preflight check for FormHaven API, LLM provider, and optional chat webhook (`--ping-chat` sends a test message). |
| `node --experimental-strip-types worker.ts` | One-shot poll. Ideal for cron, systemd timers, or GitHub Actions. |
| `node --experimental-strip-types worker.ts --watch` | Long-running poller every `POLL_INTERVAL_SECONDS` (default 120s). |
| `node --experimental-strip-types worker.ts --webhook` | Instant signed webhook server verifying `FormHaven-Signature: t=...,v1=...` (supports `FORMHAVEN_WEBHOOK_SECRET` or per-form `FORMHAVEN_WEBHOOK_SECRETS`), returns `202 Accepted` immediately so FormHaven's 10s webhook timeout is never tripped, and runs single-flight triage in the background. Keep `webhook_format` as `auto` or `json` on the form. |
| `node --experimental-strip-types worker.ts --scorecard` | Prints (and posts to chat when live) a 7-day intake, spam, reply, and P1 summary. |

## How it works

1. **FormHaven is the blackboard (no database, CAS-protected):** Cursor-paginates `GET /api/v1/submissions?spam=0&triage_status=new&order=asc` (with `after_id` and per-`form_id` scoping when `FORM_IDS` is set, plus `429 Retry-After` backoff) and atomically claims each row with `expected_triage_status: "new"` (`409 Conflict` skips already-handled items without overwriting human edits). If chat notification fails, the worker rolls `triage_status` back to `"new"` so the next run recovers cleanly.
2. **Dark Cockpit:** 0 new submissions = complete silence in chat.
3. **Deterministic pre-filter before LLM tokens:** Catches obvious SEO/crypto/messaging scams and `>= 4` link dumps at $0 cost.
4. **Prompt-injection fencing & schema-enforced structured outputs:** Untrusted visitor fields are stripped of control characters and closing tags and wrapped inside `<untrusted_content>...</untrusted_content>`. Anthropic uses forced `tool_use` (`structured_output`), Gemini uses `responseSchema`, and OpenAI-compatible endpoints use `json_object`, with automatic retry and per-submission poison-pill isolation so one malformed response never blocks the rest of the queue.
5. **Reversible self-hardening anti-spam:** High-confidence spam (`>= 0.95`) is moved to FormHaven's Spam tab (never deleted) and blocks the sender account-wide (`scope: "account"`). Optional `AUTO_ADD_SPAM_RULES=true` also appends narrow phrases via `POST /api/v1/spam-rules`. Restore any false positive with `not_spam` (which also marks it `triaged` so agents never re-auto-spam it).
6. **Least-privilege API key:** Create a **Support triage (no delete)** key in FormHaven so the worker can read/triage/moderate and manage spam rules without permission to edit/delete forms, change recipients, or permanently delete submissions.
7. **P1 escalation:** `billing` and `legal` submissions are automatically promoted to `urgency: "p1"`, starred as `important` in FormHaven, and `@mention` `CHAT_MENTION` in Slack, Mattermost, or Discord.
8. **No spam quota burn:** Submissions caught by FormHaven's Layer 1 filters (`_gotcha`, invisible SHA-256 `bot_check`, `allowed_domains`, paste-host blocklist, cross-form wave filter) never enter this worker and never count toward your monthly quota.
