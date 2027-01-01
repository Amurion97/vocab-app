import { CircleAlertIcon, CircleCheckIcon } from "lucide-react"

import { GrammarCheckSections } from "@/components/grammar-checkers"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import type { MeaningResult, UsageCheckOk } from "@/hooks/use-usage-check"

export function MeaningFeedback({
  result,
  sentence,
}: {
  result: MeaningResult
  sentence: string
}) {
  return (
    <>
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
    </>
  )
}

export function SentenceResult({
  result,
  sentence,
  isNavigating,
  onTryAgain,
  onNext,
}: {
  result: UsageCheckOk
  sentence: string
  isNavigating: boolean
  onTryAgain: () => void
  onNext: () => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <MeaningFeedback result={result} sentence={sentence} />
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
  )
}
