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

// One key for one list. The list and every mutation read it from here so they
// cannot disagree about what they are patching.
export const wordKeys = {
  all: ["words"] as const,
}

/** Server-fetched page one, as TanStack Query's `initialData`. */
export function wordsInitialData(page: WordPage): WordsData {
  return { pages: [page], pageParams: [undefined] }
}

export const wordsQueryOptions = infiniteQueryOptions({
  queryKey: wordKeys.all,
  queryFn: async ({ pageParam }) => {
    const result = await fetchMoreWords(WORDS_PAGE_SIZE, pageParam ?? undefined)
    if (!result.ok) {
      throw new Error(result.error)
    }
    return { words: result.words, nextCursor: result.nextCursor }
  },
  initialPageParam: undefined as string | null | undefined,
  // `null` from `getPaginatedWords` means the list is exhausted.
  getNextPageParam: (lastPage) => lastPage.nextCursor,
})

/** Insert a new Word at the top of page zero. */
export function prependWord(queryClient: QueryClient, word: Word) {
  queryClient.setQueryData<WordsData>(wordKeys.all, (old) =>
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

function updatePages(
  queryClient: QueryClient,
  updater: (page: WordPage) => WordPage
) {
  queryClient.setQueryData<WordsData>(wordKeys.all, (old) =>
    old
      ? {
          ...old,
          pages: old.pages.map(updater),
        }
      : old
  )
}

/** Replace a Word by id wherever it sits across the loaded pages. */
export function patchWord(queryClient: QueryClient, word: Word) {
  updatePages(queryClient, (page) => ({
    ...page,
    words: page.words.map((w) => (w.id === word.id ? word : w)),
  }))
}

/** Drop a Word by id from every loaded page. */
export function removeWord(queryClient: QueryClient, id: string) {
  updatePages(queryClient, (page) => ({
    ...page,
    words: page.words.filter((w) => w.id !== id),
  }))
}

/** Restore a snapshot taken before an optimistic patch. */
export function restoreWords(queryClient: QueryClient, snapshot?: WordsData) {
  if (snapshot) {
    queryClient.setQueryData<WordsData>(wordKeys.all, snapshot)
  }
}

export function getWordsSnapshot(queryClient: QueryClient) {
  return queryClient.getQueryData<WordsData>(wordKeys.all)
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
      // Prepend into page zero rather than invalidating: invalidating refetches
      // every loaded page, so a user deep in the list pays a round trip per page.
      prependWord(queryClient, word)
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
        for (const page of snapshot.pages) {
          previousWord = page.words.find((w) => w.id === input.id)
          if (previousWord) break
        }
      }

      if (previousWord) {
        patchWord(queryClient, {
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
      patchWord(queryClient, word)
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
      removeWord(queryClient, id)
      await queryClient.invalidateQueries({ queryKey: wordKeys.all })
    },
  })
}
