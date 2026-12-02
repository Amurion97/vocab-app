import type { Instrumentation } from "next"
import * as Sentry from "@sentry/nextjs"

import { logUnexpectedError } from "@/lib/utils/app-log"

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config")
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config")
  }
}

export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context
) => {
  Sentry.captureRequestError(error, request, context)

  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String(error.digest)
      : undefined

  logUnexpectedError({
    action: context.routeType,
    error,
    digest,
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routerKind: context.routerKind,
  })
}
