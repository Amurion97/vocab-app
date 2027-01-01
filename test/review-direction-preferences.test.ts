import assert from "node:assert/strict"
import { describe, it, type TestContext } from "node:test"

import {
  DEFAULT_CHECKERS,
  DEFAULT_REVIEW_DIRECTION,
  parseReviewDirection,
  preferencesReducer,
  preferencesSlice,
  syncReviewDirectionPersistence,
} from "@/lib/store/preferences-slice"
import { makeStore } from "@/lib/store/store"

const STORAGE_KEY = "vocab.preferences.reviewDirection"

function stubLocalStorage(t: TestContext, stored: string | null) {
  const items = new Map<string, string>()
  if (stored !== null) {
    items.set(STORAGE_KEY, stored)
  }
  Object.assign(globalThis, {
    window: {
      localStorage: {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => items.set(key, value),
      },
    },
  })
  t.after(() => Reflect.deleteProperty(globalThis, "window"))
  return items
}

describe("review direction preference", () => {
  it("defaults to receptive recall and default checkers", () => {
    const state = preferencesReducer(undefined, { type: "@@INIT" })

    assert.equal(state.reviewDirection, DEFAULT_REVIEW_DIRECTION)
    assert.deepEqual(state.checkers, DEFAULT_CHECKERS)
  })

  it("can select productive recall and mixed practice", () => {
    const initial = preferencesReducer(undefined, { type: "@@INIT" })
    const productive = preferencesReducer(
      initial,
      preferencesSlice.actions.setReviewDirection("vi_to_en")
    )
    const mixed = preferencesReducer(
      productive,
      preferencesSlice.actions.setReviewDirection("mixed")
    )

    assert.equal(productive.reviewDirection, "vi_to_en")
    assert.equal(mixed.reviewDirection, "mixed")
  })
})

describe("parseReviewDirection", () => {
  it("accepts each known direction", () => {
    assert.equal(parseReviewDirection("en_to_vi"), "en_to_vi")
    assert.equal(parseReviewDirection("vi_to_en"), "vi_to_en")
    assert.equal(parseReviewDirection("mixed"), "mixed")
  })

  it("rejects unknown values", () => {
    assert.equal(parseReviewDirection("sideways"), null)
    assert.equal(parseReviewDirection(null), null)
    assert.equal(parseReviewDirection(1), null)
    assert.equal(parseReviewDirection({ direction: "mixed" }), null)
  })
})

describe("syncReviewDirectionPersistence", () => {
  it("loads the stored direction", (t) => {
    stubLocalStorage(t, JSON.stringify("vi_to_en"))
    const store = makeStore()

    syncReviewDirectionPersistence(store)()

    assert.equal(store.getState().preferences.reviewDirection, "vi_to_en")
  })

  it("saves direction changes until unsubscribed", (t) => {
    const items = stubLocalStorage(t, null)
    const store = makeStore()
    const unsubscribe = syncReviewDirectionPersistence(store)

    store.dispatch(preferencesSlice.actions.setReviewDirection("mixed"))
    assert.equal(items.get(STORAGE_KEY), JSON.stringify("mixed"))

    unsubscribe()
    store.dispatch(preferencesSlice.actions.setReviewDirection("vi_to_en"))
    assert.equal(items.get(STORAGE_KEY), JSON.stringify("mixed"))
  })

  for (const corrupt of ["{not json", JSON.stringify("sideways")]) {
    it(`keeps the default for a stored value of ${corrupt}`, (t) => {
      stubLocalStorage(t, corrupt)
      const store = makeStore()

      syncReviewDirectionPersistence(store)()

      assert.equal(
        store.getState().preferences.reviewDirection,
        DEFAULT_REVIEW_DIRECTION
      )
    })
  }
})
