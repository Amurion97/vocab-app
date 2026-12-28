# Domain Docs

How engineering skills and agents should consume this repo's domain documentation when exploring or modifying the codebase.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root: contains the canonical domain vocabulary, relationships, and resolved ambiguities.
- **`docs/adr/`**: read ADRs that touch the area you're about to work in.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill creates them lazily when terms or decisions actually get resolved.

## File structure

This is a single-context Next.js App Router repository:

```
/
├── CONTEXT.md                         ← Canonical glossary and domain model
├── AGENTS.md                          ← Agent instructions and skill gates
├── docs/
│   ├── adr/                           ← Architectural Decision Records
│   │   ├── 0001-tanstack-query-owns-the-word-list.md
│   │   ├── 0002-dependency-injection-for-external-services-and-tests.md
│   │   └── 0003-virtuoso-infinite-list-with-parameterized-search.md
│   ├── agents/                        ← Agent workflow guides (issue tracker, triage)
│   └── practices/                     ← Specific implementation recipes
├── app/                               ← Next.js App Router pages and API route handlers
├── components/                        ← Shared and feature-level React components
├── lib/                               ← Data access layer (dal), clients, services, utils
├── prisma/                            ← Database schema and migrations
├── e2e/                               ← Playwright end-to-end tests
└── test/                              ← Node test-runner unit and integration tests
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name, or a variable/type), use the term as defined in `CONTEXT.md`. Don't drift to synonyms the glossary explicitly avoids:
- **Word** (not *entry*, *card*, *item*)
- **Sentence** (not *example*, *answer*, *response*)
- **Review** (not *quiz*, *AI review*)
- **Usage check** (not *AI review*)
- **Nudge** (not *reminder*, *notification*, *digest*)
- **Pinned word** (not *email word*, *reminder word*)
- **Practice day** (not *calendar day*, *today*, *midnight*)

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0001 (TanStack Query owns the client-side Word list), but worth reopening because…_
