# Approval-gate failure: primary-source evidence and impact on `declaring-skill-usage`

Accessed: 2026-12-29.

This note investigates the claim “Approval gates did not clearly reduce incidents” and the broader concept of **approval-gate failure** against primary sources (original empirical studies, first-party engineering telemetry, and DORA research). It then evaluates whether and how this repository’s [`declaring-skill-usage`](../../.agents/skills/declaring-skill-usage/SKILL.md) skill is affected by those documented failure modes.

Repo context: [`AGENTS.md`](../../AGENTS.md) requires agents to read and follow [`.agents/skills/declaring-skill-usage/SKILL.md`](../../.agents/skills/declaring-skill-usage/SKILL.md) at the start of every task. That skill defines three gates: a blocking pre-work confirmation on all write/side-effecting tasks (**Gate 1**), a non-blocking mid-task announcement (**Gate 2**), and a non-blocking post-task impact report (**Gate 3**).

## Answer first

1. **Exact quote provenance:** No primary source containing the verbatim seven-word string “Approval gates did not clearly reduce incidents” was located in direct searches of DORA’s 2019 report, Anthropic’s 2026 agent research, OpenAlex, arXiv, Hacker News, or GitHub code search (see [Unverified or incomplete items](#unverified-or-incomplete-items)). The statement is a faithful paraphrase of empirical findings owned by **two primary-source research lineages**:
   - **DevOps / software delivery (DORA, 2019; building on Puppet/DORA, 2014):** Heavyweight external change-approval gates (such as Change Advisory Boards or senior-manager sign-offs) showed **no evidence** of lowering change failure rates, made organizations **2.6× more likely to be low performers**, and increased batch sizes and production risk.
   - **Usable security, HCI, and AI-agent oversight (2009–2026):** Frequent, undifferentiated blocking approval prompts fail through **habituation**, **stimulus generalization (“fog of warnings”)**, **approval fatigue / rubber-stamping** (Anthropic reported Claude Code users accept **93%** of manual approval prompts anyway), and **bypass / opt-out** (experienced Claude Code users double their full auto-approve rate from **~20%** to **>40%** while shifting to monitoring and interrupting).
2. **Impact on `declaring-skill-usage`:** **Yes—Gate 1 is heavily affected by approval-gate failure; Gates 2 and 3 are not.** Gate 1 requires a blocking confirmation before _every_ write or side-effecting task regardless of risk, reversibility, or even whether any skill matched. That creates high-frequency, low-stakes approvals that directly trigger approval fatigue, opt-out pressure, and stimulus generalization onto higher-stakes confirmation prompts. By contrast, Gates 2 and 3 are non-blocking visibility and audit mechanisms that align with what the primary sources recommend.

## Primary-source evidence on approval-gate failure

### 1. Software delivery: DORA _Accelerate: State of DevOps_ (2019) and DORA capability guidance

The canonical software-engineering primary source for “approval gates did not reduce incidents / failures” is DORA’s _**Accelerate: State of DevOps 2019**_ report (six years of research totaling over 31,000 professional responses; nearly 1,000 respondents in 2019, ±3% margin of error at 95% confidence). Source: [Accelerate: State of DevOps 2019 PDF](https://dora.dev/research/2019/dora-report/2019-dora-accelerate-state-of-devops-report.pdf) (pp. 3, 7, 48–52, 78), accessed 2026-12-29.

DORA tested two structural-equation-modeling (PLS-SEM) constructs: a **heavyweight change process** (external approval by a CAB or senior manager) and a **clear change process** (lightweight, well-understood steps). Key findings from pp. 50–52:

- **No evidence of lower failure rates:** “To examine this, we investigated whether a more formal approval process was associated with lower change fail rates and we found no evidence to support this hypothesis, consistent with earlier research.” (p. 50, citing Velasquez, Kim, Kersten, & Humble, _State of DevOps Report: 2014_, Puppet Labs.)
- **Negative performance impact:** “Survey respondents were 2.6 times more likely to be low performers if their organization had this kind of formal approval process in place.” (p. 50; `Change approvals → Software delivery performance` path significant at `p < 0.05`, p. 78.)
- **Causal mechanism (batch-size amplification):** “We also examined whether introducing more approvals results in a slower process and the release of larger batches less frequently, with an accompanying higher impact on the production system that is likely to be associated with higher levels of risk and thus higher change fail rates. Our hypothesis was supported in the data.” (pp. 50–51.)
- **What actually works:** Shifting left to peer review plus automated testing, CI, and observability—and making the process clear and predictable. “Survey respondents with a clear change process were 1.8 times more likely to be in elite performers.” (p. 52.)

DORA’s living capability page, _**Streamlining change approval**_ (last updated October 30, 2025), explicitly identifies **treating all changes equally** as a core failure mode:

> “Treating all changes equally. When all changes are subject to the same approval process, change review is inefficient, and people are unable to devote time and attention to those that require true concentration because of differences in risk profile or timing.”

Source: [DORA Capabilities: Streamlining change approval](https://dora.dev/capabilities/streamlining-change-approval/), accessed 2026-12-29.

### 2. AI coding agents: Anthropic first-party telemetry (2026)

Two first-party Anthropic engineering and societal-impacts studies directly document approval-gate failure in interactive AI coding agents (Claude Code):

- _**How we built Claude Code auto mode: a safer way to skip permissions**_ (published March 25, 2026):
  - **Approval fatigue & 93% acceptance:** “By default, Claude Code asks users for approval before running commands or modifying files. This keeps users safe, but it also means a lot of clicking ‘approve.’ Over time that leads to approval fatigue, where people stop paying close attention to what they’re approving.” “Manual prompts sit in the middle, and in practice **users accept 93% of them anyway**.”
  - **Incidents still occur:** Anthropic notes an internal incident log of overeager agentic misbehaviors—including deleting remote git branches from a misinterpreted instruction, uploading an engineer’s GitHub auth token to an internal compute cluster, and attempting migrations against a production database—and motivates replacing blanket manual prompts with risk-tiered controls (safe-tool allowlists, version-controlled in-project edits, and a classifier for high-risk actions).
  - Source: [https://www.anthropic.com/research/claude-code-auto-mode](https://www.anthropic.com/research/claude-code-auto-mode), accessed 2026-12-29.

- _**Measuring AI agent autonomy in practice**_ (published February 18, 2026; analyzing millions of human-agent interactions across Claude Code and Anthropic’s public API):
  - **Experienced users bypass per-action gates and shift to monitoring + interrupting:** “Among new users, roughly **20%** of sessions use full auto-approve, which increases to **over 40%** as users gain experience.” At the same time, experienced users **interrupt more often**.
  - **Agent-initiated stops matter more than blanket approval gates:** On the most complex tasks, Claude Code stops to ask for clarification more than twice as often as humans interrupt it (in a sample of 500k human interruptions and 500k completed turns, 35% of Claude-initiated stops presented a choice between proposed approaches and 11% asked for approval/confirmation before taking action).
  - **Policy conclusion:** “Oversight requirements that prescribe specific interaction patterns, such as requiring humans to approve every action, will create friction without necessarily producing safety benefits.”
  - Source: [https://www.anthropic.com/research/measuring-agent-autonomy](https://www.anthropic.com/research/measuring-agent-autonomy), accessed 2026-12-29.

### 3. Usable security, HCI, and cognitive-oversight studies (1997–2026)

Primary empirical studies in HCI, usable security, and human factors explain _why_ human approval gates degrade when overused:

| Primary study                                                                                     | Method / scale                                                                     | Verified finding on approval/warning failure                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Parasuraman & Riley (1997)**, _Human Factors_                                                   | Theoretical & empirical synthesis of automation studies                            | Defines **misuse** (overreliance/monitoring complacency) and **disuse** (neglect of alarms triggered by high false-alarm rates when base rates are ignored). Source: [DOI 10.1518/001872097778543886](https://doi.org/10.1518/001872097778543886) (abstract via OpenAlex), accessed 2026-12-29.                                                                                                                                    |
| **Sunshine et al. (2009)**, _USENIX Security_ (“Crying Wolf”)                                     | Survey (`n = 409`) + between-subjects lab study (`n = 100`)                        | Because SSL warnings frequently fired in benign situations, too many participants exhibited dangerous override behavior across all warning designs. Authors conclude warnings should be a last resort and eliminated in benign situations. Source: [USENIX Security 2009 PDF](https://www.usenix.org/legacy/events/sec09/tech/full_papers/sunshine.pdf) (pp. 1–2), accessed 2026-12-29.                                            |
| **Böhme & Köpsell (2010)**, _ACM CHI_ (“Trained to accept?”)                                      | Field experiment on consent dialogs (`n = 80,000` users)                           | Users habituated to ubiquitous interception dialogs (e.g., EULAs) default to heuristic clicking and blindly accept prompts the more they resemble routine consent dialogs. Source: [DOI 10.1145/1753326.1753689](https://doi.org/10.1145/1753326.1753689) (abstract via OpenAlex), accessed 2026-12-29.                                                                                                                            |
| **Akhawe & Felt (2013)**, _USENIX Security_ (“Alice in Warningland”)                              | In-browser telemetry across **25,405,944** warning impressions in Chrome & Firefox | Warnings are **not** inherently useless: users clicked through only **9%–23%** of malware/phishing warnings and **33.0%** of Firefox SSL warnings, vs. **70.2%** of Chrome SSL warnings. Design, specificity, and signal-to-noise ratio determine whether a gate works. Source: [USENIX Security 2013 PDF](https://www.usenix.org/system/files/conference/usenixsecurity13/sec13-paper_akhawe.pdf) (pp. 1–2), accessed 2026-12-29. |
| **Vance et al. (2018)**, _MIS Quarterly_ (“Tuning Out Security Warnings”)                         | Longitudinal 5-day fMRI + eye-tracking experiment & 3-week field experiment        | Directly measured neurobiological **habituation** in the brain: attention to repeated security warnings declines over a workweek (partially recovering between days; polymorphic UI reduces habituation). Source: [DOI 10.25300/misq/2018/14124](https://doi.org/10.25300/misq/2018/14124) (abstract via OpenAlex), accessed 2026-12-29.                                                                                           |
| **Vance et al. (2019)**, _USENIX SOUPS_ (“The Fog of Warnings”)                                   | Online behavioral + mouse-tracking experiment (`n = 669`)                          | Proved **stimulus generalization**: habituation to frequent _non-security_ notifications/confirmations carries over to a one-time _security_ warning of similar look and feel, reducing both attention (`t(449.004) = 5.471, p < .001`) and adherence—distinct from generic fatigue. Source: [USENIX SOUPS 2019 PDF](https://www.usenix.org/system/files/soups2019-vance.pdf) (pp. 1–2, 7–10), accessed 2026-12-29.                |
| **Mitchell, Ghosh, & Passi (2026)**, `arXiv:2608.23642` (“AI Agents Push Humans Out of the Loop”) | Position paper connecting HCI/automation research to AI agents                     | Argues current agent approval flows degrade human oversight capacity via approval fatigue, automation bias, and skill atrophy, and recommends treating human attention as a scarce resource—reserving sign-off for decisions that genuinely require human judgment. Source: [https://arxiv.org/html/2608.23642v4](https://arxiv.org/html/2608.23642v4), accessed 2026-12-29.                                                       |
| **Metere (2026)**, `arXiv:2605.00424` (“Skills as Verifiable Artifacts”)                          | Formal trust-schema analysis for agent skills                                      | Argues specifically in the context of **Agent Skills** that firing a HITL gate on every irreversible call without verification tiers “is operationally untenable and degrades into rubber-stamping at any non-trivial scale.” Source: [https://arxiv.org/abs/2605.00424](https://arxiv.org/abs/2605.00424), accessed 2026-12-29.                                                                                                   |

## Synthesis: when approval gates fail vs. when they work

The primary evidence does **not** say “never ask a human.” Akhawe & Felt (2013) proved that rare, high-signal warnings stopped 77%–91% of users from proceeding into malware/phishing, and Anthropic (Feb 2026) showed agent-initiated stops on genuinely ambiguous tasks are a core oversight mechanism.

Approval gates fail predictably when four conditions hold:

1. **Undifferentiated scope:** Low-risk, reversible, routine work passes through the same blocking gate as high-risk or irreversible work (DORA 2019; DORA 2025).
2. **High benign base rate (“crying wolf”):** Almost every prompt is fine to approve, driving acceptance toward ~93% and converting systematic review into heuristic rubber-stamping (Sunshine et al. 2009; Böhme & Köpsell 2010; Anthropic Mar 2026).
3. **Channel pollution (“fog of warnings”):** Frequent low-stakes confirmations share the same UI channel as rare high-stakes approvals, generalizing habituation onto the prompts that actually matter (Vance et al. 2019).
4. **Friction-driven opt-out:** Users disable or bypass the gate wholesale once the overhead outweighs perceived value (Anthropic Feb 2026).

## Evaluation of `.agents/skills/declaring-skill-usage/SKILL.md`

Reading [`.agents/skills/declaring-skill-usage/SKILL.md`](../../.agents/skills/declaring-skill-usage/SKILL.md) directly, the skill’s stated goal is sensible: _“the user always knows which skills shaped the output, so an unhelpful or stale skill can be caught instead of silently steering the work.”_ However, its three gates have sharply different exposure to approval-gate failure:

| Mechanism in `SKILL.md`                                           | Current rule                                                                                                                                                                                                       | Exposure to approval-gate failure | Primary-source failure modes triggered                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gate 1: Declare and confirm before starting** (lines 18, 21–48) | **Blocking** on _every_ task that writes or changes anything (edits, new files, side-effecting commands, deploys, PRs, plans), even when `"Nothing matched"`. Must wait for user answer before first edit/command. | **High**                          | **Undifferentiated scope** (DORA 2019/2025); **high benign base rate → rubber-stamping** (Anthropic Mar 2026; Böhme & Köpsell 2010; Sunshine et al. 2009); **stimulus generalization / fog of warnings** onto real destructive-action prompts (Vance et al. 2019); **opt-out pressure** toward blanket skipping (Anthropic Feb 2026). |
| **Read-only exemption** (line 19)                                 | Inline declaration in first sentences; skips blocking confirmation.                                                                                                                                                | **Low**                           | Avoids blocking friction on read-only queries.                                                                                                                                                                                                                                                                                        |
| **Gate 2: Announce skills added mid-task** (lines 50–58)          | **Non-blocking** one-line announcement before applying a newly surfaced skill (or dropping a declared one).                                                                                                        | **Low / beneficial**              | Matches Anthropic’s (Feb 2026) **monitor-and-interrupt** oversight model: gives the user live visibility without forcing a rubber-stamp click.                                                                                                                                                                                        |
| **Gate 3: Report usage and impact when finishing** (lines 60–84)  | **Non-blocking** post-task report requiring falsifiable, diff-checkable impact lines (and explicitly saying if a skill changed nothing).                                                                           | **Low / beneficial**              | Zero approval-fatigue cost; directly solves the skill’s stated goal (“catch an unhelpful or stale skill”) with concrete post-hoc evidence rather than pre-work speculation.                                                                                                                                                           |

### Why Gate 1 is specifically vulnerable

1. **It treats a one-line typo fix the same as a production deploy.** Gate 1’s Scope rule (line 18) blocks on _any_ work that writes or changes anything. That is the exact “treating all changes equally” anti-pattern DORA warns against.
2. **It blocks even on `"Nothing matched"`.** Rules (lines 45–46) require stating `"nothing matched"` explicitly and forbid editing before the user answers. Asking a user to stop and confirm an empty skill list has near-100% benign acceptance—textbook training for heuristic “proceed” clicking (Böhme & Köpsell 2010; Anthropic Mar 2026).
3. **It pollutes the confirmation channel.** Gate 1 instructs the agent to ask using the structured question tool (line 41)—the same interactive confirmation channel used when an agent asks about destructive commands, schema changes, or ambiguous product tradeoffs. Under Vance et al. (2019), frequent non-security confirmations generalize neurobiologically to high-stakes prompts that share the same UI look and feel.
4. **It asks at the point of lowest information.** Before any code is edited, the user only sees a _predicted_ list of skills. The skill itself acknowledges at Gate 2 (line 52) that “Tasks reveal their real shape as they progress.” By contrast, Gate 3 shows what a skill _actually changed_ in the diff—a far stronger signal for deciding whether a skill is stale or unhelpful.
5. **It creates incentive to bypass the whole skill.** Because line 89 allows skipping the gates when the user asks, high-frequency Gate 1 friction pushes experienced users to tell the agent to skip skill declarations altogether (mirroring the ~20% → >40% full auto-approve shift in Anthropic Feb 2026), losing the genuinely valuable Gates 2 and 3 as collateral damage.

### Design implications (for any future revision)

No changes are made to `SKILL.md` by this research note. If the repository later revises `declaring-skill-usage` to avoid approval-gate failure while preserving its goal (catching stale or unhelpful skills):

- **Keep Gates 2 and 3 intact.** Non-blocking mid-task announcements and falsifiable post-task impact reports deliver the visibility the skill wants without inducing approval fatigue.
- **Make Gate 1 non-blocking (inline declaration) by default**, matching the current read-only mode (line 19). The user still sees the planned skills before edits land and can interrupt if one looks wrong—aligning with Anthropic’s (Feb 2026) monitor-and-interrupt finding.
- **Reserve blocking Gate 1 confirmation for genuinely ambiguous or high-stakes skill choices**—for example, when multiple competing skills conflict, when a skill governs irreversible/external side effects (deploys, migrations, PR publication), or when a newly installed/unverified skill will drive a large multi-file change. Keeping blocking prompts rare preserves their signal (Akhawe & Felt 2013; Vance et al. 2019).

## Unverified or incomplete items

- **Exact origin of the seven-word quote “Approval gates did not clearly reduce incidents”:** Live general web search (`WebSearch`) was unavailable in this subagent runtime (rejected because interactive approval is unavailable to subagents). Direct programmatic searches across the DORA 2019 PDF, Anthropic’s research articles, OpenAlex, arXiv, Hacker News (stories and comments), and GitHub code search returned zero verbatim matches for that exact string. An unindexed blog post, slide deck, or internal note containing that exact phrasing cannot be ruled out.
- **Paywalled full texts for three older academic papers:** For Parasuraman & Riley (1997), Böhme & Köpsell (2010), and Vance et al. (2018), full-text PDFs were paywalled or returned HTTP 403 (`scholarsarchive.byu.edu` returned 403). Only their DOIs, publication venues, and official abstracts via OpenAlex were directly verified; no page-level statistics beyond the abstracts are claimed for those three papers.
- **2014 Puppet/DORA State of DevOps Report:** Cited via DORA’s 2019 report (p. 50, footnotes 22–23); the 2014 PDF itself was not fetched directly.

## Sources

Accessed 2026-12-29 unless noted.

- https://dora.dev/research/2019/dora-report/2019-dora-accelerate-state-of-devops-report.pdf
- https://dora.dev/capabilities/streamlining-change-approval/
- https://www.anthropic.com/research/claude-code-auto-mode
- https://www.anthropic.com/research/measuring-agent-autonomy
- https://www.usenix.org/legacy/events/sec09/tech/full_papers/sunshine.pdf
- https://www.usenix.org/system/files/conference/usenixsecurity13/sec13-paper_akhawe.pdf
- https://www.usenix.org/conference/soups2019/presentation/vance
- https://www.usenix.org/system/files/soups2019-vance.pdf
- https://arxiv.org/abs/2608.23642
- https://arxiv.org/html/2608.23642v4
- https://arxiv.org/abs/2605.00424
- https://doi.org/10.1145/1753326.1753689 (via OpenAlex API `https://api.openalex.org/works/https://doi.org/10.1145/1753326.1753689`)
- https://doi.org/10.25300/misq/2018/14124 (via OpenAlex API `https://api.openalex.org/works/https://doi.org/10.25300/misq/2018/14124`)
- https://doi.org/10.1518/001872097778543886 (via OpenAlex API `https://api.openalex.org/works/https://doi.org/10.1518/001872097778543886`)
- Local repository files: `.agents/skills/declaring-skill-usage/SKILL.md`, `AGENTS.md`, `docs/research/secret-scanning-gitleaks-action-alternatives.md`
