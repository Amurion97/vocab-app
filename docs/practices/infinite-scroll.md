# Practice Guide: Implementing Virtualized Infinite Scroll with Search for Saved Words

This guide outlines a performant, production-ready pattern for implementing **Virtualized Infinite Scroll with Search** on the homepage (`app/page.tsx`) using Next.js (App Router), Prisma (PostgreSQL), TanStack Query, and `react-virtuoso`.

> TanStack Query owns the word list on the client. See:
> - `docs/adr/0001-tanstack-query-owns-the-word-list.md` (Client-side cache ownership)
> - `docs/adr/0003-virtuoso-infinite-list-with-parameterized-search.md` (Virtuoso virtualization & hybrid cache coordination)

---

## Why Virtualized Infinite Scroll with Search?

As the saved vocabulary list grows to hundreds or thousands of **Words**:
1. **Initial Page Load**: Cursor-based pagination ensures the server only renders the first 10 items on initial load.
2. **DOM Node Recycling**: Rendering hundreds of interactive `WordCard` components degrades browser memory, scrolling performance, and style calculations. `react-virtuoso` with `useWindowScroll={true}` recycles DOM nodes so only visible cards remain mounted.
3. **Instant Search**: A debounced input allows students to search words in English and Vietnamese, backed by PostgreSQL `mode: "insensitive"` filtering.

---

## Step-by-Step Implementation

### Step 1: Cursor-Based Pagination with Query Filter in DAL

Update `lib/dal/words.ts` to support optional query filtering:

```typescript
// lib/dal/words.ts
export async function getPaginatedWords(
  limit = 10,
  cursor?: string,
  query?: string
) {
  const trimmed = query?.trim()
  const where = trimmed
    ? {
        OR: [
          { english: { contains: trimmed, mode: "insensitive" as const } },
          { vietnamese: { contains: trimmed, mode: "insensitive" as const } },
        ],
      }
    : undefined

  const words = await prisma.word.findMany({
    take: limit,
    ...(where ? { where } : {}),
    ...(cursor
      ? {
          skip: 1, // Skip the cursor element itself
          cursor: { id: cursor },
        }
      : {}),
    orderBy: { createdAt: "desc" },
  })

  const nextCursor = words.length === limit ? words[words.length - 1].id : null

  return {
    words,
    nextCursor,
  }
}
```

`null` is the end-of-list signal passed directly to TanStack Query's `getNextPageParam`.

### Step 2: Server Action for Dynamic Fetching

Forward `query` through the Server Action in `app/actions.ts`:

```typescript
// app/actions.ts
"use server"

import { getPaginatedWords } from "@/lib/dal/words"
import { fetchMoreWordsSchema } from "@/lib/schemas/word-schemas"

export async function fetchMoreWords(
  limit: number,
  cursor?: string,
  query?: string
) {
  const parsed = fetchMoreWordsSchema.safeParse({ limit, cursor, query })
  if (!parsed.success) {
    return { ok: false as const, error: "Failed to load more words." }
  }

  try {
    const result = await getPaginatedWords(
      parsed.data.limit,
      parsed.data.cursor,
      parsed.data.query
    )
    return { ok: true as const, ...result }
  } catch (error) {
    console.error("Failed to fetch more words:", error)
    return { ok: false as const, error: "Failed to load more words." }
  }
}
```

### Step 3: Parameterized Query Keys & Hybrid Mutation Coordination

Organize query keys hierarchically in `lib/queries/word-queries.ts` so mutations coordinate smoothly across search filters:

```typescript
// lib/queries/word-queries.ts
export const wordKeys = {
  all: ["words"] as const,
  lists: () => [...wordKeys.all, "list"] as const,
  list: (query = "") => [...wordKeys.lists(), { query: query.trim() }] as const,
}

export function wordsQueryOptions(query = "") {
  const trimmed = query.trim()
  return infiniteQueryOptions({
    queryKey: wordKeys.list(trimmed),
    queryFn: async ({ pageParam }) => {
      const result = await fetchMoreWords(
        WORDS_PAGE_SIZE,
        pageParam ?? undefined,
        trimmed || undefined
      )
      if (!result.ok) {
        throw new Error(result.error)
      }
      return { words: result.words, nextCursor: result.nextCursor }
    },
    initialPageParam: undefined as string | null | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  })
}
```

**Mutation Coordination (ADR-0003)**:
- **Create**: Prepend into the base list `wordKeys.list("")`. If search queries are active, invalidate `wordKeys.lists()` to fetch clean server-paginated results.
- **Update**: Patch modified cards across all active list queries in memory using `queryClient.setQueriesData({ queryKey: wordKeys.lists() })`.
- **Delete**: Remove card across cached list queries, then invalidate `wordKeys.all` to refetch clean cursor boundaries.

### Step 4: Window-Scroll Virtualization (`react-virtuoso`)

Render the virtualized list using `react-virtuoso` with `useWindowScroll={true}`:

```tsx
// components/infinite-word-list.tsx
"use client"

import { useState, useEffect } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import { Virtuoso } from "react-virtuoso"
import { SearchIcon, XIcon } from "lucide-react"

import { WordCard, WordCardSkeleton } from "@/components/word-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  wordsInitialData,
  wordsQueryOptions,
  type WordPage,
} from "@/lib/queries/word-queries"

export function InfiniteWordList({ initialPage }: { initialPage: WordPage }) {
  const [search, setSearch] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search])

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      ...wordsQueryOptions(debouncedQuery),
      initialData: debouncedQuery ? undefined : wordsInitialData(initialPage),
      select: (queryData) => queryData.pages.flatMap((page) => page.words),
    })

  const words = data ?? []

  return (
    <div className="flex flex-col gap-4">
      {/* Search Input */}
      <div className="relative flex items-center">
        <SearchIcon className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search words in English or Vietnamese..."
          className="pl-9 pr-9"
        />
        {search && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => { setSearch(""); setDebouncedQuery(""); }}
            className="absolute right-1.5"
            aria-label="Clear search"
          >
            <XIcon className="size-4" />
          </Button>
        )}
      </div>

      {/* Virtualized List */}
      <Virtuoso
        useWindowScroll
        data={words}
        endReached={() => {
          if (hasNextPage && !isFetchingNextPage) void fetchNextPage()
        }}
        itemContent={(_index, word) => (
          <div className="pb-3">
            <WordCard word={word} />
          </div>
        )}
        components={{
          Footer: () => isFetchingNextPage ? <div className="pb-3"><WordCardSkeleton /></div> : null,
        }}
      />
    </div>
  )
}
```

### Step 5: Server Component Integration

`app/page.tsx` fetches page one and seeds the list's `initialData`:

```tsx
// app/page.tsx
async function SavedWordList() {
  const { words, nextCursor } = await getPaginatedWords(10)
  return <InfiniteWordList initialPage={{ words, nextCursor }} />
}
```

---

## Key Performance Best Practices Applied

1. **Window-Level Virtualization**: `useWindowScroll={true}` leverages document-level scrolling, preserving mobile browser address-bar hide/show behavior and preventing scroll traps.
2. **Zero-Overhead Initial Hydration**: By matching `wordsInitialData(initialPage)` when `debouncedQuery === ""`, the initial 10 words hydrate synchronously with zero client-side fetch on page load.
3. **Debounced Search**: 300ms debounce prevents excessive database queries during active typing.
4. **Contextual Empty States**: Clear distinction between an empty database ("No words yet") and empty search results ("No words found matching..."), keeping the search bar accessible for easy clearing.
