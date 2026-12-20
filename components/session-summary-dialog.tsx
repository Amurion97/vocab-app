"use client"

import { useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { FlameIcon, RotateCcwIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks"
import {
  resetSession,
  selectAttempts,
  selectSessionStats,
} from "@/lib/store/review-session-slice"

const emptySubscribe = () => () => {}

export function SessionSummaryDialog() {
  const [open, setOpen] = useState(false)
  // Avoids hydration mismatch with sessionStorage stats: false during SSR & initial hydration, true once client mounts
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const dispatch = useAppDispatch()
  const stats = useAppSelector(selectSessionStats)
  const attempts = useAppSelector(selectAttempts)

  if (!mounted || stats.total === 0) {
    return null
  }

  function handleReset() {
    dispatch(resetSession())
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 px-2.5 text-xs font-medium"
            aria-label="View review session summary"
          />
        }
      >
        <FlameIcon className="size-3.5 text-orange-500" aria-hidden="true" />
        <span>{stats.currentStreak} streak</span>
        <span className="text-muted-foreground">·</span>
        <span>
          {stats.passed}/{stats.total}
        </span>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Session Summary</DialogTitle>
          <DialogDescription>
            Progress and attempt history from your current review session.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="flex flex-col rounded-lg border bg-card p-2 text-center">
            <span className="text-xs text-muted-foreground">Streak</span>
            <span className="text-base font-semibold text-foreground">
              {stats.currentStreak}
            </span>
            <span className="text-xs text-muted-foreground">
              Best: {stats.bestStreak}
            </span>
          </div>
          <div className="flex flex-col rounded-lg border bg-card p-2 text-center">
            <span className="text-xs text-muted-foreground">Accuracy</span>
            <span className="text-base font-semibold text-foreground">
              {stats.accuracy}%
            </span>
            <span className="text-xs text-muted-foreground">
              {stats.passed} of {stats.total}
            </span>
          </div>
          <div className="flex flex-col rounded-lg border bg-card p-2 text-center">
            <span className="text-xs text-muted-foreground">Passed</span>
            <span className="text-base font-semibold text-emerald-600 dark:text-emerald-400">
              {stats.passed}
            </span>
            <span className="text-xs text-muted-foreground">
              Failed: {stats.failed}
            </span>
          </div>
          <div className="flex flex-col rounded-lg border bg-card p-2 text-center">
            <span className="text-xs text-muted-foreground">Words</span>
            <span className="text-base font-semibold text-foreground">
              {stats.uniqueWords}
            </span>
            <span className="text-xs text-muted-foreground">Unique</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-foreground">
            Attempt History ({attempts.length})
          </span>
          <div className="max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
            {[...attempts].reverse().map((attempt) => (
              <div
                key={`${attempt.wordId}-${attempt.timestamp}`}
                className="flex flex-col gap-1 rounded-lg border bg-muted/30 p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 truncate">
                    <Link
                      href={`/review?word=${attempt.wordId}`}
                      onClick={() => setOpen(false)}
                      className="font-medium text-foreground hover:underline"
                    >
                      {attempt.english}
                    </Link>
                    <span className="text-muted-foreground">
                      ({attempt.vietnamese})
                    </span>
                  </div>
                  <Badge
                    variant={attempt.passed ? "secondary" : "destructive"}
                    className="text-xs"
                  >
                    {attempt.passed ? "Passed" : "Failed"}
                  </Badge>
                </div>
                <p className="line-clamp-2 text-muted-foreground">
                  &ldquo;{attempt.sentence}&rdquo;
                </p>
              </div>
            ))}
          </div>
        </div>

        <DialogFooter className="flex items-center justify-between sm:justify-between">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleReset}
            className="gap-1.5"
          >
            <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            Reset session
          </Button>
          <DialogClose render={<Button variant="outline" size="sm" />}>
            Close
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
