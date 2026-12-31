import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  DEFAULT_CHECKERS,
  DEFAULT_REVIEW_DIRECTION,
  preferencesReducer,
  preferencesSlice,
} from "@/lib/store/preferences-slice"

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
