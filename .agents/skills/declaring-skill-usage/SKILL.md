---
name: declaring-skill-usage
description: Requires the agent to declare which Agent Skills it intends to use before starting work (blocking for confirmation only on ambiguous or high-stakes skill choices), announce any skill loaded later in the task, and report every skill actually used with its concrete impact when the work is done. Applies to every task in this repository, including plan mode, review tasks, and subagent work.
---

# Declaring Skill Usage

Three mandatory gates around every task: declare before, announce during, report after. The point is that the user always knows which skills shaped the output, so an unhelpful or stale skill can be caught instead of silently steering the work.

This skill governs the _process_, never the content of the task. It does not override any other skill or rule.

## Scope

Applies to every task in this repository, including plan mode and work delegated to subagents.

Two intensities:

- **Default (all tasks, read-only or write):** declare skills inline before starting and proceed immediately. Gates 2 and 3 still apply.
- **High-signal blocking confirmation:** pause and wait for the user's answer before the first edit or side-effecting command _only_ when at least one of these holds:
  - Multiple candidate skills conflict or steer the work in different directions.
  - A skill governs irreversible or external side effects (deploys, database migrations, publishing PRs or issues, destructive git commands).
  - A newly added or unfamiliar skill will reshape a multi-file change.

Proceed without blocking when `"Nothing matched"` or when the user explicitly invoked the skill (for example, `/research` or `/tdd`).

## Gate 1: Declare before starting

Before the first edit or side-effecting command (or in the opening sentences of a read-only answer), analyze the request and the relevant code, then enumerate the candidate skills.

Survey every available source, not just one: skills in `.agents/skills/`, user-level skills the harness lists, and skills bundled with plugins or MCP servers. List candidates by their exact `name` from the frontmatter.

Report in this format:

```markdown
**Skills for this task**

Will use:

- `<skill-name>` — <why it applies to this specific request, one line>

Considered but skipping:

- `<skill-name>` — <why it does not apply>

Nothing matched: <state this explicitly if the "Will use" list is empty>
```

For default tasks, proceed immediately after posting the declaration so the user can monitor and interrupt if a skill looks wrong. When a high-signal blocking condition from Scope applies, ask the user to confirm before acting—using the structured question tool if one is available, otherwise a direct question—offering at minimum: proceed as declared, add a skill, or drop a skill.

Rules for this gate:

- MUST list every skill planned, including ones already read while analyzing the request.
- MUST state "nothing matched" explicitly rather than staying silent. Silence is indistinguishable from forgetting.
- When high-signal blocking confirmation applies, wait for the user's answer before the first edit or side-effecting command. Reading and searching to build the declaration is expected.
- MUST NOT pad the list with skills that are only loosely related. A declaration the user has to prune is worse than a short accurate one.

## Gate 2: Announce skills added mid-task

Tasks reveal their real shape as they progress. When a skill becomes relevant that was not declared in Gate 1, announce it in the next message before applying it:

```markdown
**Adding skill**: `<skill-name>` — <what in the task surfaced the need>
```

No confirmation needed, but it must appear in the transcript before the skill's guidance changes any output. Dropping a declared skill gets the same one-line treatment.

## Gate 3: Report usage and impact when finishing

End every task that used at least one skill with a usage report. Place it after the summary of the work, not instead of it.

```markdown
**Skills used**

- `<skill-name>` — <concrete impact>
```

An impact line must name what is observably different because the skill was loaded: a decision it settled, a file or function it shaped, a default it overrode, a mistake it prevented. If nothing changed, say so — that is the most useful signal in the whole report.

Good impact lines:

- `vercel-react-best-practices` — moved the badge list fetch into the server component, so the client bundle no longer ships the formatting helpers.
- `deploy-to-production` — supplied the exact `confirm=deploy` input; the first dispatch would have failed with a 422 without it.
- `web-design-guidelines` — read in full, but the diff touched no markup, so it changed nothing.

Bad impact lines, and why:

- "Followed React best practices." — restates the skill's name instead of naming a change.
- "Used for guidance." — true of every skill ever loaded; carries no information.
- "Improved code quality." — unfalsifiable; the user cannot check it against the diff.

When a subagent did the work, its skills belong in the report too, attributed to it.

## Interaction with other instructions

- If another rule or skill conflicts with this one, follow the other one and note the conflict in the Gate 3 report.
- If the user says to skip the gates for a task, skip them for that task and do not re-litigate it.
