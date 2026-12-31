"use client"

import { Button } from "@/components/ui/button"
import {
  useAppDispatch,
  useAppSelector,
  useHydratedReviewDirection,
} from "@/lib/store/hooks"
import {
  setReviewDirection,
  type ReviewDirection,
} from "@/lib/store/preferences-slice"
import { selectDirectionLocked } from "@/lib/store/review-session-slice"

const DIRECTIONS: { id: ReviewDirection; label: string }[] = [
  { id: "en_to_vi", label: "EN→VI" },
  { id: "vi_to_en", label: "VI→EN" },
  { id: "mixed", label: "Mixed" },
]

export function ReviewDirectionPicker() {
  const dispatch = useAppDispatch()
  const direction = useHydratedReviewDirection()
  const locked = useAppSelector(selectDirectionLocked)

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium text-muted-foreground">
        Direction
      </span>
      <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1">
        {DIRECTIONS.map(({ id, label }) => (
          <Button
            key={id}
            type="button"
            size="sm"
            variant={direction === id ? "default" : "ghost"}
            className="h-7 px-2.5 text-xs"
            disabled={locked || !direction}
            onClick={() => dispatch(setReviewDirection(id))}
          >
            {label}
          </Button>
        ))}
      </div>
    </div>
  )
}
