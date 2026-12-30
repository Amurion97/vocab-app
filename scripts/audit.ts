import { spawnSync } from "node:child_process"

// Every ignored advisory needs a reason and a removal condition.
const IGNORED_ADVISORIES = [
  // deepmerge-ts@7.1.5: pinned by @prisma/config@6.19.3, fixed only in 8.0.0.
  // Remove when upgrading to Prisma 7, which pins 8.0.2.
  "GHSA-ggr8-5vv4-36mx",
]

const ignoreArgs = IGNORED_ADVISORIES.flatMap((id) => ["--ignore", id])
const { status } = spawnSync(
  "bun",
  ["audit", "--audit-level=high", ...ignoreArgs],
  { stdio: "inherit" }
)
process.exit(status ?? 1)
