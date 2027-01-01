import { useEffect, useRef, useState, useTransition } from "react"
import type { Word } from "@prisma/client"
import { CircleAlertIcon, CircleCheckIcon } from "lucide-react"
import { useRouter } from "next/navigation"

import { SentenceForm } from "@/components/sentence-form"
import { SentenceResult } from "@/components/sentence-result"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { useUsageCheck } from "@/hooks/use-usage-check"
import { parseIssues, reminderLabel } from "@/lib/services/issues"
import type { ActiveGrammarChecker } from "@/lib/services/issues"
import { useAppDispatch } from "@/lib/store/hooks"
import { recordAttempt } from "@/lib/store/review-session-slice"

export function SentenceWriting({
  word,
  guessStatus,
  checkers,
}: {
  word: Word
  guessStatus: "idle" | "wrong" | "correct" | "revealed"
  checkers: ActiveGrammarChecker[]
}) {
  const router = useRouter()
  const reminders = parseIssues(word.issues)
  const [sentence, setSentence] = useState("")
  const dispatch = useAppDispatch()
  const sentenceInputRef = useRef<HTMLTextAreaElement>(null)

  const [isNavigating, setIsNavigating] = useState(false)
  const [, startTransition] = useTransition()
  const usageCheck = useUsageCheck()
  const { result, isChecking, check, reset } = usageCheck

  useEffect(() => {
    sentenceInputRef.current?.focus()
  }, [])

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

  return (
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
        <SentenceResult
          result={result}
          sentence={sentence}
          isNavigating={isNavigating}
          onTryAgain={onTryAgain}
          onNext={onNext}
        />
      ) : (
        <SentenceForm
          word={word}
          sentence={sentence}
          onSentenceChange={setSentence}
          textareaRef={sentenceInputRef}
          checkers={checkers}
          usageCheck={usageCheck}
          onSubmit={onSubmit}
        />
      )}
    </>
  )
}
