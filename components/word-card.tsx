"use client"

import "@/components/wdyr"
import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { Word } from "@prisma/client"
import Link from "next/link"
import {
  CircleAlertIcon,
  GraduationCapIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { parseIssues, reminderLabel } from "@/lib/services/issues"
import {
  deleteWordMutationOptions,
  updateWordMutationOptions,
} from "@/lib/queries/word-queries"
import { cn } from "@/lib/utils"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"

export function WordCard({ word }: { word: Word }) {
  const queryClient = useQueryClient()
  const issues = parseIssues(word.issues)
  const [editing, setEditing] = useState(false)
  const [vietnamese, setVietnamese] = useState(word.vietnamese)
  const [example, setExample] = useState(word.example ?? "")
  const updateMutation = useMutation(updateWordMutationOptions(queryClient))
  const deleteMutation = useMutation(deleteWordMutationOptions(queryClient))
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  function onSave() {
    updateMutation.mutate(
      { id: word.id, vietnamese, example },
      {
        onSuccess: () => {
          setEditing(false)
          toast.success(`Updated "${word.english}"`, {
            id: `word-updated-${word.id}`,
          })
        },
      }
    )
  }

  // Uses mutateAsync instead of mutate({ onSuccess }) because removeWordFromCache in
  // deleteWordMutationOptions drops this word from the cache, which unmounts
  // WordCard. TanStack Query drops mutate callbacks on unmounted observers,
  // which would swallow the delete toast. mutateAsync resumes after unmount
  // and rejects on error, so errors are caught here to prevent unhandled rejections.
  async function onDelete() {
    try {
      await deleteMutation.mutateAsync(word.id)
      setDeleteDialogOpen(false)
      toast.success(`Deleted "${word.english}"`, {
        id: `word-deleted-${word.id}`,
      })
    } catch {
      // deleteMutation.error renders inside the dialog
    }
  }

  return (
    <Card
      className={cn(
        "group transition-opacity duration-200",
        deleteMutation.isPending && "pointer-events-none opacity-50"
      )}
    >
      <CardHeader>
        <CardTitle>{word.english}</CardTitle>
        <CardDescription>{word.vietnamese}</CardDescription>
        <CardAction className="flex gap-1 opacity-100 transition-opacity group-hover:opacity-100 md:opacity-0">
          <Link
            href={`/review?word=${word.id}`}
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-sm" }),
              deleteMutation.isPending && "pointer-events-none opacity-50"
            )}
            aria-label={`Review ${word.english}`}
          >
            <GraduationCapIcon />
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Edit word"
            disabled={deleteMutation.isPending}
            onClick={() => {
              setVietnamese(word.vietnamese)
              setExample(word.example ?? "")
              setEditing((value) => {
                if (value) updateMutation.reset()
                return !value
              })
            }}
          >
            <PencilIcon />
          </Button>
          <Dialog
            open={deleteDialogOpen}
            onOpenChange={(open) => {
              if (deleteMutation.isPending) return
              setDeleteDialogOpen(open)
              if (!open) {
                deleteMutation.reset()
              }
            }}
          >
            <DialogTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Delete word"
                  disabled={deleteMutation.isPending}
                />
              }
            >
              <Trash2Icon />
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete {word.english}?</DialogTitle>
                <DialogDescription>
                  This removes the word and its review stats.
                </DialogDescription>
              </DialogHeader>
              {deleteMutation.error ? (
                <p className="text-sm text-destructive">
                  {deleteMutation.error.message}
                </p>
              ) : null}
              <DialogFooter>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={deleteMutation.isPending}
                  onClick={onDelete}
                >
                  {deleteMutation.isPending ? "Deleting…" : "Delete"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">Reviewed {word.timesReviewed}</Badge>
          <Badge variant="outline">Correct {word.timesCorrect}</Badge>
          <Badge variant={word.timesWrong > 0 ? "destructive" : "outline"}>
            Wrong {word.timesWrong}
          </Badge>
        </div>
        {word.example ? (
          <p className="text-sm text-muted-foreground">
            Example: {word.example}
          </p>
        ) : null}
        {word.lastSentence ? (
          <p className="text-sm text-muted-foreground">
            Last review: {word.lastSentence}
          </p>
        ) : null}
        {issues.length > 0 ? (
          <Alert>
            <CircleAlertIcon />
            <AlertTitle>Open reminders</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {issues.map((issue, index) => (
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
        {editing ? (
          <div className="flex flex-col gap-3 border-t pt-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`vi-${word.id}`}>Vietnamese</Label>
              <Input
                id={`vi-${word.id}`}
                value={vietnamese}
                onChange={(event) => setVietnamese(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`ex-${word.id}`}>Example sentence</Label>
              <Textarea
                id={`ex-${word.id}`}
                value={example}
                onChange={(event) => setExample(event.target.value)}
              />
            </div>
            {updateMutation.error ? (
              <p className="text-sm text-destructive">
                {updateMutation.error.message}
              </p>
            ) : null}
            <Button
              type="button"
              disabled={updateMutation.isPending}
              onClick={onSave}
            >
              {updateMutation.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

WordCard.whyDidYouRender = true

export function WordCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Skeleton className="h-5 w-24" />
        </CardTitle>
        <CardDescription>
          <Skeleton className="h-4 w-16" />
        </CardDescription>
        <CardAction className="flex gap-1">
          <Skeleton className="h-7 w-7 rounded-md" />
          <Skeleton className="h-7 w-7 rounded-md" />
          <Skeleton className="h-7 w-7 rounded-md" />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </CardContent>
    </Card>
  )
}
