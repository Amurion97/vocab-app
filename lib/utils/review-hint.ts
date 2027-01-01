const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" })

function splitGraphemes(text: string) {
  return Array.from(segmenter.segment(text), ({ segment }) => ({
    grapheme: segment,
    isLetter: /\p{L}/u.test(segment),
  }))
}

export function countLetters(text: string): number {
  return splitGraphemes(text).filter(({ isLetter }) => isLetter).length
}

export function maxHintLevel(word: string): number {
  return Math.max(countLetters(word) - 1, 0)
}

export function generateHint(
  english: string,
  revealedCount: number = 1
): string {
  const trimmed = english.trim()
  const letterCount = countLetters(trimmed)

  let revealed = 0
  const words = trimmed.split(/\s+/)
  const formattedWords = words.map((word) => {
    const chars = splitGraphemes(word).map(({ grapheme, isLetter }) => {
      if (isLetter) {
        revealed++
        if (revealed <= revealedCount) {
          return grapheme.toLowerCase()
        }
        return "_"
      }
      return grapheme
    })
    return chars.join(" ")
  })

  const masked = formattedWords.join("  ")
  const unit = letterCount === 1 ? "letter" : "letters"
  return `${masked} (${letterCount} ${unit})`
}
