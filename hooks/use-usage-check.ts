"use client"

import { useEffect, useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { EventSourceParserStream } from "eventsource-parser/stream"

import { type UsageCheckResult } from "@/app/actions"
import type { RetryInfo } from "@/lib/clients/gemini-usage"
import type { GrammarCheckSection, GrammarChecker } from "@/lib/services/issues"

const CANCEL_AFTER_MS = 2000

export type UsageCheckOk = Extract<UsageCheckResult, { ok: true }>

export type MeaningResult = {
  passed: boolean
  wordPresent: boolean
  feedback: string
  suggestion: string | null
}

export type UsageCheckBody = {
  sentence: string
  checkers: GrammarChecker[]
  wordId?: string
  english?: string
  vietnamese?: string
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError"
}

function upsertGrammarSection(
  prev: GrammarCheckSection[],
  section: GrammarCheckSection
): GrammarCheckSection[] {
  const idx = prev.findIndex((s) => s.checker === section.checker)
  if (idx < 0) return [...prev, section]
  const next = [...prev]
  next[idx] = section
  return next
}

async function readSseEvents(
  body: NonNullable<Response["body"]>,
  signal: AbortSignal,
  onEvent: (event: string, data: unknown) => void
): Promise<"aborted" | "done"> {
  const reader = body
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream({ onError: "terminate" }))
    .getReader()

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return "done"
      if (signal.aborted) return "aborted"

      let parsedData: unknown
      try {
        parsedData = JSON.parse(value.data)
      } catch {
        continue
      }

      onEvent(value.event ?? "message", parsedData)
    }
  } finally {
    reader.releaseLock()
  }
}

export function useUsageCheck() {
  const [isBusy, setIsBusy] = useState(false)
  const [canCancel, setCanCancel] = useState(false)
  const [grammarChecks, setGrammarChecks] = useState<GrammarCheckSection[]>([])
  const [meaningResult, setMeaningResult] = useState<MeaningResult | null>(null)
  const [retryStatus, setRetryStatus] = useState<RetryInfo | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const cancelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function clearCancelTimer() {
    if (cancelTimerRef.current !== null) {
      clearTimeout(cancelTimerRef.current)
      cancelTimerRef.current = null
    }
  }

  function failUsageCheck(payload: { error?: string; reason?: string }): never {
    if (payload.reason === "busy") {
      setIsBusy(true)
    }
    throw new Error(payload.error || "Could not check usage.")
  }

  const mutation = useMutation<
    UsageCheckOk,
    Error,
    { body: UsageCheckBody; controller: AbortController }
  >({
    mutationFn: async ({ body, controller }) => {
      try {
        const response = await fetch("/api/check-usage", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream, application/json",
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        })
        if (controller.signal.aborted) {
          return new Promise<never>(() => {})
        }

        const contentType = response.headers.get("content-type") ?? ""

        if (!response.ok && !contentType.includes("text/event-stream")) {
          const errorJson = (await response.json()) as {
            error?: string
            reason?: string
          }
          failUsageCheck(errorJson)
        }

        if (contentType.includes("text/event-stream") && response.body) {
          let finalResult: UsageCheckOk | null = null

          const status = await readSseEvents(
            response.body,
            controller.signal,
            (event, parsedData) => {
              switch (event) {
                case "grammar":
                  setGrammarChecks((prev) =>
                    upsertGrammarSection(
                      prev,
                      parsedData as GrammarCheckSection
                    )
                  )
                  break
                case "retrying":
                  setRetryStatus(parsedData as RetryInfo)
                  break
                case "meaning":
                  setMeaningResult(parsedData as MeaningResult)
                  setRetryStatus(null)
                  break
                case "error":
                  failUsageCheck(
                    parsedData as { error?: string; reason?: string }
                  )
                  break
                case "done": {
                  const doneData = parsedData as UsageCheckResult
                  if (!doneData.ok) failUsageCheck(doneData)
                  finalResult = doneData
                  setRetryStatus(null)
                  break
                }
              }
            }
          )

          if (
            status === "aborted" ||
            (!finalResult && controller.signal.aborted)
          ) {
            return new Promise<never>(() => {})
          }
          if (!finalResult) {
            throw new Error("Could not check usage.")
          }
          return finalResult
        }

        const nextResult = (await response.json()) as UsageCheckResult
        if (controller.signal.aborted) {
          return new Promise<never>(() => {})
        }
        if (
          !nextResult ||
          typeof nextResult !== "object" ||
          !("ok" in nextResult)
        ) {
          throw new Error("Could not check usage.")
        }
        if (!nextResult.ok) {
          failUsageCheck(nextResult)
        }
        return nextResult
      } catch (caught) {
        if (controller.signal.aborted || isAbortError(caught)) {
          return new Promise<never>(() => {})
        }
        if (caught instanceof Error) {
          throw caught
        }
        throw new Error("Could not check usage.")
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
        }
      }
    },
    onSettled: () => {
      clearCancelTimer()
      setCanCancel(false)
      setRetryStatus(null)
      setGrammarChecks([])
      setMeaningResult(null)
    },
  })

  function reset() {
    setIsBusy(false)
    setGrammarChecks([])
    setMeaningResult(null)
    setRetryStatus(null)
    mutation.reset()
  }

  function cancel() {
    abortRef.current?.abort()
    clearCancelTimer()
    setCanCancel(false)
    setGrammarChecks([])
    setMeaningResult(null)
    setRetryStatus(null)
    mutation.reset()
  }

  function check(
    body: UsageCheckBody,
    options?: { onSuccess?: (result: UsageCheckOk) => void }
  ) {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    reset()
    setCanCancel(false)
    clearCancelTimer()
    cancelTimerRef.current = setTimeout(() => {
      if (abortRef.current === controller) {
        setCanCancel(true)
      }
    }, CANCEL_AFTER_MS)

    mutation.mutate(
      { body, controller },
      {
        onSuccess: (data) => {
          options?.onSuccess?.(data)
        },
      }
    )
  }

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      if (cancelTimerRef.current !== null) {
        clearTimeout(cancelTimerRef.current)
      }
    }
  }, [])

  return {
    result: mutation.data ?? null,
    error: mutation.error?.message ?? null,
    isBusy,
    isChecking: mutation.isPending,
    canCancel,
    grammarChecks,
    meaningResult,
    retryStatus,
    check,
    cancel,
    reset,
  }
}
