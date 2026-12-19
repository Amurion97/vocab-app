"use client"

import { useState } from "react"
import type { Word } from "@prisma/client"

import { ReviewCard } from "@/components/review-card"
import { ReviewCongrats } from "@/components/review-congrats"

export function WordReviewView({
  word,
  initialPractisedToday = false,
}: {
  word: Word
  initialPractisedToday?: boolean
}) {
  const [reReviewing, setReReviewing] = useState(false)

  if (initialPractisedToday && !reReviewing) {
    return (
      <ReviewCongrats word={word} onReviewAgain={() => setReReviewing(true)} />
    )
  }

  return <ReviewCard word={word} />
}
