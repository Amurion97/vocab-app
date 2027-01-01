import type { Word } from "@prisma/client"
import { Dices } from "lucide-react"

import { PronounceButton } from "@/components/pronounce-button"
import { CardDescription, CardTitle } from "@/components/ui/card"
import { exhaustiveCheck } from "@/lib/utils/exhaustive-check"

export type ReviewCardStep =
  | "rolling_direction"
  | "recalling_en_to_vi"
  | "recalling_vi_to_en"
  | "writing_sentence"

export function ReviewCardHeading({
  step,
  word,
}: {
  step: ReviewCardStep
  word: Word
}) {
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
