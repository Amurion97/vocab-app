import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  hydrateSession,
  parseStoredSession,
  recordAttempt,
  resetSession,
  reviewSessionReducer,
  reviewSessionSlice,
  selectSessionStats,
  type ReviewSessionState,
} from "@/lib/store/review-session-slice"

describe("reviewSessionSlice reducer", () => {
  const initial = reviewSessionReducer(undefined, { type: "@@INIT" })

  it("has correct initial state", () => {
    assert.deepStrictEqual(initial, {
      attempts: [],
      currentStreak: 0,
      bestStreak: 0,
      passedCount: 0,
      failedCount: 0,
      startedAt: null,
      directionLocked: false,
    })
  })

  it("locks direction for the current review and preserves lock on resetSession", () => {
    const locked = reviewSessionReducer(
      initial,
      reviewSessionSlice.actions.setDirectionLocked(true)
    )

    assert.equal(locked.directionLocked, true)
    assert.deepStrictEqual(locked.attempts, [])
    assert.equal(
      reviewSessionReducer(
        locked,
        reviewSessionSlice.actions.setDirectionLocked(false)
      ).directionLocked,
      false
    )
    assert.equal(
      reviewSessionReducer(locked, resetSession()).directionLocked,
      true
    )
  })

  it("records a passed attempt, starts session timestamp, and increments streak", () => {
    const timestamp = 1710000000000
    const state = reviewSessionReducer(
      initial,
      recordAttempt({
        wordId: "word-1",
        english: "serendipity",
        vietnamese: "sự tình cờ may mắn",
        sentence: "Finding this book was pure serendipity.",
        passed: true,
        timestamp,
      })
    )

    assert.strictEqual(state.attempts.length, 1)
    assert.strictEqual(state.startedAt, timestamp)
    assert.strictEqual(state.passedCount, 1)
    assert.strictEqual(state.failedCount, 0)
    assert.strictEqual(state.currentStreak, 1)
    assert.strictEqual(state.bestStreak, 1)
  })

  it("updates bestStreak and maintains startedAt across multiple passed attempts", () => {
    let state = reviewSessionReducer(
      initial,
      recordAttempt({
        wordId: "word-1",
        english: "serendipity",
        vietnamese: "sự tình cờ may mắn",
        sentence: "Finding this book was pure serendipity.",
        passed: true,
        timestamp: 1000,
      })
    )

    state = reviewSessionReducer(
      state,
      recordAttempt({
        wordId: "word-2",
        english: "ubiquitous",
        vietnamese: "có ở khắp nơi",
        sentence: "Smartphones are ubiquitous nowadays.",
        passed: true,
        timestamp: 2000,
      })
    )

    assert.strictEqual(state.attempts.length, 2)
    assert.strictEqual(state.startedAt, 1000)
    assert.strictEqual(state.passedCount, 2)
    assert.strictEqual(state.failedCount, 0)
    assert.strictEqual(state.currentStreak, 2)
    assert.strictEqual(state.bestStreak, 2)
  })

  it("resets currentStreak on failure without lowering bestStreak", () => {
    let state: ReviewSessionState = {
      attempts: [],
      currentStreak: 3,
      bestStreak: 3,
      passedCount: 3,
      failedCount: 0,
      startedAt: 1000,
      directionLocked: false,
    }

    state = reviewSessionReducer(
      state,
      recordAttempt({
        wordId: "word-3",
        english: "ephemeral",
        vietnamese: "phù du, chóng tàn",
        sentence: "Wrong sentence.",
        passed: false,
        timestamp: 3000,
      })
    )

    assert.strictEqual(state.attempts.length, 1)
    assert.strictEqual(state.passedCount, 3)
    assert.strictEqual(state.failedCount, 1)
    assert.strictEqual(state.currentStreak, 0)
    assert.strictEqual(state.bestStreak, 3)

    // A subsequent pass increases currentStreak back to 1, while bestStreak remains 3
    state = reviewSessionReducer(
      state,
      recordAttempt({
        wordId: "word-4",
        english: "lucid",
        vietnamese: "rõ ràng, minh bạch",
        sentence: "He gave a lucid explanation.",
        passed: true,
        timestamp: 4000,
      })
    )

    assert.strictEqual(state.currentStreak, 1)
    assert.strictEqual(state.bestStreak, 3)
  })

  it("resets all session data on resetSession", () => {
    const dirtyState: ReviewSessionState = {
      attempts: [
        {
          wordId: "word-1",
          english: "test",
          vietnamese: "thử",
          sentence: "This is a test.",
          passed: true,
          timestamp: 1000,
        },
      ],
      currentStreak: 5,
      bestStreak: 10,
      passedCount: 8,
      failedCount: 2,
      startedAt: 1000,
      directionLocked: true,
    }

    const state = reviewSessionReducer(dirtyState, resetSession())
    assert.deepStrictEqual(state, {
      ...initial,
      directionLocked: true,
    })
  })

  it("restores validated session on hydrateSession", () => {
    const restored: ReviewSessionState = {
      attempts: [
        {
          wordId: "word-1",
          english: "test",
          vietnamese: "thử",
          sentence: "This is a test.",
          passed: true,
          timestamp: 1000,
        },
      ],
      currentStreak: 1,
      bestStreak: 1,
      passedCount: 1,
      failedCount: 0,
      startedAt: 1000,
      directionLocked: false,
    }

    const state = reviewSessionReducer(initial, hydrateSession(restored))
    assert.deepStrictEqual(state, restored)
  })
})

describe("selectSessionStats", () => {
  it("calculates accuracy, unique words, and totals accurately", () => {
    const rootState = {
      preferences: {
        checkers: [] as never[],
        reviewDirection: "en_to_vi" as const,
      },
      reviewSession: {
        attempts: [
          {
            wordId: "word-1",
            english: "test",
            vietnamese: "thử",
            sentence: "First attempt.",
            passed: false,
            timestamp: 1000,
          },
          {
            wordId: "word-1",
            english: "test",
            vietnamese: "thử",
            sentence: "Second attempt passed.",
            passed: true,
            timestamp: 2000,
          },
          {
            wordId: "word-2",
            english: "hello",
            vietnamese: "xin chào",
            sentence: "Hello world.",
            passed: true,
            timestamp: 3000,
          },
        ],
        currentStreak: 2,
        bestStreak: 2,
        passedCount: 2,
        failedCount: 1,
        startedAt: 1000,
        directionLocked: false,
      },
    }

    const stats = selectSessionStats(rootState)

    assert.strictEqual(stats.total, 3)
    assert.strictEqual(stats.passed, 2)
    assert.strictEqual(stats.failed, 1)
    assert.strictEqual(stats.accuracy, 67) // 2/3 = 66.66% -> 67%
    assert.strictEqual(stats.uniqueWords, 2) // word-1 and word-2
    assert.strictEqual(stats.currentStreak, 2)
    assert.strictEqual(stats.bestStreak, 2)
  })

  it("returns 0 accuracy when no attempts have been made", () => {
    const rootState = {
      preferences: {
        checkers: [] as never[],
        reviewDirection: "en_to_vi" as const,
      },
      reviewSession: {
        attempts: [],
        currentStreak: 0,
        bestStreak: 0,
        passedCount: 0,
        failedCount: 0,
        startedAt: null,
        directionLocked: false,
      },
    }

    const stats = selectSessionStats(rootState)
    assert.strictEqual(stats.total, 0)
    assert.strictEqual(stats.passed, 0)
    assert.strictEqual(stats.failed, 0)
    assert.strictEqual(stats.accuracy, 0)
    assert.strictEqual(stats.uniqueWords, 0)
  })
})

describe("parseStoredSession", () => {
  it("returns null for non-object, missing fields, or invalid types", () => {
    assert.strictEqual(parseStoredSession(null), null)
    assert.strictEqual(parseStoredSession("invalid"), null)
    assert.strictEqual(parseStoredSession({}), null)
    assert.strictEqual(
      parseStoredSession({
        attempts: "not an array",
        currentStreak: 0,
        bestStreak: 0,
        passedCount: 0,
        failedCount: 0,
        startedAt: null,
      }),
      null
    )
    assert.strictEqual(
      parseStoredSession({
        attempts: [{ invalid: true }],
        currentStreak: 0,
        bestStreak: 0,
        passedCount: 0,
        failedCount: 0,
        startedAt: null,
      }),
      null
    )
  })

  it("parses and returns valid session state", () => {
    const valid = {
      attempts: [
        {
          wordId: "w1",
          english: "hello",
          vietnamese: "xin chào",
          sentence: "Hello there.",
          passed: true,
          timestamp: 12345,
        },
      ],
      currentStreak: 1,
      bestStreak: 1,
      passedCount: 1,
      failedCount: 0,
      startedAt: 12345,
    }
    assert.deepStrictEqual(parseStoredSession(valid), {
      ...valid,
      directionLocked: false,
    })
  })

  it("does not restore a stale direction lock from session storage", () => {
    const stored = {
      attempts: [],
      currentStreak: 0,
      bestStreak: 0,
      passedCount: 0,
      failedCount: 0,
      startedAt: null,
      directionLocked: true,
    }

    assert.equal(parseStoredSession(stored)?.directionLocked, false)
  })
})
