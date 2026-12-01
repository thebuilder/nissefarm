import type { Entry } from "./scores/scores.ts"

/**
 * A link that challenges whoever opens it, offered on your own leaderboard row.
 * It names the challenger, and the server fills the link preview with what their run scored.
 */
export const challengeUrl = (day: number, mine: Entry | null): string => {
  const url = new URL(`/day/${day}`, location.origin)
  // A run kept only in this browser has nothing for the server to look up.
  if (mine !== null && mine.id !== "me") url.searchParams.set("by", mine.id)
  return url.href
}

/** Copies text to the clipboard. False when the browser would not allow it. */
export const copy = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
