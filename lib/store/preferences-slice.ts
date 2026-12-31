import { createSlice, type PayloadAction } from "@reduxjs/toolkit"

import {
  parseCheckerSelection,
  type ActiveGrammarChecker,
} from "@/lib/services/issues"
import type { AppStore, RootState } from "@/lib/store/store"

const CHECKERS_STORAGE_KEY = "vocab.preferences.checkers"
const REVIEW_DIRECTION_STORAGE_KEY = "vocab.preferences.reviewDirection"

export type ReviewDirection = "en_to_vi" | "vi_to_en" | "mixed"
export type RecallDirection = Exclude<ReviewDirection, "mixed">

export type PreferencesState = {
  checkers: ActiveGrammarChecker[]
  reviewDirection: ReviewDirection
}

export const DEFAULT_CHECKERS: ActiveGrammarChecker[] = ["LanguageTool"]
export const DEFAULT_REVIEW_DIRECTION: ReviewDirection = "en_to_vi"

const initialState: PreferencesState = {
  checkers: DEFAULT_CHECKERS,
  reviewDirection: DEFAULT_REVIEW_DIRECTION,
}

export const preferencesSlice = createSlice({
  name: "preferences",
  initialState,
  reducers: {
    setCheckers(state, action: PayloadAction<ActiveGrammarChecker[]>) {
      state.checkers = action.payload
    },
    setReviewDirection(state, action: PayloadAction<ReviewDirection>) {
      state.reviewDirection = action.payload
    },
  },
})

export const { setCheckers, setReviewDirection } = preferencesSlice.actions
export const preferencesReducer = preferencesSlice.reducer

export function selectCheckers(state: RootState) {
  return state.preferences.checkers
}

export function selectReviewDirection(state: RootState) {
  return state.preferences.reviewDirection
}

export function parseReviewDirection(raw: unknown): ReviewDirection | null {
  if (raw === "en_to_vi" || raw === "vi_to_en" || raw === "mixed") {
    return raw
  }
  return null
}

type LocalStoragePreferenceConfig<T> = {
  storageKey: string
  select: (state: RootState) => T
  parse: (raw: unknown) => T | null
  setAction: (value: T) => PayloadAction<T>
}

function syncLocalStoragePreference<T>(
  store: AppStore,
  { storageKey, select, parse, setAction }: LocalStoragePreferenceConfig<T>
) {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (raw !== null) {
      const parsed = parse(JSON.parse(raw))
      if (parsed !== null) {
        store.dispatch(setAction(parsed))
      }
    }
  } catch {
    // Ignore corrupt JSON or inaccessible localStorage
  }

  let prevValue = select(store.getState())
  return store.subscribe(() => {
    const nextValue = select(store.getState())
    if (nextValue === prevValue) {
      return
    }
    prevValue = nextValue
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextValue))
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  })
}

export function syncReviewDirectionPersistence(store: AppStore) {
  return syncLocalStoragePreference(store, {
    storageKey: REVIEW_DIRECTION_STORAGE_KEY,
    select: selectReviewDirection,
    parse: parseReviewDirection,
    setAction: setReviewDirection,
  })
}

export function syncCheckersPersistence(store: AppStore) {
  return syncLocalStoragePreference(store, {
    storageKey: CHECKERS_STORAGE_KEY,
    select: selectCheckers,
    parse: parseCheckerSelection,
    setAction: setCheckers,
  })
}
