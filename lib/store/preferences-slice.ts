import { createSlice, type PayloadAction } from "@reduxjs/toolkit"

import {
  parseCheckerSelection,
  type ActiveGrammarChecker,
} from "@/lib/services/issues"
import type { AppStore, RootState } from "@/lib/store/store"

const CHECKERS_STORAGE_KEY = "vocab.preferences.checkers"

export type PreferencesState = {
  checkers: ActiveGrammarChecker[]
}

const initialState: PreferencesState = {
  checkers: ["LanguageTool"],
}

export const preferencesSlice = createSlice({
  name: "preferences",
  initialState,
  reducers: {
    setCheckers(state, action: PayloadAction<ActiveGrammarChecker[]>) {
      state.checkers = action.payload
    },
  },
})

export const { setCheckers } = preferencesSlice.actions
export const preferencesReducer = preferencesSlice.reducer

export function selectCheckers(state: RootState) {
  return state.preferences.checkers
}

export function syncCheckersPersistence(store: AppStore) {
  try {
    const raw = window.localStorage.getItem(CHECKERS_STORAGE_KEY)
    if (raw !== null) {
      const parsed = parseCheckerSelection(JSON.parse(raw))
      if (parsed) {
        store.dispatch(setCheckers(parsed))
      }
    }
  } catch {
    // Ignore corrupt JSON or inaccessible localStorage
  }

  let prevCheckers = selectCheckers(store.getState())
  return store.subscribe(() => {
    const nextCheckers = selectCheckers(store.getState())
    if (nextCheckers === prevCheckers) {
      return
    }
    prevCheckers = nextCheckers
    try {
      window.localStorage.setItem(
        CHECKERS_STORAGE_KEY,
        JSON.stringify(nextCheckers)
      )
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  })
}
