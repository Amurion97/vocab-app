export function countLetters(text: string): number {
  return (text.trim().match(/[a-zA-Z]/g) || []).length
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
    const chars = Array.from(word).map((char) => {
      if (/[a-zA-Z]/.test(char)) {
        revealed++
        if (revealed <= revealedCount) {
          return char.toLowerCase()
        }
        return "_"
      }
      return char
    })
    return chars.join(" ")
  })

  const masked = formattedWords.join("  ")
  const unit = letterCount === 1 ? "letter" : "letters"
  return `${masked} (${letterCount} ${unit})`
}
