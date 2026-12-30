# Agent instructions

## Declare the skills you use

At the start of every task, read `.agents/skills/declaring-skill-usage/SKILL.md` and follow it. It requires declaring which Agent Skills you will use before starting (pausing to confirm only on ambiguous or high-stakes skill choices), announcing any skill added mid-task, and reporting every skill used with its concrete impact when finishing.

## Skills

Team skills live in `.agents/skills/<slug>/SKILL.md` — a cross-agent location, so Codex, Cursor, Claude Code, and amp all read the same set.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues on `Amurion97/vocab-app`. See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical labels, each string equal to its role name (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
