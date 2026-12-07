"use client"

import "@/components/wdyr"
import { useEffect, useState } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import { SearchIcon, XIcon } from "lucide-react"
import { Virtuoso } from "react-virtuoso"

import { WordCard, WordCardSkeleton } from "@/components/word-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  wordsInitialData,
  wordsQueryOptions,
  type WordPage,
} from "@/lib/queries/word-queries"

interface InfiniteWordListProps {
  initialPage: WordPage
}

export function InfiniteWordList({ initialPage }: InfiniteWordListProps) {
  const [search, setSearch] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(search.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery({
    ...wordsQueryOptions(debouncedQuery),
    // Page one came from the server render as a prop, not an independent read.
    // When a search query is active, omit initialData so the query fetches from server.
    initialData: debouncedQuery ? undefined : wordsInitialData(initialPage),
    select: (queryData) => queryData.pages.flatMap((page) => page.words),
  })

  const words = data ?? []

  function handleClear() {
    setSearch("")
    setDebouncedQuery("")
  }

  // The base empty state lives here rather than in the parent: the list must always
  // mount, or the query has nowhere to write the first Word into.
  if (words.length === 0 && !search && !debouncedQuery) {
    return (
      <p className="text-sm text-muted-foreground">
        No words yet. Add one above to start reviewing.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Search Filter Box */}
      <div className="relative flex items-center">
        <SearchIcon className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
        <Input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search words in English or Vietnamese..."
          className="pr-9 pl-9"
          aria-label="Search words"
        />
        {search.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleClear}
            className="absolute right-1.5 h-7 w-7 text-muted-foreground hover:text-foreground"
            aria-label="Clear search"
          >
            <XIcon className="size-4" />
          </Button>
        )}
      </div>

      {/* Search Empty State */}
      {words.length === 0 && debouncedQuery && !isFetching && !isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            No words found matching &quot;{debouncedQuery}&quot;.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClear}
          >
            Clear search
          </Button>
        </div>
      ) : isLoading || (isFetching && words.length === 0) ? (
        <div className="flex flex-col gap-3">
          <WordCardSkeleton />
          <WordCardSkeleton />
        </div>
      ) : (
        /* Window-scrolling virtualized word list */
        <Virtuoso
          useWindowScroll
          overscan={1200}
          data={words}
          endReached={() => {
            if (hasNextPage && !isFetchingNextPage) {
              void fetchNextPage()
            }
          }}
          itemContent={(_index, word) => (
            <div className="pb-3">
              <WordCard word={word} />
            </div>
          )}
          components={{
            Footer: () =>
              isFetchingNextPage ? (
                <div className="pb-3">
                  <WordCardSkeleton />
                </div>
              ) : null,
          }}
        />
      )}
    </div>
  )
}

InfiniteWordList.whyDidYouRender = true
