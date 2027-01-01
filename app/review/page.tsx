import { Suspense } from "react"
import Link from "next/link"

import { ReviewCardSkeleton } from "@/components/review-card"
import { ReviewDirectionPicker } from "@/components/review-direction-picker"
import { WordReviewView } from "@/components/word-review-view"
import { buttonVariants } from "@/components/ui/button"
import { practisedToday } from "@/lib/services/nudge"
import { getNextReviewWord } from "@/lib/dal/words"

async function ReviewContent({
  after,
  requestedId,
}: {
  after?: string
  requestedId?: string
}) {
  const word = await getNextReviewWord(after, requestedId)

  if (!word) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          Add some words first, then come back to review.
        </p>
        <Link href="/" className={buttonVariants()}>
          Add a word
        </Link>
      </div>
    )
  }

  const initialPractisedToday = Boolean(
    requestedId &&
    practisedToday({
      lastReviewedAt: word.lastReviewedAt,
      now: new Date(),
    })
  )

  return (
    <WordReviewView
      key={word.id}
      word={word}
      initialPractisedToday={initialPractisedToday}
    />
  )
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ after?: string; word?: string }>
}) {
  const { after, word: requestedId } = await searchParams

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-medium">Review</h1>
        <p className="text-sm text-muted-foreground">
          Write a sentence that uses the word with the right meaning. Grammar
          issues are reported as warnings.
        </p>
      </div>
      <ReviewDirectionPicker />
      <Suspense
        key={`${after ?? ""}-${requestedId ?? ""}`}
        fallback={<ReviewCardSkeleton />}
      >
        <ReviewContent after={after} requestedId={requestedId} />
      </Suspense>
    </div>
  )
}
