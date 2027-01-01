import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  countLetters,
  generateHint,
  maxHintLevel,
} from "@/lib/utils/review-hint"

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

  it("counts accented letters once in NFC and NFD forms", () => {
    assert.equal(countLetters("caf\u00e9"), 4)
    assert.equal(countLetters("cafe\u0301"), 4)
    assert.equal(countLetters("na\u00efve"), 5)
    assert.equal(countLetters("nai\u0308ve"), 5)
    assert.equal(countLetters("\u00fcber"), 4)
    assert.equal(countLetters("u\u0308ber"), 4)
  })

  it("masks and reveals accented letters as whole graphemes", () => {
    assert.equal(generateHint("caf\u00e9", 1), "c _ _ _ (4 letters)")
    assert.equal(generateHint("cafe\u0301", 4), "c a f e\u0301 (4 letters)")
    assert.equal(generateHint("na\u00efve", 3), "n a \u00ef _ _ (5 letters)")
    assert.equal(generateHint("nai\u0308ve", 2), "n a _ _ _ (5 letters)")
    assert.equal(generateHint("\u00dcber", 1), "\u00fc _ _ _ (4 letters)")
    assert.equal(generateHint("u\u0308ber", 1), "u\u0308 _ _ _ (4 letters)")
  })

  it("caps hint levels so at least one letter stays hidden", () => {
    assert.equal(maxHintLevel("apple"), 4)
    assert.equal(maxHintLevel("give up"), 5)
    assert.equal(maxHintLevel("cafe\u0301"), 3)
    assert.equal(maxHintLevel("a"), 0)
    assert.equal(maxHintLevel(""), 0)
    assert.equal(maxHintLevel("123"), 0)
  })
})
