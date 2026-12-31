"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import type { Word } from "@prisma/client"
import { CircleAlertIcon, CircleCheckIcon, Dices } from "lucide-react"
import { useRouter } from "next/navigation"

import { parseIssues, reminderLabel } from "@/lib/services/issues"
import {
  GrammarCheckSections,
  GrammarCheckerCredit,
  GrammarCheckerPicker,
} from "@/components/grammar-checkers"
import { UsageCheckActions } from "@/components/usage-check-actions"
import { PronounceButton } from "@/components/pronounce-button"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { useUsageCheck } from "@/hooks/use-usage-check"
import {
  useAppDispatch,
  useHydratedCheckers,
  useHydratedReviewDirection,
} from "@/lib/store/hooks"
import { setCheckers } from "@/lib/store/preferences-slice"
import {
  recordAttempt,
  setDirectionLocked,
} from "@/lib/store/review-session-slice"
import { exhaustiveCheck } from "@/lib/utils/exhaustive-check"
import { countLetters, generateHint } from "@/lib/utils/review-hint"

export { countLetters, generateHint } from "@/lib/utils/review-hint"

export type ReviewPhase = "rolling_direction" | "recalling" | "writing_sentence"

export type ReviewCardStep =
  | "rolling_direction"
  | "recalling_en_to_vi"
  | "recalling_vi_to_en"
  | "writing_sentence"

function renderCardHeader(step: ReviewCardStep, word: Word) {
  switch (step) {
    case "rolling_direction":
      return (
        <>
          <CardTitle className="flex items-center gap-2 text-muted-foreground">
            <Dices className="h-5 w-5 animate-spin" />
            <span>Rolling direction…</span>
          </CardTitle>
          <CardDescription>
            Picking Review direction for this word
          </CardDescription>
        </>
      )
    case "recalling_vi_to_en":
      return (
        <>
          <CardTitle className="flex items-center gap-2">
            <span>{word.vietnamese}</span>
          </CardTitle>
          <CardDescription>
            Recall and type the English word from memory
          </CardDescription>
        </>
      )
    case "recalling_en_to_vi":
      return (
        <>
          <CardTitle className="flex items-center gap-2">
            <span>{word.english}</span>
            <PronounceButton word={word.english} size="sm" />
          </CardTitle>
          <CardDescription>
            Recall the Vietnamese meaning before writing a sentence
          </CardDescription>
        </>
      )
    case "writing_sentence":
      return (
        <>
          <CardTitle className="flex items-center gap-2">
            <span>{word.english}</span>
            <PronounceButton word={word.english} size="sm" />
          </CardTitle>
          <CardDescription>
            Vietnamese meaning: {word.vietnamese}
          </CardDescription>
        </>
      )
    default:
      return exhaustiveCheck(step)
  }
}

function deriveStep(
  phase: ReviewPhase,
  effectiveDirection: "en_to_vi" | "vi_to_en" | null
): ReviewCardStep {
  switch (phase) {
    case "writing_sentence":
      return "writing_sentence"
    case "rolling_direction":
      return "rolling_direction"
    case "recalling":
      return effectiveDirection === "vi_to_en"
        ? "recalling_vi_to_en"
        : "recalling_en_to_vi"
    default:
      return exhaustiveCheck(phase)
  }
}

export function ReviewCard({ word }: { word: Word }) {
  const router = useRouter()
  const reminders = parseIssues(word.issues)
  const [sentence, setSentence] = useState("")
  const dispatch = useAppDispatch()
  const checkers = useHydratedCheckers()
  const reviewDirection = useHydratedReviewDirection()

  const [isSentenceUnlocked, setIsSentenceUnlocked] = useState(false)
  const [mixedOutcome, setMixedOutcome] = useState<
    "en_to_vi" | "vi_to_en" | null
  >(null)
  const [guess, setGuess] = useState("")
  const [guessStatus, setGuessStatus] = useState<
    "idle" | "wrong" | "correct" | "revealed"
  >("idle")
  const [hintLevel, setHintLevel] = useState(0)
  const totalHintLetters = countLetters(word.english)
  const sentenceInputRef = useRef<HTMLTextAreaElement>(null)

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

  const [prevDirection, setPrevDirection] = useState(reviewDirection)
  if (prevDirection !== reviewDirection) {
    setPrevDirection(reviewDirection)
    setGuess("")
    setGuessStatus("idle")
    setHintLevel(0)
  }

  const phase: ReviewPhase = isSentenceUnlocked
    ? "writing_sentence"
    : reviewDirection === "mixed" && mixedOutcome === null
      ? "rolling_direction"
      : "recalling"

  const effectiveDirection =
    reviewDirection === "mixed" ? mixedOutcome : reviewDirection

  const step: ReviewCardStep = deriveStep(phase, effectiveDirection)

  useEffect(() => {
    dispatch(setDirectionLocked(false))
    return () => {
      dispatch(setDirectionLocked(false))
    }
  }, [dispatch])

  useEffect(() => {
    if (reviewDirection !== "mixed" || isSentenceUnlocked) {
      return
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    const delay = prefersReducedMotion ? 0 : 450
    const timer = setTimeout(() => {
      const pick = Math.random() < 0.5 ? "en_to_vi" : "vi_to_en"
      setMixedOutcome(pick)
    }, delay)

    return () => {
      clearTimeout(timer)
      setMixedOutcome(null)
    }
  }, [reviewDirection, isSentenceUnlocked])

  useEffect(() => {
    if (isSentenceUnlocked) {
      sentenceInputRef.current?.focus()
    }
  }, [isSentenceUnlocked])

  function handleRevealMeaning() {
    setIsSentenceUnlocked(true)
    dispatch(setDirectionLocked(true))
  }

  function handleCheckWord() {
    const normalizedGuess = guess.trim().replace(/\s+/g, " ").toLowerCase()
    const normalizedTarget = word.english
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase()

    if (normalizedGuess === normalizedTarget) {
      setGuessStatus("correct")
      setIsSentenceUnlocked(true)
      dispatch(setDirectionLocked(true))
    } else {
      setGuessStatus("wrong")
    }
  }

  function handleRevealProductive() {
    setGuessStatus("revealed")
    setIsSentenceUnlocked(true)
    dispatch(setDirectionLocked(true))
  }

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

  if (!reviewDirection) {
    return <ReviewCardSkeleton />
  }

  return (
    <Card>
      <CardHeader>{renderCardHeader(step, word)}</CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">Reviewed {word.timesReviewed}</Badge>
          <Badge variant="outline">Correct {word.timesCorrect}</Badge>
          <Badge variant={word.timesWrong > 0 ? "destructive" : "outline"}>
            Wrong {word.timesWrong}
          </Badge>
        </div>

        {step === "rolling_direction" ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-muted-foreground">
            <Dices className="h-8 w-8 animate-spin" />
            <p className="text-sm">Rolling Review direction…</p>
          </div>
        ) : null}

        {step === "recalling_en_to_vi" ? (
          <div className="flex flex-col gap-3">
            <Button type="button" onClick={handleRevealMeaning}>
              Reveal meaning
            </Button>
          </div>
        ) : null}

        {step === "recalling_vi_to_en" ? (
          <div className="flex flex-col gap-3">
            {guessStatus === "wrong" ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Not quite, try again</AlertTitle>
                <AlertDescription>
                  Check your spelling or request a hint below.
                </AlertDescription>
              </Alert>
            ) : null}

            {hintLevel > 0 ? (
              <div className="rounded-md border bg-muted/40 p-3 font-mono text-sm tracking-wider whitespace-pre-wrap">
                {generateHint(word.english, hintLevel)}
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <Input
                value={guess}
                placeholder="Type the English word…"
                onChange={(e) => setGuess(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    handleCheckWord()
                  }
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" onClick={handleCheckWord}>
                Check word
              </Button>
              {hintLevel < totalHintLetters ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setHintLevel((prev) => Math.min(prev + 1, totalHintLetters))
                  }
                >
                  {hintLevel === 0 ? "Show hint" : "Next hint"}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                onClick={handleRevealProductive}
              >
                {"I don't know / Reveal"}
              </Button>
            </div>
          </div>
        ) : null}

        {step === "writing_sentence" ? (
          <>
            {guessStatus === "correct" ? (
              <Badge
                variant="outline"
                className="border-green-600/30 bg-green-500/10 text-green-700 dark:text-green-400"
              >
                <CircleCheckIcon />
                Correct!
              </Badge>
            ) : null}

            {guessStatus === "revealed" ? (
              <Alert>
                <AlertDescription>
                  Pretesting primes your memory trace. Now use it in a sentence.
                </AlertDescription>
              </Alert>
            ) : null}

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
                  <AlertTitle>
                    {result.passed ? "Passed" : "Try again"}
                  </AlertTitle>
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
                  <Button
                    type="button"
                    onClick={onNext}
                    disabled={isNavigating}
                  >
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
                  <Label htmlFor="sentence">
                    Write a sentence using this word
                  </Label>
                  <Textarea
                    ref={sentenceInputRef}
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
          </>
        ) : null}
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
