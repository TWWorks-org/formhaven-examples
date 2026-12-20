# FormHaven AI Workflow Starter (100% EU-Hosted)

Plug-and-play, zero-dependency TypeScript worker (Node 22+) for EU-only AI form intake, triage-gated notifications, P1 escalation, and self-hardening anti-spam. No database to host, no `npm install`, and zero US processors in the chain.

- **Form storage & quarantine:** FormHaven (Hetzner, Falkenstein, Germany)
- **LLM classification:** Mistral AI (Paris, France), Scaleway Generative APIs (Paris, France), or self-hosted Ollama/vLLM on an EU VPS
- **Notifications:** Self-hosted Mattermost (or any EU JSON webhook) + FormHaven's `notify_mode: "after_triage"` via Scaleway Transactional Email (Paris, France)

## Option 1: Let your AI coding agent set it up (60 seconds)

Copy the prompt in [PROMPT.md](./PROMPT.md) into your coding agent inside your website repo. It copies the starter, fills `agent/prompt.md` from your real site copy, verifies your keys, runs a shadow preview, and wires up `deploy/systemd.timer` on an EU Linux VPS.

## Option 2: Manual quick start (2 keys, 3 commands)

Requirements: Node.js 22+, a least-privilege **Support triage (no delete)** API key from [formhaven.net/api-keys](https://formhaven.net/api-keys), and one EU LLM key (`MISTRAL_API_KEY`, `SCALEWAY_AI_API_KEY`, or a self-hosted EU `LLM_BASE_URL`).

```bash
cd ai-workflow-starter
cp .env.example .env
# Edit .env: set FORMHAVEN_API_KEY, FORM_IDS, and MISTRAL_API_KEY (or SCALEWAY_AI_API_KEY)

# 1. Verify keys and connectivity
node --experimental-strip-types worker.ts --check

# 2. Preview classifications in shadow mode (writes nothing)
node --experimental-strip-types worker.ts

# 3. Edit agent/prompt.md with your product facts, then set SHADOW_MODE=false in .env
```

## Pair with Triage-Gated Notifications (`notify_mode: "after_triage"`)

On each FormHaven form handled by this worker, set `notify_mode: "after_triage"` (and optional `triage_hold_minutes: 15`) via FormHaven's REST API (`PATCH /api/v1/forms/{id}`) or MCP (`update_form`):

1. Visitor submits your form -> FormHaven stores it in Germany and fires `submission.created` webhook immediately, while **holding** the owner notification email.
2. This worker classifies the submission inside `<untrusted_content>` tags:
   - **Spam:** moved to FormHaven's Spam tab (reversible 1-click `Not spam`) and logged to `data/audit-log.jsonl`. **No email is ever sent.**
   - **Legitimate (`support`, `lead`, `bug`, `feedback`, `billing`, `legal`):** worker marks `triage_status: "triaged"` -> FormHaven releases the notification email once, and the worker posts the summary + draft reply to Mattermost.
3. **Fail-safe:** if your worker is ever offline for more than `triage_hold_minutes` (default 15), FormHaven releases the held email automatically so no real customer message is ever dropped.

## What is inside

```text
ai-workflow-starter/
├── worker.ts               # Zero-dependency Node 22+ worker (poll, watch, webhook, scorecard, check)
├── .env.example            # EU-only LLM, strict FORM_IDS scoping, audit & DLQ log paths
├── PROMPT.md               # Copy-paste one-shot setup prompt for AI coding agents
├── agent/                  # Edit markdown instead of TypeScript to customize behavior
│   ├── prompt.md           # Your product facts, voice, and sign-off
│   ├── rules.md            # Standing guardrails and untrusted-input boundary
│   ├── triage.md           # 7-category rubric (spam, support, bug, feedback, billing, legal, lead)
│   └── reply-draft.md      # Plain-text reply template
└── deploy/
    ├── systemd.service     # EU Linux VPS systemd unit (Hetzner, Scaleway, OVH)
    ├── systemd.timer       # EU Linux VPS 2-minute timer
    └── github-actions.yml  # Optional scheduled runner
```

## Run modes

| Command | Use case |
|---|---|
| `node --experimental-strip-types worker.ts --check` | Preflight check for FormHaven API, EU LLM provider, and optional chat webhook (`--ping-chat` sends a test message). |
| `node --experimental-strip-types worker.ts` | One-shot poll. Ideal for systemd timers or cron. |
| `node --experimental-strip-types worker.ts --watch` | Long-running poller every `POLL_INTERVAL_SECONDS` (default 120s). |
| `node --experimental-strip-types worker.ts --webhook` | Instant signed webhook server verifying `FormHaven-Signature: t=...,v1=...`, returns `202 Accepted` immediately, strictly filters by `FORM_IDS`, and runs single-flight triage in the background. |
| `node --experimental-strip-types worker.ts --scorecard` | Prints (and posts to chat when live) a 7-day intake, spam, reply, and P1 summary scoped strictly to `FORM_IDS`. |

## Key safeguards

1. **FormHaven is the blackboard (CAS-protected):** Cursor-paginates `GET /api/v1/submissions?spam=0&triage_status=new&order=asc` (scoped per `FORM_IDS`, with `429 Retry-After` backoff) and atomically claims each row with `expected_triage_status: "new"` (`409 Conflict` skips already-handled items). If chat notification fails, `triage_status` rolls back to `"new"`.
2. **Host-aware deterministic pre-filter:** Catches obvious SEO/crypto/messaging scams and multi-domain link dumps (`>= 4` URLs spanning `> 2` distinct hostnames) at $0 cost, without false-positiving real bug reports containing 4+ links from the customer's own domain or repository.
3. **Audit trail & dead-letter queue (JSONL):** Every `auto_spam` action writes a timestamped record to `data/audit-log.jsonl`; every malformed LLM response or unmatched webhook writes to `data/dlq.jsonl` without stalling the queue.
4. **Prompt-injection fencing:** Untrusted visitor fields are stripped of control characters and closing tags and wrapped inside `<untrusted_content>...</untrusted_content>`.
5. **P1 escalation:** `billing` and `legal` submissions are automatically promoted to `urgency: "p1"`, starred as `important` in FormHaven, and `@mention` `CHAT_MENTION` in Mattermost.
