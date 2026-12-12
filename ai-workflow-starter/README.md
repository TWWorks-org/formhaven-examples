# FormHaven AI Workflow Starter

Plug-and-play, zero-dependency TypeScript worker (Node 22+) for headless AI form intake, P1 escalation, and self-hardening anti-spam. No dashboard to check, no database to host, no `npm install`.

## Option 1: Let your AI coding agent set it up (60 seconds)

Copy the prompt in [PROMPT.md](./PROMPT.md) into Claude Code, Cursor, Codex, or Windsurf inside your website repo. It copies the starter, fills `agent/prompt.md` from your real site copy, verifies your keys, runs a shadow preview, and wires up GitHub Actions or systemd.

## Option 2: Manual quick start (2 keys, 3 commands)

Requirements: Node.js 22+, a FormHaven API key, and any LLM key (OpenAI, Anthropic, Gemini, OpenRouter, or local Ollama).

```bash
cd ai-workflow-starter
cp .env.example .env
# Edit .env: set FORMHAVEN_API_KEY and ONE LLM key (OPENAI_API_KEY, ANTHROPIC_API_KEY, or GEMINI_API_KEY)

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
    ├── systemd.service     # Linux VPS systemd unit
    └── systemd.timer       # Linux VPS 2-minute timer
```

## Run modes

| Command | Use case |
|---|---|
| `node --experimental-strip-types worker.ts --check` | Preflight check for FormHaven API, LLM provider, and optional chat webhook (`--ping-chat` sends a test message). |
| `node --experimental-strip-types worker.ts` | One-shot poll. Ideal for cron, systemd timers, or GitHub Actions. |
| `node --experimental-strip-types worker.ts --watch` | Long-running poller every `POLL_INTERVAL_SECONDS` (default 120s). |
| `node --experimental-strip-types worker.ts --webhook` | Instant signed webhook server verifying `FormHaven-Signature: t=...,v1=...` (HMAC-SHA256 + 5-min replay window). |
| `node --experimental-strip-types worker.ts --scorecard` | Prints (and posts to chat when live) a 7-day intake, spam, reply, and P1 summary. |

## How it works

1. **FormHaven is the blackboard (no database):** Polls `GET /api/v1/submissions?spam=0&triage_status=new&order=asc` and writes `triage_status: "triaged"`, `triage_category`, and `triage_note` back via `PATCH /api/v1/forms/{id}/submissions/{submission}` before notifying chat, so restarts never double-post.
2. **Dark Cockpit:** 0 new submissions = complete silence in chat.
3. **Deterministic pre-filter before LLM tokens:** Catches obvious SEO/crypto/messaging scams and `>= 4` link dumps at $0 cost.
4. **Prompt-injection fencing:** Untrusted visitor fields are stripped of control characters and closing tags and wrapped inside `<untrusted_content>...</untrusted_content>`.
5. **Reversible self-hardening anti-spam:** High-confidence spam (`>= 0.95`) is moved to FormHaven's Spam tab (never deleted) and blocks the sender account-wide (`scope: "account"`). Optional `AUTO_ADD_SPAM_RULES=true` also appends narrow phrases via `POST /api/v1/spam-rules`. Restore any false positive with `not_spam`.
6. **P1 escalation:** `billing` and `legal` submissions are automatically promoted to `urgency: "p1"`, starred as `important` in FormHaven, and `@mention` `CHAT_MENTION` in Slack, Mattermost, or Discord.
7. **No spam quota burn:** Submissions caught by FormHaven's Layer 1 filters (`_gotcha`, invisible SHA-256 `bot_check`, `allowed_domains`, paste-host blocklist, cross-form wave filter) never enter this worker and never count toward your monthly quota.
