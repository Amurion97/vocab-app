import {
  createSelector,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit"
import { z } from "zod"

import type { AppStore, RootState } from "@/lib/store/store"

const SESSION_STORAGE_KEY = "vocab.reviewSession"

export const reviewAttemptSchema = z.object({
  wordId: z.string(),
  english: z.string(),
  vietnamese: z.string(),
  sentence: z.string(),
  passed: z.boolean(),
  timestamp: z.number(),
})

export const reviewSessionSchema = z.object({
  attempts: z.array(reviewAttemptSchema),
  currentStreak: z.number(),
  bestStreak: z.number(),
  passedCount: z.number(),
  failedCount: z.number(),
  startedAt: z.number().nullable(),
})

export type ReviewAttempt = z.infer<typeof reviewAttemptSchema>
export type PersistedReviewSession = z.infer<typeof reviewSessionSchema>
export type ReviewSessionState = PersistedReviewSession & {
  directionLocked: boolean
}

export const initialReviewSessionState: ReviewSessionState = {
  attempts: [],
  currentStreak: 0,
  bestStreak: 0,
  passedCount: 0,
  failedCount: 0,
  startedAt: null,
  directionLocked: false,
}

export const reviewSessionSlice = createSlice({
  name: "reviewSession",
  initialState: initialReviewSessionState,
  reducers: {
    setDirectionLocked(state, action: PayloadAction<boolean>) {
      state.directionLocked = action.payload
    },
    recordAttempt(state, action: PayloadAction<ReviewAttempt>) {
      state.attempts.push(action.payload)
      if (state.startedAt === null) {
        state.startedAt = action.payload.timestamp
      }
      if (action.payload.passed) {
        state.passedCount += 1
        state.currentStreak += 1
        if (state.currentStreak > state.bestStreak) {
          state.bestStreak = state.currentStreak
        }
      } else {
        state.failedCount += 1
        state.currentStreak = 0
      }
    },
    hydrateSession(state, action: PayloadAction<PersistedReviewSession>) {
      return {
        ...action.payload,
        directionLocked: state.directionLocked,
      }
    },
    resetSession(state) {
      return {
        ...initialReviewSessionState,
        directionLocked: state.directionLocked,
      }
    },
  },
})

export const {
  recordAttempt,
  hydrateSession,
  resetSession,
  setDirectionLocked,
} = reviewSessionSlice.actions

export const reviewSessionReducer = reviewSessionSlice.reducer

export function selectReviewSession(state: RootState) {
  return state.reviewSession
}

export function selectDirectionLocked(state: RootState) {
  return state.reviewSession.directionLocked
}

export const selectSessionStats = createSelector(
  [selectReviewSession],
  (session) => {
    const total = session.attempts.length
    const passed = session.passedCount
    const failed = session.failedCount
    const accuracy = total > 0 ? Math.round((passed / total) * 100) : 0
    const uniqueWords = new Set(session.attempts.map((a) => a.wordId)).size
    return {
      total,
      passed,
      failed,
      accuracy,
      uniqueWords,
      currentStreak: session.currentStreak,
      bestStreak: session.bestStreak,
    }
  }
)

export function selectAttempts(state: RootState) {
  return state.reviewSession.attempts
}

export function parseStoredSession(
  raw: unknown
): PersistedReviewSession | null {
  const result = reviewSessionSchema.safeParse(raw)
  return result.success ? result.data : null
}

export function syncSessionPersistence(store: AppStore) {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (raw !== null) {
      const parsed = parseStoredSession(JSON.parse(raw))
      if (parsed) {
        store.dispatch(hydrateSession(parsed))
      }
    }
  } catch {
    // Ignore corrupt JSON or inaccessible sessionStorage
  }

  let prevSession = selectReviewSession(store.getState())
  return store.subscribe(() => {
    const nextSession = selectReviewSession(store.getState())
    if (nextSession === prevSession) {
      return
    }
    prevSession = nextSession
    try {
      window.sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        // Parsing strips Redux-only fields such as directionLocked
        JSON.stringify(reviewSessionSchema.parse(nextSession))
      )
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  })
}
