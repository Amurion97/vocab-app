"use client"

import { useEffect, useState } from "react"
import type { Word } from "@prisma/client"
import { Dices } from "lucide-react"

import { GrammarCheckerCredit } from "@/components/grammar-checkers"
import { ProductiveRecall } from "@/components/productive-recall"
import {
  ReviewCardHeading,
  type ReviewCardStep,
} from "@/components/review-card-heading"
import { SentenceWriting } from "@/components/sentence-writing"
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
import { Skeleton } from "@/components/ui/skeleton"
import {
  useAppDispatch,
  useHydratedCheckers,
  useHydratedReviewDirection,
} from "@/lib/store/hooks"
import { type RecallDirection } from "@/lib/store/preferences-slice"
import { setDirectionLocked } from "@/lib/store/review-session-slice"
import { exhaustiveCheck } from "@/lib/utils/exhaustive-check"
import { isCorrectAnswer } from "@/lib/utils/review-answer"

type ReviewPhase = "rolling_direction" | "recalling" | "writing_sentence"

function deriveStep(
  phase: ReviewPhase,
  effectiveDirection: RecallDirection | null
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
  const dispatch = useAppDispatch()
  const checkers = useHydratedCheckers()
  const reviewDirection = useHydratedReviewDirection()

  const [isSentenceUnlocked, setIsSentenceUnlocked] = useState(false)
  const [mixedOutcome, setMixedOutcome] = useState<RecallDirection | null>(null)
  const [guess, setGuess] = useState("")
  const [guessStatus, setGuessStatus] = useState<
    "idle" | "wrong" | "correct" | "revealed"
  >("idle")
  const [hintLevel, setHintLevel] = useState(0)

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

  function unlockSentence() {
    setIsSentenceUnlocked(true)
    dispatch(setDirectionLocked(true))
  }

  function handleCheckWord() {
    if (isCorrectAnswer(guess, word.english)) {
      setGuessStatus("correct")
      unlockSentence()
    } else {
      setGuessStatus("wrong")
    }
  }

  function handleRevealProductive() {
    setGuessStatus("revealed")
    unlockSentence()
  }

  if (!reviewDirection) {
    return <ReviewCardSkeleton />
  }

  return (
    <Card>
      <CardHeader>
        <ReviewCardHeading step={step} word={word} />
      </CardHeader>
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
            <Button type="button" onClick={unlockSentence}>
              Reveal meaning
            </Button>
          </div>
        ) : null}

        {step === "recalling_vi_to_en" ? (
          <ProductiveRecall
            word={word}
            guess={guess}
            isWrong={guessStatus === "wrong"}
            hintLevel={hintLevel}
            onGuessChange={setGuess}
            onHintLevelChange={setHintLevel}
            onCheckWord={handleCheckWord}
            onReveal={handleRevealProductive}
          />
        ) : null}

        {step === "writing_sentence" ? (
          <SentenceWriting
            word={word}
            guessStatus={guessStatus}
            checkers={checkers}
          />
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
