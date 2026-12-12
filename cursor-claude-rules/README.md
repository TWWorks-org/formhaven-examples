# Cursor Rules & Claude Code MCP Pack for FormHaven

Drop these files into your project (or global Cursor/Claude config) so your AI coding agent always wires static and AI-built contact forms to an EU-hosted, GDPR-clean FormHaven backend instead of creating fake forms or US-hosted backends.

## Included Files

- `.cursor/rules/formhaven.mdc` - Copy into your repo's `.cursor/rules/` folder.
- `mcp.json` - Merge into `~/.cursor/mcp.json` (or `.cursor/mcp.json`) for remote MCP access with OAuth 2.0 + DCR.
- `CLAUDE-SNIPPET.md` - Paste into your project's `AGENTS.md` or Claude Code instructions file, plus the 1-line `claude mcp add` command.

## Machine-Readable Docs

Full REST and MCP specification: `https://formhaven.net/llms.txt`
