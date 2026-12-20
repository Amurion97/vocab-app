"use client"

import Link from "next/link"
import { CircleAlertIcon } from "lucide-react"
import { cn } from "cn"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  GRAMMAR_CHECKERS,
  type ActiveGrammarChecker,
  type GrammarCheckSection,
  type GrammarChecker,
  type GrammarSuggestion,
} from "@/lib/services/issues"

const CHECKER_LINKS: Record<GrammarChecker, string> = {
  LanguageTool: "https://languagetool.org",
  Groq: "https://groq.com",
  Sapling: "https://sapling.ai", // Legacy: kept for rendering historical review issues from DB
}

export function GrammarCheckerPicker({
  selected,
  disabled,
  onChangeAction,
}: {
  selected: ActiveGrammarChecker[]
  disabled: boolean
  onChangeAction: (next: ActiveGrammarChecker[]) => void
}) {
  function toggle(checker: ActiveGrammarChecker) {
    onChangeAction(
      selected.includes(checker)
        ? selected.filter((item) => item !== checker)
        : [...selected, checker]
    )
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">Grammar checkers</legend>
      <div className="flex flex-wrap gap-2">
        {GRAMMAR_CHECKERS.map((checker) => {
          const isChecked = selected.includes(checker)
          return (
            <label
              key={checker}
              className={cn(
                "relative inline-flex min-h-10 cursor-pointer touch-manipulation items-center justify-center rounded-full border px-3.5 py-2 text-sm font-medium transition-all select-none active:scale-95",
                isChecked
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                disabled && "pointer-events-none opacity-50"
              )}
            >
              <input
                type="checkbox"
                className="absolute inset-0 z-10 size-full cursor-pointer opacity-0"
                checked={isChecked}
                disabled={disabled}
                onChange={() => toggle(checker)}
              />
              {checker}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function HighlightedMessage({
  message,
  highlight,
}: {
  message: string
  highlight: GrammarSuggestion["highlight"]
}) {
  if (!highlight) {
    return message
  }

  const end = highlight.offset + highlight.length
  return (
    <>
      {message.slice(0, highlight.offset)}
      <mark className="rounded-sm bg-foreground/10 px-0.5 font-medium text-foreground">
        {message.slice(highlight.offset, end)}
      </mark>
      {message.slice(end)}
    </>
  )
}

function SuggestionText({ suggestion }: { suggestion: GrammarSuggestion }) {
  const { quote, replacements = [] } = suggestion
  return (
    <div className="space-y-1">
      <p>
        {quote ? (
          <>
            {quote.base}{" "}
            <span className="font-medium text-foreground">{quote.word}</span>
          </>
        ) : (
          <HighlightedMessage
            message={suggestion.message}
            highlight={suggestion.highlight}
          />
        )}
      </p>

      {quote?.context ? (
        <p className="border-l-2 border-border pl-3 leading-relaxed">
          <HighlightedMessage
            message={quote.context}
            highlight={quote.highlight}
          />
        </p>
      ) : null}

      {replacements.length > 0 ? (
        <p>
          <span className="text-xs tracking-wide uppercase">Try</span>{" "}
          <span className="font-medium text-foreground">
            {replacements.join(", ")}
          </span>
        </p>
      ) : null}
    </div>
  )
}

export function GrammarCheckSections({
  checks,
  warningNote,
}: {
  checks: GrammarCheckSection[]
  warningNote: string
}) {
  return checks.map((check) => (
    <Alert key={check.checker}>
      <CircleAlertIcon />
      <AlertTitle>{check.checker}</AlertTitle>
      <AlertDescription>
        {check.available ? (
          check.suggestions.length > 0 ? (
            <>
              {warningNote}
              <ul className="mt-2 divide-y divide-border">
                {check.suggestions.map((suggestion, index) => (
                  <li
                    key={`${suggestion.message}-${index}`}
                    className="py-2 first:pt-0 last:pb-0"
                  >
                    <SuggestionText suggestion={suggestion} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            "No suggestions."
          )
        ) : (
          `${check.checker} is unavailable. Meaning was still graded.`
        )}
      </AlertDescription>
    </Alert>
  ))
}

export function GrammarCheckerCredit({
  checkers,
}: {
  checkers: GrammarChecker[]
}) {
  if (checkers.length === 0) {
    return null
  }

  return (
    <>
      Grammar suggestions by{" "}
      {checkers.map((checker, index) => (
        <span key={checker}>
          {index === 0 ? null : index === checkers.length - 1 ? " and " : ", "}
          <Link href={CHECKER_LINKS[checker]} className="underline">
            {checker}
          </Link>
        </span>
      ))}
    </>
  )
}
