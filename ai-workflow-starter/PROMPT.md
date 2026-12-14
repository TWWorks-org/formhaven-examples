# Copy-Paste Setup Prompt for AI Coding Agents

Don't want to configure this by hand? Paste this into Claude Code, Cursor, Codex, or Windsurf inside your website repo:

```text
Set up FormHaven's AI intake & anti-spam worker from https://github.com/TWWorks-org/formhaven-examples/tree/main/ai-workflow-starter inside a `triage-agent/` folder in this repo:

1. Copy `worker.ts`, `.env.example`, and the `agent/` folder (`prompt.md`, `rules.md`, `triage.md`, `reply-draft.md`). Keep it zero-dependency (Node 22+, no npm install).
2. Read my website's landing page, pricing page, and docs in this repo, then fill in every `{{PLACEHOLDER}}` in `triage-agent/agent/prompt.md` with verified facts only (do not invent prices or features).
3. Copy `.env.example` to `.env` (ensure `.env` is in `.gitignore`) and ask me for:
   - my `FORMHAVEN_API_KEY` (tell me to create a least-privilege "Support triage (no delete)" key at https://formhaven.net/api-keys)
   - whichever LLM API key I already have (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`)
   - my Slack, Mattermost, or Discord incoming webhook URL (optional)
4. Run `node --experimental-strip-types triage-agent/worker.ts --check` and then one shadow-mode pass (`SHADOW_MODE=true`) and show me the output.
5. Once I approve the shadow output, set up automated runs using `deploy/github-actions.yml` (if I don't have a VPS) or `deploy/systemd.service` + `deploy/systemd.timer` (if I have a Linux VPS), and tell me how to flip `SHADOW_MODE=false`.
```
