"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import type { Word } from "@prisma/client"
import { CircleAlertIcon, CircleCheckIcon } from "lucide-react"
import { useRouter } from "next/navigation"

import { parseIssues, reminderLabel } from "@/lib/services/issues"
import {
  GrammarCheckSections,
  GrammarCheckerCredit,
  GrammarCheckerPicker,
} from "@/components/grammar-checkers"
import { UsageCheckActions } from "@/components/usage-check-actions"
import {
  PronounceButton,
  type PronounceHandle,
} from "@/components/pronounce-button"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { useUsageCheck } from "@/hooks/use-usage-check"
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks"
import { selectCheckers, setCheckers } from "@/lib/store/preferences-slice"
import { recordAttempt } from "@/lib/store/review-session-slice"

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  )
}

export function ReviewCard({ word }: { word: Word }) {
  const router = useRouter()
  const pronounceRef = useRef<PronounceHandle>(null)
  const lastPlayedWordIdRef = useRef<string | null>(null)
  const reminders = parseIssues(word.issues)
  const [sentence, setSentence] = useState("")
  const dispatch = useAppDispatch()
  const checkers = useAppSelector(selectCheckers)
  const [isNavigating, setIsNavigating] = useState(false)
  const [, startTransition] = useTransition()
  const {
    result,
    error,
    isBusy,
    isChecking,
    canCancel,
    grammarChecks,
    meaningResult,
    retryStatus,
    check,
    cancel,
    reset,
  } = useUsageCheck()

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isChecking) {
      return
    }
    if (checkers.length === 0) {
      return
    }
    const submittedSentence = sentence.trim()
    check(
      { wordId: word.id, sentence, checkers },
      {
        onSuccess: (checkResult) => {
          dispatch(
            recordAttempt({
              wordId: word.id,
              english: word.english,
              vietnamese: word.vietnamese,
              sentence: submittedSentence,
              passed: checkResult.passed,
              timestamp: Date.now(),
            })
          )
        },
      }
    )
  }

  function onTryAgain() {
    reset()
  }

  function onNext() {
    setIsNavigating(true)
    startTransition(() => {
      router.push(`/review?after=${word.id}`)
      router.refresh()
    })
  }

  useEffect(() => {
    if (lastPlayedWordIdRef.current === word.id) {
      return
    }
    lastPlayedWordIdRef.current = word.id
    pronounceRef.current?.play()
  }, [word.id])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) {
        return
      }

      // On macOS, Option+P produces character composition with event.key === "π".
      // We check event.code === "KeyP" to detect the physical key 'P' regardless of layout,
      // as well as event.key for fallback.
      const isP =
        event.code === "KeyP" ||
        event.key?.toLowerCase() === "p" ||
        (event.altKey && event.key === "π")

      if (!isP) {
        return
      }

      // Alt+P / Option+P works from anywhere (even when typing in the sentence textarea)
      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault()
        pronounceRef.current?.play()
        return
      }

      // Bare 'P' only triggers when not focused in an input/textarea
      if (
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey
      ) {
        if (isTypingTarget(event.target)) {
          return
        }
        event.preventDefault()
        pronounceRef.current?.play()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span>{word.english}</span>
          <PronounceButton
            ref={pronounceRef}
            word={word.english}
            size="sm"
            title="Listen to pronunciation (P or Alt+P)"
          />
        </CardTitle>
        <CardDescription>Vietnamese meaning: {word.vietnamese}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">Reviewed {word.timesReviewed}</Badge>
          <Badge variant="outline">Correct {word.timesCorrect}</Badge>
          <Badge variant={word.timesWrong > 0 ? "destructive" : "outline"}>
            Wrong {word.timesWrong}
          </Badge>
        </div>
        {word.example ? (
          <p className="text-sm text-muted-foreground">
            Your note: {word.example}
          </p>
        ) : null}
        {reminders.length > 0 && !result ? (
          <Alert>
            <CircleAlertIcon />
            <AlertTitle>Last time</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {reminders.map((issue, index) => (
                  <li
                    key={`${issue.source}-${issue.checker ?? ""}-${issue.message}-${index}`}
                  >
                    {reminderLabel(issue)}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : null}
        {result ? (
          <div className="flex flex-col gap-3">
            <Alert variant={result.passed ? "default" : "destructive"}>
              {result.passed ? <CircleCheckIcon /> : <CircleAlertIcon />}
              <AlertTitle>{result.passed ? "Passed" : "Try again"}</AlertTitle>
              <AlertDescription>
                <p className="text-foreground">
                  You wrote:
                  <br />
                  &quot;{sentence.trim()}&quot;
                </p>
                <p>{result.feedback}</p>
              </AlertDescription>
            </Alert>
            {!result.wordPresent ? (
              <p className="text-sm text-destructive">
                The target word was not found in your sentence.
              </p>
            ) : null}
            {result.suggestion && !result.passed ? (
              <p className="text-sm text-muted-foreground">
                Try: {result.suggestion}
              </p>
            ) : null}
            <GrammarCheckSections
              checks={result.grammarChecks}
              warningNote="These do not fail the review."
            />
            {result.passed ? (
              <Button type="button" onClick={onNext} disabled={isNavigating}>
                {isNavigating ? "Loading…" : "Next word"}
              </Button>
            ) : (
              // <div className="flex flex-col gap-2 md:flex-row">
              // using flex requires manual content fill (flex-1) for each item
              // while using grid removes this because it because grid put layout first
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  onClick={onTryAgain}
                  disabled={isNavigating}
                  // className="md:flex-1"
                >
                  Try again
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onNext}
                  disabled={isNavigating}
                  // className="md:flex-1"
                >
                  {isNavigating ? "Loading…" : "Next word"}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <form className="flex flex-col gap-3" onSubmit={onSubmit}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="sentence">Write a sentence using this word</Label>
              <Textarea
                id="sentence"
                value={sentence}
                disabled={isChecking}
                onChange={(event) => {
                  setSentence(event.target.value)
                  reset()
                }}
                placeholder={`Use “${word.english}” in a sentence.`}
                required
              />
            </div>
            {isBusy ? (
              <Alert>
                <CircleAlertIcon />
                <AlertTitle>Usage check is busy</AlertTitle>
                <AlertDescription>Try again in a moment.</AlertDescription>
              </Alert>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
            {isChecking && retryStatus ? (
              <p className="text-sm text-muted-foreground">
                Checking meaning is busy, retrying (attempt{" "}
                {retryStatus.attempt} of {retryStatus.maxAttempts})…
              </p>
            ) : null}
            {isChecking && meaningResult ? (
              <div className="flex flex-col gap-3">
                <Alert
                  variant={meaningResult.passed ? "default" : "destructive"}
                >
                  {meaningResult.passed ? (
                    <CircleCheckIcon />
                  ) : (
                    <CircleAlertIcon />
                  )}
                  <AlertTitle>
                    {meaningResult.passed ? "Passed" : "Try again"}
                  </AlertTitle>
                  <AlertDescription>
                    <p className="text-foreground">
                      You wrote:
                      <br />
                      &quot;{sentence.trim()}&quot;
                    </p>
                    <p>{meaningResult.feedback}</p>
                  </AlertDescription>
                </Alert>
                {!meaningResult.wordPresent ? (
                  <p className="text-sm text-destructive">
                    The target word was not found in your sentence.
                  </p>
                ) : null}
                {meaningResult.suggestion && !meaningResult.passed ? (
                  <p className="text-sm text-muted-foreground">
                    Try: {meaningResult.suggestion}
                  </p>
                ) : null}
              </div>
            ) : null}
            {isChecking && grammarChecks.length > 0 ? (
              <GrammarCheckSections
                checks={grammarChecks}
                warningNote="These do not fail the review."
              />
            ) : null}
            <GrammarCheckerPicker
              selected={checkers}
              disabled={isChecking}
              onChangeAction={(next) => {
                dispatch(setCheckers(next))
                reset()
              }}
            />
            <UsageCheckActions
              type="submit"
              variant="default"
              startDisabled={!sentence.trim() || checkers.length === 0}
              isChecking={isChecking}
              canCancel={canCancel}
              onCancel={cancel}
            />
          </form>
        )}
      </CardContent>
      {checkers.length > 0 ? (
        <CardFooter className="text-xs text-muted-foreground">
          <GrammarCheckerCredit checkers={checkers} />
        </CardFooter>
      ) : null}
    </Card>
  )
}

export function ReviewCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-7 w-7 rounded-md" />
        </CardTitle>
        <CardDescription>
          <Skeleton className="h-4 w-48" />
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-28" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4 rounded" />
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4 rounded" />
              <Skeleton className="h-4 w-12" />
            </div>
          </div>
          <Skeleton className="h-9 w-full rounded-lg" />
        </div>
      </CardContent>
    </Card>
  )
}
