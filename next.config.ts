import type { NextConfig } from "next"
import { withSentryConfig } from "@sentry/nextjs/config"

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "prisma"],
  reactCompiler: true,
}

export default withSentryConfig(nextConfig, {
  org: "van-giang-nguyen",
  project: process.env.SENTRY_PROJECT || "vocab-app",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // Upload a larger set of source maps for prettier stack traces
  widenClientFileUpload: true,
})
