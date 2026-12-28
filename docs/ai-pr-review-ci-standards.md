# AI PR Review in CI: Standards, Conventions, and Primary-Source Best Practices

## Executive Summary

We **found no formal standard** (such as an RFC, ISO, or IEEE specification) for AI-powered pull request (PR) review in CI. We did not search standards bodies' catalogues systematically, so this is not proof that none exists.

This document is a survey of a few hand-picked tools (GitHub Copilot, `claude-code-action`, `codex-action`, PR-Agent, CodeRabbit) plus GitHub and OWASP security guidance. It shows common practices and vendor defaults, not an industry consensus. Five themes recur, though the tools differ on details:

1. **Layered Context**: Combining PR metadata (title, description, commit messages), filtered/bounded diffs (often with expanded surrounding context), and repository instruction files (`AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`).
2. **Scoped Capability**: Distinguishing between stateless diff-only reviewers and agentic reviewers with a restricted tool set, while limiting code execution on untrusted PRs.
3. **Advisory Output**: Defaulting to non-blocking feedback via summary comments and/or inline PR review comments, rather than merge-blocking approvals. Updating one comment in place is PR-Agent's default, not a pattern all of these tools share.
4. **Strict CI Privilege Separation**: Preferring `pull_request` over `pull_request_target` with untrusted checkouts, gating out external forks and untrusted bots by default, using least-privilege `GITHUB_TOKEN` permissions, and isolating API keys/quotas.
5. **Indirect Prompt-Injection Defenses**: Treating PR diffs, PR bodies, commit messages, and PR-modified instruction files as untrusted input (OWASP LLM01:2025).

---

## 1. Inputs & Context

### PR Metadata

Two of the surveyed tools pass PR metadata directly in the prompt, which tells the model the _intent_ of a change. `claude-code-action`'s example passes only the repository and PR number, and allows `gh pr view` so the model can look up the rest ([Solutions](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/solutions.md)).

- **`openai/codex-action`** includes the PR number, repository, `git log --oneline base...head`, and the PR title and body in its reference review workflow ([`openai/codex-action` README](https://raw.githubusercontent.com/openai/codex-action/main/README.md)).
- **PR-Agent** retrieves PR title, branch name, original description, and commit message history, bounded by `max_description_tokens = 500` and `max_commits_tokens = 500` ([PR-Agent Metadata docs](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/docs/docs/core-abilities/metadata.md), [`configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml)).

### Diff vs. Full-File & Expanded Context

Standard `git diff` unified format provides only 3 lines of context before and after each hunk, which PR-Agent's documentation says can be challenging for models to interpret accurately. The same page warns about the opposite problem: LLM quality is known to degrade as context grows, so more context is a tradeoff, not a free win ([PR-Agent Dynamic Context docs](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/docs/docs/core-abilities/dynamic_context.md)). The surveyed tools add context in two ways:

- **Asymmetric & dynamic hunk expansion**: PR-Agent expands each hunk asymmetrically, on top of the default 3 lines (`patch_extra_lines_before = 5`, `patch_extra_lines_after = 1`), dynamically extending preceding context up to `max_extra_lines_before_dynamic_context = 10` lines until an enclosing function or class is reached ([PR-Agent Dynamic Context docs](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/docs/docs/core-abilities/dynamic_context.md), [`configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml)).
- **Checked-out workspace inspection**: Agentic actions (`anthropics/claude-code-action`, `openai/codex-action`, GitHub Copilot Code Review) check out the repository so the model can read full files on demand ([`anthropics/claude-code-action` Solutions](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/solutions.md), [`openai/codex-action` README](https://raw.githubusercontent.com/openai/codex-action/main/README.md)).

### Repository Conventions & Path-Specific Instructions

Several of the surveyed tools read Markdown instruction files, and `AGENTS.md` is the most widely shared:

- **GitHub Copilot Code Review** reads repository-wide `.github/copilot-instructions.md`, path-specific `.github/instructions/**/*.instructions.md`, root/directory `AGENTS.md` (following [`agentsmd/agents.md`](https://github.com/agentsmd/agents.md)), as well as `CLAUDE.md`, `GEMINI.md`, and `REVIEW.md` ([Using GitHub Copilot code review](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review), [Adding repository custom instructions](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions)).
- **PR-Agent** defaults to `repo_context_files = ["AGENTS.md"]` with a `repo_context_max_lines = 500` budget. Entries can be globs, and its own example is `docs/adr/*.md` ([`configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml)).
- **CodeRabbit** automatically discovers `AGENTS.md` / `CLAUDE.md` as code guidelines and supports glob-scoped path instructions in `.coderabbit.yaml` or `.coderabbit/instructions/*.md` ([CodeRabbit Review Instructions](https://docs.coderabbit.ai/pr-reviews/review-instructions)).

**Trust-boundary divergence on which branch supplies instructions:**

- **PR-Agent** (`repo_context_from_default_branch = true`) and **`anthropics/claude-code-action`** (which restores `CLAUDE.md`, `AGENTS.md`, `.claude/`, `.mcp.json`, etc. from the PR's base branch, or from the default branch when the author lacks write access) treat PR-modified instruction files as untrusted to prevent prompt injection ([PR-Agent `configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml), [`claude-code-action` Security](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/security.md)).
- **GitHub Copilot Code Review** intentionally reads custom instructions and skills from the **head branch** so teams can test instruction updates in the same PR before merging ([Using GitHub Copilot code review](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review)).

### Diff Filtering, Compression & Chunking

Large PRs and noisy artifacts are handled via:

- **Path/file exclusion**: PR-Agent excludes binaries and non-code files such as images and PDFs, and can exclude auto-generated code through `ignore_language_framework`, which is empty by default. CodeRabbit has path filters, and `claude-code-action` workflows can use `paths:` triggers. PR-Agent's `patch_extension_skip_types = [".md", ".txt"]` does not exclude files: it only skips adding extra context to them ([PR-Agent Compression Strategy](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/docs/docs/core-abilities/compression_strategy.md), [`claude-code-action` Solutions](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/solutions.md)).
- **Token-aware truncation & compression**: PR-Agent sorts files by dominant repository language and token count (via `tiktoken`), prioritizes additions over deletion-only hunks, lists files that don't fit under `other modified files`, and supports `large_patch_policy = "clip"` (or `"skip"`) plus opt-in multi-call chunking (`enable_large_pr_chunking`, `max_number_of_calls = 3`) ([PR-Agent Compression Strategy](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/docs/docs/core-abilities/compression_strategy.md), [`configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml)).

---

## 2. Tools / Skills vs. Diff-Only

CI AI reviewers fall into two distinct patterns:

| Pattern                                                   | How It Works                                                                                                             | Primary-Source Examples                                                                                                                                                                         | Tradeoffs                                                                                                            |
| :-------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| **Stateless Diff-Only (or Context-Enriched Single-Pass)** | Fetches diff (+ optional metadata/full-file hunks/repo docs) and runs 1–3 bounded LLM calls without shell or tool loops. | PR-Agent default `/review` ([`configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml)); `vocab-app` (`scripts/ai-pr-review.ts`) | Fast, predictable cost/latency, zero tool-execution attack surface; cannot inspect unedited callers/tests on demand. |
| **Agentic with Scoped Tools / Skills**                    | Runs an agent in a checked-out repo with explicit tool allowlists, MCP servers, or deterministic rules.                  | `anthropics/claude-code-action`, `openai/codex-action`, GitHub Copilot Code Review, CodeRabbit (`ast-grep`)                                                                                     | Deeper cross-file verification; requires sandboxing and strict command/permission controls.                          |

Key primary-source conventions for agentic reviewers:

- **Narrow tool allowlisting**: `claude-code-action`'s automatic PR review pattern restricts `--allowedTools` to two read commands (`gh pr diff`, `gh pr view`) and two that post to the PR (`gh pr comment`, `mcp__github_inline_comment__create_inline_comment`). The action also denies package managers, test runners, and shells when the PR author lacks write access ([`claude-code-action` Solutions](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/solutions.md), [Security](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/security.md)).
- **Sandboxed execution profiles**: `openai/codex-action`'s PR review example uses `permission-profile: ":workspace"` (no network access), and its docs recommend `":read-only"` for read-only workflows. Either is combined with `safety-strategy: drop-sudo` or `unprivileged-user` ([`openai/codex-action` README](https://raw.githubusercontent.com/openai/codex-action/main/README.md), [Security](https://raw.githubusercontent.com/openai/codex-action/main/docs/security.md)).
- **Agent Skills & MCP**: GitHub Copilot Code Review runs in an ephemeral Actions environment (`.github/workflows/copilot-code-review.yml`), supports repository skills in `.github/skills/` (e.g., `code-review`) and MCP servers (GitHub MCP, Playwright MCP), and attributes comments to the skill/MCP used ([Using GitHub Copilot code review](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review)).
- **Deterministic + LLM hybrid**: CodeRabbit pairs LLM review with syntax-aware `ast-grep` rules, and PR-Agent runs deterministic `sensitive_paths` checks alongside LLM review, plus custom `extra_risky_shapes` patterns if configured (none by default) ([CodeRabbit Review Instructions](https://docs.coderabbit.ai/pr-reviews/review-instructions), [`configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml)).

---

## 3. Output & Feedback Surface

Primary sources use four GitHub feedback mechanisms, often in combination:

1. **PR Summary Comment (Issue Comment API)**:
   - Posting a top-level comment via `/repos/{owner}/{repo}/issues/{pr}/comments`. PR-Agent keeps one persistent comment (`persistent_comment = true`), and `vocab-app` updates its own via a marker and `PATCH`. `codex-action`'s example does not update in place: it calls `createComment`, which always posts a new comment, and runs only when a PR is `opened` ([PR-Agent `configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml), [`openai/codex-action` README](https://raw.githubusercontent.com/openai/codex-action/main/README.md)).
2. **Inline PR Review Comments (Pull Request Reviews API)**:
   - Line-level comments anchored to diff hunks via `/repos/{owner}/{repo}/pulls/{pr}/reviews`, optionally with one-click committable code suggestions ([GitHub Pull Request Reviews REST API](https://docs.github.com/en/rest/pulls/reviews), [Using GitHub Copilot code review](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review)).
   - Copilot labels comments with `High` / `Medium` / `Low` severity ([Using GitHub Copilot code review](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review)).
   - **Deduplication across pushes**: Copilot notes that re-reviews may repeat dismissed comments, whereas PR-Agent stores earlier findings (`persistent_finding_state = true`) and feeds them back to `/review` (`max_previous_findings_chars = 8000`), skipping those whose inline thread someone else resolved. Separately, `num_max_findings = 6` caps how many findings a review reports ([Using GitHub Copilot code review](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review), [PR-Agent `configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml)).
3. **GitHub Checks API & SARIF 2.1.0**:
   - Tools requiring structured pass/fail statuses or security annotations use the [Checks API](https://docs.github.com/en/rest/checks/runs) or upload SARIF 2.1.0 to GitHub Code Scanning, which uses `partialFingerprints` for deduplication and `physicalLocation` to render annotations on added/edited PR diff lines ([GitHub SARIF support](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support)).
4. **Advisory vs. Merge-Blocking**:
   - Copilot and PR-Agent are **advisory** by default, but both can be configured to approve. Copilot leaves `Comment` reviews (not `Approve` or `Request changes`) unless approvals are enabled ([Using GitHub Copilot code review](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review)); PR-Agent defaults to `enable_auto_approval = false` and `publish_merge_recommendation_status = false` ([`configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml)); GitHub recommends restricting Actions from creating or approving PRs without oversight ([GitHub Actions Secure Use](https://docs.github.com/en/actions/reference/security/secure-use)).

---

## 4. Security & Quota Isolation

### `pull_request` vs. `pull_request_target` and `workflow_run`

- GitHub's [Secure Use reference](https://docs.github.com/en/actions/reference/security/secure-use) and [GitHub Security Lab ("Preventing pwn requests")](https://securitylab.github.com/resources/github-actions-preventing-pwn-requests/) warn against combining `pull_request_target` with an explicit checkout of untrusted PR head code (`ref: ${{ github.event.pull_request.head.sha }}`), because `pull_request_target` runs with base-repo secrets and a read/write `GITHUB_TOKEN`.
- For workflows that must process untrusted fork PRs and post results, GitHub Security Lab recommends a **two-workflow split**: an unprivileged `pull_request` workflow (`permissions: contents: read`, no secrets) that uploads passive data artifacts, followed by a privileged `workflow_run` workflow that reads the artifact and comments ([Preventing pwn requests](https://securitylab.github.com/resources/github-actions-preventing-pwn-requests/)).
- If `pull_request_target` or `workflow_run` is used with an agentic action, `claude-code-action` instructs checking out the **base ref** at `$GITHUB_WORKSPACE` and checking out the PR head into a subdirectory (`path: pr-head` with `--add-dir pr-head`) ([`claude-code-action` Security](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/security.md)).

### Fork, Bot, and Actor Gating

- **`claude-code-action`** skips fork PRs by default (`allow_fork_prs: "false"`), requires repository write access, and blocks bots unless explicitly listed in `allowed_bots` (warning never to use `'*'` on public repos) ([`claude-code-action` Security](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/security.md)).
- **`openai/codex-action`** requires write access by default and forbids `*` in `allow-bot-users` ([`openai/codex-action` README](https://raw.githubusercontent.com/openai/codex-action/main/README.md), [Security](https://raw.githubusercontent.com/openai/codex-action/main/docs/security.md)).
- **PR-Agent** defaults to `ignore_bot_pr = true` ([`configuration.toml`](https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml)).

### Least-Privilege `GITHUB_TOKEN`, Runner Hardening, and Supply Chain

- **Minimal `permissions:`**: Set `contents: read` and `pull-requests: write` only where needed ([GitHub Actions Secure Use](https://docs.github.com/en/actions/reference/security/secure-use)). `openai/codex-action` demonstrates splitting the LLM job (`contents: read`, `id-token: write` for OIDC) from the `post_feedback` job (`pull-requests: write`, no API key) ([`openai/codex-action` README](https://raw.githubusercontent.com/openai/codex-action/main/README.md)).
- **Checkout credentials**: Set `persist-credentials: false` on `actions/checkout` when later steps don't need git credentials ([`openai/codex-action` README](https://raw.githubusercontent.com/openai/codex-action/main/README.md), [`claude-code-action` Security](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/security.md)).
- **Action pinning**: GitHub calls a workflow dependency lockfile the strongest protection available, and recommends full commit SHA pins for repositories that can't adopt one ([GitHub Actions Secure Use](https://docs.github.com/en/actions/reference/security/secure-use)).
- **`sudo` on agentic runners**: Drop it (`safety-strategy: drop-sudo` or `unprivileged-user`), because passwordless `sudo` on GitHub-hosted runners can expose API keys through `/proc` even in a read-only filesystem sandbox ([`openai/codex-action` Security](https://raw.githubusercontent.com/openai/codex-action/main/docs/security.md)).

### Shell Injection & Indirect Prompt Injection

- **Shell injection**: Never interpolate `${{ github.event.pull_request.title }}` or similar expressions directly into `run:` scripts; pass them via `env:` and double-quote shell variables ([GitHub Actions Secure Use](https://docs.github.com/en/actions/reference/security/secure-use), [`openai/codex-action` Security](https://raw.githubusercontent.com/openai/codex-action/main/docs/security.md)).
- **Prompt injection (OWASP LLM01:2025)**: PR diffs, PR bodies (e.g., hidden `<!-- -->` HTML comments), commit messages, screenshots, and PR-modified `AGENTS.md`/`CLAUDE.md` files are untrusted indirect prompt-injection vectors ([OWASP LLM01:2025](https://genai.owasp.org/llmrisk/llm01-prompt-injection/), [`openai/codex-action` Security](https://raw.githubusercontent.com/openai/codex-action/main/docs/security.md), [`claude-code-action` Security](https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/security.md)). Mitigations include separating untrusted content from instructions, least-privilege tool access, human approval for high-risk actions, and, in some tools, loading repo conventions from the base/default branch. OWASP notes it is unclear whether any fool-proof prevention exists.

### Quota & API Key Isolation

- `openai/codex-action` explicitly warns that exposing an API-key-backed workflow to untrusted actors invites quota abuse ([`openai/codex-action` Security](https://raw.githubusercontent.com/openai/codex-action/main/docs/security.md)). Using a dedicated API key and project for PR review, as `vocab-app` does, is our own choice rather than a practice found in these sources.

---

## 5. Comparison to `vocab-app` (`scripts/ai-pr-review.ts` & `.github/workflows/ai-review.yml`)

### Where `vocab-app` Already Aligns

- **Trigger & concurrency**: Uses `pull_request` (`opened`, `synchronize`, `reopened`) with `concurrency` (`cancel-in-progress: true`) in `.github/workflows/ai-review.yml`, avoiding `pull_request_target` ("pwn request") risks.
- **Fork & bot gating**: Explicitly skips forks and `dependabot[bot]` (`github.event.pull_request.head.repo.full_name == github.repository && github.actor != 'dependabot[bot]'`).
- **Least-privilege & advisory**: Grants only `contents: read` and `pull-requests: write`, uses `continue-on-error: true`, and isolates quota via a dedicated `GEMINI_API_KEY_CI` secret.
- **Diff filtering & bounded prompt**: `selectReviewableFiles` excludes lockfiles, images/fonts, and `generated/`/`*.generated.*` files; `truncateDiff` caps diffs at `20_000` characters at file boundaries (or at a line break if the first file alone is too long) and names the omitted files (`scripts/ai-pr-review.ts`).
- **PR intent**: `buildPrompt` includes the PR title and description, with the description capped at 4,000 characters. The workflow passes both through `env:`.
- **Conventions & prompt-injection framing**: Injects `CONTEXT.md` and every ADR in `docs/adr/` in XML-like tags, and frames the title, description, and diff as untrusted input (`buildPrompt`).
- **Checkout credentials**: Sets `persist-credentials: false` in `.github/workflows/ai-review.yml`.
- **Low-noise output & resilience**: Upserts a single comment using `<!-- ai-review-summary -->`, falls back across `MODELS` (`orderModels`, `reviewDiff`), and posts a clear advisory unavailability notice on failure.

### Remaining Differences

1. **Limited code context**: The prompt uses default 3-line diff hunks and leaves out commit messages. Files past the 20,000-character limit are named but not reviewed.
2. **Summary-only feedback**: `upsertComment` posts only a top-level issue comment; there are no inline line-level PR review comments, severity labels, or persistent finding-state deduplication.
3. **Action pinning (repo-wide)**: `ai-review.yml` and `ci.yml` both reference actions by major tag rather than a lockfile or full commit SHA. This is not specific to AI review.

### Design Choice: Conventions Come From the PR's Merge Commit

On `pull_request`, `actions/checkout` checks out the PR's merge commit, so `CONTEXT.md` and the ADRs differ from the base branch only when the PR edits them. PR-Agent and `claude-code-action` read such files from the default or base branch instead, while Copilot deliberately uses the head branch. The risk is low here because the workflow only reviews same-repo branches, and anyone who can push one could also edit the review script. Reconsider this if fork PRs are ever reviewed.

---

## Sources

Specific claims from sources 1, 3, 10–13, and 15–20 were rechecked against the live pages on 28 Dec 2026. Sources 2, 4–9, and 14 were not rechecked. The `raw.githubusercontent.com` links follow each project's `main` branch, so their contents may change.

1. GitHub Docs — _Secure use reference_: https://docs.github.com/en/actions/reference/security/secure-use
2. GitHub Security Lab — _Keeping your GitHub Actions and workflows secure Part 1: Preventing pwn requests_: https://securitylab.github.com/resources/github-actions-preventing-pwn-requests/
3. GitHub Docs — _Using GitHub Copilot code review_: https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-code-review
4. GitHub Docs — _Adding repository custom instructions for GitHub Copilot_: https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions
5. GitHub Docs — _REST API endpoints for pull request reviews_: https://docs.github.com/en/rest/pulls/reviews
6. GitHub Docs — _REST API endpoints for check runs_: https://docs.github.com/en/rest/checks/runs
7. GitHub Docs — _SARIF support for code scanning_: https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support
8. `agentsmd/agents.md` — _AGENTS.md specification_: https://github.com/agentsmd/agents.md
9. `anthropics/claude-code-action` — _README_: https://raw.githubusercontent.com/anthropics/claude-code-action/main/README.md
10. `anthropics/claude-code-action` — _Solutions & Use Cases_: https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/solutions.md
11. `anthropics/claude-code-action` — _Security_: https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/security.md
12. `openai/codex-action` — _README_: https://raw.githubusercontent.com/openai/codex-action/main/README.md
13. `openai/codex-action` — _Security_: https://raw.githubusercontent.com/openai/codex-action/main/docs/security.md
14. `The-PR-Agent/pr-agent` (formerly `qodo-ai/pr-agent`) — _README_: https://raw.githubusercontent.com/qodo-ai/pr-agent/main/README.md
15. `The-PR-Agent/pr-agent` — _Compression Strategy_: https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/docs/docs/core-abilities/compression_strategy.md
16. `The-PR-Agent/pr-agent` — _Dynamic Context_: https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/docs/docs/core-abilities/dynamic_context.md
17. `The-PR-Agent/pr-agent` — _Metadata & Multi-stage Analysis_: https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/docs/docs/core-abilities/metadata.md
18. `The-PR-Agent/pr-agent` — _`configuration.toml`_: https://raw.githubusercontent.com/The-PR-Agent/pr-agent/main/pr_agent/settings/configuration.toml
19. CodeRabbit Docs — _Teach CodeRabbit your review rules_: https://docs.coderabbit.ai/pr-reviews/review-instructions
20. OWASP GenAI Security Project — _LLM01:2025 Prompt Injection_: https://genai.owasp.org/llmrisk/llm01-prompt-injection/
