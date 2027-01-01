import type { Word } from "@prisma/client"
import { CircleAlertIcon } from "lucide-react"

import {
  GrammarCheckSections,
  GrammarCheckerPicker,
} from "@/components/grammar-checkers"
import { MeaningFeedback } from "@/components/sentence-result"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { UsageCheckActions } from "@/components/usage-check-actions"
import type { useUsageCheck } from "@/hooks/use-usage-check"
import { useAppDispatch } from "@/lib/store/hooks"
import { setCheckers } from "@/lib/store/preferences-slice"
import type { ActiveGrammarChecker } from "@/lib/services/issues"

export function SentenceForm({
  word,
  sentence,
  onSentenceChange,
  textareaRef,
  checkers,
  usageCheck,
  onSubmit,
}: {
  word: Word
  sentence: string
  onSentenceChange: (sentence: string) => void
  textareaRef: React.Ref<HTMLTextAreaElement>
  checkers: ActiveGrammarChecker[]
  usageCheck: ReturnType<typeof useUsageCheck>
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
}) {
  const dispatch = useAppDispatch()
  const {
    error,
    isBusy,
    isChecking,
    canCancel,
    grammarChecks,
    meaningResult,
    retryStatus,
    cancel,
    reset,
  } = usageCheck

  return (
    <form className="flex flex-col gap-3" onSubmit={onSubmit}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="sentence">Write a sentence using this word</Label>
        <Textarea
          ref={textareaRef}
          id="sentence"
          value={sentence}
          disabled={isChecking}
          onChange={(event) => {
            onSentenceChange(event.target.value)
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
          Checking meaning is busy, retrying (attempt {retryStatus.attempt} of{" "}
          {retryStatus.maxAttempts})…
        </p>
      ) : null}
      {isChecking && meaningResult ? (
        <div className="flex flex-col gap-3">
          <MeaningFeedback result={meaningResult} sentence={sentence} />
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
  )
}
