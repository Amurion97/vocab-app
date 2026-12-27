"use client"

import { useRef, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { CircleAlertIcon, CircleCheckIcon } from "lucide-react"
import { toast } from "sonner"

import {
  GrammarCheckSections,
  GrammarCheckerCredit,
  GrammarCheckerPicker,
} from "@/components/grammar-checkers"
import { UsageCheckActions } from "@/components/usage-check-actions"
import { PronounceButton } from "@/components/pronounce-button"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { translateWord } from "@/app/actions"
import { useUsageCheck } from "@/hooks/use-usage-check"
import { createWordMutationOptions } from "@/lib/queries/word-queries"
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks"
import { selectCheckers, setCheckers } from "@/lib/store/preferences-slice"

export function AddWordForm() {
  const englishInputRef = useRef<HTMLInputElement>(null)
  const [english, setEnglish] = useState("")
  const [vietnamese, setVietnamese] = useState("")
  const [example, setExample] = useState("")
  const dispatch = useAppDispatch()
  const checkers = useAppSelector(selectCheckers)
  const {
    result: usageResult,
    error: usageError,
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

  const queryClient = useQueryClient()
  const createMutation = useMutation(createWordMutationOptions(queryClient))
  const translateMutation = useMutation({
    mutationFn: async (text: string) => {
      const result = await translateWord(text)
      if (!result.ok) {
        throw new Error(result.error)
      }
      return result.vietnamese
    },
  })

  const fieldsLocked = isChecking

  function onTranslate() {
    translateMutation.mutate(english, {
      onSuccess: (vietnameseTranslation) => {
        setVietnamese(vietnameseTranslation)
        reset()
      },
    })
  }

  function onCheckUsage() {
    if (checkers.length === 0) {
      return
    }
    check({
      english,
      vietnamese,
      sentence: example,
      checkers,
    })
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isChecking) {
      return
    }
    createMutation.mutate(
      { english, vietnamese, example },
      {
        onSuccess: (word) => {
          toast.success(`Added "${word.english}"`, {
            id: `word-added-${word.id}`,
          })
          setEnglish("")
          setVietnamese("")
          setExample("")
          reset()
          englishInputRef.current?.focus()
        },
      }
    )
  }

  const error =
    usageError ??
    createMutation.error?.message ??
    translateMutation.error?.message

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add a word</CardTitle>
        <CardDescription>
          Type an English word, translate it to Vietnamese, then optionally
          check an example sentence before you save it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="english">English</Label>
            <div className="relative flex items-center">
              <Input
                ref={englishInputRef}
                id="english"
                value={english}
                disabled={fieldsLocked}
                onChange={(event) => {
                  setEnglish(event.target.value)
                  reset()
                }}
                placeholder="ephemeral"
                required
                autoCapitalize="none"
                autoCorrect="off"
                enterKeyHint="done"
                className="pr-28"
              />
              <div className="absolute right-2 flex items-center gap-1.5">
                <PronounceButton
                  word={english}
                  variant="ghost"
                  size="icon-sm"
                  disabled={fieldsLocked || !english.trim()}
                  className="size-7 rounded-full bg-muted/70 text-foreground transition-transform duration-100 hover:bg-muted active:scale-95 disabled:bg-transparent disabled:text-muted-foreground"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-7 rounded-full px-3 text-xs font-medium text-secondary-foreground shadow-xs transition-transform duration-100 active:scale-95"
                  disabled={
                    fieldsLocked ||
                    translateMutation.isPending ||
                    !english.trim()
                  }
                  onClick={onTranslate}
                >
                  {translateMutation.isPending ? "Translating…" : "Translate"}
                </Button>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="vietnamese">Vietnamese</Label>
            <Input
              id="vietnamese"
              lang="vi"
              value={vietnamese}
              disabled={fieldsLocked}
              onChange={(event) => {
                setVietnamese(event.target.value)
                reset()
              }}
              placeholder="Translation appears here"
              required
              enterKeyHint="done"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="example">Example sentence (optional)</Label>
            <Textarea
              id="example"
              value={example}
              disabled={fieldsLocked}
              onChange={(event) => {
                setExample(event.target.value)
                reset()
              }}
              placeholder="The ephemeral bloom lasted only a day."
            />
            <GrammarCheckerPicker
              selected={checkers}
              disabled={fieldsLocked}
              onChangeAction={(next) => {
                dispatch(setCheckers(next))
                reset()
              }}
            />
            <div className="[&_[role=status]]:h-11 md:[&_[role=status]]:h-9 [&>button]:h-11 [&>button]:w-full md:[&>button]:h-9">
              <UsageCheckActions
                startDisabled={
                  !english.trim() ||
                  !vietnamese.trim() ||
                  !example.trim() ||
                  checkers.length === 0 ||
                  translateMutation.isPending ||
                  createMutation.isPending
                }
                isChecking={isChecking}
                canCancel={canCancel}
                onCheck={onCheckUsage}
                onCancel={cancel}
              />
            </div>
          </div>
          {isChecking && !usageResult && retryStatus ? (
            <p className="text-sm text-muted-foreground">
              Checking meaning is busy, retrying (attempt {retryStatus.attempt}{" "}
              of {retryStatus.maxAttempts})…
            </p>
          ) : null}
          {isChecking && !usageResult && meaningResult ? (
            <div className="flex flex-col gap-3">
              <Alert variant={meaningResult.passed ? "default" : "destructive"}>
                {meaningResult.passed ? (
                  <CircleCheckIcon />
                ) : (
                  <CircleAlertIcon />
                )}
                <AlertTitle>
                  {meaningResult.passed ? "Passed" : "Try again"}
                </AlertTitle>
                <AlertDescription>{meaningResult.feedback}</AlertDescription>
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
          {isChecking && !usageResult && grammarChecks.length > 0 ? (
            <div className="flex flex-col gap-3">
              <GrammarCheckSections
                checks={grammarChecks}
                warningNote="These do not prevent saving the word."
              />
            </div>
          ) : null}
          {usageResult ? (
            <div className="flex flex-col gap-3">
              <Alert variant={usageResult.passed ? "default" : "destructive"}>
                {usageResult.passed ? <CircleCheckIcon /> : <CircleAlertIcon />}
                <AlertTitle>
                  {usageResult.passed ? "Passed" : "Try again"}
                </AlertTitle>
                <AlertDescription>{usageResult.feedback}</AlertDescription>
              </Alert>
              {!usageResult.wordPresent ? (
                <p className="text-sm text-destructive">
                  The target word was not found in your sentence.
                </p>
              ) : null}
              {usageResult.suggestion && !usageResult.passed ? (
                <p className="text-sm text-muted-foreground">
                  Try: {usageResult.suggestion}
                </p>
              ) : null}
              {usageResult.grammarChecks.length > 0 ? (
                <details className="group rounded-lg border border-border p-3 text-sm">
                  <summary className="cursor-pointer font-medium text-muted-foreground transition-colors hover:text-foreground">
                    Grammar details (
                    {usageResult.grammarChecks.reduce(
                      (acc, check) => acc + check.suggestions.length,
                      0
                    )}{" "}
                    suggestions)
                  </summary>
                  <div className="mt-3 flex flex-col gap-3">
                    <GrammarCheckSections
                      checks={usageResult.grammarChecks}
                      warningNote="These do not fail the check."
                    />
                  </div>
                </details>
              ) : null}
            </div>
          ) : null}
          {isBusy ? (
            <Alert>
              <CircleAlertIcon />
              <AlertTitle>Usage check is busy</AlertTitle>
              <AlertDescription>Try again in a moment.</AlertDescription>
            </Alert>
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}
          <Button
            type="submit"
            className="h-11 w-full transition-transform active:scale-98 md:h-9"
            disabled={fieldsLocked || createMutation.isPending}
          >
            {createMutation.isPending ? "Saving…" : "Save word"}
          </Button>
        </form>
      </CardContent>
      {checkers.length > 0 ? (
        <CardFooter className="text-xs text-muted-foreground">
          <GrammarCheckerCredit checkers={checkers} />
        </CardFooter>
      ) : null}
    </Card>
  )
}
