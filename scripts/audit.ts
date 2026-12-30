import { spawnSync } from "node:child_process"

export interface AuditIgnore {
  id: string
  package: string
  reason: string
  revisitWhen: string
}

/**
 * High/critical advisories temporarily exempted from the `bun audit --audit-level=high` gate.
 * Each entry MUST document the impacted package, root cause, and the specific condition
 * required to remove the exception.
 */
export const IGNORED_ADVISORIES: readonly AuditIgnore[] = [
  {
    id: "GHSA-ggr8-5vv4-36mx",
    package: "deepmerge-ts@7.1.5",
    reason:
      "Pinned by @prisma/config@6.19.3. Fixed only in breaking major version 8.0.0.",
    revisitWhen: "When upgrading Prisma to v7/v8.",
  },
  {
    id: "GHSA-7589-6fvf-x4pw",
    package: "effect@3.21.0",
    reason: "Pinned by @prisma/config@6.19.3. Fixed in 3.22.1.",
    revisitWhen: "When Prisma releases a patch bumping @prisma/config.",
  },
  {
    id: "GHSA-mrhx-c7xc-m3w5",
    package: "zod@3.x",
    reason:
      "Underlying CVE-2023-54404 was formally rejected by CNA as expected validator behavior; advisory withdrawal is pending in github/advisory-database#12996.",
    revisitWhen:
      "When GitHub Advisory Database withdraws the GHSA, or if the project migrates to Zod v4.",
  },
] as const

export function runAudit(extraArgs: string[] = []): number {
  const ignoreArgs = IGNORED_ADVISORIES.flatMap((item) => ["--ignore", item.id])
  const args = ["audit", "--audit-level=high", ...ignoreArgs, ...extraArgs]

  const result = spawnSync("bun", args, {
    stdio: "inherit",
  })

  return result.status ?? 1
}

const exitCode = runAudit(process.argv.slice(2))
process.exit(exitCode)
