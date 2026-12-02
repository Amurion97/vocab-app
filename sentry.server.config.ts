import * as Sentry from "@sentry/nextjs"

Sentry.init({
  dsn:
    process.env.SENTRY_DSN ||
    "https://0ec57cb69971d5cfd0140374f43e6b29@o4512527390801920.ingest.us.sentry.io/4512531151585280",

  // Enables Tracing
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
})
