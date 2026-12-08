import { infiniteQueryOptions, mutationOptions } from "@tanstack/react-query"
import type { InfiniteData, QueryClient } from "@tanstack/react-query"
import type { Word } from "@prisma/client"

import {
  createWord,
  deleteWord,
  fetchMoreWords,
  updateWord,
} from "@/app/actions"
import type {
  CreateWordInput,
  UpdateWordInput,
} from "@/lib/schemas/word-schemas"

export const WORDS_PAGE_SIZE = 10

/** One page of the Word list: the same shape `getPaginatedWords` returns. */
export type WordPage = {
  words: Word[]
  nextCursor: string | null
}

export type WordsData = InfiniteData<WordPage, string | null | undefined>

// Query keys organized by prefix for hierarchical caching and invalidation.
export const wordKeys = {
  all: ["words"] as const,
  lists: () => [...wordKeys.all, "list"] as const,
  list: (query = "") => [...wordKeys.lists(), { query: query.trim() }] as const,
}

/** Server-fetched page one, as TanStack Query's `initialData`. */
export function wordsInitialData(page: WordPage): WordsData {
  return { pages: [page], pageParams: [undefined] }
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
    // `null` from `getPaginatedWords` means the list is exhausted.
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  })
}

/** Insert a new Word at the top of page zero of the base list. */
export function prependWordToCache(queryClient: QueryClient, word: Word) {
  queryClient.setQueryData<WordsData>(wordKeys.list(""), (old) =>
    old
      ? {
          ...old,
          pages: old.pages.map((page, index) =>
            index === 0
              ? {
                  ...page,
                  // Filter first: the server render and this patch can both
                  // deliver the same Word, and duplicate keys break the list.
                  words: [word, ...page.words.filter((w) => w.id !== word.id)],
                }
              : page
          ),
        }
      : old
  )
}

function updateAllLists(
  queryClient: QueryClient,
  updater: (page: WordPage) => WordPage
) {
  queryClient.setQueriesData<WordsData>(
    { queryKey: wordKeys.lists() },
    (old) =>
      old
        ? {
            ...old,
            pages: old.pages.map(updater),
          }
        : old
  )
}

/** Replace a Word by id wherever it sits across any loaded list pages. */
export function patchWordInCache(queryClient: QueryClient, word: Word) {
  updateAllLists(queryClient, (page) => ({
    ...page,
    words: page.words.map((w) => (w.id === word.id ? word : w)),
  }))
}

/** Drop a Word by id from every loaded list page and invalidate word queries. */
export function removeWordFromCache(queryClient: QueryClient, id: string) {
  updateAllLists(queryClient, (page) => ({
    ...page,
    words: page.words.filter((w) => w.id !== id),
  }))
  return queryClient.invalidateQueries({ queryKey: wordKeys.all })
}

export type ListsSnapshot = [readonly unknown[], WordsData | undefined][]

/** Restore a snapshot taken before an optimistic patch across all list queries. */
export function restoreWords(
  queryClient: QueryClient,
  snapshot?: ListsSnapshot
) {
  if (snapshot) {
    for (const [queryKey, data] of snapshot) {
      queryClient.setQueryData<WordsData>(queryKey, data)
    }
  }
}

export function getWordsSnapshot(queryClient: QueryClient): ListsSnapshot {
  return queryClient.getQueriesData<WordsData>({ queryKey: wordKeys.lists() })
}

/**
 * Wait for the server Word. Prisma mints the id and review defaults, so the
 * list is patched only after the insert succeeds.
 */
export function createWordMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: async (input: CreateWordInput) => {
      const result = await createWord(input)
      if (!result.ok) {
        throw new Error(result.error)
      }
      return result.word
    },
    onSuccess: (word) => {
      // Prepend into page zero of the base list rather than invalidating.
      prependWordToCache(queryClient, word)

      // If active search queries exist (other than base query), invalidate
      // them so the server returns a clean paginated result for active searches.
      const activeQueries = queryClient.getQueryCache().findAll({
        queryKey: wordKeys.lists(),
      })
      const hasActiveSearch = activeQueries.some((q) => {
        const queryArg = (q.queryKey[2] as { query?: string } | undefined)
          ?.query
        return queryArg && queryArg.length > 0 && q.isActive()
      })
      if (hasActiveSearch) {
        void queryClient.invalidateQueries({ queryKey: wordKeys.lists() })
      }
    },
  })
}

/**
 * Optimistic update with rollback on error.
 */
export function updateWordMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: async (input: UpdateWordInput) => {
      const result = await updateWord(input.id, {
        vietnamese: input.vietnamese,
        example: input.example,
      })
      if (!result.ok) {
        throw new Error(result.error)
      }
      return result.word
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: wordKeys.all })
      const snapshot = getWordsSnapshot(queryClient)

      let previousWord: Word | undefined
      if (snapshot) {
        for (const [, data] of snapshot) {
          if (!data) continue
          for (const page of data.pages) {
            previousWord = page.words.find((w) => w.id === input.id)
            if (previousWord) break
          }
          if (previousWord) break
        }
      }

      if (previousWord) {
        patchWordInCache(queryClient, {
          ...previousWord,
          vietnamese: input.vietnamese,
          example: input.example || null,
        })
      }

      return { snapshot }
    },
    onError: (_err, _variables, context) => {
      restoreWords(queryClient, context?.snapshot)
    },
    onSuccess: (word) => {
      patchWordInCache(queryClient, word)
    },
  })
}

export function deleteWordMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: async (id: string) => {
      const result = await deleteWord(id)
      if (!result.ok) {
        throw new Error(result.error)
      }
    },
    onSuccess: async (_data, id) => {
      await removeWordFromCache(queryClient, id)
    },
  })
}
