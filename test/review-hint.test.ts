import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { countLetters, generateHint } from "@/lib/utils/review-hint"

describe("review hint generator", () => {
  it("counts alphabetical letters in words and phrases", () => {
    assert.equal(countLetters("apple"), 5)
    assert.equal(countLetters("give up"), 6)
    assert.equal(countLetters("don't"), 4)
  })

  it("reveals first letter on level 1 hint", () => {
    assert.equal(generateHint("give up", 1), "g _ _ _  _ _ (6 letters)")
    assert.equal(generateHint("apple", 1), "a _ _ _ _ (5 letters)")
    assert.equal(generateHint("don't", 1), "d _ _ ' _ (4 letters)")
  })

  it("progressively reveals subsequent letters on higher levels", () => {
    assert.equal(generateHint("give up", 2), "g i _ _  _ _ (6 letters)")
    assert.equal(generateHint("give up", 3), "g i v _  _ _ (6 letters)")
    assert.equal(generateHint("give up", 4), "g i v e  _ _ (6 letters)")
    assert.equal(generateHint("give up", 5), "g i v e  u _ (6 letters)")
    assert.equal(generateHint("give up", 6), "g i v e  u p (6 letters)")
  })

  it("handles single-letter words with correct singular unit", () => {
    assert.equal(generateHint("a", 1), "a (1 letter)")
  })
})
