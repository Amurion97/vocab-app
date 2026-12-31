import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { isCorrectAnswer, normalizeAnswer } from "@/lib/utils/review-answer"

describe("normalizeAnswer", () => {
  it("trims, collapses whitespace and lowercases", () => {
    assert.equal(normalizeAnswer("  Give \t\n  UP  "), "give up")
  })

  it("composes decomposed characters", () => {
    assert.equal(normalizeAnswer("Cafe\u0301"), "caf\u00e9")
  })
})

describe("isCorrectAnswer", () => {
  it("ignores case and extra whitespace", () => {
    assert.equal(isCorrectAnswer(" GIVE   up ", "give up"), true)
  })

  it("treats NFC and NFD forms as equal", () => {
    assert.equal(isCorrectAnswer("cafe\u0301", "caf\u00e9"), true)
    assert.equal(isCorrectAnswer("\u00fcber", "u\u0308ber"), true)
  })

  it("rejects a different or unaccented answer", () => {
    assert.equal(isCorrectAnswer("giveup", "give up"), false)
    assert.equal(isCorrectAnswer("cafe", "caf\u00e9"), false)
    assert.equal(isCorrectAnswer("", "apple"), false)
  })
})
