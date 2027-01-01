import type { Word } from "@prisma/client"
import { CircleAlertIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { generateHint, maxHintLevel } from "@/lib/utils/review-hint"

export function ProductiveRecall({
  word,
  guess,
  isWrong,
  hintLevel,
  onGuessChange,
  onHintLevelChange,
  onCheckWord,
  onReveal,
}: {
  word: Word
  guess: string
  isWrong: boolean
  hintLevel: number
  onGuessChange: (guess: string) => void
  onHintLevelChange: (update: (prev: number) => number) => void
  onCheckWord: () => void
  onReveal: () => void
}) {
  const hintLimit = maxHintLevel(word.english)

  return (
    <div className="flex flex-col gap-3">
      {isWrong ? (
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
          aria-label="English word"
          value={guess}
          placeholder="Type the English word…"
          onChange={(e) => onGuessChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              onCheckWord()
            }
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={onCheckWord}>
          Check word
        </Button>
        {hintLevel < hintLimit ? (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onHintLevelChange((prev) => Math.min(prev + 1, hintLimit))
            }
          >
            {hintLevel === 0 ? "Show hint" : "Next hint"}
          </Button>
        ) : null}
        <Button type="button" variant="ghost" onClick={onReveal}>
          {"I don't know / Reveal"}
        </Button>
      </div>
    </div>
  )
}
